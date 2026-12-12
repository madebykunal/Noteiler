/**
 * Vocabulary that language models use far more often than people do.
 * Frequency studies of LLM output (e.g. the post-2023 spike of "delve",
 * "tapestry", "testament", "intricate" in published text) and classifier
 * feature reports both point to this list. Each entry has plain replacements.
 */
import type { Candidate } from '../types';
import { AI_KIND, PRIORITY } from '../types';
import { compilePhraseSet, matchCase, matches, normalizeKey, wordBefore } from '../text';

const MESSAGE = 'Language models overuse this. A plainer word reads as more human.';

// phrase -> replacements. Inflected forms are listed explicitly so every
// suggestion is grammatical in place.
const SWAPS: Record<string, string[]> = {
  'delve into': ['dig into', 'look into', 'explore'],
  'delves into': ['digs into', 'looks into', 'explores'],
  'delved into': ['dug into', 'looked into', 'explored'],
  'delving into': ['digging into', 'looking into', 'exploring'],
  delve: ['dig', 'look'],
  delves: ['digs', 'looks'],
  delved: ['dug', 'looked'],
  delving: ['digging', 'looking'],
  'deep dive into': ['close look at', 'study of'],
  'a deep dive': ['a close look', 'a careful study'],
  'a rich tapestry of': ['a mix of', 'a wide range of'],
  'the rich tapestry of': ['the mix of', 'the range of'],
  'tapestry of': ['mix of', 'web of'],
  tapestry: ['mix', 'blend', 'web'],
  'a kaleidoscope of': ['a mix of', 'a riot of'],
  'a symphony of': ['a mix of', 'a chorus of'],
  'a treasure trove of': ['a wealth of', 'a goldmine of'],
  'treasure trove': ['goldmine', 'wealth'],
  'a testament to': ['proof of', 'a sign of', 'evidence of'],
  'stands as a testament to': ['proves', 'shows'],
  'serves as a testament to': ['proves', 'shows'],
  'is a testament to': ['proves', 'shows'],
  testament: ['proof', 'sign'],
  'serves as a reminder': ['reminds us'],
  'a stark reminder': ['a harsh reminder', 'a reminder'],
  'serves as a': ['is a', 'works as a'],
  'serve as a': ['are a', 'work as a'],
  'stands as a': ['is a'],
  'speaks volumes': ['says a lot', 'tells you plenty'],
  'stark contrast': ['sharp contrast'],
  'a delicate balance': ['a balance', 'a fine line'],
  multifaceted: ['complex', 'many-sided'],
  'intricate interplay': ['tangle', 'back-and-forth', 'tension'],
  interplay: ['mix', 'exchange', 'tension'],
  intricacies: ['details', 'ins and outs'],
  intricate: ['complex', 'detailed', 'elaborate'],
  intertwined: ['linked', 'tangled', 'bound up'],
  interwoven: ['linked', 'woven together'],
  'the realm of': ['the world of', 'the field of'],
  'in the realm of': ['in'],
  underscore: ['stress', 'show', 'highlight'],
  underscores: ['stresses', 'shows', 'highlights'],
  underscored: ['stressed', 'showed', 'highlighted'],
  underscoring: ['stressing', 'showing'],
  showcase: ['show', 'display'],
  showcases: ['shows', 'displays'],
  showcased: ['showed', 'displayed'],
  showcasing: ['showing', 'displaying'],
  utilize: ['use'],
  utilizes: ['uses'],
  utilized: ['used'],
  utilizing: ['using'],
  utilization: ['use'],
  seamlessly: ['smoothly', 'easily'],
  seamless: ['smooth', 'easy'],
  meticulously: ['carefully', 'precisely'],
  meticulous: ['careful', 'precise'],
  'navigate the complexities of': ['handle', 'deal with', 'work through'],
  'navigating the complexities of': ['handling', 'dealing with', 'working through'],
  'navigate the intricacies of': ['handle', 'work through'],
  'the complexities of': ['the problems of', 'the details of'],
  'a myriad of': ['many', 'countless'],
  myriad: ['countless', 'many'],
  'a plethora of': ['plenty of', 'lots of', 'many'],
  plethora: ['wealth', 'glut'],
  'ever-evolving': ['changing', 'shifting'],
  'ever-changing': ['changing', 'shifting'],
  'game-changer': ['breakthrough', 'big shift'],
  'game changer': ['breakthrough', 'big shift'],
  'game-changing': ['major', 'radical'],
  transformative: ['major', 'far-reaching'],
  groundbreaking: ['new', 'original', 'pioneering'],
  'cutting-edge': ['new', 'latest', 'advanced'],
  'paradigm shift': ['big change', 'shift'],
  synergy: ['teamwork', 'overlap'],
  synergies: ['overlaps', 'shared gains'],
  holistic: ['whole', 'complete', 'overall'],
  'unlock the potential of': ['make the most of', 'open up'],
  'unlock the power of': ['make use of', 'tap into'],
  'unleash the power of': ['make use of', 'tap into'],
  'harness the power of': ['use', 'tap into'],
  'harnessing the power of': ['using', 'tapping into'],
  'a beacon of': ['a source of', 'a sign of'],
  'beacon of hope': ['source of hope', 'hope'],
  bustling: ['busy', 'crowded', 'lively'],
  nestled: ['tucked', 'set'],
  palpable: ['thick', 'obvious', 'heavy'],
  'embark on': ['start', 'begin', 'set out on'],
  'embarks on': ['starts', 'begins', 'sets out on'],
  'embarked on': ['started', 'began', 'set out on'],
  'embarking on': ['starting', 'beginning', 'setting out on'],
  'embark upon': ['start', 'begin'],
  'journey of self-discovery': ['search for who they are', 'coming of age'],
  commence: ['start', 'begin'],
  commenced: ['started', 'began'],
  'endeavor to': ['try to', 'aim to'],
  'endeavour to': ['try to', 'aim to'],
  facilitate: ['help', 'ease', 'allow'],
  facilitates: ['helps', 'eases', 'allows'],
  'in order to': ['to'],
  'due to the fact that': ['because', 'since'],
  'a wide array of': ['many', 'a range of'],
  'a diverse array of': ['many', 'a range of'],
  'a diverse range of': ['many', 'a range of'],
  'a vast array of': ['many', 'a range of'],
  'deeply rooted': ['rooted', 'deep'],
  'profound impact': ['big effect', 'deep mark'],
  'significant impact': ['big effect', 'real effect'],
  'crucial role': ['key role', 'big part'],
  'pivotal role': ['key role', 'central role'],
  'pivotal moment': ['turning point'],
  pivotal: ['key', 'central', 'decisive'],
  'vital role': ['key role', 'big part'],
  crucial: ['key', 'vital', 'essential'],
  'may potentially': ['may', 'could'],
  'could potentially': ['could'],
  'might potentially': ['might'],
  'can potentially': ['can'],
  'might possibly': ['might'],
  'to elevate': ['to raise', 'to lift', 'to improve'],
  'elevate your': ['raise your', 'improve your'],
  'elevates the': ['lifts the', 'improves the'],
  'boasts a': ['has a', 'offers a'],
  'boasts an': ['has an', 'offers an'],
  'boasting a': ['with a', 'offering a'],
  robust: ['strong', 'solid', 'sturdy'],
  enigmatic: ['mysterious', 'hard to read'],
  'indelible mark': ['lasting mark'],
  invaluable: ['priceless', 'very useful'],
  noteworthy: ['notable', 'worth noting'],
  commendable: ['admirable', 'praiseworthy'],
  insightful: ['sharp', 'perceptive'],
  captivating: ['gripping', 'absorbing'],
  breathtaking: ['stunning', 'spectacular'],
  enchanting: ['charming', 'lovely'],
  ethereal: ['delicate', 'otherworldly'],
  labyrinthine: ['maze-like', 'tangled'],
  unwavering: ['steady', 'firm'],
  steadfast: ['steady', 'loyal'],
  tirelessly: ['nonstop', 'without a break'],
  profoundly: ['deeply'],
  heartfelt: ['sincere', 'warm'],
  poignant: ['moving', 'touching'],
  juxtaposition: ['contrast'],
  quintessential: ['classic', 'typical'],
  paramount: ['most important', 'supreme'],
  elucidate: ['explain', 'clarify'],
  ascertain: ['find out', 'establish'],
  bolster: ['strengthen', 'support'],
  bolsters: ['strengthens', 'supports'],
  spearhead: ['lead'],
  spearheaded: ['led'],
  garner: ['gain', 'earn'],
  garnered: ['gained', 'earned'],
  pinnacle: ['peak', 'height'],
  cornerstone: ['foundation', 'basis'],
  linchpin: ['keystone', 'anchor'],
  hallmark: ['mark', 'sign'],
  vibrant: ['lively', 'bright', 'colorful'],
  comprehensive: ['thorough', 'full', 'complete'],
  streamline: ['simplify'],
  streamlined: ['simplified', 'lean'],
  empower: ['help', 'enable'],
  empowers: ['helps', 'enables'],
  empowering: ['enabling', 'freeing'],
  curated: ['chosen', 'picked'],
  unparalleled: ['unmatched', 'unrivaled'],
  'resonates with': ['strikes a chord with', 'connects with'],
  'resonate with': ['strike a chord with', 'connect with'],
  'resonated with': ['struck a chord with', 'connected with'],
  'newfound sense of': ['new sense of', 'fresh'],
  newfound: ['new', 'fresh']
};

const SWAP_RE = compilePhraseSet(Object.keys(SWAPS));

// Abstract "landscape" only; a real landscape in a novel is fine.
const LANDSCAPE_RE =
  /\b(?:digital|business|political|media|tech|technological|competitive|ever-changing|ever-evolving|evolving|changing|modern|current|cultural|social|economic|educational|corporate|online|marketing)\s+landscape\b/gi;

interface GatedVerb {
  re: RegExp;
  table: Record<string, string[]>;
}

// Verbs that are only AI-flavoured in their abstract sense. The regexes
// exclude the literal sense (foster care, had leverage, embraced her ...).
const GATED: GatedVerb[] = [
  {
    re: /\bfoster(?:s|ed|ing)?\b(?!\s+(?:care|home|homes|parent|parents|child|children|kid|kids|family|families|mother|father|mom|dad|sister|brother|son|daughter|system|dog|cat|pet))/gi,
    table: {
      foster: ['build', 'encourage', 'grow'],
      fosters: ['builds', 'encourages', 'grows'],
      fostered: ['built', 'encouraged', 'grew'],
      fostering: ['building', 'encouraging', 'growing']
    }
  },
  {
    re: /\bleverag(?:e|es|ed|ing)\b(?=\s+(?:the|our|their|this|these|those|its|your|existing|new|data|ai|technology|tools?)\b)/gi,
    table: {
      leverage: ['use', 'draw on'],
      leverages: ['uses', 'draws on'],
      leveraged: ['used', 'drew on'],
      leveraging: ['using', 'drawing on']
    }
  },
  {
    re: /\bembrac(?:e|es|ed|ing)\b(?=\s+(?:change|the\s+(?:future|unknown|chaos|challenge|journey|change|moment)|new|uncertainty|challenges|diversity|innovation|technology|failure|imperfection|vulnerability|this|it\b))/gi,
    table: {
      embrace: ['accept', 'welcome'],
      embraces: ['accepts', 'welcomes'],
      embraced: ['accepted', 'welcomed'],
      embracing: ['accepting', 'welcoming']
    }
  },
  {
    re: /\bnavigat(?:e|es|ed|ing)\b(?=\s+(?:life|challenges|uncertainty|change|the\s+(?:challenges|world|complexities|intricacies|landscape|nuances|ups|demands)|complex|difficult|these|this\s+(?:new|complex|difficult)))/gi,
    table: {
      navigate: ['handle', 'get through', 'cope with'],
      navigates: ['handles', 'gets through', 'copes with'],
      navigated: ['handled', 'got through', 'coped with'],
      navigating: ['handling', 'getting through', 'coping with']
    }
  }
];

export function vocabularyRule(text: string, out: Candidate[]): void {
  for (const m of matches(text, SWAP_RE)) {
    const key = normalizeKey(m[0]);
    const options = SWAPS[key];
    if (!options) continue;
    // The Old/New Testament is not an AI tell.
    if (key === 'testament' && /^(?:old|new)$/.test(wordBefore(text, m.index))) continue;
    out.push({
      start: m.index,
      end: m.index + m[0].length,
      rule: 'swap',
      kind: AI_KIND,
      message: MESSAGE,
      suggestions: options.map((s) => matchCase(m[0], s)),
      priority: PRIORITY.swap
    });
  }

  for (const m of matches(text, LANDSCAPE_RE)) {
    out.push({
      start: m.index,
      end: m.index + m[0].length,
      rule: 'swap',
      kind: AI_KIND,
      message: 'Abstract "landscape" is an AI favourite.',
      suggestions: ['world', 'scene'].map((w) => matchCase(m[0], m[0].replace(/landscape$/i, w))),
      priority: PRIORITY.swap
    });
  }

  for (const { re, table } of GATED) {
    for (const m of matches(text, re)) {
      const options = table[m[0].toLowerCase()];
      if (!options) continue;
      out.push({
        start: m.index,
        end: m.index + m[0].length,
        rule: 'swap',
        kind: AI_KIND,
        message: 'Used in this abstract sense, this verb is a common AI tell.',
        suggestions: options.map((s) => matchCase(m[0], s)),
        priority: PRIORITY.swap
      });
    }
  }
}
