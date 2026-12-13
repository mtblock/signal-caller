// A round of golf: always nine holes. Tracks the ball, strokes and the per-hole stats.

import { dist, pathAlong, pathProgress, surfaceAt, type Course, type Hole, type P, type Surface } from './course';
import type { GolfDifficulty, ShotResult } from './physics';
import type { Bag } from './clubs';
import type { HoleResult } from './stats';

export const HOLES_PER_ROUND = 9;

export interface GolfRoundState {
  course: Course;
  difficulty: GolfDifficulty;
  bag: Bag;
  daily: boolean;
  hole: number;
  ball: P;
  lie: Surface;
  strokes: number;
  putts: number;
  penalties: number;
  /** Tee shot result on par 4/5s. */
  fairway: boolean | null;
  reachedGreenIn: number | null;
  playedFromGreensideSand: boolean;
  drive: number;
  card: HoleResult[];
  /** -2..2: birdies build it, bogeys cost it. Widens or narrows the impact zone. */
  confidence: number;
  holeDone: boolean;
  over: boolean;
}

export function newRound(course: Course, difficulty: GolfDifficulty, bag: Bag, daily = false): GolfRoundState {
  const h = course.holes[0];
  return {
    course, difficulty, bag, daily, hole: 0, ball: h.tee, lie: 'tee', strokes: 0, putts: 0, penalties: 0,
    fairway: null, reachedGreenIn: null, playedFromGreensideSand: false, drive: 0, card: [], confidence: 0, holeDone: false, over: false,
  };
}

export const currentHole = (r: GolfRoundState): Hole => r.course.holes[r.hole];
export const maxStrokes = (h: Hole) => h.par * 2;

export interface ShotOutcome {
  round: GolfRoundState;
  /** What to say about where it ended up. */
  message: string;
  penalty: boolean;
}

const LIE_WORD: Record<Surface, string> = {
  tee: 'tee box', fairway: 'fairway', rough: 'rough', sand: 'bunker', water: 'water', green: 'green', fringe: 'fringe', trees: 'trees', ob: 'out of bounds',
};
export const lieWord = (s: Surface) => LIE_WORD[s];

/** Apply a struck shot to the round. */
export function applyShot(prev: GolfRoundState, from: P, clubId: string, res: ShotResult): ShotOutcome {
  const r: GolfRoundState = { ...prev };
  const h = currentHole(r);
  r.strokes += 1;
  if (clubId === 'PT') r.putts += 1;
  if (r.lie === 'sand' && dist(from, h.pin) < 40) r.playedFromGreensideSand = true;
  const yds = Math.round(res.total);
  let message = '';
  let penalty = false;

  if (res.outcome === 'ob') {
    r.strokes += 1;
    r.penalties += 1;
    penalty = true;
    message = 'Out of bounds. Stroke and distance: replay from where you hit.';
    // Ball stays where it was.
  } else if (res.outcome === 'water') {
    r.strokes += 1;
    r.penalties += 1;
    penalty = true;
    r.ball = res.drop ?? from;
    r.lie = surfaceAt(h, r.ball) === 'trees' ? 'rough' : surfaceAt(h, r.ball);
    message = 'In the water. One-stroke penalty: drop where it crossed in.';
  } else {
    r.ball = res.rest;
    r.lie = res.outcome === 'holed' ? 'green' : res.surface === 'trees' ? 'rough' : res.surface;
    if (res.outcome === 'holed') message = clubId === 'PT' ? 'In the cup!' : 'It goes in!';
    else if (clubId === 'PT') message = `${fmtDist(dist(r.ball, h.pin), true)} left.`;
    else message = `${yds} yds, ${lieWord(r.lie)}. ${fmtDist(dist(r.ball, h.pin), r.lie === 'green')} to the pin.`;
  }

  // Tee-shot stats.
  if (r.strokes - r.penalties === 1 && h.par > 3) {
    r.fairway = res.outcome === 'ok' && r.lie === 'fairway';
    if (res.outcome === 'ok' && (r.lie === 'fairway' || r.lie === 'rough')) r.drive = res.total;
  }
  if (r.reachedGreenIn === null && (r.lie === 'green' || res.outcome === 'holed')) r.reachedGreenIn = r.strokes;

  if (res.outcome === 'holed' || r.strokes >= maxStrokes(h)) {
    const holed = res.outcome === 'holed';
    if (!holed) message = `Picked up at ${maxStrokes(h)} (double par is the max on a hole).`;
    r.holeDone = true;
    const strokes = holed ? r.strokes : maxStrokes(h);
    r.card = [...r.card, {
      par: h.par, strokes, putts: r.putts, penalties: r.penalties,
      fairway: h.par > 3 ? r.fairway ?? false : null,
      gir: r.reachedGreenIn !== null && r.reachedGreenIn <= h.par - 2,
      sandSave: r.playedFromGreensideSand && holed && strokes <= h.par,
      drive: r.drive, pickedUp: !holed,
    }];
    const d = strokes - h.par;
    r.confidence = Math.max(-2, Math.min(2, r.confidence + (d <= -1 ? 1 : d === 0 ? 0.34 : d === 1 ? -0.5 : -1)));
  }
  return { round: r, message, penalty };
}

export function nextHole(prev: GolfRoundState): GolfRoundState {
  const n = prev.hole + 1;
  if (n >= Math.min(HOLES_PER_ROUND, prev.course.holes.length)) return { ...prev, over: true };
  const h = prev.course.holes[n];
  return {
    ...prev, hole: n, ball: h.tee, lie: 'tee', strokes: 0, putts: 0, penalties: 0,
    fairway: null, reachedGreenIn: null, playedFromGreensideSand: false, drive: 0, holeDone: false,
  };
}

export const toParSoFar = (r: GolfRoundState) => r.card.reduce((s, h) => s + h.strokes - h.par, 0);

/** Distances: feet on the green, yards elsewhere. */
export function fmtDist(yds: number, feet: boolean): string {
  return feet ? `${Math.max(1, Math.round(yds * 3))} ft` : `${Math.round(yds)} yds`;
}

/** A sensible default target: the pin if it's in reach, else a spot down the middle. */
export function autoAim(h: Hole, ball: P, maxReach: number, onGreen: boolean): P {
  if (onGreen || dist(ball, h.pin) <= maxReach * 1.03) return h.pin;
  const at = pathProgress(h.path, ball);
  let total = 0;
  for (let i = 0; i + 1 < h.path.length; i++) total += dist(h.path[i], h.path[i + 1]);
  // Lay up short of the green-side trouble rather than into it.
  const target = Math.min(at + maxReach * 0.97, total - 40);
  return pathAlong(h.path, Math.max(at + 20, target));
}
