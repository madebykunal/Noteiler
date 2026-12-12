/**
 * Signposting and filler: phrases that announce a point instead of making it.
 * Models emit these at far higher rates than people, and classifiers weigh
 * them heavily because they cluster at sentence and paragraph starts.
 */
import type { Candidate } from '../types';
import { PRIORITY } from '../types';
import { compilePhraseSet, isSentenceStart, matches } from '../text';
import { removal } from './shared';

const FILLER = [
  "it's important to note that",
  'it is important to note that',
  "it's important to remember that",
  'it is important to remember that',
  "it's worth noting that",
  'it is worth noting that',
  "it's worth mentioning that",
  'it is worth mentioning that',
  "it's worth pointing out that",
  'it should be noted that',
  'it goes without saying that',
  'needless to say,',
  'in conclusion,',
  'in summary,',
  'to summarize,',
  'to sum up,',
  'all in all,',
  'at the end of the day,',
  'in essence,',
  'first and foremost,',
  'last but not least,',
  'without further ado,',
  'rest assured,',
  'that being said,',
  'with that being said,',
  'having said that,',
  "in today's fast-paced world,",
  "in today's fast-paced world",
  "in today's digital age,",
  "in today's digital age",
  "in today's world,",
  'in this day and age,',
  'in the modern era,',
  'when all is said and done,',
  'as we all know,',
  'as previously mentioned,',
  'as mentioned earlier,',
  'the truth is,',
  'the reality is,',
  'simply put,',
  'to put it simply,',
  'at its core,',
  'make no mistake,',
  'one thing is clear:',
  "let's dive in.",
  "let's dive in!",
  "let's dive into",
  "let's delve into",
  "let's explore",
  "let's take a closer look at",
  "let's break it down.",
  "let's break this down.",
  'let that sink in.',
  'notably,',
  'importantly,',
  'interestingly,',
  'ultimately,',
  'essentially,',
  'arguably,',
  'undoubtedly,'
];

// Formal connectors stacked at the start of sentences.
const TRANSITIONS = ['moreover,', 'furthermore,', 'additionally,', 'in addition,', 'consequently,', 'thus,', 'hence,', 'subsequently,', 'nonetheless,'];
const ALSO_OK = /^(?:moreover|furthermore|additionally|in addition)/i;

const FILLER_RE = compilePhraseSet(FILLER);
const TRANSITION_RE = compilePhraseSet(TRANSITIONS);

export function fillerRule(text: string, out: Candidate[]): void {
  for (const m of matches(text, FILLER_RE)) {
    const c = removal(text, m.index, m.index + m[0].length, 'filler', 'Filler phrase common in AI text. Cutting it loses nothing.');
    if (c) out.push(c);
  }

  for (const m of matches(text, TRANSITION_RE)) {
    if (!isSentenceStart(text, m.index)) continue;
    const c = removal(
      text,
      m.index,
      m.index + m[0].length,
      'transition',
      'Formal connectors at the start of sentences are a strong AI signal.',
      ALSO_OK.test(m[0]) ? ['also,'] : [],
      PRIORITY.swap
    );
    if (c) out.push(c);
  }
}
