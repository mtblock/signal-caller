// One snap, simulated in real time. The UI calls stepSnap() every frame and
// throwTo()/throwAway() on input; when `finished` is set, `outcome` holds the result.

import type {
  DefCall, DefRole, Difficulty, ManTarget, Play, PlayOutcome, ReadInfo, ReadOption, RouteName, RunConcept, Slot, ThrowType, Vec,
} from './types';
import { FORMATIONS } from '../data/formations';
import { ROUTES } from '../data/routes';
import { ZONES } from '../data/defense';
import { TUNING } from '../data/tuning';
import { NO_MODS, type DefMods } from '../data/legends';
import { add, clamp, dist, lerp, makeRng, moveToward, mul, randn, sub, type Rng } from './vec';

export const XC = 26.67;
export const FIELD_W = 53.33;
const OL_X = [22.2, 24.4, 26.67, 28.9, 31.1];

const ROLES: DefRole[] = ['DE_L', 'DT_L', 'DT_R', 'DE_R', 'WILL', 'MIKE', 'CB_L', 'NB', 'SS', 'FS', 'CB_R'];
const DL_SPOT: Partial<Record<DefRole, Vec>> = {
  DE_L: { x: 21, y: 1 }, DT_L: { x: 25, y: 1 }, DT_R: { x: 28.3, y: 1 }, DE_R: { x: 32.5, y: 1 },
};
export const ROLE_LABEL: Record<DefRole, string> = {
  DE_L: 'E', DT_L: 'T', DT_R: 'T', DE_R: 'E', WILL: 'W', MIKE: 'M', CB_L: 'C', NB: 'N', SS: 'S', FS: 'F', CB_R: 'C',
};
export const SLOT_NAME: Record<Slot, string> = { X: 'X receiver', Z: 'Z receiver', H: 'slot', Y: 'tight end', RB: 'running back' };

const isDL = (r: DefRole) => r === 'DE_L' || r === 'DT_L' || r === 'DT_R' || r === 'DE_R';
const isLB = (r: DefRole) => r === 'WILL' || r === 'MIKE';
const isS = (r: DefRole) => r === 'SS' || r === 'FS';
const isCB = (r: DefRole) => r === 'CB_L' || r === 'CB_R';
export const isManDefender = (d: SimDefender) => d.job.kind === 'man';

function roleSpeed(r: DefRole): number {
  const S = TUNING.defender.speed;
  if (isDL(r)) return S.DL;
  if (isLB(r)) return S.LB;
  if (isCB(r)) return S.CB;
  if (r === 'NB') return S.NB;
  return S.S;
}

// ── types ────────────────────────────────────────────────────────────────────

export interface SimReceiver {
  slot: Slot;
  start: Vec;
  pos: Vec;
  route: RouteName | null;
  path: Vec[];
  cum: number[];
  speed: number;
  release: number;
  /** Keyboard number for throwing (0 = not a target). */
  key: number;
  /** +1 if "inside" is toward +x for this player, else -1. */
  inside: number;
  /** Where he started before pre-snap motion. */
  motionFrom?: Vec;
  /** Dummy motion: the point he runs to before coming back to his start. */
  motionVia?: Vec;
}

export type Job =
  | { kind: 'rush'; target: Vec; arrive: number }
  | { kind: 'man'; slot: Slot; cushion: number; lag: number }
  | { kind: 'zone'; lm: Vec; r: number; deep: boolean };

export interface SimDefender {
  role: DefRole;
  label: string;
  start: Vec;
  pos: Vec;
  job: Job;
  speed: number;
  motionFrom?: Vec;
  /** Dummy motion: the point he runs to before coming back to his start. */
  motionVia?: Vec;
}

export interface BallFlight {
  from: Vec;
  to: Vec;
  t0: number;
  t1: number;
  target: Slot | null;
  type: ThrowType;
  peak: number;
  err: number;
  duress: boolean;
}

export interface Carry {
  who: 'RB' | 'QB';
  path: Vec[];
  cum: number[];
  t0: number;
  speed: number;
  yards: number;
  handoffAt: number;
  displayPath: Vec[];
  scramble?: boolean;
}

export interface SnapSim {
  play: Play;
  call: DefCall;
  diff: Difficulty;
  rng: Rng;
  ballOn: number;
  t: number;
  qb: Vec;
  qbStart: Vec;
  qbSet: Vec;
  dropTime: number;
  ol: Vec[];
  receivers: SimReceiver[];
  defenders: SimDefender[];
  pressureTime: number;
  rushers: number;
  blockers: number;
  ball: BallFlight | null;
  ballPos: Vec;
  ballHeight: number;
  yac: { slot: Slot; from: Vec; to: Vec; t0: number; t1: number } | null;
  run: Carry | null;
  outcome: PlayOutcome | null;
  endAt: number;
  finished: boolean;
  disguised: boolean;
  displayShell: 0 | 1 | 2;
  cam: number;
  tipped: boolean;
  /** Yards to the goal line and to the end line (back of the end zone). */
  goal: number;
  endLine: number;
  read: ReadInfo | null;
  /** Pre-snap motion: who moved, how the defense reacted, and animation progress (0..1). */
  motion: { slot: Slot; tell: 'man' | 'zone'; dummy: boolean } | null;
  motionT: number;
  /** The opponent's player-quality adjustments (neutral for a standard opponent). */
  mods: DefMods;
  /** Receiver the defense doubled because you keep throwing to him. */
  bracket: Slot | null;
  /** A throwaway copy used to evaluate one throw option; it records odds instead of rolling dice. */
  probing?: boolean;
  probe?: { pCatch: number; pInt: number; gain: number; lane: boolean; sep: number; cover: ReadOption['cover'] } | null;
}

// ── path helpers ─────────────────────────────────────────────────────────────

function buildPath(points: Vec[]): { path: Vec[]; cum: number[] } {
  const cum = [0];
  for (let i = 1; i < points.length; i++) cum.push(cum[i - 1] + dist(points[i - 1], points[i]));
  return { path: points, cum };
}

function walk(path: Vec[], cum: number[], s: number): Vec {
  if (s <= 0) return { ...path[0] };
  for (let i = 1; i < path.length; i++) {
    if (s <= cum[i]) {
      const seg = cum[i] - cum[i - 1];
      return lerp(path[i - 1], path[i], seg === 0 ? 1 : (s - cum[i - 1]) / seg);
    }
  }
  return { ...path[path.length - 1] };
}

export function routePos(r: SimReceiver, t: number): Vec {
  if (!r.route) return add(r.start, { x: 0, y: -Math.min(1, t) });
  return walk(r.path, r.cum, Math.max(0, t - r.release) * r.speed);
}

function routeVel(r: SimReceiver, t: number): Vec {
  const a = routePos(r, Math.max(0, t - 0.05));
  const b = routePos(r, t);
  return mul(sub(b, a), 1 / 0.05);
}

function carryPos(c: Carry, t: number): Vec {
  return walk(c.path, c.cum, Math.max(0, t - c.t0) * c.speed);
}

const carryDone = (c: Carry, t: number) => (t - c.t0) * c.speed >= c.cum[c.cum.length - 1];

// ── alignment ────────────────────────────────────────────────────────────────

type SymMap = Partial<Record<ManTarget, SimReceiver>>;

function symbols(receivers: SimReceiver[]): SymMap {
  const nonRB = receivers.filter((r) => r.slot !== 'RB');
  const left = nonRB.filter((r) => r.start.x < XC).sort((a, b) => a.start.x - b.start.x);
  const right = nonRB.filter((r) => r.start.x >= XC).sort((a, b) => b.start.x - a.start.x);
  return {
    L1: left[0], L2: left[1], L3: left[2],
    R1: right[0], R2: right[1], R3: right[2],
    RB: receivers.find((r) => r.slot === 'RB'),
  };
}

function nominal(role: DefRole, sym: SymMap): Vec {
  if (isDL(role)) return { ...DL_SPOT[role]! };
  switch (role) {
    case 'WILL': return { x: 21.5, y: 5 };
    case 'MIKE': return { x: 28, y: 5 };
    case 'CB_L': return { x: sym.L1?.start.x ?? 9, y: 6 };
    case 'CB_R': return { x: sym.R1?.start.x ?? 44.3, y: 6 };
    case 'NB': {
      const r = sym.L2 ?? sym.R2;
      return r ? { x: r.start.x + r.inside * 0.5, y: 5 } : { x: 17, y: 5 };
    }
    case 'FS': return { x: XC, y: 13 };
    default: return { x: 36, y: 7 };
  }
}

function shellPos(shell: 0 | 1 | 2, role: DefRole): Vec {
  const fs = role === 'FS';
  if (shell === 2) return fs ? { x: 17.5, y: 12.5 } : { x: 35.8, y: 12.5 };
  if (shell === 1) return fs ? { x: XC, y: 13.5 } : { x: 36, y: 7 };
  return fs ? { x: 24, y: 7.5 } : { x: 34, y: 6.5 };
}

/** Seconds the venue adds to (home) or takes from (loud road crowd) the time the rush needs. */
function venuePressure(noise: number): number {
  return noise < 0 ? TUNING.venue.homePressure : -TUNING.venue.noisePressure * noise;
}

function blitzDepth(diff: Difficulty): number {
  return diff === 'rookie' ? 2.2 : diff === 'pro' ? 3.5 : 4.8;
}

// ── run model ────────────────────────────────────────────────────────────────

function runYards(concept: RunConcept, call: DefCall, diff: Difficulty, toGo: number, rng: Rng, M: DefMods): number {
  const R = TUNING.run;
  if (concept === 'sneak') {
    const p = R.sneakSuccess + (call.box >= 8 ? R.sneakVsHeavyBox : 0);
    if (rng() < p) return Math.max(1, Math.min(toGo, 2)) + (rng() < 0.1 ? 2 : 0);
    return rng() < 0.5 ? 0 : -1;
  }
  const c = R.concepts[concept];
  const box = clamp(call.box, 5, 9);
  let mean = R.mean + c.mean + (R.boxMean[box] ?? 0) + R.difficulty[diff] - M.runStop;
  if ((concept === 'draw' || concept === 'qbDraw') && call.blitz) mean += R.drawVsBlitz;
  const tfl = Math.max(0, R.tfl + c.tfl + (call.blitz ? R.blitzTfl : 0) + M.tfl);
  const brk = R.breakaway + c.breakaway + (call.blitz ? R.blitzBreakaway : 0) + (call.box <= 6 ? R.lightBoxBreakaway : 0);
  const r = rng();
  if (r < tfl) return -Math.round(R.tflMin + rng() * (R.tflMax - R.tflMin));
  if (r < tfl + brk) return Math.round(R.breakMin + rng() * (R.breakMax - R.breakMin));
  return Math.max(0, Math.round(mean + randn(rng) * (R.sd + c.sd)));
}

// ── creation ─────────────────────────────────────────────────────────────────

/** The receiver who goes in motion: the slot, else the tight end. */
export function motionSlot(play: Play): Slot {
  const f = FORMATIONS[play.formation];
  return f.spots.H ? 'H' : 'Y';
}

/** No motion, real motion (he ends up on the other side), or dummy motion (he goes across and comes back). */
export type MotionKind = false | 'real' | 'dummy';

export interface SnapOpponent {
  mods: DefMods;
  /** Double this receiver (a takeaway defense's answer to your favorite target). */
  bracket: Slot | null;
  /** Road crowd noise (0..1), or -1 at home where your line hears everything. */
  noise?: number;
}
const STANDARD_OPP: SnapOpponent = { mods: NO_MODS, bracket: null };

export function createSnap(
  play: Play, call: DefCall, diff: Difficulty, seed: number, ballOn: number, toGo: number,
  hurry = false, motion: MotionKind = false, opp: SnapOpponent = STANDARD_OPP,
): SnapSim {
  const rng = makeRng(seed);
  const M = opp.mods;
  const disguiseRate = clamp(TUNING.disguiseRate[diff] + M.disguise, 0, 0.92);
  const disguised = rng() < disguiseRate * (hurry ? TUNING.hurryUp.disguiseMult : 1);
  const displayShell: 0 | 1 | 2 = disguised
    ? call.shell === 1 ? 2 : call.shell === 2 ? 1 : rng() < 0.5 ? 1 : 2
    : call.shell;

  const f = FORMATIONS[play.formation];
  const goal = 100 - ballOn;
  const endLine = goal + 10;
  const maxY = endLine - 1;
  const build = (slot: Slot, start: Vec): SimReceiver => {
    const inside = start.x < XC ? 1 : -1;
    const drawn = play.kind === 'pass' ? play.custom?.[slot] : undefined;
    const route: RouteName | null = play.kind === 'pass' ? (drawn?.length ? 'custom' : play.routes[slot] ?? null) : null;
    // Library routes mirror toward the middle; drawn routes are exactly as drawn. Both stop at the back of the end zone.
    const rel = drawn?.length ? drawn : route ? ROUTES[route].map((p) => ({ x: p.x * inside, y: p.y })) : [];
    const pts = [start, ...rel.map((p) => ({ x: clamp(start.x + p.x, 0.8, FIELD_W - 0.8), y: Math.min(maxY, start.y + p.y) }))];
    const { path, cum } = buildPath(pts);
    return { slot, start, pos: { ...start }, route, path, cum, speed: TUNING.receiverSpeed[slot], release: TUNING.release[slot], key: 0, inside };
  };
  const receivers: SimReceiver[] = (Object.keys(f.spots) as Slot[]).map((slot) => build(slot, f.spots[slot]));
  const rec = (slot: Slot) => receivers.find((r) => r.slot === slot)!;

  const qbStart = f.underCenter ? { x: XC, y: -1 } : { x: XC, y: -5 };
  const pa = play.kind === 'pass' && !!play.playAction;
  const qbSet = { x: XC, y: pa ? -8 : -7 };
  const dropTime = pa ? 1.3 : f.underCenter ? 1.0 : 0.6;

  // Resolve man targets; anyone whose target doesn't exist picks the nearest uncovered receiver.
  const sym = symbols(receivers);
  const taken = new Set<Slot>();
  const manSlot: Partial<Record<DefRole, Slot>> = {};
  const pending: DefRole[] = [];
  for (const role of ROLES) {
    const a = call.assign[role];
    if (a?.kind !== 'man') continue;
    const r = sym[a.target];
    if (r && !taken.has(r.slot)) {
      manSlot[role] = r.slot;
      taken.add(r.slot);
    } else pending.push(role);
  }
  for (const role of pending) {
    const n = nominal(role, sym);
    const free = receivers.filter((r) => !taken.has(r.slot)).sort((a, b) => dist(a.start, n) - dist(b.start, n));
    if (free[0]) {
      manSlot[role] = free[0].slot;
      taken.add(free[0].slot);
    }
  }

  const D = TUNING.defender;
  const defenders: SimDefender[] = ROLES.map((role) => {
    const a = call.assign[role] ?? { kind: 'rush' as const };
    let job: Job;
    let start: Vec;
    if (a.kind === 'rush') {
      job = { kind: 'rush', target: qbSet, arrive: 99 };
      if (isDL(role)) start = { ...DL_SPOT[role]! };
      else {
        const n = nominal(role, sym);
        start = { x: n.x, y: blitzDepth(diff) };
      }
    } else if (a.kind === 'man' && manSlot[role]) {
      const r = rec(manSlot[role]!);
      const x = r.start.x + r.inside * 0.7;
      if (isLB(role)) start = r.slot === 'RB' ? { x: r.start.x, y: 4.5 } : { x, y: 3.5 };
      else if (isS(role)) start = r.slot === 'RB' ? { x: r.start.x, y: 6 } : { x, y: call.press ? 4 : 6 };
      else start = { x, y: call.press ? D.pressCushion : D.offCushion };
      const [lm, ls] = D.manLag[diff];
      job = { kind: 'man', slot: r.slot, cushion: Math.max(0, start.y - Math.max(0, r.start.y)), lag: Math.max(0, (lm + randn(rng) * ls) * M.manLag) };
    } else {
      const z = a.kind === 'zone' ? ZONES[a.zone] : ZONES.robber;
      job = { kind: 'zone', lm: { x: z.x, y: Math.min(z.y, z.deep ? endLine - 3 : Math.max(2, goal + 2)) }, r: z.r, deep: z.deep };
      if (isDL(role)) start = { ...DL_SPOT[role]! };
      else if (isCB(role)) {
        const r1 = role === 'CB_L' ? sym.L1 : sym.R1;
        const x = r1?.start.x ?? z.x;
        const inward = role === 'CB_L' ? 1 : -1;
        start = z.deep ? { x, y: 7.5 } : { x: x + inward * 1.2, y: 2.5 };
      } else if (role === 'NB') {
        const r2 = z.x < XC ? sym.L2 : sym.R2;
        start = r2 ? { x: r2.start.x + r2.inside * 0.8, y: 5 } : { x: z.x, y: 5 };
      } else if (isLB(role)) {
        const n = nominal(role, sym);
        start = { x: (n.x * 2 + z.x) / 3, y: 5 };
      } else start = { x: z.x, y: Math.min(z.y, 12.5) };
    }
    // Safeties show the (possibly disguised) shell before the snap.
    if (isS(role)) {
      const lockedOnReceiver = job.kind === 'man' && displayShell !== 2;
      if (disguised || (!lockedOnReceiver && job.kind !== 'rush')) start = shellPos(displayShell, role);
    }
    // Mugged look: crowd the line before the snap, then rush or drop from there.
    if (call.mug?.includes(role)) {
      const n = nominal(role, sym);
      start = { x: job.kind === 'man' ? start.x : n.x, y: blitzDepth(diff) - 0.6 };
    }
    return { role, label: ROLE_LABEL[role], start, pos: { ...start }, job, speed: roleSpeed(role) * M.speed };
  });

  // Bracket: a takeaway defense puts its middle linebacker on your favorite receiver, underneath the man covering him.
  if (opp.bracket && receivers.some((r) => r.slot === opp.bracket && r.slot !== 'RB')) {
    const lb = defenders.find((d) => d.role === 'MIKE' && d.job.kind === 'zone' && !d.job.deep)
      ?? defenders.find((d) => d.role === 'WILL' && d.job.kind === 'zone' && !d.job.deep);
    if (lb) {
      const r = rec(opp.bracket);
      lb.start = { x: r.start.x + r.inside * 2.5, y: 4 };
      lb.pos = { ...lb.start };
      lb.job = { kind: 'man', slot: r.slot, cushion: 4, lag: 0.6 * M.manLag };
    }
  }

  // Pre-snap motion: the motion man crosses the formation. A man defender follows him; zone defenders just bump.
  let motionInfo: SnapSim['motion'] = null;
  if (motion) {
    const slot = motionSlot(play);
    const idx = receivers.findIndex((r) => r.slot === slot);
    const old = receivers[idx];
    let nx = 2 * XC - old.start.x;
    for (const r of receivers) if (r !== old && Math.abs(r.start.x - nx) < 2.5) nx += nx > XC ? -2.6 : 2.6;
    const moved = build(slot, { x: nx, y: old.start.y });
    moved.motionFrom = { ...old.start };
    receivers[idx] = moved;
    const shadow = defenders.find((d) => d.job.kind === 'man' && d.job.slot === slot);
    if (shadow) {
      shadow.motionFrom = { ...shadow.start };
      shadow.start = { x: nx + moved.inside * 0.7, y: shadow.start.y };
    } else {
      const dir = Math.sign(nx - old.start.x);
      for (const d of defenders) {
        if (isDL(d.role) || d.job.kind === 'rush') continue;
        if (isLB(d.role) || d.role === 'NB' || d.role === 'SS') {
          d.motionFrom = { ...d.start };
          d.start = { x: d.start.x + dir * TUNING.motion.zoneBump, y: d.start.y };
        }
      }
    }
    if (motion === 'dummy') {
      // He runs to the same spot, then comes back; the defense reacts the same way and comes back with him.
      old.motionFrom = { ...old.start };
      old.motionVia = { ...moved.start };
      receivers[idx] = old;
      for (const d of defenders) {
        if (!d.motionFrom) continue;
        d.motionVia = d.start;
        d.start = { ...d.motionFrom };
      }
    }
    for (const d of defenders) d.pos = { ...(d.motionFrom ?? d.start) };
    receivers[idx].pos = { ...receivers[idx].motionFrom! };
    motionInfo = { slot, tell: shadow ? 'man' : 'zone', dummy: motion === 'dummy' };
  }
  receivers.filter((r) => r.route).sort((a, b) => a.start.x - b.start.x).forEach((r, i) => (r.key = i + 1));

  // Protection math.
  const rushers = defenders.filter((d) => d.job.kind === 'rush').length;
  const blockers = 5 + (play.kind === 'pass' ? receivers.filter((r) => !r.route).length : 0);
  const P = TUNING.pressure;
  const pressureTime = clamp(
    P.base + (blockers - 5) * P.perExtraBlocker - Math.max(0, rushers - 4) * P.perExtraRusher
      - (rushers > blockers ? P.unblocked : 0) + P.difficulty[diff] + M.pressure + venuePressure(opp.noise ?? 0) + (pa ? P.playAction : 0) + randn(rng) * P.noise,
    P.min, P.max,
  );

  // Rush timing: one lead rusher gets home at pressureTime, the rest a beat later.
  const rushList = defenders.filter((d) => d.job.kind === 'rush');
  const blitzers = rushList.filter((d) => !isDL(d.role));
  const lead = rushers > blockers && blitzers.length ? blitzers[Math.floor(rng() * blitzers.length)] : rushList[Math.floor(rng() * rushList.length)];
  for (const d of rushList) {
    const side = Math.sign(d.start.x - XC) || 1;
    d.job = { kind: 'rush', target: { x: qbSet.x + side * 0.9, y: qbSet.y + 0.8 }, arrive: d === lead ? pressureTime : pressureTime * (1.15 + rng() * 0.4) };
  }

  // Man defenders whose man stayed in to block: linebackers/safeties "green dog" blitz, corners sit in a short zone.
  if (play.kind === 'pass') {
    for (const d of defenders) {
      if (d.job.kind !== 'man') continue;
      if (rec(d.job.slot).route) continue;
      if (isLB(d.role) || isS(d.role) || d.role === 'NB') d.job = { kind: 'rush', target: { x: qbSet.x, y: qbSet.y + 1 }, arrive: pressureTime * 1.25 };
      else d.job = { kind: 'zone', lm: { x: d.start.x, y: 7 }, r: 7, deep: false };
    }
  }

  // Run plan.
  let run: Carry | null = null;
  if (play.kind === 'run') {
    const yards = Math.min(goal, runYards(play.concept, call, diff, toGo, rng, M));
    if (play.concept === 'sneak') {
      const path = [qbStart, { x: XC, y: yards >= goal ? goal + 0.5 : yards }];
      const b = buildPath(path);
      run = { who: 'QB', ...b, t0: 0.15, speed: 2.5, yards, handoffAt: 0, displayPath: [qbStart, { x: XC, y: 2 }] };
    } else if (play.concept === 'qbDraw') {
      const hole = { x: XC + randn(rng) * 1.5, y: 0 };
      const end = { x: clamp(hole.x + randn(rng) * 3, 3, FIELD_W - 3), y: yards >= goal ? goal + 1 : yards };
      const path = yards >= 0 ? [{ x: XC, y: -6.5 }, hole, end] : [{ x: XC, y: -6.5 }, { x: XC, y: -6.5 + yards }];
      const b = buildPath(path);
      run = { who: 'QB', ...b, t0: 0.9, speed: Math.max(6.5, b.cum[b.cum.length - 1] / 4), yards, handoffAt: 0, displayPath: [{ x: XC, y: -6.5 }, { x: XC, y: 0 }, { x: XC, y: 5 }] };
    } else {
      const rb = rec('RB').start;
      const draw = play.concept === 'draw';
      const mesh = draw ? { x: XC + 0.7, y: -6.5 } : { x: XC + 0.7, y: rb.y + 1.5 };
      const holeX =
        play.concept === 'outsideZone' ? XC + 10 :
        play.concept === 'power' ? XC + 3.5 :
        draw ? XC - 0.5 : XC + 2.5 + randn(rng) * 1.2;
      const pts = yards >= 0
        ? [rb, mesh, { x: holeX, y: play.concept === 'outsideZone' ? -1.5 : 0 }, { x: clamp(holeX + randn(rng) * 3, 3, FIELD_W - 3), y: yards >= goal ? goal + 1 : yards }]
        : [rb, mesh, { x: (holeX + mesh.x) / 2, y: yards }];
      const b = buildPath(pts);
      const total = b.cum[b.cum.length - 1];
      const t0 = draw ? 0.9 : 0.1;
      const speed = Math.max(7, total / 4.2);
      run = {
        who: 'RB', ...b, t0, speed, yards, handoffAt: t0 + b.cum[1] / speed,
        displayPath: [rb, mesh, { x: holeX, y: 0 }, { x: holeX, y: 5 }],
      };
    }
  }

  return {
    play, call, diff, rng, ballOn, t: 0,
    qb: { ...qbStart }, qbStart, qbSet, dropTime,
    ol: OL_X.map((x) => ({ x, y: -0.6 })),
    receivers, defenders, pressureTime, rushers, blockers,
    ball: null, ballPos: { ...qbStart }, ballHeight: 0, yac: null, run,
    outcome: null, endAt: 0, finished: false, disguised, displayShell, cam: 0, tipped: false,
    goal, endLine, read: null, motion: motionInfo, motionT: motionInfo ? 0 : 1,
    mods: M, bracket: opp.bracket,
  };
}

// ── stepping ─────────────────────────────────────────────────────────────────

function finish(s: SnapSim, outcome: PlayOutcome, linger = 1.0) {
  if (s.read) outcome.read = s.read;
  if (s.ball?.target) outcome.throwType = s.ball.type;
  s.outcome = outcome;
  s.endAt = s.t + linger;
}

function flightTime(d: number, type: ThrowType): number {
  const T = TUNING.throws[type];
  return T.release + d / T.speed + d * T.arcPerYard;
}

export function stepSnap(s: SnapSim, dt: number): void {
  if (s.finished) return;
  s.t += dt;
  const t = s.t;
  const D = TUNING.defender;
  const react = Math.max(0.08, D.react[s.diff] + s.mods.react);
  const speedMult = D.speedMult[s.diff];

  // QB
  if (s.run?.who === 'QB') s.qb = carryPos(s.run, t);
  else if (s.run && s.play.kind === 'run' && s.play.concept !== 'draw') s.qb = lerp(s.qbStart, add(s.qbStart, { x: -0.6, y: -1.2 }), clamp(t / 0.5, 0, 1));
  else if (!s.outcome || s.outcome.kind !== 'sack') s.qb = lerp(s.qbStart, s.qbSet, clamp(t / s.dropTime, 0, 1));

  // Offensive line: sets back in pass pro, drives forward on runs.
  s.ol = OL_X.map((x) => ({ x, y: -0.6 + (s.run ? 1.2 : -1.4) * clamp(t / 1, 0, 1) }));

  // Receivers
  for (const r of s.receivers) {
    if (s.run && r.slot === 'RB' && s.run.who === 'RB') r.pos = carryPos(s.run, t);
    else if (s.yac && s.yac.slot === r.slot) r.pos = lerp(s.yac.from, s.yac.to, clamp((t - s.yac.t0) / (s.yac.t1 - s.yac.t0), 0, 1));
    else if (s.run && !s.run.scramble) r.pos = add(r.start, { x: 0, y: Math.min(2, t * 2) });
    else if (s.ball?.target === r.slot && s.outcome) r.pos = moveToward(r.pos, { x: r.pos.x, y: Math.min(r.pos.y + 1, s.endLine - 0.5) }, dt * 2);
    else r.pos = routePos(r, t);
  }

  const carrier = s.run ? (s.run.who === 'QB' ? s.qb : s.receivers.find((r) => r.slot === 'RB')!.pos) : s.yac ? s.receivers.find((r) => r.slot === s.yac!.slot)!.pos : null;

  // Defenders
  const paFreeze = s.play.kind === 'pass' && s.play.playAction ? D.playActionFreeze[s.diff] : 0;
  for (const d of s.defenders) {
    if (t < 0.15) continue;
    const vmax = d.speed * speedMult;

    if (carrier) {
      // Pursuit (runs and after the catch). Defenders can't close in until the play is nearly over.
      const lead = add(carrier, { x: 0, y: 1 });
      let target = lead;
      const progress = s.run ? clamp(((t - s.run.t0) * s.run.speed) / s.run.cum[s.run.cum.length - 1], 0, 1) : 1;
      if (dist(d.pos, carrier) < 1.4 && progress < 0.9) target = d.pos;
      const v = isDL(d.role) ? vmax * 0.6 : vmax * 0.95;
      if (t > 0.3) d.pos = moveToward(d.pos, target, v * dt);
      continue;
    }

    if (d.job.kind === 'rush') {
      if (s.ball) continue;
      if (s.outcome?.kind === 'sack') {
        d.pos = moveToward(d.pos, s.qb, vmax * dt);
        continue;
      }
      const f = clamp(t / d.job.arrive, 0, 1);
      d.pos = lerp(d.start, d.job.target, Math.pow(f, 1.4));
      continue;
    }

    let target: Vec;
    let v = vmax;
    // Zone defenders face the QB and break on the throw; man defenders have their backs turned and play the receiver.
    if (s.ball && d.job.kind === 'zone' && t > s.ball.t0 + react && dist(d.pos, s.ball.to) < D.breakOnBallRange) {
      target = s.ball.to;
      v *= D.ballBreakSpeed;
    } else if (paFreeze && t < paFreeze && (isLB(d.role) || (d.role === 'SS' && s.call.shell !== 2))) {
      target = { x: d.pos.x, y: d.start.y - 1 };
      v *= 0.3;
    } else if (d.job.kind === 'man') {
      const job = d.job;
      const r = s.receivers.find((x) => x.slot === job.slot)!;
      const tp = Math.max(0, t - react);
      const vel = routeVel(r, tp);
      const sp = Math.hypot(vel.x, vel.y);
      let est = add(routePos(r, tp), mul(vel, Math.min(react, t)));
      if (sp > 0.5) est = sub(est, mul(vel, job.lag / sp));
      const cushion = job.cushion * Math.max(0, 1 - t / 1.6);
      target = add(est, { x: r.inside * 0.6, y: cushion + (s.call.trail ? -0.9 : 0.3) });
    } else {
      const job = d.job;
      const tp = Math.max(0, t - react);
      let best: Vec | null = null;
      let bestScore = Infinity;
      for (const r of s.receivers) {
        if (!r.route) continue;
        const p = routePos(r, tp);
        let score: number;
        if (job.deep) {
          if (Math.abs(p.x - job.lm.x) > job.r || p.y < job.lm.y - 9) continue;
          score = -p.y;
        } else {
          if (dist(p, job.lm) > job.r || p.y < -1) continue;
          score = dist(p, job.lm);
        }
        if (score < bestScore) {
          bestScore = score;
          best = p;
        }
      }
      if (!best) {
        target = job.lm;
        v *= 0.85;
      } else if (job.deep) {
        target = { x: job.lm.x + (best.x - job.lm.x) * 0.8, y: Math.max(best.y + 2.5, job.lm.y * 0.7) };
      } else {
        target = add(job.lm, mul(sub(best, job.lm), Math.min(0.99, D.zoneSqueeze[s.diff] + s.mods.squeeze)));
        target.y = Math.min(target.y, job.lm.y + 3);
      }
    }
    target = { x: clamp(target.x, 0.5, FIELD_W - 0.5), y: Math.min(target.y, s.endLine - 0.5) };
    d.pos = moveToward(d.pos, target, v * dt);
  }

  // Ball
  if (s.run) {
    s.ballPos = t >= s.run.handoffAt ? { ...carrier! } : { ...s.qb };
    s.ballHeight = 0;
    if (!s.outcome && carryDone(s.run, t)) {
      const y = s.run.yards;
      const who = s.run.scramble ? 'QB scramble' : s.run.who === 'QB' ? 'QB sneak' : 'Run';
      const endX = s.run.path[s.run.path.length - 1].x;
      const td = y >= s.goal;
      const oob = !td && (endX < 3.5 || endX > FIELD_W - 3.5);
      const note = td ? `${s.run.scramble ? 'Scramble' : s.run.who === 'QB' ? 'QB sneak' : 'Handoff'} for a ${y}-yard touchdown run!`
        : y < 0 ? `${who} stuffed for a loss of ${-y}.` : y === 0 ? `${who}, no gain.` : `${who} for ${y}${oob ? ', out of bounds' : ''}.`;
      finish(s, { kind: 'run', yards: y, note, td, oob, scramble: s.run.scramble }, 0.9);
    }
  } else if (s.ball) {
    const b = s.ball;
    const f = clamp((t - b.t0) / (b.t1 - b.t0), 0, 1);
    if (s.yac) {
      s.ballPos = { ...carrier! };
      s.ballHeight = 0;
    } else if (!s.outcome || s.outcome.kind === 'incomplete' || s.outcome.kind === 'throwaway') {
      s.ballPos = lerp(b.from, b.to, f);
      s.ballHeight = 4 * b.peak * f * (1 - f);
    }
    if (!s.outcome && b.target) checkLane(s, f);
    if (!s.outcome && f >= 1) resolveCatch(s);
  } else {
    s.ballPos = { ...s.qb };
    if (!s.outcome && t >= s.pressureTime && s.play.kind === 'pass') {
      const S = TUNING.sack;
      const yards = -Math.round(S.min + s.rng() * (S.max - S.min));
      finish(s, { kind: 'sack', yards, note: `Sacked for a loss of ${-yards}.` }, 1.1);
    }
  }

  // Camera follows the action downfield.
  const focus = carrier ?? (s.ball && !s.outcome ? s.ballPos : s.qb);
  const camTarget = clamp(focus.y - 18, 0, Math.max(0, 77 - s.ballOn));
  s.cam += (camTarget - s.cam) * Math.min(1, dt * 4);

  if (s.outcome && t >= s.endAt && (!s.yac || t >= s.yac.t1)) s.finished = true;
}

/** Underneath defenders in the throwing lane can tip or pick a low ball. */
function checkLane(s: SnapSim, f: number) {
  const b = s.ball!;
  const air = dist(b.from, b.to);
  // Only bullets can be batted: a lob is over everyone until it comes down at the catch point.
  if (b.type === 'lob') return;
  const low = air < TUNING.throws.bullet.laneLowUntil || f < 0.3;
  if (!low || s.tipped) return;
  const P = TUNING.passing;
  for (const d of s.defenders) {
    if (d.job.kind !== 'zone') continue;
    if (dist(d.pos, b.to) < 3) continue;
    if (dist(d.pos, s.ballPos) < P.laneRadius[s.diff]) {
      s.tipped = true;
      if (s.probing) {
        s.probe = { pCatch: 0, pInt: Math.min(0.9, P.laneIntChance[s.diff] * s.mods.ballHawk), gain: 0, lane: true, sep: dist(d.pos, s.ballPos), cover: { how: 'zone', role: d.role, dist: dist(d.pos, s.ballPos), help: null, under: false } };
        s.finished = true;
        return;
      }
      if (s.rng() < Math.min(0.9, P.laneIntChance[s.diff] * s.mods.ballHawk)) {
        finish(s, { kind: 'int', yards: 0, intAt: Math.round(d.pos.y), note: `Picked off by the ${d.label === 'M' || d.label === 'W' ? 'linebacker' : 'defender'} sitting in the throwing lane.` });
      } else {
        s.ball = { ...b, to: { ...d.pos }, t1: s.t };
        finish(s, { kind: 'incomplete', yards: 0, note: 'Batted down by a defender in the throwing lane.' });
      }
      return;
    }
  }
}

function resolveCatch(s: SnapSim) {
  const b = s.ball!;
  const P = TUNING.passing;
  const Y = TUNING.yac;
  if (!b.target) {
    finish(s, { kind: 'throwaway', yards: 0, note: 'Thrown away. Live to play another down.' }, 0.6);
    return;
  }
  const r = s.receivers.find((x) => x.slot === b.target)!;
  const recPos = routePos(r, b.t1);
  const reach = dist(recPos, b.to);
  const air = b.to.y;
  const who = SLOT_NAME[r.slot];
  const cover = s.defenders.filter((d) => d.job.kind !== 'rush' || dist(d.pos, b.to) < 3);
  // A lob drops in over defenders trailing underneath; they count as further away.
  const under = TUNING.throws.lob.underneathMult;
  const sep = Math.min(...cover.map((d) => dist(d.pos, b.to) * (b.type === 'lob' && d.pos.y < b.to.y - 0.5 ? under : 1)));
  const rawSep = Math.min(...cover.map((d) => dist(d.pos, b.to)));
  const nearest = cover.reduce((a, d) => (dist(d.pos, b.to) < dist(a.pos, b.to) ? d : a), cover[0]);
  const base = { airYards: Math.round(air) };

  const T = TUNING.throws.bullet;
  const sig = 1 / (1 + Math.exp(-(sep - P.catchMidSep) * P.catchSlope));
  const deepBullet = b.type === 'bullet' && air > T.deepFrom ? T.deepCatchMult : 1;
  const pCatch = sig * (P.catchMax - P.deepPenaltyPerYard * Math.max(0, air - 15)) * (1 - reach * P.reachPenalty) * deepBullet;
  const intSep = P.intSep[s.diff];
  const pInt = sep < intSep ? (intSep - sep) * P.intPerYard[s.diff] * (air > 20 ? P.deepIntMult : 1) * s.mods.ballHawk : 0;
  const outOfPlay = b.to.y > s.endLine || b.to.x < 0 || b.to.x > FIELD_W;

  if (s.probing) {
    // Expected yards if caught: air yards plus the average run after the catch.
    const nearSideP = b.to.x < 2 || b.to.x > FIELD_W - 2;
    const expYac = nearSideP ? 0.5 : (Math.max(0, rawSep * Y.perSep + Y.mean - 1.5)
      + (rawSep > Y.breakSep ? Y.breakChance * s.mods.tackling * (Y.breakMin + Y.breakMax) / 2 : 0)) * s.mods.tackling;
    const gain = air >= s.goal ? s.goal : Math.min(s.goal, air + expYac);
    const ok = !outOfPlay && reach <= P.reach;
    const gift = !outOfPlay && !ok && !!nearest && dist(nearest.pos, b.to) < P.overthrowIntRange && dist(nearest.pos, b.to) < reach;
    const manD = s.defenders.find((d) => d.job.kind === 'man' && d.job.slot === r.slot);
    const help = nearest && nearest !== manD ? nearest.role : null;
    const key = manD ?? nearest;
    const under = !!key && key.pos.y < b.to.y - 0.5;
    const cover: ReadOption['cover'] = manD
      ? { how: 'man', role: manD.role, dist: dist(manD.pos, b.to), help, under }
      : nearest && nearest.job.kind === 'zone'
        ? { how: 'zone', role: nearest.role, dist: rawSep, help: null, under }
        : { how: 'free', role: nearest?.role ?? null, dist: rawSep, help: null, under };
    s.probe = { pCatch: ok ? pCatch : 0, pInt: ok ? Math.min(pInt, 1 - pCatch) : gift ? Math.min(0.9, P.overthrowIntChance[s.diff] * s.mods.ballHawk) : 0, gain, lane: false, sep: rawSep, cover };
    s.finished = true;
    return;
  }

  // Out of the back of the end zone or over the sideline.
  if (outOfPlay) {
    finish(s, { ...base, kind: 'incomplete', yards: 0, note: b.to.y > s.endLine ? `Sailed out of the back of the end zone.` : `Thrown out of bounds. The ${who} couldn't keep his feet in.` });
    return;
  }
  if (reach > P.reach) {
    // An overthrow a defender can get to first is a gift.
    if (nearest && dist(nearest.pos, b.to) < P.overthrowIntRange && dist(nearest.pos, b.to) < reach && s.rng() < Math.min(0.9, P.overthrowIntChance[s.diff] * s.mods.ballHawk)) {
      finish(s, { ...base, kind: 'int', yards: 0, intAt: Math.round(air), note: `Overthrown, and the defender was waiting for it. Intercepted.` });
      return;
    }
    finish(s, { ...base, kind: 'incomplete', yards: 0, note: b.duress ? `Off target under pressure. The ${who} had no chance.` : `Overthrown. The ${who} couldn't get there.` });
    return;
  }

  if (s.rng() < pInt) {
    finish(s, { ...base, kind: 'int', yards: 0, intAt: Math.round(air), note: `Intercepted. The defender was ${rawSep.toFixed(1)} yards from the catch point and read it all the way.` });
    return;
  }
  if (s.rng() >= pCatch) {
    const why = sep < 1 ? 'broken up, the coverage was tight' : reach > 1.2 ? 'the throw was off' : deepBullet < 1 ? 'too hot to handle deep' : 'dropped';
    finish(s, { ...base, kind: 'incomplete', yards: 0, note: `Incomplete to the ${who}: ${why}.` });
    return;
  }

  const from = { ...b.to };
  // Caught in the end zone.
  if (air >= s.goal) {
    s.yac = { slot: r.slot, from, to: { ...from }, t0: s.t, t1: s.t + 0.3 };
    finish(s, { ...base, kind: 'complete', yards: s.goal, td: true, note: `Touchdown! ${rawSep < 1.5 ? 'Fit into a tight window' : 'Caught'} in the end zone by the ${who}.` }, 0.8);
    return;
  }
  // Yards after the catch depend on how close defenders really are, not on the lob's catch bonus.
  let yac = Math.max(0, rawSep * Y.perSep + -Math.log(Math.max(s.rng(), 1e-6)) * Y.mean - 1.5) * s.mods.tackling;
  if (rawSep > Y.breakSep && s.rng() < Y.breakChance * s.mods.tackling) yac += Y.breakMin + s.rng() * (Y.breakMax - Y.breakMin);
  yac = Math.round(yac);
  // Caught near the sideline: he gets a step and goes out.
  const nearSide = from.x < 2 || from.x > FIELD_W - 2;
  if (nearSide) yac = Math.min(yac, 1);
  const td = Math.round(air) + yac >= s.goal;
  const yards = td ? s.goal : Math.round(air) + yac;
  const to = { x: nearSide ? (from.x < XC ? -0.5 : FIELD_W + 0.5) : clamp(from.x + randn(s.rng) * 2, 1, FIELD_W - 1), y: td ? s.goal + 1 : from.y + yac };
  s.yac = { slot: r.slot, from, to, t0: s.t, t1: s.t + Math.min(2.5, Math.max(0.3, dist(from, to) / 8)) };
  const quality = rawSep >= 3 ? 'Wide open' : rawSep >= 1.5 ? 'Good window' : b.type === 'lob' && sep > rawSep ? 'Dropped in over the defender' : 'Threaded into a tight window';
  const note = td
    ? `${quality}: caught by the ${who} at the ${s.goal - Math.round(air)} and he takes it in. ${yards}-yard touchdown!`
    : `${quality}: caught by the ${who} for ${yards}${yac >= 5 ? ` (${yac} after the catch)` : ''}${nearSide ? ', stepped out of bounds' : ''}.`;
  finish(s, { ...base, kind: 'complete', yards, td, oob: nearSide && !td, note }, 0.6);
}

// ── input ────────────────────────────────────────────────────────────────────

/** Animates pre-snap motion. Returns true while it's still moving. */
export function stepMotion(s: SnapSim, dt: number): boolean {
  if (s.motionT >= 1) return false;
  const dummy = !!s.motion?.dummy;
  s.motionT = Math.min(1, s.motionT + dt / (TUNING.motion.duration * (dummy ? TUNING.motion.dummyMult : 1)));
  const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const at = (from: Vec, to: Vec, via?: Vec) =>
    via ? (s.motionT < 0.5 ? lerp(from, via, ease(s.motionT * 2)) : lerp(via, to, ease(s.motionT * 2 - 1))) : lerp(from, to, ease(s.motionT));
  for (const r of s.receivers) if (r.motionFrom) r.pos = at(r.motionFrom, r.start, r.motionVia);
  for (const d of s.defenders) if (d.motionFrom) d.pos = at(d.motionFrom, d.start, d.motionVia);
  return s.motionT < 1;
}

export function canScramble(s: SnapSim): boolean {
  return canThrow(s);
}

/** QB tucks it and runs. */
export function scramble(s: SnapSim): boolean {
  if (!canScramble(s)) return false;
  const S = TUNING.scramble;
  const rng = s.rng;
  if (s.t > s.pressureTime - S.tooLate && rng() > S.escapeChance) {
    const yards = -Math.round(TUNING.sack.min + rng() * (TUNING.sack.max - TUNING.sack.min));
    finish(s, { kind: 'sack', yards, note: `Tried to escape, but the rush got there first. Sacked for a loss of ${-yards}.` }, 1.1);
    return true;
  }
  const man = s.defenders.filter((d) => d.job.kind === 'man').length >= 3;
  let yards: number;
  if (rng() < S.breakaway) yards = Math.round(S.breakMin + rng() * (S.breakMax - S.breakMin));
  else yards = Math.round((man ? S.meanVsMan : S.meanVsZone) + randn(rng) * S.sd);
  yards = clamp(yards, -2, s.goal);
  // Find the widest lane to run through.
  let laneX = s.qb.x;
  let best = -1;
  for (let x = 8; x <= FIELD_W - 8; x += 2) {
    const gap = Math.min(...s.defenders.map((d) => Math.hypot(d.pos.x - x, Math.max(0, d.pos.y - 1))));
    if (gap > best) {
      best = gap;
      laneX = x;
    }
  }
  laneX = s.qb.x + clamp(laneX - s.qb.x, -12, 12);
  const end = { x: clamp(laneX + randn(rng) * 2, 2, FIELD_W - 2), y: yards >= s.goal ? s.goal + 1 : yards };
  const pts = [{ ...s.qb }, { x: laneX, y: Math.min(0, end.y) }, end];
  const b = buildPath(pts);
  s.run = { who: 'QB', ...b, t0: s.t, speed: Math.max(S.speed, b.cum[b.cum.length - 1] / 4), yards, handoffAt: 0, displayPath: pts, scramble: true };
  return true;
}

export function canThrow(s: SnapSim): boolean {
  return !s.run && !s.ball && !s.outcome && s.t >= 0.35;
}

/** A copy of the play at this instant, for trying out a throw without affecting the real one. */
function cloneForProbe(s: SnapSim, seed: number): SnapSim {
  return {
    ...s,
    rng: makeRng(seed),
    qb: { ...s.qb },
    ol: s.ol.map((p) => ({ ...p })),
    receivers: s.receivers.map((r) => ({ ...r, pos: { ...r.pos } })),
    defenders: s.defenders.map((d) => ({ ...d, pos: { ...d.pos } })),
    ballPos: { ...s.ballPos },
    ball: null, yac: null, outcome: null, finished: false, tipped: false, read: null,
    probing: true, probe: null,
  };
}

/**
 * Simulates the throw to every receiver, bullet and lob, from this exact moment, a few times each
 * with normal throwing error, and averages the odds.
 */
export function evaluateOptions(s: SnapSim): ReadOption[] {
  const out: ReadOption[] = [];
  const samples = TUNING.read.samples;
  for (const r of s.receivers) {
    if (!r.route) continue;
    for (const type of ['bullet', 'lob'] as ThrowType[]) {
      let pCatch = 0, pInt = 0, gainW = 0, gain = 0, lanes = 0, n = 0, sep = 0;
      let cover: ReadOption['cover'] | null = null;
      for (let k = 0; k < samples; k++) {
        const c = cloneForProbe(s, 101 + k * 7919);
        if (!throwTo(c, r.slot, type)) break;
        for (let i = 0; i < 400 && !c.probe; i++) stepSnap(c, 1 / 60);
        const p = c.probe;
        if (!p) continue;
        n++;
        pCatch += p.pCatch;
        pInt += p.pInt;
        gainW += p.pCatch * p.gain;
        gain += p.gain;
        if (p.lane) lanes++;
        sep += p.sep;
        if (!cover || (cover.how === 'zone' && p.cover.how !== 'zone' && !p.lane)) cover = p.cover;
      }
      if (!n) continue;
      out.push({ slot: r.slot, route: r.route, type, pCatch: pCatch / n, pInt: pInt / n, gain: pCatch > 0 ? gainW / pCatch : gain / n, lane: lanes * 2 >= n, sep: sep / n, cover: cover! });
    }
  }
  return out;
}

export function throwTo(s: SnapSim, slot: Slot, type: ThrowType = 'bullet'): boolean {
  if (!canThrow(s)) return false;
  const r = s.receivers.find((x) => x.slot === slot);
  if (!r || !r.route) return false;
  const P = TUNING.passing;
  const T = TUNING.throws[type];
  const from = { ...s.qb };
  // Grade the decision before anything moves: what would every throw have produced?
  if (!s.probing) s.read = { target: slot, type, options: evaluateOptions(s) };
  let aim = routePos(r, s.t + 0.5);
  for (let i = 0; i < 4; i++) aim = routePos(r, s.t + flightTime(dist(from, aim), type));
  const d = dist(from, aim);
  const duress = s.t > s.pressureTime - TUNING.pressure.duressWindow;
  const err = Math.abs(randn(s.rng)) * (P.errBase + P.errPerYard * d) * (duress ? P.duressMult : 1)
    * T.errMult * (d > T.deepFrom ? T.deepErrMult : 1);
  const ang = s.rng() * Math.PI * 2;
  const to = { x: aim.x + Math.cos(ang) * err, y: aim.y + Math.sin(ang) * err };
  s.ball = { from, to, t0: s.t, t1: s.t + flightTime(dist(from, to), type), target: slot, type, peak: T.peak + d * T.peakPerYard, err, duress };
  return true;
}

export function throwAway(s: SnapSim): boolean {
  if (!canThrow(s)) return false;
  const from = { ...s.qb };
  const to = { x: s.qb.x > XC ? FIELD_W + 2 : -2, y: 6 };
  s.ball = { from, to, t0: s.t, t1: s.t + flightTime(dist(from, to), 'lob'), target: null, type: 'lob', peak: 2, err: 0, duress: false };
  return true;
}

/** What a QB sees before the snap. */
export function preSnapRead(s: SnapSim): { high: number; box: number } {
  const high = s.defenders.filter((d) => isS(d.role) && d.start.y >= 10).length;
  const box = s.defenders.filter((d) => d.start.y <= 7 && Math.abs(d.start.x - XC) <= 8.5).length;
  return { high, box };
}
