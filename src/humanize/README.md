# humanize/

Offline, dependency-free writing checks for Noteiler. No AI APIs, no network.
Everything shows up as the editor's normal underline with optional one-click
suggestions; nothing is rewritten automatically.

**Scope:** this is for *human-written* text that gets falsely flagged as AI.
It changes nothing but the writer's own word choices, and only when they
click. It doesn't hide text from detectors, insert invisible characters,
swap in look-alike Unicode letters, or try to strip watermarks from
AI-generated text.

## Layout

```
index.ts            analyzeWriting(), mergeIssues(), settings defaults
types.ts            issue + settings types, priority bands
text.ts             tokenizer, sentence splitter, phrase-set compiler, helpers
rules/              "natural voice": patterns that read as machine-made
  vocabulary.ts     AI-favoured words with plain swaps (sense-gated verbs)
  filler.ts         signposting/filler + stacked sentence-start connectors
  structure.ts      "It's not X, it's Y", setup questions, -ing tails, ...
  fiction.ts        AI fiction clichés + names models overuse
  rhythm.ts         burstiness, paragraph uniformity, triads, contractions
  punctuation.ts    em-dash density
  unicode.ts        invisible / odd-space characters (remove only)
  shared.ts         flag runner, punctuation-aware removal helpers
growth/             "vocabulary growth"
  lexicon.ts        hand-built word knowledge (noun groups, strong adjectives,
                    verb conjugation, rewrites, sense-safe synonyms)
  wordChoice.ts     very tired -> exhausted, walked slowly -> strolled, ...
  repetition.ts     same word several times within a few lines
  weak.ts           hedges/fillers with sense checks ("kind of" vs "a kind of")
  history.ts        day-by-day habit counts in localStorage (no text stored)
  habits.ts         underlines words you lean on across days
```

## How a check decides

Every rule pushes candidates with a priority. Where two overlap, the higher
priority wins (specific fixes beat broad advisories), and grammar issues
from Harper beat all of them. Phrase lists are compiled into one regex per
list, so a full document is scanned a handful of times, not hundreds.
A 240k-character document runs in about 150 ms.

Vocabulary suggestions follow a "no guessing" rule: a replacement is only
offered when the surrounding words fix the meaning. Examples:

- `very hard` gets a suggestion only before `to` or a task/time noun
  ("very hard day"), never for "the bread was very hard".
- `nice` becomes `pleasant` before `weather`, `kind` before `person`, and
  `delicious` before `food`.
- `I feel like` counts as a hedge only when a clause follows ("I feel like she
  knew"), not for a craving ("I feel like pizza").
- `kind of` counts as a hedge in "kind of tired" but not in "a kind of fruit".
- `so tired that ...`, negated phrases ("not very good") and greetings
  ("good morning") are left alone.

Habit tracking keeps, for each finished sentence, only a 32-bit hash (so each
sentence counts once, on the day it was written) plus per-day counts of a
fixed list of tracked words and phrases. A habit is a tracked item used on at
least 3 of your recent writing days (14-day window) and on at least 40% of
them.

## Research notes (December 2026)

**Watermarks (SynthID-Text and similar).** Google DeepMind's SynthID-Text
embeds a statistical signal *while the model generates*, by biasing token
choice through "tournament sampling". The detector checks for that bias
using secret keys. Reports from August to November 2026 say Anthropic has
switched on a SynthID-Text-based watermark for Claude output (the exact date
varies by source), with detection limited to approved organisations. OpenAI
watermarks images and audio with SynthID/C2PA. Reports on an OpenAI *text*
watermark conflict and are unconfirmed.

What this means for this folder: a generation-time watermark can only exist in
text a watermarking model produced. Text you typed yourself contains no
watermark, so there is nothing to remove, and this folder doesn't try. One
caveat: a forensic study found a SynthID detector flagged about 5% of
paraphrased human control texts. That is a false positive in the detector, and
nothing in the text could fix it. The useful response is to keep evidence of
your process (drafts, history) rather than edit the prose.

**Classifier detectors (Pangram, GPTZero, Turnitin, Originality).** These
score text with trained models and apply a threshold. Independent work
(University of Chicago / NBER, 2025) found large differences in
false-positive rates between tools. Stylometric studies report that the
features separating human from LLM text include:

- low variance in sentence length
- lower lexical diversity and more word reuse
- a "standardised" grammar and punctuation profile, including em-dash overuse
- fewer first-person forms
- distinctive function-word use

The same studies also note that stylometry alone is weak, and that newer
models are converging on human-like variability. So this folder targets the
patterns writers can actually control and editors would cut anyway. It can't
guarantee any detector's verdict.

### Sources

- [Introducing SynthID Text (Hugging Face)](https://huggingface.co/blog/synthid-text)
- [SynthID: tools for watermarking and detecting LLM text (Google)](https://ai.google.dev/responsible/docs/safeguards/synthid)
- [Probing Google DeepMind's SynthID-Text watermark (ETH SRI)](https://eth-sri.github.io/blog/probingsynthid)
- [Omidi et al., analysis of SynthID-Text (arXiv 2603.03410)](https://arxiv.org/abs/2603.03410)
- [AI watermark evidence fails forensic readiness (arXiv 2607.16010)](https://arxiv.org/pdf/2607.16010)
- [Watermarks without verification: text watermarking after the EU AI Act (arXiv 2609.09604)](https://arxiv.org/pdf/2609.09604)
- [Anthropic's AI watermark goes live (bregg.com)](https://bregg.com/blog/anthropic-ai-watermark-synthid-text-eu-compliance-healthcare-2026-11-03)
- [OpenAI watermark, SynthID and Claude compared (proofreaderpro.ai)](https://proofreaderpro.ai/blog/ai-watermarking-explained-openai-google-claude)
- [Artificial Writing and Automated Detection (NBER w34223)](https://www.nber.org/system/files/working_papers/w34223/w34223.pdf)
- [Stylometry recognizes human and LLM-generated texts in short samples (arXiv 2507.00838)](https://arxiv.org/html/2507.00838v2)
- [Linguistic and embedding-based profiling of human vs LLM texts (arXiv 2507.13614)](https://arxiv.org/html/2507.13614v1)
