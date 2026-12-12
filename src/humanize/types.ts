/** An issue in the editor's underline format (same shape as Harper issues). */
export interface StyleIssue {
  id: string;
  start: number;
  end: number;
  problemText: string;
  message: string;
  kind: string;
  suggestions: string[];
}

/** Internal match produced by a rule, before overlap resolution. */
export interface Candidate {
  start: number;
  end: number;
  rule: string;
  kind: string;
  message: string;
  suggestions: string[];
  /** Higher wins when two candidates overlap. */
  priority: number;
}

export type Rule = (text: string, out: Candidate[]) => void;

/** Toggles, all on by default. Mirrors the settings modal. */
export interface VoiceSettings {
  aiVocabulary: boolean;
  aiFiller: boolean;
  aiStructure: boolean;
  aiRhythm: boolean;
  aiFiction: boolean;
  aiPunctuation: boolean;
  invisibleChars: boolean;
  wordChoice: boolean;
  habits: boolean;
}

export const AI_KIND = 'AI-Like';
export const VOCAB_KIND = 'Word choice';
export const REPEAT_KIND = 'Repetition';
export const HABIT_KIND = 'Habit';

/** Priority bands used by the overlap resolver. */
export const PRIORITY = {
  invisible: 100,
  swap: 80,
  wordChoice: 80,
  habit: 75,
  dash: 70,
  repetition: 70,
  participle: 60,
  contraction: 55,
  flag: 40,
  triad: 20,
  rhythm: 10
} as const;
