/**
 * Stronger word choices, offered only when context fixes the meaning:
 *  - "very tired" -> "exhausted" (intensifier + adjective)
 *  - "walked slowly" -> "strolled" (verb + adverb, tense preserved)
 *  - "came up with" -> "devised" (wordy phrasal verbs, redundancies)
 *  - "nice weather" vs "nice person" -> "pleasant" vs "kind" (sense by noun)
 */
import type { Candidate } from '../types';
import { PRIORITY, VOCAB_KIND } from '../types';
import { compilePhraseSet, isNegated, matchCase, matches, normalizeKey, wordAfter, wordBefore } from '../text';
import { ADJ_BY_NOUN, INTENSIFIERS, NOUNS, REWRITES, STRONG_ADJECTIVES, VERB_ADVERB, conjugate, nounIn } from './lexicon';
import type { NounGroup } from './lexicon';

/* ------------------------------------------------------- intensifiers */

const INTENSIFIER_RE = new RegExp(`\\b(${INTENSIFIERS.join('|')})\\s+(${Object.keys(STRONG_ADJECTIVES).join('|')})\\b(?!-)`, 'gi');

function intensifiers(text: string, out: Candidate[]): void {
  for (const m of matches(text, INTENSIFIER_RE)) {
    const intensifier = m[1].toLowerCase();
    const adjective = m[2].toLowerCase();
    const end = m.index + m[0].length;
    if (isNegated(text, m.index)) continue;
    const next = wordAfter(text, end);
    // "so tired that ..." / "so happy as to ..." are result clauses, keep them.
    if (intensifier === 'so' && (next === 'that' || next === 'as')) continue;
    const entry = STRONG_ADJECTIVES[adjective];
    const options = typeof entry === 'function' ? entry({ next, prev: wordBefore(text, m.index), prev2: wordBefore(text, m.index, 1) }) : entry;
    if (!options || options.length === 0) continue;
    out.push({
      start: m.index,
      end,
      rule: 'intensifier',
      kind: VOCAB_KIND,
      message: `One precise word is stronger than "${intensifier} ${adjective}".`,
      suggestions: options.map((s) => matchCase(m[0], s)),
      priority: PRIORITY.wordChoice
    });
  }
}

/* ---------------------------------------------------- verb + adverb */

const VERB_MAP = new Map<string, string[]>();
for (const [verbs, adverbs, stronger, particle] of VERB_ADVERB) {
  for (const verb of verbs) {
    const src = conjugate(verb);
    const dst = stronger.map(conjugate);
    for (const form of ['base', 's', 'past', 'ing'] as const) {
      if (!src[form]) continue;
      const replacements = dst.map((d) => d[form]).filter(Boolean);
      for (const adverb of adverbs) {
        const tail = particle ? ` ${particle}` : '';
        for (const phrase of [`${src[form]} ${adverb}${tail}`, `${adverb} ${src[form]}${tail}`]) {
          if (!VERB_MAP.has(phrase)) VERB_MAP.set(phrase, replacements);
        }
      }
    }
  }
}
const VERB_RE = compilePhraseSet([...VERB_MAP.keys()]);

function verbAdverbs(text: string, out: Candidate[]): void {
  for (const m of matches(text, VERB_RE)) {
    const options = VERB_MAP.get(normalizeKey(m[0]));
    if (!options) continue;
    out.push({
      start: m.index,
      end: m.index + m[0].length,
      rule: 'verb',
      kind: VOCAB_KIND,
      message: 'A single vivid verb can replace the verb + adverb pair.',
      suggestions: options.map((s) => matchCase(m[0], s)),
      priority: PRIORITY.wordChoice
    });
  }
}

/* -------------------------------------------------------- rewrites */

const REWRITE_MAP = new Map(REWRITES.map((r) => [normalizeKey(r.phrase), r]));
const REWRITE_RE = compilePhraseSet(REWRITES.map((r) => r.phrase));

function rewrites(text: string, out: Candidate[]): void {
  for (const m of matches(text, REWRITE_RE)) {
    const r = REWRITE_MAP.get(normalizeKey(m[0]));
    if (!r) continue;
    out.push({
      start: m.index,
      end: m.index + m[0].length,
      rule: 'rewrite',
      kind: VOCAB_KIND,
      message: r.message,
      suggestions: r.suggestions.map((s) => matchCase(m[0], s)),
      priority: PRIORITY.wordChoice
    });
  }
}

/* ------------------------------------------------ adjective by noun */

const ADJECTIVES = [...new Set(ADJ_BY_NOUN.map(([a]) => a))];
const ALL_NOUNS = [...new Set(Object.values(NOUNS).flat())];
const ADJ_NOUN_RE = new RegExp(`\\b(${ADJECTIVES.join('|')})\\s+(${ALL_NOUNS.join('|')})\\b`, 'gi');
const GREETINGS = /^(?:morning|afternoon|evening|night|day)$/;

function adjectiveByNoun(text: string, out: Candidate[]): void {
  for (const m of matches(text, ADJ_NOUN_RE)) {
    const adjective = m[1].toLowerCase();
    const noun = m[2].toLowerCase();
    // "Good morning" / "good night" are greetings, not descriptions.
    if (adjective === 'good' && GREETINGS.test(noun)) continue;
    const entry = ADJ_BY_NOUN.find(([a, group]) => a === adjective && nounIn(noun, group as NounGroup));
    if (!entry) continue;
    out.push({
      start: m.index,
      end: m.index + m[1].length,
      rule: 'adjective',
      kind: VOCAB_KIND,
      message: `"${adjective}" is general. For a ${noun}, a more exact word paints a clearer picture.`,
      suggestions: entry[2].map((s) => matchCase(m[1], s)),
      priority: PRIORITY.wordChoice
    });
  }
}

export function wordChoiceRule(text: string, out: Candidate[]): void {
  intensifiers(text, out);
  verbAdverbs(text, out);
  rewrites(text, out);
  adjectiveByNoun(text, out);
}
