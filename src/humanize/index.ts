/**
 * Noteiler natural-voice engine.
 *
 * Two jobs, both offline and dependency-free:
 *  1. Natural voice: flag patterns that make HUMAN writing read as
 *     machine-generated, so detectors don't falsely flag your work.
 *  2. Vocabulary growth: suggest stronger words where context fixes the
 *     meaning, and point out words you lean on day after day.
 *
 * Nothing is rewritten automatically. Every result is an underline with
 * optional one-click suggestions, in the same format as the grammar checker.
 * See README.md in this folder for the research behind each check.
 */
import type { Candidate, Rule, StyleIssue, VoiceSettings } from './types';
import { vocabularyRule } from './rules/vocabulary';
import { fillerRule } from './rules/filler';
import { structureRule } from './rules/structure';
import { fictionRule } from './rules/fiction';
import { rhythmRule } from './rules/rhythm';
import { punctuationRule } from './rules/punctuation';
import { unicodeRule, codePointLabel } from './rules/unicode';
import { wordChoiceRule } from './growth/wordChoice';
import { repetitionRule } from './growth/repetition';
import { habitRule } from './growth/habits';
import type { Habit } from './growth/history';

export type { StyleIssue, VoiceSettings } from './types';
export { recordWriting, findHabits, loadProfile, clearProfile } from './growth/history';
export type { Habit, HabitProfile } from './growth/history';

export const DEFAULT_VOICE_SETTINGS: VoiceSettings = {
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

const RULES: [keyof VoiceSettings, Rule][] = [
  ['invisibleChars', unicodeRule],
  ['aiVocabulary', vocabularyRule],
  ['aiFiller', fillerRule],
  ['aiStructure', structureRule],
  ['aiFiction', fictionRule],
  ['aiPunctuation', punctuationRule],
  ['aiRhythm', rhythmRule],
  ['wordChoice', wordChoiceRule],
  ['habits', repetitionRule]
];

function displayText(raw: string): string {
  const label = codePointLabel(raw);
  if (label) return label;
  const flat = raw.replace(/\s+/g, ' ').trim();
  if (!flat) return raw;
  return flat.length > 48 ? `${flat.slice(0, 45).trimEnd()}\u2026` : flat;
}

/** Keeps the highest-priority candidate wherever two overlap. */
function resolve(text: string, candidates: Candidate[]): StyleIssue[] {
  const ordered = [...candidates].sort((a, b) => b.priority - a.priority || a.start - b.start || b.end - a.end);
  const taken: Candidate[] = [];
  for (const c of ordered) {
    if (c.end <= c.start) continue;
    if (taken.some((t) => c.start < t.end && t.start < c.end)) continue;
    taken.push(c);
  }
  return taken
    .sort((a, b) => a.start - b.start)
    .map((c) => {
      const raw = text.slice(c.start, c.end);
      return {
        id: `${c.start}-${c.end}-voice-${c.rule}`,
        start: c.start,
        end: c.end,
        problemText: displayText(raw),
        message: c.message,
        kind: c.kind,
        suggestions: [...new Set(c.suggestions)].filter((s) => s !== raw).slice(0, 3)
      };
    });
}

/**
 * Runs every enabled check over `text`. Pass `habits` (from findHabits) to
 * include day-by-day habit underlines.
 */
export function analyzeWriting(text: string, settings: Partial<VoiceSettings> = {}, habits?: Map<string, Habit>): StyleIssue[] {
  if (!text || !text.trim()) return [];
  const enabled = { ...DEFAULT_VOICE_SETTINGS, ...settings };
  const candidates: Candidate[] = [];
  for (const [key, rule] of RULES) {
    if (enabled[key]) rule(text, candidates);
  }
  if (enabled.habits && habits && habits.size) habitRule(text, habits, candidates);
  return resolve(text, candidates);
}

/** Combines grammar issues with style issues. Grammar wins where they overlap. */
export function mergeIssues<T extends { start: number; end: number }>(primary: T[], style: StyleIssue[]): (T | StyleIssue)[] {
  const merged: (T | StyleIssue)[] = [...primary];
  for (const s of style) {
    if (!primary.some((p) => s.start < p.end && p.start < s.end)) merged.push(s);
  }
  return merged.sort((a, b) => a.start - b.start);
}
