/**
 * Underlines words and phrases you reach for day after day, with fresh
 * alternatives where the word's sense is stable enough to suggest them.
 */
import type { Candidate } from '../types';
import { HABIT_KIND, PRIORITY } from '../types';
import { matches, phraseRegex } from '../text';
import { SYNONYMS, VAGUE_WORDS, WEAK_PHRASES } from './lexicon';
import { vocabCandidate } from './candidate';
import { weakInContext } from './weak';
import type { Habit } from './history';

const PER_HABIT = 3;

export function habitRule(text: string, habits: Map<string, Habit>, out: Candidate[]): void {
  for (const habit of habits.values()) {
    const { key } = habit;
    const lead = `You've used "${key}" on ${habit.days} of your last ${habit.activeDays} writing days.`;
    const found: Candidate[] = [];

    for (const m of matches(text, phraseRegex(key))) {
      const start = m.index;
      const end = start + m[0].length;
      let suggestions: string[] = [];
      let message = lead;

      if (key in WEAK_PHRASES) {
        const w = weakInContext(text, start, end);
        if (!w) continue;
        suggestions = w.suggestions;
        message = `${lead} ${w.message}`;
      } else if (key in SYNONYMS) {
        suggestions = SYNONYMS[key];
        message = `${lead} Some fresh options:`;
      } else if (key in VAGUE_WORDS) {
        message = `${lead} ${VAGUE_WORDS[key]}`;
      }

      const c = suggestions.length
        ? vocabCandidate(text, start, end, suggestions, 'habit', message, PRIORITY.habit, HABIT_KIND)
        : { start, end, rule: 'habit', kind: HABIT_KIND, message, suggestions: [], priority: PRIORITY.habit };
      if (c) found.push(c);
    }

    // Most recent writing is at the end; underline the latest few uses.
    out.push(...found.slice(-PER_HABIT));
  }
}
