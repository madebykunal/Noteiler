import type { Candidate } from '../types';
import { VOCAB_KIND } from '../types';
import { matchCase } from '../text';
import { cut } from '../rules/shared';

/**
 * Builds a vocabulary candidate for a span, handling the three shapes of
 * suggestion list: replace-only, remove-only, and replace-or-remove.
 */
export function vocabCandidate(
  text: string,
  start: number,
  end: number,
  suggestions: string[],
  rule: string,
  message: string,
  priority: number,
  kind: string = VOCAB_KIND
): Candidate | null {
  const raw = text.slice(start, end);
  const words = suggestions.filter((s) => s !== '');
  const canRemove = suggestions.includes('');

  if (canRemove && words.length === 0) {
    return cut(text, start, end, rule, message, priority, kind);
  }

  if (canRemove) {
    // Include the following space so "kind of tired" -> "tired" and
    // "kind of tired" -> "a bit tired" both come out clean.
    let e = end;
    while (e < text.length && text[e] === ' ') e++;
    if (e === end) return null;
    const gap = text.slice(end, e);
    return {
      start,
      end: e,
      rule,
      kind,
      message,
      suggestions: [...words.map((w) => matchCase(raw, w) + gap), ''],
      priority
    };
  }

  return { start, end, rule, kind, message, suggestions: words.map((w) => matchCase(raw, w)), priority };
}
