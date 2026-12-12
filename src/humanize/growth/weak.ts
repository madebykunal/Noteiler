/**
 * Spoken-style hedges and fillers. Each phrase has a sense check: "kind of"
 * is only a hedge when it isn't "a kind of fruit"; "I feel like" is only a
 * hedge when a clause follows ("I feel like she knew"), not a craving
 * ("I feel like pizza").
 */
import { compilePhraseSet, normalizeKey, wordAfter, wordBefore, charAfter } from '../text';
import { WEAK_PHRASES } from './lexicon';

export const WEAK_RE = compilePhraseSet(Object.keys(WEAK_PHRASES));

const DETERMINERS = new Set(['a', 'the', 'this', 'that', 'what', 'some', 'any', 'every', 'one', 'which', 'no', 'another', 'each', 'these', 'those', 'same', 'of', 'his', 'her', 'my', 'your', 'our', 'their', 'its', 'whatever', 'all']);
const SUBJECTS = new Set(['i', 'he', 'she', 'they', 'we', 'you', 'it', 'this', 'that', 'the', 'my', 'his', 'her', 'their', 'our', 'everyone', 'everybody', 'nobody', 'no', 'someone', 'something', 'nothing', 'people', 'there', 'maybe', 'things', 'life']);

export interface WeakMatch {
  key: string;
  suggestions: string[];
  message: string;
}

/** Returns the suggestions for a weak phrase in context, or null if the phrase isn't being used as filler here. */
export function weakInContext(text: string, start: number, end: number): WeakMatch | null {
  const raw = text.slice(start, end);
  const key = normalizeKey(raw);
  const entry = WEAK_PHRASES[key];
  if (!entry) return null;
  const prev = wordBefore(text, start);
  const next = wordAfter(text, end);
  const after = charAfter(text, end);

  switch (key) {
    case 'kind of':
    case 'sort of':
      if (DETERMINERS.has(prev) || !next || next === 'thing' || next === 'things') return null;
      break;
    case 'i feel like':
      if (!SUBJECTS.has(next)) return null;
      return { key, suggestions: ['I think', 'I suspect', 'I sense'], message: entry.message };
    case 'you know':
    case 'i mean': {
      const before = text.slice(Math.max(0, start - 2), start);
      if (!/,\s?$/.test(before) && after !== ',') return null;
      break;
    }
    case 'or something':
    case 'and stuff':
      if (after && !/[.,!?;)]/.test(after)) return null;
      break;
  }
  return { key, suggestions: entry.suggestions, message: entry.message };
}
