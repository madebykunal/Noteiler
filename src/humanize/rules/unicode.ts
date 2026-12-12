/**
 * Invisible and unusual characters, usually left behind by copy/paste from
 * chat tools or word processors. Some checkers treat them as a red flag.
 * This only ever REMOVES such characters or turns them into normal spaces;
 * it never inserts anything.
 */
import type { Candidate } from '../types';
import { AI_KIND, PRIORITY } from '../types';
import { matches } from '../text';

// Zero-width, word joiner, BOM, soft hyphen, bidi controls.
const INVISIBLE = /[\u200B-\u200D\u2060\uFEFF\u00AD\u202A-\u202E\u2066-\u2069]/g;
// Narrow no-break space and other odd spaces that chat output sometimes carries.
const ODD_SPACE = /[\u202F\u2007\u2009\u200A\u205F\u3000]/g;

export function unicodeRule(text: string, out: Candidate[]): void {
  for (const m of matches(text, INVISIBLE)) {
    out.push({
      start: m.index,
      end: m.index + 1,
      rule: 'invisible',
      kind: AI_KIND,
      message: 'Invisible character, usually left by copy/paste.',
      suggestions: [''],
      priority: PRIORITY.invisible
    });
  }
  for (const m of matches(text, ODD_SPACE)) {
    out.push({
      start: m.index,
      end: m.index + 1,
      rule: 'invisible',
      kind: AI_KIND,
      message: 'Unusual space character, usually left by copy/paste.',
      suggestions: [' '],
      priority: PRIORITY.invisible
    });
  }
}

export function codePointLabel(s: string): string | null {
  if (s.length !== 1) return null;
  if (!/[\u200B-\u200D\u2060\uFEFF\u00AD\u202A-\u202E\u2066-\u2069\u202F\u2007\u2009\u200A\u205F\u3000]/.test(s)) return null;
  return `U+${s.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')}`;
}
