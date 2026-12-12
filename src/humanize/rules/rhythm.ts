/**
 * Statistical signals. Perplexity/"burstiness" detectors and stylometric
 * classifiers look less at words than at distributions: how much sentence
 * length varies, how even paragraphs are, how often lists come in threes,
 * and whether the writer ever uses contractions.
 */
import type { Candidate } from '../types';
import { AI_KIND, PRIORITY } from '../types';
import { APOS, compilePhraseSet, countWords, matchCase, matches, normalizeKey, paragraphs, splitSentences } from '../text';

function coefficientOfVariation(values: number[]): number {
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  if (mean === 0) return 0;
  const variance = values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance) / mean;
}

/** Paragraphs whose sentences are all roughly the same length. */
function burstiness(text: string, out: Candidate[]): void {
  for (const para of paragraphs(text)) {
    const sentences = splitSentences(para.text, para.start).filter((s) => s.words >= 3);
    if (sentences.length < 5) continue;
    const lengths = sentences.map((s) => s.words);
    const mean = lengths.reduce((a, b) => a + b, 0) / lengths.length;
    if (mean < 8 || coefficientOfVariation(lengths) >= 0.25) continue;
    const first = sentences[0];
    out.push({
      start: first.start,
      end: first.end,
      rule: 'rhythm',
      kind: AI_KIND,
      message: `The ${sentences.length} sentences in this paragraph are all about ${Math.round(mean)} words long. Even rhythm reads as machine-made; break one up or let a short one land.`,
      suggestions: [],
      priority: PRIORITY.rhythm
    });
  }
}

/** Every paragraph the same size is another uniformity signal. */
function paragraphUniformity(text: string, out: Candidate[]): void {
  const paras = paragraphs(text)
    .map((p) => ({ ...p, words: countWords(p.text) }))
    .filter((p) => p.words >= 30);
  if (paras.length < 4) return;
  const lengths = paras.map((p) => p.words);
  if (coefficientOfVariation(lengths) >= 0.15) return;
  const mean = Math.round(lengths.reduce((a, b) => a + b, 0) / lengths.length);
  const target = splitSentences(paras[1].text, paras[1].start)[0];
  if (!target) return;
  out.push({
    start: target.start,
    end: target.end,
    rule: 'rhythm',
    kind: AI_KIND,
    message: `Your paragraphs are all close to ${mean} words. Human drafts vary more; merge two or let one run short.`,
    suggestions: [],
    priority: PRIORITY.rhythm
  });
}

/** One list of three is natural; stacking them is a classic AI cadence. */
function triads(text: string, out: Candidate[]): void {
  const triad = /\b[\p{L}'\u2019-]+(?:\s+[\p{L}'\u2019-]+)?,\s+[\p{L}'\u2019-]+(?:\s+[\p{L}'\u2019-]+)?,?\s+(?:and|or)\s+[\p{L}'\u2019-]+\b/gu;
  for (const para of paragraphs(text)) {
    const found = [...matches(para.text, triad)];
    if (found.length < 2) continue;
    for (const m of found) {
      out.push({
        start: para.start + m.index,
        end: para.start + m.index + m[0].length,
        rule: 'triad',
        kind: AI_KIND,
        message: 'Stacked lists of three are a classic AI rhythm. Try two items, or four, or one strong one.',
        suggestions: [],
        priority: PRIORITY.triad
      });
    }
  }
}

// Expanded form -> contraction. Pronoun + verb forms only contract when
// something follows ("I know what it is." can't become "what it's.").
const CONTRACTIONS: Record<string, string> = {
  'do not': "don't",
  'does not': "doesn't",
  'did not': "didn't",
  'is not': "isn't",
  'are not': "aren't",
  'was not': "wasn't",
  'were not': "weren't",
  'have not': "haven't",
  'has not': "hasn't",
  'had not': "hadn't",
  'will not': "won't",
  'would not': "wouldn't",
  'could not': "couldn't",
  'should not': "shouldn't",
  cannot: "can't",
  'can not': "can't",
  'it is': "it's",
  'that is': "that's",
  'there is': "there's",
  'i am': "I'm",
  'you are': "you're",
  'we are': "we're",
  'they are': "they're",
  'he is': "he's",
  'she is': "she's",
  'i will': "I'll",
  'you will': "you'll",
  'we will': "we'll",
  'they will': "they'll",
  'i would': "I'd"
};
const NEEDS_FOLLOWER = /^(?:it is|that is|there is|i am|you are|we are|they are|he is|she is|i will|you will|we will|they will|i would)$/;
const EXPANDED_RE = compilePhraseSet(Object.keys(CONTRACTIONS));
const CONTRACTED_RE = new RegExp(`\\b[\\p{L}]+${APOS}(?:t|re|ve|ll|d|m)\\b|\\b(?:it|that|there|he|she|what|who|let)${APOS}s\\b`, 'giu');

/**
 * Text that never contracts reads as formal-machine. Only fires on longer
 * pieces that avoid contractions almost entirely, and leaves the call to the
 * writer (formal prose may want it that way).
 */
function contractions(text: string, out: Candidate[]): void {
  if (countWords(text) < 250) return;
  const expanded: { index: number; raw: string; key: string }[] = [];
  for (const m of matches(text, EXPANDED_RE)) {
    const key = normalizeKey(m[0]);
    if (NEEDS_FOLLOWER.test(key) && !/^[ \t]+[\p{L}\p{N}]/u.test(text.slice(m.index + m[0].length, m.index + m[0].length + 3))) continue;
    expanded.push({ index: m.index, raw: m[0], key });
  }
  let contracted = 0;
  for (const _ of matches(text, CONTRACTED_RE)) contracted++;
  if (expanded.length < 5 || contracted / (contracted + expanded.length) >= 0.15) return;

  for (const e of expanded) {
    const replacement = CONTRACTIONS[e.key];
    out.push({
      start: e.index,
      end: e.index + e.raw.length,
      rule: 'contraction',
      kind: AI_KIND,
      message: 'This piece almost never uses contractions. Fully expanded forms throughout are a known detector signal outside formal writing.',
      suggestions: [/^I/.test(replacement) ? replacement : matchCase(e.raw, replacement)],
      priority: PRIORITY.contraction
    });
  }
}

export function rhythmRule(text: string, out: Candidate[]): void {
  burstiness(text, out);
  paragraphUniformity(text, out);
  triads(text, out);
  contractions(text, out);
}
