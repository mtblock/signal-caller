// Golf career record, kept in localStorage.

import type { GolfStatKey } from './clubs';
import type { GolfDifficulty } from './physics';

export interface HoleResult {
  par: number;
  strokes: number;
  putts: number;
  penalties: number;
  /** Tee shot finished in the fairway (null on par 3s). */
  fairway: boolean | null;
  /** On the green in par minus two strokes or fewer. */
  gir: boolean;
  /** Played a shot from a greenside bunker and still made par or better. */
  sandSave: boolean;
  /** Longest drive measured on this hole (par 4/5 tee shots in the fairway or rough). */
  drive: number;
  pickedUp: boolean;
}

export interface RoundSummary {
  courseId: string;
  courseName: string;
  difficulty: GolfDifficulty;
  daily: boolean;
  holes: HoleResult[];
  par: number;
  strokes: number;
  toPar: number;
}

export interface GolfCareer extends Record<GolfStatKey, number> {
  holes: number;
  strokes: number;
  toParTotal: number;
  putts: number;
  pars: number;
  fairwaysTried: number;
  penalties: number;
  /** Best round to par, by course. */
  best: Record<string, number>;
  bestToPar: number | null;
  /** Recent rounds to par, newest last. */
  history: number[];
}

const KEY = 'sc.golf.v1';

const empty = (): GolfCareer => ({
  rounds: 0, holes: 0, strokes: 0, toParTotal: 0, putts: 0, pars: 0, birdies: 0, eagles: 0, aces: 0,
  fairwaysHit: 0, fairwaysTried: 0, gir: 0, onePutts: 0, underParRounds: 0, sandSaves: 0, longestDrive: 0, penalties: 0,
  best: {}, bestToPar: null, history: [],
});

let cache: GolfCareer | null = null;

export function loadGolfCareer(): GolfCareer {
  if (cache) return cache;
  let c = empty();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) c = { ...c, ...(JSON.parse(raw) as Partial<GolfCareer>) };
  } catch {
    // Unavailable storage: start fresh.
  }
  cache = c;
  return c;
}

function save(c: GolfCareer) {
  cache = c;
  try {
    localStorage.setItem(KEY, JSON.stringify(c));
  } catch {
    // Storage blocked.
  }
}

export function resetGolfCareer(): GolfCareer {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
  cache = null;
  return loadGolfCareer();
}

export function summarize(r: Omit<RoundSummary, 'par' | 'strokes' | 'toPar'>): RoundSummary {
  const par = r.holes.reduce((s, h) => s + h.par, 0);
  const strokes = r.holes.reduce((s, h) => s + h.strokes, 0);
  return { ...r, par, strokes, toPar: strokes - par };
}

export interface GolfRecordResult {
  career: GolfCareer;
  newBest: boolean;
}

export function recordRound(r: RoundSummary): GolfRecordResult {
  const c = structuredClone(loadGolfCareer());
  c.rounds += 1;
  c.strokes += r.strokes;
  c.toParTotal += r.toPar;
  for (const h of r.holes) {
    c.holes += 1;
    c.putts += h.putts;
    c.penalties += h.penalties;
    const d = h.strokes - h.par;
    if (h.strokes === 1) c.aces += 1;
    if (d <= -2) c.eagles += 1;
    else if (d === -1) c.birdies += 1;
    else if (d === 0) c.pars += 1;
    if (h.fairway !== null) {
      c.fairwaysTried += 1;
      if (h.fairway) c.fairwaysHit += 1;
    }
    if (h.gir) c.gir += 1;
    if (h.putts === 1) c.onePutts += 1;
    if (h.sandSave) c.sandSaves += 1;
    c.longestDrive = Math.max(c.longestDrive, Math.round(h.drive));
  }
  if (r.toPar < 0) c.underParRounds += 1;
  const prev = c.best[r.courseId];
  const newBest = prev === undefined || r.toPar < prev;
  if (!r.daily && newBest) c.best[r.courseId] = r.toPar;
  if (c.bestToPar === null || r.toPar < c.bestToPar) c.bestToPar = r.toPar;
  c.history = [...c.history, r.toPar].slice(-20);
  save(c);
  return { career: c, newBest: !r.daily && newBest };
}

export const fmtToPar = (n: number) => (n === 0 ? 'E' : n > 0 ? `+${n}` : `${n}`);

export function scoreName(strokes: number, par: number): string {
  if (strokes === 1) return 'Hole in one!';
  const d = strokes - par;
  return d <= -3 ? 'Albatross!' : d === -2 ? 'Eagle!' : d === -1 ? 'Birdie' : d === 0 ? 'Par' : d === 1 ? 'Bogey' : d === 2 ? 'Double bogey' : d === 3 ? 'Triple bogey' : `+${d}`;
}
