/**
 * Sentence shapes models default to. These survive even when no "AI word"
 * appears, which is why modern classifiers still catch vocabulary-clean text.
 */
import type { Candidate } from '../types';
import { AI_KIND, PRIORITY } from '../types';
import { APOS, matches } from '../text';
import { runFlags } from './shared';
import type { Flag } from './shared';

const BE_NOT = `(?:${APOS}s\\s+not|\\s+is\\s+not|\\s+was\\s+not|\\s+isn${APOS}t|\\s+wasn${APOS}t)`;
const SENTENCE_LEAD = `(?:^|(?<=[.!?]["'\\u201D\\u2019]?\\s+)|(?<=\\n))`;

const FLAGS: Flag[] = [
  {
    re: /\bnot\s+only\b[^.!?\n]{1,80}?\bbut\s+also\b/gi,
    message: '"Not only ... but also" is a stock AI construction. Say both things plainly, or keep the stronger one.'
  },
  {
    re: new RegExp(
      `\\b(?:it|this|that)${BE_NOT}\\s+(?:just\\s+|only\\s+|merely\\s+|simply\\s+|really\\s+)?(?:about\\s+)?[^.!?\\n]{1,70}?(?:[.;,]|\\s*[\\u2014\\u2013]|\\s+-{1,2})\\s*(?:it|this|that|but|rather)(?:${APOS}s|\\s+is|\\s+was|\\s+it${APOS}s)?\\b`,
      'gi'
    ),
    message: '"It\'s not X, it\'s Y" framing is one of the strongest AI tells. State Y directly.'
  },
  {
    re: new RegExp(
      `\\b(?:is|are|was|were)(?:n${APOS}t|\\s+not)\\s+(?:just|only|merely|simply)\\b[^.!?\\n]{1,70}?(?:[;,.]|\\s*[\\u2014\\u2013])\\s*(?:it|they|this|that)(?:${APOS}s|${APOS}re|\\s+is|\\s+are|\\s+was|\\s+were)\\b`,
      'gi'
    ),
    message: '"Isn\'t just X; it\'s Y" is a recognizable AI pattern. Drop the setup and say what it is.'
  },
  {
    re: /\bnot\s+because\b[^.!?\n]{1,70}?,\s*but\s+because\b/gi,
    message: '"Not because X, but because Y" is a frequent AI contrast. Give the real reason directly.'
  },
  {
    re: /\bmore\s+than\s+just\s+an?\b/gi,
    message: '"More than just a ..." is an AI habit. Say what it actually is.'
  },
  {
    re: /\bit\s+was\s+never\s+(?:really\s+)?about\b/gi,
    message: '"It was never about X" is a stock AI closing turn.'
  },
  {
    re: new RegExp(`${SENTENCE_LEAD}(?:And\\s+|But\\s+|So\\s+)?(?:the|my|our|their|his|her)\\s+(?:result|answer|catch|kicker|truth|twist|best part|worst part|reason|secret|problem|takeaway|verdict|lesson|irony|upshot|outcome|real question)\\?`, 'gim'),
    message: 'A one-line setup question ("The result?") followed by the reveal is a heavy AI habit. Just state it.'
  },
  {
    re: /\b(?:what|why|how)\b[^?\n]{3,60}\?\s+(?:it|this|that|the answer|because|simple)\b/gi,
    message: 'Asking a question and answering it immediately is a common AI rhythm. Lead with the answer.',
    sentenceStart: true
  },
  {
    re: new RegExp(`\\bhere${APOS}s\\s+(?:the\\s+thing|the\\s+kicker|the\\s+catch|the\\s+truth|the\\s+deal|why|what|how)\\s*:`, 'gi'),
    message: '"Here\'s the thing:" reads as AI signposting. Cut it and lead with the point.'
  },
  {
    re: new RegExp(`\\bwhether\\s+you${APOS}re\\s+an?\\s+[^,.!?\\n]{1,40}\\s+or\\s+an?\\s+[^,.!?\\n]{1,40},`, 'gi'),
    message: '"Whether you\'re a X or a Y," is a stock AI opener. Speak to the reader you actually have.'
  },
  {
    re: /\bfrom\s+[^,.!?\n]{2,40}?\s+to\s+[^,.!?\n]{2,40}?,/gi,
    message: 'A sweeping "From X to Y," opener is an AI favourite. Start with one concrete example.',
    sentenceStart: true
  },
  {
    re: /\b(?:in\s+a\s+world\s+where|imagine\s+a\s+world|picture\s+this)\b/gi,
    message: 'A cinematic opener that AI uses constantly. Start in the scene instead.'
  },
  {
    re: new RegExp(`\\b(?:and\\s+that${APOS}s\\s+(?:okay|ok|fine|the\\s+point)|it${APOS}s\\s+(?:that|as)\\s+simple(?:\\s+as\\s+that)?)[.!]`, 'gi'),
    message: 'A tidy reassurance line like this is a common AI paragraph ending.'
  },
  {
    re: /\bno\s+\w+(?:\s+\w+)?,\s+no\s+\w+(?:\s+\w+)?(?:,\s+no\s+\w+(?:\s+\w+)?)?[,.;\u2014-]\s*just\b/gi,
    message: '"No X, no Y, just Z" is a recognizable AI cadence.'
  },
  {
    re: /\b(?:this|that|these|which)\s+(?:highlights|underscores|demonstrates|illustrates|reflects|showcases|emphasizes|signals|ensures|serves)\b/gi,
    message: 'A "This highlights ..." sentence that comments on the previous one is a strong AI pattern. Cut it or fold the point in.'
  }
];

// ", highlighting the importance of ..." tacked onto the end of a sentence.
const TRAILING_PARTICIPLE =
  /,\s+(?:highlighting|underscoring|emphasizing|emphasising|showcasing|demonstrating|illustrating|signaling|signalling|reinforcing|cementing|solidifying|symbolizing|symbolising|reflecting|paving\s+the\s+way|ensuring|fostering|contributing\s+to|serving\s+as|marking\s+a|adding\s+to|creating\s+a\s+sense)\b[^.!?\n]*/gi;

export function structureRule(text: string, out: Candidate[]): void {
  runFlags(text, FLAGS, 'structure', out);

  for (const m of matches(text, TRAILING_PARTICIPLE)) {
    out.push({
      start: m.index,
      end: m.index + m[0].length,
      rule: 'participle',
      kind: AI_KIND,
      message: 'Tacked-on "-ing" clauses that comment on the sentence are a strong AI signal. Cut it, or make it its own sentence.',
      suggestions: [''],
      priority: PRIORITY.participle
    });
  }
}
