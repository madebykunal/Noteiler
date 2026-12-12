import type { Candidate } from '../types';
import { AI_KIND, PRIORITY } from '../types';
import { capitalize, isSentenceStart } from '../text';

export interface Flag {
  re: RegExp;
  message: string;
  /** Only match at the start of a sentence. */
  sentenceStart?: boolean;
}

/** Pushes one advisory (no quick fix) candidate per match. */
export function runFlags(text: string, flags: Flag[], rule: string, out: Candidate[], priority: number = PRIORITY.flag): void {
  for (const { re, message, sentenceStart } of flags) {
    const rx = new RegExp(re.source, re.flags.includes('g') ? re.flags : `${re.flags}g`);
    let m: RegExpExecArray | null;
    while ((m = rx.exec(text)) !== null) {
      if (!m[0].length) {
        rx.lastIndex++;
        continue;
      }
      if (sentenceStart && !isSentenceStart(text, m.index)) continue;
      out.push({ start: m.index, end: m.index + m[0].length, rule, kind: AI_KIND, message, suggestions: [], priority });
    }
  }
}

/**
 * A candidate that removes a phrase. At the start of a sentence the span also
 * covers the next word, so the fix can capitalize it:
 *   "It's worth noting that the plan" -> "The plan".
 * Mid-sentence it removes the phrase and the space after it.
 */
export function removal(
  text: string,
  start: number,
  end: number,
  rule: string,
  message: string,
  alternatives: string[] = [],
  priority: number = PRIORITY.swap,
  kind: string = AI_KIND
): Candidate | null {
  let spanEnd = end;
  while (spanEnd < text.length && (text[spanEnd] === ' ' || text[spanEnd] === '\t')) spanEnd++;

  if (isSentenceStart(text, start)) {
    const next = /^[\p{L}\p{N}'\u2019-]+/u.exec(text.slice(spanEnd));
    if (!next) return null;
    const word = next[0];
    return {
      start,
      end: spanEnd + word.length,
      rule,
      kind,
      message,
      suggestions: [capitalize(word), ...alternatives.map((a) => `${capitalize(a)} ${word}`)],
      priority
    };
  }

  // Parenthetical ", indeed," -> remove both commas: "He was, indeed, right" -> "He was right".
  const lead = /,[ \t]*$/.exec(text.slice(Math.max(0, start - 4), start));
  if (text[end - 1] === ',' && lead) {
    return { start: start - lead[0].length, end: end, rule, kind, message, suggestions: [''], priority };
  }

  return { start, end: spanEnd, rule, kind, message, suggestions: ['', ...alternatives.map((a) => `${a} `)], priority };
}

/**
 * Removes a word or phrase and tidies the punctuation around it:
 *   "To be honest, I was" -> "I was"
 *   "I was, you know, tired" -> "I was tired"
 *   "a book or something." -> "a book."
 */
export function cut(text: string, start: number, end: number, rule: string, message: string, priority: number, kind: string): Candidate | null {
  const before = /,[ \t]*$/.exec(text.slice(Math.max(0, start - 3), start));
  if (before && text[end] === ',') {
    return { start: start - before[0].length, end: end + 1, rule, kind, message, suggestions: [''], priority };
  }
  if (!isSentenceStart(text, start) && /[.,!?;:)]/.test(text[end] || '') && text[end] !== ',') {
    let s = start;
    while (s > 0 && (text[s - 1] === ' ' || text[s - 1] === '\t')) s--;
    return { start: s, end, rule, kind, message, suggestions: [''], priority };
  }
  const e = text[end] === ',' ? end + 1 : end;
  return removal(text, start, e, rule, message, [], priority, kind);
}
