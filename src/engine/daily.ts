// Play Today: one fixed setup per sport per day, the same for everyone. Your first finish of the
// day is your official score; replays after that are practice.

import type { Kickoff, Venue } from './types';

export type DailySport = 'football' | 'golf';

/** Local calendar date, e.g. 2026-12-13. */
export function todayKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Stable 31-bit hash of a string (FNV-1a). */
export function hashSeed(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0) & 0x7fffffff;
}

export const dailySeed = (sport: DailySport, key = todayKey()) => hashSeed(`${sport}:${key}`);

export interface FootballDaily { venue: Venue; kickoff: Kickoff }

export function footballDaily(key = todayKey()): FootballDaily {
  const s = dailySeed('football', key);
  return { venue: s % 2 ? 'away' : 'home', kickoff: (['day', 'dusk', 'night'] as Kickoff[])[(s >> 3) % 3] };
}

export interface DailyResult {
  /** Headline, e.g. "W 24-17" or "-2 (34)". */
  score: string;
  /** For sorting: higher is better. */
  value: number;
  detail: string;
  at: string;
}

type DailyBook = Record<string, Partial<Record<DailySport, DailyResult>>>;
const KEY = 'sc.daily.v1';

function load(): DailyBook {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as DailyBook;
  } catch {
    return {};
  }
}

export function dailyResult(sport: DailySport, key = todayKey()): DailyResult | null {
  return load()[key]?.[sport] ?? null;
}

/** Records the official result if it's the first of the day. Returns whether it counted. */
export function recordDaily(sport: DailySport, r: Omit<DailyResult, 'at'>, key = todayKey()): boolean {
  const book = load();
  if (book[key]?.[sport]) return false;
  book[key] = { ...(book[key] ?? {}), [sport]: { ...r, at: new Date().toISOString() } };
  try {
    localStorage.setItem(KEY, JSON.stringify(book));
  } catch {
    // Storage blocked.
  }
  return true;
}

export function dailyHistory(): [string, Partial<Record<DailySport, DailyResult>>][] {
  return Object.entries(load()).sort((a, b) => b[0].localeCompare(a[0]));
}
