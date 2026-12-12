/**
 * Punctuation profile. Em-dash density is the single most cited AI tell;
 * human prose uses them, just far less often.
 */
import type { Candidate } from '../types';
import { AI_KIND, PRIORITY } from '../types';
import { countWords, matches } from '../text';

const DASH_RE = /[ \t]*\u2014[ \t]*|[ \t]+\u2013[ \t]+|[ \t]+--[ \t]+/g;

export function punctuationRule(text: string, out: Candidate[]): void {
  const dashes = [...matches(text, DASH_RE)];
  const words = countWords(text);
  if (dashes.length < 3 || words === 0) return;
  if ((dashes.length / words) * 1000 < 6) return;

  for (const m of dashes) {
    out.push({
      start: m.index,
      end: m.index + m[0].length,
      rule: 'dash',
      kind: AI_KIND,
      message: 'Heavy em-dash use is one of the most cited AI tells. Swap some for commas, semicolons, or full stops.',
      suggestions: [', ', '; ', ' ('],
      priority: PRIORITY.dash
    });
  }
}
