const STORAGE_KEY = 'noteiler_settings';

export const DEFAULT_SETTINGS = {
  grammar: true,
  aiVocabulary: true,
  aiFiller: true,
  aiStructure: true,
  aiRhythm: true,
  aiFiction: true,
  aiPunctuation: true,
  invisibleChars: true,
  wordChoice: true,
  habits: true
};

export const SETTINGS_SECTIONS = [
  {
    title: 'Proofreading',
    items: [{ key: 'grammar', label: 'Spelling & grammar', hint: 'Typos, grammar and punctuation.' }]
  },
  {
    title: 'Natural voice',
    description: 'Flags patterns that make human writing read as AI-generated.',
    items: [
      { key: 'aiVocabulary', label: 'AI-favoured words', hint: 'delve, tapestry, testament, seamless…' },
      { key: 'aiFiller', label: 'Filler & stock transitions', hint: '"It\'s worth noting", "Moreover,", "In conclusion,"' },
      { key: 'aiStructure', label: 'AI sentence patterns', hint: '"It\'s not X, it\'s Y", setup questions, tacked-on -ing clauses' },
      { key: 'aiRhythm', label: 'Rhythm & contractions', hint: 'Even sentence lengths, stacked lists of three, no contractions' },
      { key: 'aiFiction', label: 'Fiction clichés & names', hint: 'Stock lines and names AI fiction reuses' },
      { key: 'aiPunctuation', label: 'Em-dash overuse', hint: 'Only when dashes are far above the human rate' },
      { key: 'invisibleChars', label: 'Invisible characters', hint: 'Zero-width and odd spaces left by copy/paste' }
    ]
  },
  {
    title: 'Vocabulary growth',
    items: [
      { key: 'wordChoice', label: 'Stronger word choices', hint: '"very tired" → "exhausted", "walked slowly" → "strolled"' },
      { key: 'habits', label: 'Repetition & daily habits', hint: 'Words you repeat nearby or lean on day after day' }
    ]
  }
];

export function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved && typeof saved === 'object') return { ...DEFAULT_SETTINGS, ...saved };
  } catch {}
  return { ...DEFAULT_SETTINGS };
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {}
}
