/**
 * Hand-built word knowledge for the vocabulary-growth checks.
 *
 * Precision over recall: a suggestion is only offered when the surrounding
 * words pin down the sense. Ambiguous words ("hard", "cool", "rich", "fast")
 * are either gated on context or left out, so nothing is guessed.
 */

/* --------------------------------------------------------- noun contexts */

export const NOUNS = {
  weather: ['day', 'days', 'weather', 'morning', 'afternoon', 'evening', 'night', 'weekend', 'summer', 'spring', 'autumn', 'winter'],
  person: ['person', 'people', 'guy', 'man', 'woman', 'girl', 'boy', 'lady', 'gentleman', 'neighbor', 'neighbour', 'teacher', 'boss', 'coworker', 'colleague', 'family', 'kid', 'kids', 'couple', 'stranger', 'nurse', 'doctor'],
  friend: ['friend', 'friends'],
  food: ['food', 'meal', 'dinner', 'lunch', 'breakfast', 'brunch', 'coffee', 'tea', 'cake', 'dish', 'soup', 'pizza', 'sandwich', 'burger', 'pasta', 'dessert', 'snack', 'curry', 'bread', 'salad'],
  place: ['view', 'place', 'house', 'home', 'room', 'garden', 'park', 'city', 'town', 'village', 'neighborhood', 'neighbourhood', 'apartment', 'flat', 'cafe', 'hotel', 'beach', 'spot', 'restaurant'],
  space: ['room', 'house', 'apartment', 'flat', 'office', 'kitchen', 'bedroom', 'studio', 'car'],
  media: ['movie', 'book', 'film', 'show', 'story', 'song', 'album', 'series', 'novel', 'podcast', 'episode', 'article', 'game', 'play', 'documentary'],
  talk: ['conversation', 'chat', 'talk', 'discussion', 'idea', 'question', 'point', 'lecture'],
  ache: ['headache', 'cold', 'cough', 'pain', 'migraine', 'fever', 'flu', 'toothache', 'backache'],
  mood: ['mood'],
  trouble: ['problem', 'problems', 'issue', 'issues', 'mistake', 'mistakes'],
  span: ['time', 'while', 'trip', 'visit', 'meeting', 'break', 'walk', 'call', 'conversation', 'period', 'stay', 'nap', 'drive']
} as const;

export type NounGroup = keyof typeof NOUNS;

const NOUN_INDEX = new Map<string, Set<NounGroup>>();
for (const [group, words] of Object.entries(NOUNS) as [NounGroup, readonly string[]][]) {
  for (const w of words) {
    if (!NOUN_INDEX.has(w)) NOUN_INDEX.set(w, new Set());
    NOUN_INDEX.get(w)!.add(group);
  }
}

export function nounIn(word: string, group: NounGroup): boolean {
  return NOUN_INDEX.get(word)?.has(group) ?? false;
}

/* ------------------------------------------- "very + adjective" collapses */

export interface Context {
  /** Word right after the adjective (lowercase, '' at punctuation). */
  next: string;
  /** Word right before the intensifier. */
  prev: string;
  /** Two words before the intensifier. */
  prev2: string;
}

type Strong = string[] | ((c: Context) => string[] | null);

const WEATHER_SUBJECT = (c: Context) =>
  nounIn(c.next, 'weather') || c.next === 'outside' || c.next === 'today' || /^(?:it|it's|was|is|felt|feels|got|i'm|am)$/.test(c.prev);

// Intensifier + adjective -> one precise adjective. Gated where the adjective
// has more than one common sense.
export const STRONG_ADJECTIVES: Record<string, Strong> = {
  tired: ['exhausted', 'drained', 'worn out'],
  happy: ['delighted', 'thrilled', 'overjoyed'],
  glad: ['delighted', 'thrilled'],
  sad: ['miserable', 'heartbroken', 'devastated'],
  unhappy: ['miserable', 'wretched'],
  angry: ['furious', 'livid', 'enraged'],
  annoyed: ['exasperated', 'irritated'],
  frustrated: ['exasperated', 'fed up'],
  scared: ['terrified', 'petrified'],
  afraid: ['terrified', 'petrified'],
  frightened: ['terrified', 'petrified'],
  hungry: ['starving', 'ravenous', 'famished'],
  thirsty: ['parched'],
  busy: ['swamped', 'snowed under', 'flat out'],
  important: ['essential', 'vital'],
  difficult: ['grueling', 'punishing', 'brutal'],
  hard: (c) => (c.next === 'to' || nounIn(c.next, 'span') || /^(?:day|week|year|work|job|decision|choice|lesson|time)$/.test(c.next) ? ['grueling', 'punishing', 'tough'] : null),
  easy: ['effortless', 'simple'],
  quiet: ['silent', 'hushed'],
  loud: ['deafening', 'thunderous'],
  beautiful: ['stunning', 'gorgeous'],
  pretty: (c) => (c.next && !/^(?:much|well|sure|good|bad|soon|quickly|close)$/.test(c.next) ? ['gorgeous', 'lovely'] : null),
  ugly: ['hideous'],
  funny: ['hilarious'],
  boring: ['tedious', 'dull', 'mind-numbing'],
  interesting: ['fascinating', 'intriguing', 'compelling'],
  clean: ['spotless', 'immaculate'],
  dirty: ['filthy', 'grimy'],
  messy: ['chaotic', 'cluttered'],
  slow: ['sluggish', 'painfully slow'],
  smart: ['brilliant', 'sharp'],
  clever: ['brilliant', 'ingenious'],
  intelligent: ['brilliant'],
  nervous: ['anxious', 'jittery', 'on edge'],
  excited: ['thrilled', 'eager', 'elated'],
  worried: ['anxious', 'distressed'],
  surprised: ['astonished', 'stunned', 'amazed'],
  shocked: ['stunned', 'aghast'],
  upset: ['distraught', 'devastated'],
  calm: ['serene', 'tranquil'],
  confused: ['baffled', 'bewildered'],
  disappointed: ['crushed', 'dismayed'],
  embarrassed: ['mortified', 'humiliated'],
  stressed: ['frazzled', 'overwhelmed'],
  lonely: ['isolated', 'desolate'],
  bright: ['dazzling', 'brilliant'],
  dark: (c) => (c.next === '' || /^(?:outside|inside|room|night|out|in|here|there)$/.test(c.next) ? ['pitch-black', 'gloomy'] : null),
  hot: (c) => (WEATHER_SUBJECT(c) ? ['scorching', 'sweltering', 'boiling'] : null),
  cold: (c) => (WEATHER_SUBJECT(c) ? ['freezing', 'frigid', 'icy'] : null),
  wet: ['soaked', 'drenched', 'sodden'],
  crowded: ['packed', 'jammed', 'heaving'],
  expensive: ['exorbitant', 'steep', 'pricey'],
  weak: ['feeble', 'frail'],
  big: ['huge', 'enormous', 'massive'],
  large: ['huge', 'enormous', 'vast'],
  small: ['tiny', 'minuscule'],
  old: (c) => (nounIn(c.next, 'person') ? ['elderly', 'aged'] : c.next === '' || nounIn(c.next, 'place') ? ['ancient', 'ancient-looking'] : null),
  good: ['excellent', 'great', 'superb'],
  bad: ['terrible', 'awful', 'dreadful'],
  nice: ['lovely', 'delightful'],
  sure: ['certain', 'positive', 'convinced'],
  long: (c) => (nounIn(c.next, 'span') || nounIn(c.next, 'weather') || c.next === '' ? ['endless', 'lengthy', 'interminable'] : null),
  short: (c) => (nounIn(c.next, 'span') ? ['brief', 'fleeting'] : null),
  painful: ['agonizing', 'excruciating'],
  tasty: ['delicious', 'mouth-watering'],
  cute: ['adorable'],
  obvious: ['glaring', 'blatant'],
  full: (c) => (/^(?:i|i'm|was|felt|feel|am)$/.test(c.prev) && c.next === '' ? ['stuffed'] : null),
  sleepy: ['drowsy', 'half-asleep'],
  thin: ['gaunt', 'skeletal']
};

export const INTENSIFIERS = ['very', 'really', 'so', 'extremely', 'super', 'incredibly', 'awfully', 'terribly'];

/* ----------------------------------------------- verb + adverb -> verb */

interface VerbForms {
  base: string;
  s: string;
  past: string;
  ing: string;
}

const IRREGULAR: Record<string, Omit<VerbForms, 'base'>> = {
  run: { s: 'runs', past: 'ran', ing: 'running' },
  say: { s: 'says', past: 'said', ing: 'saying' },
  speak: { s: 'speaks', past: 'spoke', ing: 'speaking' },
  eat: { s: 'eats', past: 'ate', ing: 'eating' },
  go: { s: 'goes', past: 'went', ing: 'going' },
  hold: { s: 'holds', past: 'held', ing: 'holding' },
  think: { s: 'thinks', past: 'thought', ing: 'thinking' },
  write: { s: 'writes', past: 'wrote', ing: 'writing' },
  drink: { s: 'drinks', past: 'drank', ing: 'drinking' },
  stride: { s: 'strides', past: 'strode', ing: 'striding' },
  creep: { s: 'creeps', past: 'crept', ing: 'creeping' },
  leave: { s: 'leaves', past: 'left', ing: 'leaving' },
  shine: { s: 'shines', past: 'shone', ing: 'shining' },
  // Past tense is spelled like the base, so it is skipped to avoid guessing the tense.
  read: { s: 'reads', past: '', ing: 'reading' }
};

const DOUBLES = new Set(['sob', 'grip', 'skim', 'scan', 'jot', 'stop', 'plod', 'trot', 'nap', 'chat']);

/** Conjugates a verb or a phrasal verb ("wolf down"). */
export function conjugate(verb: string): VerbForms {
  const [head, ...rest] = verb.split(' ');
  const tail = rest.length ? ` ${rest.join(' ')}` : '';
  const irregular = IRREGULAR[head];
  let forms: Omit<VerbForms, 'base'>;
  if (irregular) {
    forms = irregular;
  } else {
    const dbl = DOUBLES.has(head) ? head + head.slice(-1) : head;
    const s = /(?:s|sh|ch|x|z)$/.test(head) ? `${head}es` : /[^aeiou]y$/.test(head) ? `${head.slice(0, -1)}ies` : `${head}s`;
    const past = /e$/.test(head) ? `${head}d` : /[^aeiou]y$/.test(head) ? `${head.slice(0, -1)}ied` : `${dbl}ed`;
    const ing = /[^e]e$/.test(head) ? `${head.slice(0, -1)}ing` : `${dbl}ing`;
    forms = { s, past, ing };
  }
  const add = (f: string) => (f ? f + tail : '');
  return { base: verb, s: add(forms.s), past: add(forms.past), ing: add(forms.ing) };
}

/**
 * [source verbs, adverbs, stronger verbs, particle after the source].
 * With a particle, "looked closely at the map" -> "studied the map".
 */
export const VERB_ADVERB: [string[], string[], string[], string?][] = [
  [['walk'], ['slowly', 'leisurely', 'lazily'], ['stroll', 'amble', 'saunter']],
  [['walk'], ['quickly', 'fast', 'briskly', 'hurriedly'], ['hurry', 'stride', 'march']],
  [['walk'], ['heavily', 'wearily', 'tiredly'], ['trudge', 'plod', 'lumber']],
  [['run'], ['quickly', 'fast'], ['sprint', 'dash', 'race']],
  [['say', 'speak', 'talk'], ['quietly', 'softly'], ['whisper', 'murmur']],
  [['say', 'speak', 'talk'], ['loudly'], ['shout', 'yell', 'call out']],
  [['say', 'speak', 'talk'], ['angrily'], ['snap', 'snarl', 'bark']],
  [['eat'], ['quickly', 'fast', 'hungrily'], ['wolf down', 'devour', 'gulp down']],
  [['eat'], ['slowly'], ['savor', 'nibble', 'pick at']],
  [['drink'], ['quickly', 'fast'], ['gulp', 'down', 'knock back']],
  [['drink'], ['slowly'], ['sip', 'nurse']],
  [['look'], ['closely', 'carefully', 'intently'], ['study', 'examine', 'scrutinize'], 'at'],
  [['look'], ['quickly', 'briefly'], ['glance at', 'peek at'], 'at'],
  [['cry'], ['loudly', 'hard', 'uncontrollably'], ['sob', 'wail', 'weep']],
  [['cry'], ['quietly', 'softly'], ['weep', 'sniffle']],
  [['laugh'], ['loudly', 'hard'], ['roar', 'howl', 'guffaw']],
  [['laugh'], ['quietly', 'softly'], ['chuckle', 'giggle']],
  [['breathe'], ['heavily', 'hard'], ['pant', 'gasp', 'wheeze']],
  [['move'], ['slowly'], ['crawl', 'inch', 'creep']],
  [['hold'], ['tightly', 'firmly'], ['clutch', 'grip', 'clasp']],
  [['knock'], ['loudly', 'hard'], ['pound', 'hammer', 'bang']],
  [['leave'], ['quickly', 'hurriedly'], ['hurry off', 'rush off', 'dash off']],
  [['write'], ['quickly', 'hurriedly'], ['scribble', 'jot down', 'dash off']],
  [['read'], ['quickly'], ['skim', 'scan']],
  [['shine'], ['brightly'], ['blaze', 'glare', 'dazzle']],
  [['close'], ['loudly', 'hard', 'forcefully'], ['slam', 'bang']]
];

/* ------------------------------------------------ wordy/vague phrasing */

export interface Rewrite {
  phrase: string;
  suggestions: string[];
  message: string;
}

const W = 'A shorter, more precise way to say this.';
const R = 'Redundant: the extra word repeats what the other already says.';

export const REWRITES: Rewrite[] = [
  { phrase: 'got better', suggestions: ['improved'], message: W },
  { phrase: 'get better', suggestions: ['improve'], message: W },
  { phrase: 'gets better', suggestions: ['improves'], message: W },
  { phrase: 'getting better', suggestions: ['improving'], message: W },
  { phrase: 'got worse', suggestions: ['worsened', 'deteriorated'], message: W },
  { phrase: 'get worse', suggestions: ['worsen', 'deteriorate'], message: W },
  { phrase: 'getting worse', suggestions: ['worsening', 'deteriorating'], message: W },
  { phrase: 'found out', suggestions: ['discovered', 'learned'], message: W },
  { phrase: 'find out', suggestions: ['discover', 'learn'], message: W },
  { phrase: 'finding out', suggestions: ['discovering', 'learning'], message: W },
  { phrase: 'came up with', suggestions: ['devised', 'thought of', 'dreamed up'], message: W },
  { phrase: 'come up with', suggestions: ['devise', 'think of', 'dream up'], message: W },
  { phrase: 'coming up with', suggestions: ['devising', 'thinking of'], message: W },
  { phrase: 'made a decision', suggestions: ['decided'], message: W },
  { phrase: 'make a decision', suggestions: ['decide'], message: W },
  { phrase: 'making a decision', suggestions: ['deciding'], message: W },
  { phrase: 'came to the conclusion that', suggestions: ['concluded that', 'decided that'], message: W },
  { phrase: 'come to the conclusion that', suggestions: ['conclude that', 'decide that'], message: W },
  { phrase: 'had a conversation with', suggestions: ['talked with', 'spoke with'], message: W },
  { phrase: 'have a conversation with', suggestions: ['talk with', 'speak with'], message: W },
  { phrase: 'took a walk', suggestions: ['walked', 'went for a stroll'], message: W },
  { phrase: 'take a walk', suggestions: ['walk', 'go for a stroll'], message: W },
  { phrase: 'took a nap', suggestions: ['napped', 'dozed'], message: W },
  { phrase: 'take a nap', suggestions: ['nap', 'doze'], message: W },
  { phrase: 'in spite of the fact that', suggestions: ['although', 'even though'], message: W },
  { phrase: 'despite the fact that', suggestions: ['although', 'even though'], message: W },
  { phrase: 'at this point in time', suggestions: ['now', 'at this point'], message: W },
  { phrase: 'at that point in time', suggestions: ['then', 'at that point'], message: W },
  { phrase: 'at the present time', suggestions: ['now', 'currently'], message: W },
  { phrase: 'for the purpose of', suggestions: ['to', 'for'], message: W },
  { phrase: 'in the event that', suggestions: ['if'], message: W },
  { phrase: 'a large number of', suggestions: ['many'], message: W },
  { phrase: 'a small number of', suggestions: ['a few'], message: W },
  { phrase: 'the majority of', suggestions: ['most'], message: W },
  { phrase: 'on a daily basis', suggestions: ['daily', 'every day'], message: W },
  { phrase: 'on a regular basis', suggestions: ['regularly'], message: W },
  { phrase: 'on a weekly basis', suggestions: ['weekly', 'every week'], message: W },
  { phrase: 'each and every', suggestions: ['each', 'every'], message: W },
  { phrase: 'first of all,', suggestions: ['first,'], message: W },
  { phrase: 'has the ability to', suggestions: ['can'], message: W },
  { phrase: 'have the ability to', suggestions: ['can'], message: W },
  { phrase: 'had the ability to', suggestions: ['could'], message: W },
  { phrase: 'in close proximity to', suggestions: ['near', 'close to'], message: W },
  { phrase: 'felt bad about', suggestions: ['felt guilty about'], message: 'Says exactly which kind of bad you mean.' },
  { phrase: 'feel bad about', suggestions: ['feel guilty about'], message: 'Says exactly which kind of bad you mean.' },
  { phrase: 'feeling bad about', suggestions: ['feeling guilty about'], message: 'Says exactly which kind of bad you mean.' },
  { phrase: 'felt bad for', suggestions: ['felt sorry for'], message: 'Says exactly which kind of bad you mean.' },
  { phrase: 'feel bad for', suggestions: ['feel sorry for'], message: 'Says exactly which kind of bad you mean.' },
  { phrase: 'very unique', suggestions: ['unique'], message: 'Unique already means one of a kind.' },
  { phrase: 'the reason is because', suggestions: ['the reason is that', 'because'], message: R },
  { phrase: 'the reason why', suggestions: ['the reason', 'why'], message: R },
  { phrase: 'end result', suggestions: ['result'], message: R },
  { phrase: 'final outcome', suggestions: ['outcome'], message: R },
  { phrase: 'past history', suggestions: ['history'], message: R },
  { phrase: 'past experience', suggestions: ['experience'], message: R },
  { phrase: 'free gift', suggestions: ['gift'], message: R },
  { phrase: 'added bonus', suggestions: ['bonus'], message: R },
  { phrase: 'advance planning', suggestions: ['planning'], message: R },
  { phrase: 'plan ahead', suggestions: ['plan'], message: R },
  { phrase: 'future plans', suggestions: ['plans'], message: R },
  { phrase: 'close proximity', suggestions: ['proximity', 'nearness'], message: R },
  { phrase: 'completely finished', suggestions: ['finished'], message: R },
  { phrase: 'revert back', suggestions: ['revert'], message: R },
  { phrase: 'return back', suggestions: ['return'], message: R },
  { phrase: 'repeat again', suggestions: ['repeat'], message: R },
  { phrase: 'unexpected surprise', suggestions: ['surprise'], message: R },
  { phrase: 'absolutely essential', suggestions: ['essential'], message: R },
  { phrase: 'brief summary', suggestions: ['summary'], message: R },
  { phrase: 'true facts', suggestions: ['facts'], message: R },
  { phrase: 'join together', suggestions: ['join'], message: R },
  { phrase: 'basic fundamentals', suggestions: ['fundamentals', 'basics'], message: R },
  { phrase: 'new innovation', suggestions: ['innovation'], message: R },
  { phrase: 'general consensus', suggestions: ['consensus'], message: R },
  { phrase: 'still remains', suggestions: ['remains'], message: R },
  { phrase: 'over exaggerate', suggestions: ['exaggerate'], message: R },
  { phrase: 'sum total', suggestions: ['total', 'sum'], message: R }
];

/* -------------------------------------- adjective + noun, sense by noun */

/** [adjective, noun group, suggestions] \u2014 suggestions replace the adjective only. */
export const ADJ_BY_NOUN: [string, NounGroup, string[]][] = [
  ['nice', 'weather', ['lovely', 'pleasant', 'glorious']],
  ['nice', 'person', ['kind', 'friendly', 'warm']],
  ['nice', 'friend', ['kind', 'loyal', 'thoughtful']],
  ['nice', 'food', ['delicious', 'tasty']],
  ['nice', 'place', ['lovely', 'charming', 'pleasant']],
  ['good', 'food', ['delicious', 'tasty']],
  ['good', 'media', ['gripping', 'compelling', 'enjoyable']],
  ['good', 'friend', ['close', 'dear', 'loyal']],
  ['good', 'person', ['decent', 'kind', 'generous']],
  ['good', 'weather', ['fine', 'lovely', 'pleasant']],
  ['good', 'talk', ['productive', 'thoughtful', 'worthwhile']],
  ['bad', 'weather', ['miserable', 'foul', 'grim']],
  ['bad', 'ache', ['severe', 'nasty', 'splitting']],
  ['bad', 'mood', ['foul', 'sour', 'black']],
  ['bad', 'trouble', ['serious', 'costly', 'major']],
  ['big', 'trouble', ['serious', 'major']],
  ['big', 'space', ['spacious', 'roomy', 'huge']],
  ['small', 'space', ['cozy', 'cramped', 'compact']],
  ['interesting', 'media', ['fascinating', 'intriguing', 'absorbing']],
  ['interesting', 'talk', ['fascinating', 'thought-provoking', 'engaging']],
  ['amazing', 'food', ['incredible', 'delicious', 'outstanding']],
  ['amazing', 'place', ['spectacular', 'stunning', 'remarkable']],
  ['amazing', 'person', ['remarkable', 'wonderful', 'inspiring']],
  ['amazing', 'weather', ['glorious', 'perfect', 'wonderful']],
  ['amazing', 'media', ['brilliant', 'riveting', 'extraordinary']],
  ['awesome', 'food', ['delicious', 'outstanding']],
  ['awesome', 'weather', ['glorious', 'wonderful']],
  ['awesome', 'media', ['brilliant', 'riveting']],
  ['great', 'food', ['delicious', 'excellent', 'superb']],
  ['great', 'media', ['brilliant', 'compelling', 'superb']],
  ['pretty', 'place', ['lovely', 'picturesque', 'charming']],
  ['long', 'weather', ['exhausting', 'endless', 'draining']]
];

/* ------------------------------------------ safe synonyms for repetition */

// Words whose everyday sense is stable enough to offer synonyms with no
// context. Used when a word repeats too often nearby or across days.
export const SYNONYMS: Record<string, string[]> = {
  beautiful: ['lovely', 'gorgeous', 'stunning'],
  amazing: ['incredible', 'remarkable', 'wonderful'],
  awesome: ['excellent', 'fantastic', 'superb'],
  wonderful: ['delightful', 'marvelous', 'lovely'],
  terrible: ['awful', 'dreadful', 'horrible'],
  horrible: ['awful', 'dreadful', 'ghastly'],
  awful: ['dreadful', 'terrible', 'appalling'],
  happy: ['glad', 'cheerful', 'content'],
  sad: ['down', 'gloomy', 'sorrowful'],
  angry: ['furious', 'irritated', 'cross'],
  tired: ['weary', 'worn out', 'drained'],
  scared: ['afraid', 'frightened', 'uneasy'],
  excited: ['eager', 'thrilled', 'keen'],
  worried: ['anxious', 'uneasy', 'concerned'],
  important: ['significant', 'essential', 'major'],
  difficult: ['hard', 'tough', 'demanding'],
  interesting: ['fascinating', 'intriguing', 'engaging'],
  boring: ['dull', 'tedious', 'flat'],
  nice: ['pleasant', 'lovely'],
  suddenly: ['abruptly', 'all at once', 'without warning'],
  finally: ['at last', 'eventually'],
  quickly: ['swiftly', 'rapidly', 'briskly'],
  slowly: ['gradually', 'unhurriedly'],
  definitely: ['certainly', 'surely', 'without doubt'],
  probably: ['likely', 'most likely'],
  maybe: ['perhaps', 'possibly'],
  obviously: ['clearly', 'plainly'],
  actually: ['in fact', 'really'],
  basically: [''],
  literally: [''],
  honestly: ['frankly', 'truthfully'],
  totally: ['completely', 'entirely'],
  decided: ['chose', 'resolved', 'settled on'],
  realized: ['noticed', 'understood', 'saw'],
  realised: ['noticed', 'understood', 'saw'],
  tried: ['attempted'],
  loved: ['adored', 'relished'],
  started: ['began'],
  starting: ['beginning'],
  begin: ['start'],
  began: ['started']
};

/** Words worth tracking that have no context-free synonym. Message only. */
export const VAGUE_WORDS: Record<string, string> = {
  good: 'Try naming what made it good.',
  bad: 'Try naming what made it bad.',
  thing: 'Name the actual thing.',
  things: 'Name the actual things.',
  stuff: 'Name what the stuff is.',
  very: 'A stronger single word usually beats "very".',
  really: 'A stronger single word usually beats "really".',
  great: 'Try naming what made it great.',
  got: '"Got" is a catch-all. A specific verb (received, became, reached) says more.',
  lot: '"A lot" is vague. A number or a vivid image is stronger.'
};

/** Spoken-style fillers tracked across days. */
export const WEAK_PHRASES: Record<string, { suggestions: string[]; message: string }> = {
  'kind of': { suggestions: ['a bit', 'somewhat', ''], message: 'A hedge that softens what you mean.' },
  'sort of': { suggestions: ['a bit', 'somewhat', ''], message: 'A hedge that softens what you mean.' },
  'a lot of': { suggestions: [], message: '"A lot of" is vague. A number, "many", or "much" is more exact.' },
  'i feel like': { suggestions: [], message: '"I feel like" is a hedge.' },
  'to be honest': { suggestions: [''], message: 'Your journal is already honest; the phrase can go.' },
  'i guess': { suggestions: ['I suppose', 'perhaps'], message: 'A hedge that softens what you mean.' },
  'pretty much': { suggestions: ['nearly', 'almost', 'more or less'], message: 'Spoken filler.' },
  'you know': { suggestions: [''], message: 'Spoken filler.' },
  'i mean': { suggestions: [''], message: 'Spoken filler.' },
  'or something': { suggestions: [''], message: 'Spoken filler that makes the sentence vaguer.' },
  'and stuff': { suggestions: [''], message: 'Spoken filler that makes the sentence vaguer.' },
  'at the end of the day': { suggestions: ['in the end', 'ultimately'], message: 'A worn-out phrase.' }
};
