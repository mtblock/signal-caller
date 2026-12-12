// Game rules: downs, clock, scoring, kicking, and the simulated opponent offense.

import type { Difficulty, GameState, Play, PlayOutcome } from './types';
import { TUNING } from '../data/tuning';
import { clamp, pickWeighted, randn, type Rng } from './vec';

export interface Report {
  headline: string;
  lines: string[];
  tone: 'good' | 'bad' | 'neutral';
  game: GameState;
}

export function newGame(difficulty: Difficulty, quarterMinutes: number): GameState {
  return {
    difficulty, quarterLen: quarterMinutes * 60, quarter: 1, clock: quarterMinutes * 60,
    you: 0, opp: 0, ballOn: 35, down: 1, toGo: 10, recent: [], over: false,
  };
}

// ── display helpers ──────────────────────────────────────────────────────────

const ORD = ['', '1st', '2nd', '3rd', '4th'];
export const fmtClock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const fmtSpot = (ballOn: number) => (ballOn === 50 ? 'midfield' : ballOn < 50 ? `own ${ballOn}` : `opp ${100 - ballOn}`);
export function downText(g: GameState): string {
  const goal = g.ballOn + g.toGo >= 100;
  return `${ORD[g.down]} & ${goal ? 'Goal' : g.toGo}`;
}

// ── clock ────────────────────────────────────────────────────────────────────

type Halt = 'half' | 'final' | null;

/** Runs the clock. `carry` lets time spill into the next quarter (simulated drives). */
function tick(g: GameState, secs: number, carry: boolean, lines: string[]): Halt {
  let rem = secs;
  while (rem > 0) {
    if (g.clock > rem) {
      g.clock -= rem;
      return null;
    }
    rem -= g.clock;
    g.clock = 0;
    if (g.quarter === 2) {
      g.quarter = 3;
      g.clock = g.quarterLen;
      return 'half';
    }
    if (g.quarter >= 4) {
      g.over = true;
      return 'final';
    }
    lines.push(`End of the ${ORD[g.quarter]} quarter.`);
    g.quarter += 1;
    g.clock = g.quarterLen;
    if (!carry) return null;
  }
  return null;
}

function startDrive(g: GameState, ballOn: number) {
  g.ballOn = clamp(Math.round(ballOn), 1, 99);
  g.down = 1;
  g.toGo = Math.min(10, 100 - g.ballOn);
}

// ── opponent offense ─────────────────────────────────────────────────────────

function oppDrive(g: GameState, theirStart: number, rng: Rng, lines: string[]): void {
  const O = TUNING.oppOffense;
  const base = O.rates[g.difficulty];
  const shift = (theirStart - 25) / 75;
  const kind = pickWeighted<'td' | 'fg' | 'punt' | 'to'>(rng, [
    ['td', base.td * Math.max(0.2, 1 + O.fieldPosTd * shift)],
    ['fg', base.fg * Math.max(0.2, 1 + O.fieldPosFg * shift)],
    ['punt', base.punt],
    ['to', base.to],
  ]);
  const [mean, sd] = O.duration[kind];
  let secs = clamp(mean + randn(rng) * sd, 25, 400);
  if (g.quarter === 4 && g.opp > g.you) secs *= O.bleedLate;

  const halt = tick(g, secs, true, lines);
  if (halt) {
    if ((kind === 'td' || kind === 'fg') && rng() < 0.5) {
      g.opp += 3;
      lines.push(halt === 'half' ? 'They kick a field goal as the half expires.' : 'They kick a field goal as time expires.');
    } else {
      lines.push(halt === 'half' ? 'They run out the clock on the half.' : 'They run out the clock.');
    }
    if (halt === 'final') return;
    lines.push('Halftime. They receive the second-half kickoff.');
    oppDrive(g, 35, rng, lines);
    return;
  }
  if (g.over) return;

  const mins = fmtClock(secs);
  if (kind === 'td') {
    const xp = rng() < TUNING.kicking.xp;
    g.opp += xp ? 7 : 6;
    lines.push(`They drive ${100 - theirStart} yards for a touchdown (${mins})${xp ? '' : ', extra point missed'}.`);
    startDrive(g, 35);
  } else if (kind === 'fg') {
    g.opp += 3;
    lines.push(`They settle for a field goal (${mins}).`);
    startDrive(g, 35);
  } else if (kind === 'punt') {
    const spot = Math.round(12 + rng() * 18);
    lines.push(`Defense holds. They punt, and you take over at your ${spot}.`);
    startDrive(g, spot);
  } else {
    const spot = Math.round(25 + rng() * 30);
    lines.push(`Your defense forces a turnover! Ball at the ${fmtSpot(spot)}.`);
    startDrive(g, spot);
  }
}

/** Shared ending for any snap or kick: run the clock, then hand over the ball if needed. */
function afterSnap(g: GameState, runoff: number, theirStart: number | null, rng: Rng, lines: string[]) {
  const halt = tick(g, runoff, false, lines);
  if (halt === 'final') {
    lines.push('That\'s the game.');
    return;
  }
  if (halt === 'half') {
    lines.push('Halftime. They receive the second-half kickoff.');
    oppDrive(g, 35, rng, lines);
    return;
  }
  if (theirStart !== null) oppDrive(g, theirStart, rng, lines);
}

function hurry(g: GameState): boolean {
  return (g.quarter === 2 || g.quarter === 4) && g.clock <= 120;
}

// ── your snaps ───────────────────────────────────────────────────────────────

export function applySnap(prev: GameState, play: Play, o: PlayOutcome, rng: Rng): Report {
  const g: GameState = { ...prev, recent: [...prev.recent, play.kind].slice(-12) };
  const lines: string[] = [o.note];
  const C = TUNING.clock;
  const stops = o.kind === 'incomplete' || o.kind === 'throwaway';
  const runoff = stops ? C.incomplete : hurry(g) ? C.hurry : C.inbounds;

  if (o.kind === 'int') {
    const spot = g.ballOn + (o.intAt ?? 10);
    const theirStart = spot >= 100 ? 20 : 100 - spot;
    afterSnap(g, C.turnover, theirStart, rng, lines);
    return { headline: 'Interception', lines, tone: 'bad', game: g };
  }

  const newSpot = g.ballOn + o.yards;
  if (newSpot >= 100) {
    const xp = rng() < TUNING.kicking.xp;
    g.you += xp ? 7 : 6;
    if (!xp) lines.push('Extra point is no good.');
    afterSnap(g, runoff, 35, rng, lines);
    return { headline: 'Touchdown!', lines, tone: 'good', game: g };
  }
  if (newSpot <= 0) {
    g.opp += 2;
    lines.push('Tackled in your own end zone: safety. You kick it back to them.');
    afterSnap(g, runoff, 40, rng, lines);
    return { headline: 'Safety', lines, tone: 'bad', game: g };
  }

  let headline: string;
  let tone: Report['tone'] = o.yards > 0 ? 'good' : o.yards < 0 ? 'bad' : 'neutral';
  g.ballOn = newSpot;
  if (o.yards >= g.toGo) {
    headline = o.yards >= 20 ? `Big play: +${o.yards}` : 'First down';
    tone = 'good';
    g.down = 1;
    g.toGo = Math.min(10, 100 - newSpot);
    afterSnap(g, runoff, null, rng, lines);
  } else if (g.down >= 4) {
    headline = 'Turnover on downs';
    tone = 'bad';
    afterSnap(g, runoff, 100 - newSpot, rng, lines);
  } else {
    g.down += 1;
    g.toGo -= o.yards;
    headline = o.kind === 'sack' ? 'Sacked' : o.kind === 'complete' || o.kind === 'run' ? `${o.yards >= 0 ? '+' : ''}${o.yards} yards` : 'Incomplete';
    afterSnap(g, runoff, null, rng, lines);
  }
  return { headline, lines, tone, game: g };
}

// ── kicking ──────────────────────────────────────────────────────────────────

export function fgDistance(g: GameState): number {
  return 100 - g.ballOn + 17;
}

export function fgChance(g: GameState): number | null {
  const K = TUNING.kicking;
  const d = fgDistance(g);
  if (d > K.fgMax) return null;
  return clamp(K.fgBase - Math.max(0, d - K.fgFreeDist) * K.fgPerYard, 0.05, 0.99);
}

export function kickFG(prev: GameState, rng: Rng): Report {
  const g = { ...prev };
  const p = fgChance(g) ?? 0;
  const d = fgDistance(g);
  const lines: string[] = [];
  if (rng() < p) {
    g.you += 3;
    lines.push(`The ${d}-yard field goal is good.`);
    afterSnap(g, TUNING.clock.fg, 35, rng, lines);
    return { headline: 'Field goal good', lines, tone: 'good', game: g };
  }
  lines.push(`The ${d}-yard attempt is no good.`);
  afterSnap(g, TUNING.clock.fg, Math.max(20, 100 - (g.ballOn - 7)), rng, lines);
  return { headline: 'Field goal missed', lines, tone: 'bad', game: g };
}

export function punt(prev: GameState, rng: Rng): Report {
  const g = { ...prev };
  const K = TUNING.kicking;
  const net = Math.round(K.puntNet + randn(rng) * K.puntSd);
  const land = g.ballOn + net;
  const theirStart = land >= 100 ? 20 : Math.max(5, 100 - land);
  const lines = [`${net}-yard punt. They start at their ${theirStart}.`];
  afterSnap(g, TUNING.clock.punt, theirStart, rng, lines);
  return { headline: 'Punt', lines, tone: 'neutral', game: g };
}
