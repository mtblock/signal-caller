// Career QB record, kept across games in the browser's localStorage, per difficulty.

import type { Difficulty, GameState } from './types';
import { passerRating } from './game';

export interface CareerRecord {
  games: number;
  wins: number;
  losses: number;
  ties: number;
  totalPoints: number;
  highPoints: number;
  bestRating: number;
  att: number;
  cmp: number;
  yds: number;
  td: number;
  int: number;
  sacks: number;
  rushYds: number;
  /** QB points of recent games, newest last. */
  history: number[];
}

export type Career = Record<Difficulty, CareerRecord>;

const KEY = 'qbsim.career.v1';
export const DIFFICULTIES: Difficulty[] = ['rookie', 'pro', 'allpro', 'legend'];

const empty = (): CareerRecord => ({
  games: 0, wins: 0, losses: 0, ties: 0, totalPoints: 0, highPoints: 0, bestRating: 0,
  att: 0, cmp: 0, yds: 0, td: 0, int: 0, sacks: 0, rushYds: 0, history: [],
});

export function loadCareer(): Career {
  const base = Object.fromEntries(DIFFICULTIES.map((d) => [d, empty()])) as Career;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return base;
    const saved = JSON.parse(raw) as Partial<Career>;
    for (const d of DIFFICULTIES) if (saved[d]) base[d] = { ...empty(), ...saved[d] };
  } catch {
    // Corrupt or unavailable storage: start fresh.
  }
  return base;
}

function save(c: Career) {
  try {
    localStorage.setItem(KEY, JSON.stringify(c));
  } catch {
    // Storage full or blocked; the record just won't persist.
  }
}

export interface GameRecordResult {
  career: Career;
  newHigh: boolean;
  newBestRating: boolean;
}

/** Adds a finished game to the career. */
export function recordGame(g: GameState): GameRecordResult {
  const career = loadCareer();
  const r = career[g.difficulty];
  const s = g.stats;
  const rating = passerRating(s) ?? 0;
  const newHigh = r.games === 0 || s.points > r.highPoints;
  const newBestRating = s.att >= 10 && rating > r.bestRating;
  r.games += 1;
  if (g.you > g.opp) r.wins += 1;
  else if (g.you < g.opp) r.losses += 1;
  else r.ties += 1;
  r.totalPoints += s.points;
  if (newHigh) r.highPoints = s.points;
  if (newBestRating) r.bestRating = rating;
  r.att += s.att;
  r.cmp += s.cmp;
  r.yds += s.yds;
  r.td += s.td;
  r.int += s.int;
  r.sacks += s.sacks;
  r.rushYds += s.rushYds;
  r.history = [...r.history, s.points].slice(-20);
  save(career);
  return { career, newHigh, newBestRating };
}

export function resetCareer(): Career {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
  return loadCareer();
}

export function careerRating(r: CareerRecord): number | null {
  return passerRating({ ...r, sackYds: 0, rushAtt: 0, rushTd: 0, bestReads: 0, points: 0, rawPoints: 0, plays: 0 });
}
