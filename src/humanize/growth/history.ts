/**
 * Day-by-day writing habits, kept locally.
 *
 * Privacy: no text is stored. For each finished sentence we keep only a
 * 32-bit hash (so it is counted once, on the day it was written) and, per
 * day, counts of a fixed list of tracked words and phrases.
 */
import { hash, matches, normalizeKey, splitSentences, tokenize } from '../text';
import { SYNONYMS, VAGUE_WORDS } from './lexicon';
import { WEAK_RE, weakInContext } from './weak';

const STORAGE_KEY = 'noteiler_voice_history';
const MAX_SEEN = 8000;
const KEEP_DAYS = 60;
const LOOKBACK_DAYS = 14;

export interface HabitProfile {
  v: 1;
  /** day (YYYY-MM-DD) -> tracked key -> count */
  days: Record<string, Record<string, number>>;
  /** sentence hash -> day first seen */
  seen: Record<string, string>;
}

export interface Habit {
  key: string;
  /** Days in the lookback window this key was used. */
  days: number;
  /** Days in the lookback window with any writing. */
  activeDays: number;
}

const TRACKED_WORDS = new Set([...Object.keys(SYNONYMS), ...Object.keys(VAGUE_WORDS)]);

let memoryProfile: HabitProfile | null = null;

function empty(): HabitProfile {
  return { v: 1, days: {}, seen: {} };
}

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function dayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
}

export function loadProfile(): HabitProfile {
  const store = storage();
  if (!store) return memoryProfile ?? (memoryProfile = empty());
  try {
    const parsed = JSON.parse(store.getItem(STORAGE_KEY) || 'null');
    if (parsed && parsed.v === 1 && parsed.days && parsed.seen) return parsed as HabitProfile;
  } catch {}
  return empty();
}

function saveProfile(profile: HabitProfile): void {
  const store = storage();
  if (!store) {
    memoryProfile = profile;
    return;
  }
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {}
}

export function clearProfile(): void {
  memoryProfile = null;
  try {
    storage()?.removeItem(STORAGE_KEY);
  } catch {}
}

/** Counts tracked words and phrases in one sentence. */
function countTracked(sentence: string, into: Record<string, number>): void {
  for (const t of tokenize(sentence)) {
    if (TRACKED_WORDS.has(t.lower)) into[t.lower] = (into[t.lower] || 0) + 1;
  }
  for (const m of matches(sentence, WEAK_RE)) {
    const w = weakInContext(sentence, m.index, m.index + m[0].length);
    if (w) into[w.key] = (into[w.key] || 0) + 1;
  }
}

/**
 * Records the finished sentences of `text` that haven't been seen before.
 * The sentence still being typed (last one, no closing punctuation) is skipped.
 */
export function recordWriting(text: string, today = dayKey()): HabitProfile {
  const profile = loadProfile();
  const sentences = splitSentences(text);
  const endsCleanly = /[.!?\u2026]["'\u201D\u2019)\]]*\s*$/.test(text) || /\n\s*$/.test(text);
  let changed = false;

  sentences.forEach((s, i) => {
    const isLast = i === sentences.length - 1;
    if (!s.closed || (isLast && !endsCleanly) || s.words < 3) return;
    const h = hash(normalizeKey(s.text));
    if (profile.seen[h]) return;
    profile.seen[h] = today;
    const counts = (profile.days[today] ??= {});
    countTracked(s.text, counts);
    changed = true;
  });

  if (!changed) return profile;

  for (const day of Object.keys(profile.days)) {
    if (daysBetween(day, today) > KEEP_DAYS) delete profile.days[day];
  }
  const seenKeys = Object.keys(profile.seen);
  if (seenKeys.length > MAX_SEEN) {
    seenKeys
      .sort((a, b) => profile.seen[a].localeCompare(profile.seen[b]))
      .slice(0, seenKeys.length - MAX_SEEN)
      .forEach((k) => delete profile.seen[k]);
  }
  saveProfile(profile);
  return profile;
}

/**
 * A habit is a tracked word/phrase used on at least 3 of the recent writing
 * days, and on at least 40% of them.
 */
export function findHabits(profile: HabitProfile, today = dayKey()): Map<string, Habit> {
  const recent = Object.keys(profile.days).filter((d) => {
    const age = daysBetween(d, today);
    return age >= 0 && age < LOOKBACK_DAYS;
  });
  const habits = new Map<string, Habit>();
  if (recent.length < 3) return habits;

  const usage = new Map<string, number>();
  for (const day of recent) {
    for (const key of Object.keys(profile.days[day])) usage.set(key, (usage.get(key) || 0) + 1);
  }
  for (const [key, days] of usage) {
    if (days >= 3 && days / recent.length >= 0.4) habits.set(key, { key, days, activeDays: recent.length });
  }
  return habits;
}
