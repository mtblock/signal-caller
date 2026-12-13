// Golf shot physics: the swing (power and tempo) becomes a ball flight, a bounce and roll, and on the
// green a putt rolling over the slope. Everything takes a seeded RNG so a shot can be replayed.

import { randn, type Rng } from '../engine/vec';
import { dist, surfaceAt, type Hole, type P, type Surface } from './course';
import { clubById, type ClubDef, type Gear } from './clubs';

export type GolfDifficulty = 'rookie' | 'pro' | 'tour';

export const GOLF_DIFFS: { id: GolfDifficulty; name: string; blurb: string }[] = [
  { id: 'rookie', name: 'Rookie', blurb: 'A forgiving tempo window. Plays-like distances account for wind, and you see the full putting line.' },
  { id: 'pro', name: 'Pro', blurb: 'A tighter tempo window. A power target, but you read the wind yourself, and only the start of the putting line shows.' },
  { id: 'tour', name: 'Tour', blurb: 'A narrow tempo window, faster and more sloped greens, and no aids beyond the slope arrows.' },
];

/**
 * Tempo: once you stop pulling, the club swings down from the top and reaches the ball after
 * `down` seconds. Release within `half` seconds of that (the impact zone) for a clean strike.
 */
export const TEMPO = {
  rookie: { down: 0.62, half: 0.085, tol: 0.2, scatter: 0.6, greenSlope: 1, power: 'wind' },
  pro: { down: 0.56, half: 0.06, tol: 0.14, scatter: 1.0, greenSlope: 1, power: 'raw' },
  tour: { down: 0.5, half: 0.042, tol: 0.1, scatter: 1.4, greenSlope: 1.3, power: 'none' },
} as const;

/** How the lie changes the impact zone: clean lies are easier to strike. */
export const LIE_ZONE: Record<Surface, number> = {
  tee: 1.15, fairway: 1, fringe: 1, green: 1.1, rough: 0.8, sand: 0.7, trees: 0.6, water: 1, ob: 1,
};

/** Confidence from recent holes (-2..2) widens or narrows the zone by up to 16%. */
export const confidenceZone = (c: number) => 1 + 0.08 * Math.max(-2, Math.min(2, c));

/** The release window (seconds after the top) for this difficulty, gear, lie and confidence. */
export function tempoWindow(diff: GolfDifficulty, gear: Gear, lie: Surface = 'fairway', confidence = 0) {
  const T = TEMPO[diff];
  const half = T.half * gear.forgive * LIE_ZONE[lie] * confidenceZone(confidence);
  return { lo: T.down - half, hi: T.down + half, tol: T.tol * gear.forgive, down: T.down };
}

/** Error at the edge of the window: inside it you're close, but only the middle is pure. */
const IN_WINDOW = 0.2;

/**
 * Signed timing error from release delay: negative = rushed (pulls left), positive = late (pushes
 * right). Inside the window it grows from 0 at the center to ±IN_WINDOW at the edges; outside it
 * keeps growing by the tolerance.
 */
export function timingError(hold: number, w: { lo: number; hi: number; tol: number }): number {
  const c = (w.lo + w.hi) / 2, half = (w.hi - w.lo) / 2;
  if (hold < w.lo) return -(IN_WINDOW + (w.lo - hold) / w.tol);
  if (hold > w.hi) return IN_WINDOW + (hold - w.hi) / w.tol;
  return ((hold - c) / half) * IN_WINDOW;
}

export function timingWord(e: number): string {
  const a = Math.abs(e);
  if (a < 0.06) return 'Pure';
  if (a <= IN_WINDOW) return e < 0 ? 'Good, a touch quick' : 'Good, a touch late';
  if (a < 0.7) return e < 0 ? 'Quick: pulled' : 'Late: pushed';
  return e < 0 ? 'Rushed: hooked it' : 'Way late: sliced it';
}

// ── lies ─────────────────────────────────────────────────────────────────────

export interface LieEffect { dist: number; err: number; roll: number; note: string }

export function lieEffect(lie: Surface, club: ClubDef, gear: Gear): LieEffect {
  const wedge = club.cat === 'wedges';
  switch (lie) {
    case 'tee': return { dist: 1, err: 1, roll: 1, note: 'On the tee' };
    case 'fairway':
    case 'fringe':
      return club.id === 'D' ? { dist: 0.88, err: 1.6, roll: 1, note: 'Driver off the deck: risky' } : { dist: 1, err: 1, roll: 1, note: lie === 'fringe' ? 'Fringe' : 'Fairway' };
    case 'rough': {
      const k = gear.rough ?? 1;
      return { dist: 1 - 0.13 * k, err: 1 + 0.3 * k, roll: 1.2, note: 'Rough: shorter and less control' };
    }
    case 'trees': return { dist: 0.5, err: 1.5, roll: 1, note: 'Blocked by trees: punch out' };
    case 'sand': {
      const k = gear.sand ?? 1;
      return wedge ? { dist: 1 - 0.18 * k, err: 1 + 0.3 * k, roll: 0.6, note: 'Bunker' } : { dist: 1 - 0.4 * k, err: 1 + 0.7 * k, roll: 0.6, note: 'Bunker: use a wedge' };
    }
    default: return { dist: 1, err: 1, roll: 1, note: '' };
  }
}

// ── shots ────────────────────────────────────────────────────────────────────

export interface FlightPoint { x: number; y: number; h: number }

/** One point of the shot's animation: ground position, height (negative = in the cup or water) and time. */
export interface Sample { x: number; y: number; h: number; t: number }
export type ShotEventKind = 'bounce' | 'splash' | 'sand' | 'tree' | 'cup' | 'lip';
export interface ShotEvent { t: number; kind: ShotEventKind; at: P; h?: number }

/** The shot as it plays out: flight, bounces, roll, and what happens at the end. */
interface Timeline { path: Sample[]; events: ShotEvent[] }
const tEnd = (tl: Timeline) => (tl.path.length ? tl.path[tl.path.length - 1].t : 0);

/** A hop from a to b, peaking at height h. */
function hop(tl: Timeline, a: P, b: P, h: number, dur: number) {
  const t0 = tEnd(tl), n = 10;
  for (let i = 1; i <= n; i++) {
    const k = i / n;
    tl.path.push({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, h: 4 * h * k * (1 - k), t: t0 + dur * k });
  }
}

/** Hold still for a moment (so you can see where it ended up). */
function pause(tl: Timeline, s: number) {
  const l = tl.path[tl.path.length - 1];
  tl.path.push({ ...l, t: l.t + s });
}

/** Drop into the cup, with a little rattle. */
function sink(tl: Timeline, pin: P) {
  const t0 = tEnd(tl);
  tl.path.push({ x: pin.x, y: pin.y, h: 0, t: t0 + 0.04 });
  tl.events.push({ t: t0 + 0.04, kind: 'cup', at: pin });
  for (let i = 1; i <= 8; i++) {
    const k = i / 8;
    tl.path.push({ x: pin.x + Math.sin(k * 14) * 0.025 * (1 - k), y: pin.y, h: -0.3 * k * k, t: t0 + 0.04 + 0.28 * k });
  }
  pause(tl, 0.7);
}

function splash(tl: Timeline, at: P) {
  const t0 = tEnd(tl);
  tl.events.push({ t: t0, kind: 'splash', at });
  tl.path.push({ ...at, h: -0.5, t: t0 + 0.25 });
  pause(tl, 0.6);
}

/** Append a putting roll (its own times start at 0). */
function appendRoll(tl: Timeline, pr: PuttRoll, hole: Hole) {
  const t0 = tEnd(tl);
  for (let j = 1; j < pr.path.length; j++) tl.path.push({ ...pr.path[j], h: 0, t: t0 + pr.times[j] });
  for (const l of pr.lips) tl.events.push({ t: t0 + l.t, kind: 'lip', at: l.at });
  if (pr.holed) sink(tl, hole.pin);
  else if (pr.outcome === 'water') splash(tl, pr.rest);
}

/** How lively the ground is when the ball lands on it. */
const BOUNCE: Record<Surface, number> = { tee: 1, fairway: 1, fringe: 0.75, green: 0.5, rough: 0.3, trees: 0.3, sand: 0, water: 0, ob: 0.8 };

export interface ShotResult {
  /** Airborne samples (ground position + height), then rolling samples (h = 0). */
  flight: FlightPoint[];
  roll: P[];
  /** The whole shot, timed, for the animation (seconds from impact). */
  path: Sample[];
  events: ShotEvent[];
  /** When the ball first comes down (the trail stops there). */
  airEnd: number;
  rest: P;
  outcome: 'ok' | 'water' | 'ob' | 'holed';
  surface: Surface;
  carry: number;
  total: number;
  timing: number;
  /** Where to drop after water (and the stroke penalty applies). */
  drop?: P;
}

export interface ShotInput {
  hole: Hole;
  from: P;
  lie: Surface;
  aim: P;
  club: ClubDef;
  gear: Gear;
  /** 0..1.12 (over 1 is an overswing). */
  power: number;
  /** Normalized timing error from timingError(). */
  timing: number;
  diff: GolfDifficulty;
}

/** Wind effect along and across the shot line, in yards, for a given carry. */
export function windEffect(hole: Hole, aimAngle: number, carry: number, flight: number) {
  // Rotate the wind into the shot's frame: forward f = (sin a, cos a), right r = (cos a, -sin a).
  const f = { x: Math.sin(aimAngle), y: Math.cos(aimAngle) };
  const r = { x: Math.cos(aimAngle), y: -Math.sin(aimAngle) };
  const along = hole.wind.x * f.x + hole.wind.y * f.y;
  const across = hole.wind.x * r.x + hole.wind.y * r.y;
  return {
    along: along * carry * (along > 0 ? 0.0045 : 0.0085) * flight,
    across: across * carry * 0.007 * flight,
  };
}

export const angleTo = (from: P, to: P) => Math.atan2(to.x - from.x, to.y - from.y);

export function carryFor(club: ClubDef, gear: Gear, power: number, lie: LieEffect) {
  const p = power <= 1 ? power : 1 + (power - 1) * 0.6;
  return club.carry * gear.dist * lie.dist * p;
}

export function hitShot(s: ShotInput, rng: Rng): ShotResult {
  const { hole, from, club, gear, power, timing, diff } = s;
  if (club.id === 'PT') return putt(s, rng);
  const lie = lieEffect(s.lie, club, gear);
  const T = TEMPO[diff];
  const a = angleTo(from, s.aim);
  const f = { x: Math.sin(a), y: Math.cos(a) };
  const r = { x: Math.cos(a), y: -Math.sin(a) };

  const loss = Math.min(0.35, Math.abs(timing) * 0.16);
  const carry = carryFor(club, gear, power, lie) * (1 - loss);
  const over = Math.max(0, power - 1);
  const scatterDeg = (T.scatter / gear.forgive) * lie.err * (1 + over * 10) * randn(rng);
  const errDeg = Math.max(-28, Math.min(28, timing * 8 * lie.err + scatterDeg));
  const w = windEffect(hole, a, carry, gear.flight * (club.apex / 30));
  const fwd = carry + w.along;
  const lat = Math.tan((errDeg * Math.PI) / 180) * carry + w.across;
  const apex = club.apex * Math.min(1, 0.45 + power * 0.55) * (s.lie === 'trees' ? 0.3 : 1);

  // Flight: starts on the aim line and curves out (the miss is mostly curve). The hang time is
  // compressed for the game; gravity is scaled to match so the bounces look like the same ball.
  const flight: FlightPoint[] = [];
  const N = 48;
  const flightDur = 0.7 + Math.max(0, fwd) / 170;
  const g = (8 * Math.max(1, apex)) / (flightDur * flightDur);
  const tl: Timeline = { path: [], events: [] };
  let land: P = from;
  let stopped: P | null = null;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const latT = lat * (0.35 * t + 0.65 * t * t);
    const p = { x: from.x + f.x * fwd * t + r.x * latT, y: from.y + f.y * fwd * t + r.y * latT };
    const h = 4 * apex * t * (1 - t);
    flight.push({ ...p, h });
    tl.path.push({ ...p, h, t: t * flightDur });
    land = p;
    // Low through the trees: the ball gets knocked down.
    if (t > 0.08 && h < 12 && hole.trees.some((tr) => dist(p, tr.p) < tr.r * 0.8)) {
      stopped = p;
      break;
    }
  }
  const airEnd = tEnd(tl);

  const finish = (rest: P, roll: P[], outcome: ShotResult['outcome'], surface: Surface, drop?: P): ShotResult => {
    if (outcome === 'ok' && tl.path.length) pause(tl, 0.35);
    return { flight, roll, path: tl.path, events: tl.events, airEnd, rest, outcome, surface, carry: dist(from, land), total: dist(from, rest), timing, drop };
  };

  if (stopped) {
    // Clattered by the branches: it drops out of the tree, short of where it was.
    const top = flight[flight.length - 1].h;
    const back = { x: stopped.x - f.x * 3, y: stopped.y - f.y * 3 };
    tl.events.push({ t: airEnd, kind: 'tree', at: stopped, h: top });
    const fall = Math.max(0.3, Math.sqrt((2 * top) / Math.max(g, 9)));
    const t0 = airEnd;
    for (let i = 1; i <= 10; i++) {
      const k = i / 10;
      tl.path.push({ x: stopped.x + (back.x - stopped.x) * k, y: stopped.y + (back.y - stopped.y) * k, h: top * (1 - k * k), t: t0 + fall * k });
    }
    const hopTo = { x: back.x - f.x * 0.4, y: back.y - f.y * 0.4 };
    hop(tl, back, hopTo, 0.25, 0.25);
    const surf = surfaceAt(hole, hopTo);
    return finish(hopTo, [], 'ok', surf === 'trees' ? 'rough' : surf);
  }

  const tail = flight[flight.length - 1], prev = flight[flight.length - 3] ?? flight[0];
  const dir = norm({ x: tail.x - prev.x, y: tail.y - prev.y });
  const landSurf = surfaceAt(hole, land);
  if (landSurf !== 'water' && landSurf !== 'sand') tl.events.push({ t: airEnd, kind: 'bounce', at: land });
  if (landSurf === 'water') {
    splash(tl, land);
    return finish(land, [], 'water', 'water', dropFrom(hole, from, land));
  }
  if (landSurf === 'ob') {
    const q = { x: land.x + dir.x * 4, y: land.y + dir.y * 4 };
    hop(tl, land, q, Math.min(1.5, apex * 0.05), 0.4);
    return finish(land, [], 'ob', 'ob');
  }
  if (landSurf === 'sand') {
    // Plugs, with a spray of sand.
    tl.events.push({ t: airEnd, kind: 'sand', at: land });
    tl.path.push({ ...land, h: -0.04, t: airEnd + 0.12 });
    return finish(land, [], 'ok', 'sand');
  }
  if (landSurf === 'green' && dist(land, hole.pin) < CUP_R * 1.3) {
    sink(tl, hole.pin);
    return finish(hole.pin, [], 'holed', 'green');
  }

  // Bounce and roll on in the direction of travel. The ground covered (bounces + roll) is the
  // shot's rollout; the bounces take a share of it, getting lower and shorter each time.
  const surfRoll = landSurf === 'rough' || landSurf === 'trees' ? 0.3 : landSurf === 'green' ? 0.45 : landSurf === 'fringe' ? 0.7 : 1;
  let remaining = (club.roll * Math.min(power, 1.05) * surfRoll * lie.roll) / gear.spin;
  let spinBack = 0;
  if (landSurf === 'green') {
    const r2 = remaining - (gear.spin - 1) * 1.2;
    // A spinny wedge checks up and backs up a touch.
    if (r2 < 0 && club.cat === 'wedges') spinBack = Math.min(3, -r2 * 1.5);
    remaining = Math.max(0, r2);
  }
  const roll: P[] = [land];
  let p = land, surf: Surface = landSurf;
  let ht = Math.min(3, Math.max(0.12, apex * 0.07 * BOUNCE[landSurf]));
  let len = Math.min(remaining * 0.5, 2 + remaining * 0.3);
  while (ht > 0.06 && len > 0.25 && remaining > 0.3) {
    len = Math.min(len, remaining);
    const q = { x: p.x + dir.x * len, y: p.y + dir.y * len };
    hop(tl, p, q, ht, 2 * Math.sqrt((2 * ht) / g));
    roll.push(q);
    remaining -= len;
    const s = surfaceAt(hole, q);
    if (s === 'water') {
      splash(tl, q);
      return finish(q, roll, 'water', 'water', dropFrom(hole, land, q));
    }
    if (s === 'ob') return finish(q, roll, 'ob', 'ob');
    if (s === 'sand') {
      tl.events.push({ t: tEnd(tl), kind: 'sand', at: q });
      return finish(q, roll, 'ok', 'sand');
    }
    if (s === 'green' && dist(q, hole.pin) < CUP_R * 1.3) {
      sink(tl, hole.pin);
      return finish(hole.pin, roll, 'holed', 'green');
    }
    tl.events.push({ t: tEnd(tl), kind: 'bounce', at: q });
    if ((s === 'rough' || s === 'trees') && surf !== 'rough' && surf !== 'trees') remaining *= 0.45;
    ht *= 0.35 * (BOUNCE[s] / Math.max(0.3, BOUNCE[surf]));
    len *= 0.45;
    p = q;
    surf = s;
  }
  return rollOut(hole, land, p, dir, remaining, surf === 'rough' || surf === 'trees', spinBack, roll, tl, finish, diff);
}

function norm(v: P): P {
  const m = Math.hypot(v.x, v.y) || 1;
  return { x: v.x / m, y: v.y / m };
}

/** Rolling deceleration off the green (yd/s², sped up for the game). */
const GROUND_DECEL = 6;

/** Roll along the ground; once on the green, the putting physics take over. */
function rollOut(
  hole: Hole, land: P, start: P, dir: P, remaining: number, startRough: boolean, spinBack: number, roll: P[], tl: Timeline,
  finish: (rest: P, roll: P[], outcome: ShotResult['outcome'], surface: Surface, drop?: P) => ShotResult, diff: GolfDifficulty,
): ShotResult {
  let p = start;
  let left = remaining;
  let inRough = startRough;
  let t = tEnd(tl);
  while (left > 0.2) {
    const step = Math.min(0.75, left);
    const q = { x: p.x + dir.x * step, y: p.y + dir.y * step };
    const s = surfaceAt(hole, q);
    if (s === 'green') {
      // Hand off to the putting model with the speed this roll still carries.
      const v = Math.sqrt(2 * GREEN_MU * left * 0.9);
      const pr = rollPutt(hole, q, dir, v, diff);
      appendRoll(tl, pr, hole);
      return finish(pr.rest, [...roll, ...pr.path], pr.holed ? 'holed' : pr.outcome, pr.holed ? 'green' : surfaceAt(hole, pr.rest));
    }
    t += step / (Math.sqrt(2 * GROUND_DECEL * left) + 0.3);
    tl.path.push({ ...q, h: 0, t });
    roll.push(q);
    if (s === 'water') {
      splash(tl, q);
      return finish(q, roll, 'water', 'water', dropFrom(hole, land, q));
    }
    if (s === 'ob') return finish(q, roll, 'ob', 'ob');
    if (s === 'sand') {
      tl.events.push({ t, kind: 'sand', at: q });
      return finish(q, roll, 'ok', 'sand');
    }
    if ((s === 'rough' || s === 'trees') && !inRough) {
      inRough = true;
      left *= 0.45;
    }
    p = q;
    left -= step;
  }
  if (spinBack > 0.3 && surfaceAt(hole, p) === 'green') {
    const pr = rollPutt(hole, p, { x: -dir.x, y: -dir.y }, Math.sqrt(2 * GREEN_MU * spinBack), diff);
    appendRoll(tl, pr, hole);
    return finish(pr.rest, [...roll, ...pr.path], pr.holed ? 'holed' : pr.outcome, pr.holed ? 'green' : surfaceAt(hole, pr.rest));
  }
  return finish(p, roll, 'ok', surfaceAt(hole, p) === 'trees' ? 'rough' : surfaceAt(hole, p));
}

/** Water: drop where the ball crossed in, back on dry land, no nearer the hole. */
function dropFrom(hole: Hole, from: P, inWater: P): P {
  const d = dist(from, inWater);
  for (let k = 1; k <= 60; k++) {
    const t = Math.max(0, 1 - (k * 2) / Math.max(d, 1));
    const p = { x: from.x + (inWater.x - from.x) * t, y: from.y + (inWater.y - from.y) * t };
    const s = surfaceAt(hole, p);
    if (s !== 'water' && s !== 'ob' && s !== 'sand') return p;
    if (t === 0) break;
  }
  return from;
}

// ── putting ──────────────────────────────────────────────────────────────────

/** Rolling friction on the green (yd/s²). */
export const GREEN_MU = 1.45;
/** A touch bigger than a real cup (forgiving for a game). */
export const CUP_R = 0.09;
const CAPTURE_SPEED = 2.1;

/** How far (on flat green) a putt goes at full power: grows with the distance you face. */
export function putterRange(d: number): number {
  return d <= 4 ? 8 : d <= 9 ? 16 : d <= 18 ? 30 : d <= 35 ? 50 : 75;
}

export interface PuttRoll {
  path: P[];
  /** Seconds from the start of the roll, one per path point. */
  times: number[];
  lips: { t: number; at: P }[];
  rest: P;
  holed: boolean;
  outcome: ShotResult['outcome'];
}

export function rollPutt(hole: Hole, from: P, dir0: P, v0: number, diff: GolfDifficulty): PuttRoll {
  const k = TEMPO[diff].greenSlope;
  const dt = 1 / 60;
  let p = { ...from };
  let v = { x: dir0.x * v0, y: dir0.y * v0 };
  const path: P[] = [p];
  const times: number[] = [0];
  const lips: PuttRoll['lips'] = [];
  let t = 0;
  const end = (holed: boolean, outcome: ShotResult['outcome']): PuttRoll => {
    const rest = holed ? hole.pin : p;
    const last = path[path.length - 1];
    if (last.x !== rest.x || last.y !== rest.y) {
      path.push(rest);
      times.push(t);
    }
    return { path, times, lips, rest, holed, outcome };
  };
  for (let i = 0; i < 60 * 25; i++) {
    const s = surfaceAt(hole, p);
    if (s === 'water') return end(false, 'water');
    if (s === 'ob') return end(false, 'ob');
    if (s === 'sand') return end(false, 'ok');
    const sp = Math.hypot(v.x, v.y);
    const onGreen = s === 'green';
    const mu = GREEN_MU * (onGreen ? 1 : s === 'fringe' ? 2.5 : 6);
    const slope = onGreen ? { x: hole.slope.x * k, y: hole.slope.y * k } : { x: 0, y: 0 };
    // At rest unless the slope is steep enough to keep it moving (it isn't, on these greens).
    if (sp < 0.04) return end(false, 'ok');
    const ax = -(v.x / sp) * mu + slope.x;
    const ay = -(v.y / sp) * mu + slope.y;
    const nv = { x: v.x + ax * dt, y: v.y + ay * dt };
    // Friction can't reverse the ball: if it would, it stops.
    if (nv.x * v.x + nv.y * v.y < 0 && Math.hypot(slope.x, slope.y) < mu) return end(false, 'ok');
    v = nv;
    const np = { x: p.x + v.x * dt, y: p.y + v.y * dt };
    t += dt;
    // The cup: closest approach on this step.
    const d = segDist(hole.pin, p, np);
    if (d < CUP_R) {
      if (sp < CAPTURE_SPEED) {
        p = np;
        return end(true, 'holed');
      }
      // Lip out: the cup grabs and spits it sideways.
      const side = (np.x - hole.pin.x) * v.y - (np.y - hole.pin.y) * v.x > 0 ? 1 : -1;
      const ang = 0.35 * side;
      v = { x: (v.x * Math.cos(ang) - v.y * Math.sin(ang)) * 0.6, y: (v.x * Math.sin(ang) + v.y * Math.cos(ang)) * 0.6 };
      if (!lips.length || t - lips[lips.length - 1].t > 0.2) lips.push({ t, at: { ...hole.pin } });
    }
    p = np;
    if (i % 3 === 0) {
      path.push(p);
      times.push(t);
    }
  }
  return end(false, 'ok');
}

function segDist(c: P, a: P, b: P): number {
  const abx = b.x - a.x, aby = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((c.x - a.x) * abx + (c.y - a.y) * aby) / (abx * abx + aby * aby || 1)));
  return Math.hypot(c.x - (a.x + abx * t), c.y - (a.y + aby * t));
}

/** Putter speed for a power setting. */
export const puttSpeed = (power: number, range: number) => Math.sqrt(2 * GREEN_MU * Math.max(0, power) * range);

function putt(s: ShotInput, rng: Rng): ShotResult {
  const { hole, from, gear, power, timing, diff } = s;
  const range = putterRange(dist(from, hole.pin));
  const a = angleTo(from, s.aim);
  const errDeg = timing * 3.2 + (TEMPO[diff].scatter * 0.35 * randn(rng)) / gear.forgive;
  const ang = a + (errDeg * Math.PI) / 180;
  const loss = Math.min(0.2, Math.abs(timing) * 0.07);
  const v0 = puttSpeed(Math.min(power, 1.12) * (1 - loss), range);
  const r = rollPutt(hole, from, { x: Math.sin(ang), y: Math.cos(ang) }, v0, diff);
  const tl: Timeline = { path: [{ ...from, h: 0, t: 0 }], events: [] };
  appendRoll(tl, r, hole);
  if (!r.holed && r.outcome === 'ok') pause(tl, 0.35);
  return {
    flight: [], roll: r.path, path: tl.path, events: tl.events, airEnd: 0, rest: r.rest, outcome: r.outcome, surface: r.holed ? 'green' : surfaceAt(hole, r.rest),
    carry: 0, total: dist(from, r.rest), timing, drop: r.outcome === 'water' ? dropFrom(hole, from, r.rest) : undefined,
  };
}

/** The putt you'd hit with no timing error: for the putting-line preview. */
export function previewPutt(hole: Hole, from: P, aim: P, power: number, diff: GolfDifficulty): P[] {
  const range = putterRange(dist(from, hole.pin));
  const a = angleTo(from, aim);
  return rollPutt(hole, from, { x: Math.sin(a), y: Math.cos(a) }, puttSpeed(power, range), diff).path;
}

// ── aiming help ──────────────────────────────────────────────────────────────

export const canUse = (club: ClubDef, lie: Surface, onGreen: boolean) =>
  onGreen ? club.id === 'PT' : club.id === 'PT' ? lie === 'fringe' || lie === 'fairway' : club.id === 'D' ? lie === 'tee' || lie === 'fairway' : true;

/** Club that best covers a distance from this lie. */
export function suggestClub(bagGear: (c: ClubDef) => Gear, d: number, lie: Surface, nearGreen: boolean, onGreen: boolean, clubs: ClubDef[]): ClubDef {
  if (onGreen || (nearGreen && lie === 'fringe' && d < 12)) return clubById('PT');
  const usable = clubs.filter((c) => c.id !== 'PT' && canUse(c, lie, false));
  const reach = (c: ClubDef) => {
    const g = bagGear(c);
    return c.carry * g.dist * lieEffect(lie, c, g).dist + c.roll * 0.4;
  };
  // Shortest club that gets there at full power; else the longest.
  const ok = usable.filter((c) => reach(c) >= d).sort((a, b) => reach(a) - reach(b));
  return ok[0] ?? usable.sort((a, b) => reach(b) - reach(a))[0];
}

/**
 * Putting power that rolls the ball half a yard past the target along the aim line, allowing for
 * up- and downhill (found by trying the roll, rather than assuming a flat green).
 */
export function puttPowerFor(hole: Hole, from: P, aim: P, diff: GolfDifficulty = 'pro'): number {
  const d = dist(from, aim);
  const range = putterRange(dist(from, hole.pin));
  const a = angleTo(from, aim);
  const dir = { x: Math.sin(a), y: Math.cos(a) };
  const want = d + 0.5;
  const along = (pw: number) => {
    const r = rollPutt({ ...hole, pin: { x: 1e6, y: 1e6 } }, from, dir, puttSpeed(pw, range), diff).rest;
    return (r.x - from.x) * dir.x + (r.y - from.y) * dir.y;
  };
  let lo = 0.02, hi = 1.12;
  if (along(hi) < want) return hi;
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2;
    if (along(mid) < want) lo = mid;
    else hi = mid;
  }
  return Math.max(0.02, (lo + hi) / 2);
}

/** The power that carries a club to the target (wind-adjusted if asked). */
export function powerFor(hole: Hole, from: P, aim: P, club: ClubDef, gear: Gear, lie: Surface, withWind: boolean): number {
  const d = dist(from, aim);
  if (club.id === 'PT') return puttPowerFor(hole, from, aim);
  const L = lieEffect(lie, club, gear);
  const full = club.carry * gear.dist * L.dist;
  const rollIn = club.roll * 0.5 / gear.spin;
  let need = Math.max(0, d - rollIn);
  if (withWind) need -= windEffect(hole, angleTo(from, aim), need, gear.flight * (club.apex / 30)).along;
  const p = need / full;
  return p <= 1 ? Math.max(0.05, p) : Math.min(1.12, 1 + (p - 1) / 0.6);
}
