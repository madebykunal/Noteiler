/** Text utilities shared by every rule. No dependencies, no allocations in hot loops beyond what regex needs. */

export const APOS = "['\u2019]";

const WORD_CHAR = '[\\p{L}\\p{N}]';

export function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Regex source for a phrase: flexible whitespace, straight or curly apostrophes. No boundaries. */
export function phraseBody(phrase: string): string {
  return phrase
    .trim()
    .split(/\s+/)
    .map((word) => escapeRegExp(word).replace(/'/g, APOS))
    .join('\\s+');
}

/** Normalizes matched text into a lookup key: lowercase, straight apostrophes, single spaces. */
export function normalizeKey(s: string): string {
  return s.toLowerCase().replace(/\u2019/g, "'").replace(/\s+/g, ' ').trim();
}

/**
 * Compiles a list of phrases into ONE alternation regex with word boundaries.
 * Scanning a document once beats running hundreds of separate regexes.
 * Longest phrases come first so the most specific match wins.
 */
export function compilePhraseSet(phrases: string[]): RegExp {
  const sorted = [...new Set(phrases)].sort((a, b) => b.length - a.length);
  const body = sorted.map(phraseBody).join('|');
  return new RegExp(`(?<!${WORD_CHAR})(?:${body})(?!${WORD_CHAR})`, 'giu');
}

/** Single phrase with word boundaries. */
export function phraseRegex(phrase: string): RegExp {
  return new RegExp(`(?<!${WORD_CHAR})${phraseBody(phrase)}(?!${WORD_CHAR})`, 'giu');
}

export function capitalize(s: string): string {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

/** Carries the casing of the matched text over to a suggestion. */
export function matchCase(source: string, replacement: string): string {
  if (!replacement) return replacement;
  const letters = source.replace(/[^A-Za-z]/g, '');
  if (letters.length > 1 && letters === letters.toUpperCase()) return replacement.toUpperCase();
  if (/^[A-Z]/.test(source)) return capitalize(replacement);
  return replacement;
}

/** Iterates every match of a global regex without mutating the caller's lastIndex. */
export function* matches(text: string, re: RegExp): Generator<RegExpExecArray> {
  const flags = re.flags.includes('g') ? re.flags : `${re.flags}g`;
  const rx = new RegExp(re.source, flags);
  let m: RegExpExecArray | null;
  while ((m = rx.exec(text)) !== null) {
    if (m[0].length === 0) {
      rx.lastIndex++;
      continue;
    }
    yield m;
  }
}

/** True when `index` begins a sentence (start of text, after a newline, or after closing punctuation). */
export function isSentenceStart(text: string, index: number): boolean {
  let i = index - 1;
  while (i >= 0 && (text[i] === ' ' || text[i] === '\t')) i--;
  if (i < 0) return true;
  if (text[i] === '\n') return true;
  while (i >= 0 && /["'\u201D\u2019)\]]/.test(text[i])) i--;
  return i >= 0 && /[.!?\u2026:]/.test(text[i]);
}

export interface Token {
  word: string;
  lower: string;
  start: number;
  end: number;
}

const TOKEN_RE = /[\p{L}\p{N}]+(?:['\u2019-][\p{L}\p{N}]+)*/gu;

export function tokenize(text: string, offset = 0): Token[] {
  const out: Token[] = [];
  for (const m of matches(text, TOKEN_RE)) {
    out.push({ word: m[0], lower: normalizeKey(m[0]), start: offset + m.index, end: offset + m.index + m[0].length });
  }
  return out;
}

export function countWords(s: string): number {
  let n = 0;
  for (const _ of matches(s, TOKEN_RE)) n++;
  return n;
}

export interface Sentence {
  start: number;
  end: number;
  words: number;
  text: string;
  /** Ends in . ! ? or an ellipsis. */
  closed: boolean;
}

const SENTENCE_RE = /[^.!?\u2026\n]+(?:[.!?\u2026]+["'\u201D\u2019)\]]*|(?=\n)|$)/g;

export function splitSentences(text: string, offset = 0): Sentence[] {
  const out: Sentence[] = [];
  for (const m of matches(text, SENTENCE_RE)) {
    const raw = m[0];
    const lead = raw.length - raw.trimStart().length;
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const start = offset + m.index + lead;
    out.push({
      start,
      end: start + trimmed.length,
      words: countWords(trimmed),
      text: trimmed,
      closed: /[.!?\u2026]["'\u201D\u2019)\]]*$/.test(trimmed)
    });
  }
  return out;
}

export interface Paragraph {
  start: number;
  text: string;
}

export function paragraphs(text: string): Paragraph[] {
  const out: Paragraph[] = [];
  for (const m of matches(text, /[^\n]+/g)) {
    if (m[0].trim()) out.push({ start: m.index, text: m[0] });
  }
  return out;
}

/** The word immediately before `index`, lowercased, or '' if none on the same line. */
export function wordBefore(text: string, index: number, skip = 0): string {
  const slice = text.slice(Math.max(0, index - 60), index);
  const words = slice.split('\n').pop()!.match(/[\p{L}\p{N}'\u2019]+/gu);
  if (!words || words.length <= skip) return '';
  return normalizeKey(words[words.length - 1 - skip]);
}

/** The word immediately after `index`, lowercased, or '' if punctuation or a line break comes first. */
export function wordAfter(text: string, index: number): string {
  const m = /^[ \t]+([\p{L}\p{N}'\u2019-]+)/u.exec(text.slice(index, index + 60));
  return m ? normalizeKey(m[1]) : '';
}

/** Next non-space character after `index`. */
export function charAfter(text: string, index: number): string {
  const m = /^[ \t]*(\S)/.exec(text.slice(index, index + 20));
  return m ? m[1] : '';
}

const NEGATORS = new Set(['not', 'never', 'hardly', 'barely', 'no', 'scarcely', 'nothing', 'nor']);

/** True if one of the two words before `index` negates (not, never, isn't ...). */
export function isNegated(text: string, index: number): boolean {
  for (let i = 0; i < 2; i++) {
    const w = wordBefore(text, index, i);
    if (!w) return false;
    if (NEGATORS.has(w) || w.endsWith("n't")) return true;
  }
  return false;
}

export const STOPWORDS = new Set(
  (
    'a an the and or but if so of to in on at by for with from as is are was were be been being am do does did ' +
    'have has had i me my mine we us our you your he him his she her it its they them their this that these those ' +
    'not no yes just then than there here what which who whom when where why how all any each some such only own ' +
    'very can will would should could may might must shall up down out over under again once about into through'
  ).split(' ')
);

/** 32-bit FNV-1a hash, used to remember sentences without storing their text. */
export function hash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}
