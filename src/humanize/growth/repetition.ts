/**
 * Repetition inside the current text: the same expressive word several
 * times within a few lines, or the same filler phrase over and over.
 */
import type { Candidate } from '../types';
import { PRIORITY, REPEAT_KIND } from '../types';
import { matches, tokenize } from '../text';
import { SYNONYMS, VAGUE_WORDS } from './lexicon';
import { vocabCandidate } from './candidate';
import { WEAK_RE, weakInContext } from './weak';

const WINDOW = 120; // words
const ECHO = 15; // words

export function repetitionRule(text: string, out: Candidate[]): void {
  const tokens = tokenize(text);
  const positions = new Map<string, number[]>();

  tokens.forEach((t, i) => {
    if (!(t.lower in SYNONYMS) && !(t.lower in VAGUE_WORDS)) return;
    // Greetings and set phrases aren't word choices.
    if (t.lower === 'good' && /^(?:morning|night|evening|afternoon|luck|bye)$/.test(tokens[i + 1]?.lower ?? '')) return;
    const list = positions.get(t.lower) ?? [];
    list.push(i);
    positions.set(t.lower, list);
  });

  for (const [word, list] of positions) {
    const hasSynonyms = word in SYNONYMS;
    for (let k = 1; k < list.length; k++) {
      const i = list[k];
      const inWindow = list.slice(0, k).filter((j) => i - j <= WINDOW).length;
      const echo = hasSynonyms && i - list[k - 1] <= ECHO;
      // Plain words like "good" or "thing" need more repeats before they stand out.
      if (inWindow < (hasSynonyms ? 2 : 3) && !echo) continue;

      const t = tokens[i];
      const nearby = new Set(tokens.slice(Math.max(0, i - WINDOW), i + 1).map((x) => x.lower));
      const count = inWindow + 1;
      const base = `"${t.word}" appears ${count} times in the last few lines.`;
      const options = hasSynonyms ? SYNONYMS[word].filter((s) => s === '' || !nearby.has(s)) : [];
      const message = hasSynonyms ? base : `${base} ${VAGUE_WORDS[word]}`;
      const c = options.length
        ? vocabCandidate(text, t.start, t.end, options, 'repetition', message, PRIORITY.repetition, REPEAT_KIND)
        : { start: t.start, end: t.end, rule: 'repetition', kind: REPEAT_KIND, message, suggestions: [], priority: PRIORITY.repetition };
      if (c) out.push(c);
    }
  }

  // Filler phrases used three or more times in this text.
  const weak = new Map<string, { start: number; end: number; suggestions: string[]; message: string }[]>();
  for (const m of matches(text, WEAK_RE)) {
    const w = weakInContext(text, m.index, m.index + m[0].length);
    if (!w) continue;
    const list = weak.get(w.key) ?? [];
    list.push({ start: m.index, end: m.index + m[0].length, suggestions: w.suggestions, message: w.message });
    weak.set(w.key, list);
  }
  for (const [key, list] of weak) {
    if (list.length < 3) continue;
    for (const occ of list.slice(1)) {
      const message = `"${key}" appears ${list.length} times in this piece. ${occ.message}`;
      const c = occ.suggestions.length
        ? vocabCandidate(text, occ.start, occ.end, occ.suggestions, 'repetition', message, PRIORITY.repetition, REPEAT_KIND)
        : { start: occ.start, end: occ.end, rule: 'repetition', kind: REPEAT_KIND, message, suggestions: [], priority: PRIORITY.repetition };
      if (c) out.push(c);
    }
  }
}
