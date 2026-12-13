// Game rules: downs, clock management, scoring, kicking, QB scoring, and the simulated opponent offense.

import type { DefRole, Difficulty, GameState, Kickoff, PlayOutcome, QbStats, ReadOption, Slot, Tempo, Venue } from './types';
import { SLOT_NAME } from './snap';
import { TUNING } from '../data/tuning';
import { legendById } from '../data/legends';
import { clamp, pickWeighted, randn, type Rng } from './vec';

/** A change of possession: shown as a full-screen moment before the opponent's drive. */
export interface Changeover {
  banner: string;
  tone: 'good' | 'bad' | 'neutral';
}

export interface QbItem {
  label: string;
  pts: number;
}

export interface Report {
  headline: string;
  /** What happened on your snap. */
  lines: string[];
  tone: 'good' | 'bad' | 'neutral';
  change: Changeover | null;
  /** The opponent's possession(s) and any halftime, before you get the ball back. */
  opp: string[];
  /** Score before the opponent's drive, for the banner. */
  afterYou: { you: number; opp: number };
  /** QB points earned on this snap. */
  qb: QbItem[];
  /** How your pass decision compared with every other throw (pass snaps only). */
  read?: ReadVerdict | null;
  game: GameState;
}

const emptyStats = (): QbStats => ({
  att: 0, cmp: 0, yds: 0, td: 0, int: 0, sacks: 0, sackYds: 0, rushAtt: 0, rushYds: 0, rushTd: 0,
  bestReads: 0, points: 0, rawPoints: 0, plays: 0,
});

/**
 * The receiver a takeaway defense brackets: one you've thrown to at least 3 times
 * and on 40% of your last 8 throws.
 */
export function favoriteTarget(g: GameState): { slot: Slot; count: number; of: number } | null {
  if (!legendById(g.opponent)?.takeaway) return null;
  const last = (g.targets ?? []).slice(-8);
  const counts = new Map<Slot, number>();
  for (const t of last) counts.set(t, (counts.get(t) ?? 0) + 1);
  let best: { slot: Slot; count: number; of: number } | null = null;
  for (const [slot, count] of counts) if (count >= 3 && count / last.length >= 0.4 && (!best || count > best.count)) best = { slot, count, of: last.length };
  return best;
}

/** The difficulty the simulation runs at. Legend games use a base tier plus the legendary defense's ratings. */
export const simDifficulty = (g: Pick<GameState, 'difficulty' | 'opponent'>): Difficulty => (g.opponent ? TUNING.legendBase : g.difficulty);

/** How loud the road crowd is right now (0..1); always 0 at home. Loudest on third down and late in close games. */
export function crowdNoise(g: GameState): number {
  if (g.venue !== 'away') return 0;
  const N = TUNING.venue.noise;
  let n = N.base;
  if (g.down >= 3) n += N.thirdDown;
  if (g.ballOn >= 80) n += N.redZone;
  if (g.quarter >= 4 && Math.abs(g.you - g.opp) <= 8) n += N.closeLate;
  return clamp(n, 0, 1);
}

/** Chance the crowd causes a false start on this snap. */
export function falseStartChance(g: GameState, audibled: boolean, hurry: boolean): number {
  const V = TUNING.venue;
  const n = crowdNoise(g);
  return n * (V.falseStart + (audibled ? V.audibleFalseStart : 0) + (hurry ? V.hurryFalseStart : 0));
}

/** Pre-snap penalty: back 5 (half the distance near the goal), replay the down. */
export function falseStart(prev: GameState): Report {
  const g = clone(prev);
  const yds = Math.min(TUNING.venue.falseStartYards, Math.floor((g.ballOn - 1) / 2) || 1);
  g.ballOn -= yds;
  g.toGo += yds;
  const lines = [`False start. The crowd noise got to your line: back ${yds} yards, replay ${ORD[g.down]} down.`];
  return mk('False start', lines, 'bad', null, [], { you: g.you, opp: g.opp }, [], g);
}

export function newGame(difficulty: Difficulty, quarterMinutes: number, opponent: string | null = null, venue: Venue = 'home', kickoff: Kickoff = 'day'): GameState {
  return {
    difficulty, quarterLen: quarterMinutes * 60, quarter: 1, clock: quarterMinutes * 60,
    you: 0, opp: 0, ballOn: 35, down: 1, toGo: 10, recent: [], recentPlays: [], over: false,
    clockRunning: false, timeouts: TUNING.clock.timeoutsPerHalf, warned: false, stats: emptyStats(),
    opponent, targets: [], venue, kickoff,
    feats: { readStreak: 0, bestReadStreak: 0, blitzTd: 0, maxDeficit2H: 0, goAheadLate: false, conversions: 0 },
  };
}

function clone(g: GameState): GameState {
  return { ...g, recent: [...g.recent], recentPlays: [...g.recentPlays], targets: [...(g.targets ?? [])], stats: { ...g.stats }, feats: { ...g.feats } };
}

// ── display helpers ──────────────────────────────────────────────────────────

const ORD = ['', '1st', '2nd', '3rd', '4th'];
export const fmtClock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const fmtSpot = (ballOn: number) => (ballOn === 50 ? 'midfield' : ballOn < 50 ? `own ${ballOn}` : `opp ${100 - ballOn}`);
export function downText(g: GameState): string {
  const goal = g.ballOn + g.toGo >= 100;
  return `${ORD[g.down]} & ${goal ? 'Goal' : g.toGo}`;
}

/** NFL passer rating. */
export function passerRating(s: QbStats): number | null {
  if (s.att === 0) return null;
  const c = (x: number) => clamp(x, 0, 2.375);
  const a = c((s.cmp / s.att - 0.3) * 5);
  const b = c((s.yds / s.att - 3) * 0.25);
  const t = c((s.td / s.att) * 20);
  const i = c(2.375 - (s.int / s.att) * 25);
  return ((a + b + t + i) / 6) * 100;
}

export function qbGrade(s: QbStats): string {
  if (s.plays === 0) return '–';
  const per = s.rawPoints / s.plays;
  return TUNING.qbScore.grades.find(([min]) => per >= min)![1];
}

// ── clock ────────────────────────────────────────────────────────────────────

type Halt = 'half' | 'final' | null;

/**
 * Runs the clock. `carry` lets time spill into the next quarter (simulated drives).
 * On your own snaps, the clock stops at the two-minute warning.
 */
function tick(g: GameState, secs: number, carry: boolean, lines: string[]): Halt {
  let rem = secs;
  while (rem > 0) {
    const warnHalf = (g.quarter === 2 || g.quarter === 4) && !g.warned && g.clock > 120;
    if (warnHalf && g.clock - rem <= 120) {
      rem -= g.clock - 120;
      g.clock = 120;
      g.warned = true;
      if (!carry) {
        g.clockRunning = false;
        lines.push('Two-minute warning. The clock stops.');
        return null;
      }
      continue;
    }
    if (g.clock > rem) {
      g.clock -= rem;
      return null;
    }
    rem -= g.clock;
    g.clock = 0;
    if (g.quarter === 2) {
      g.quarter = 3;
      g.clock = g.quarterLen;
      g.timeouts = TUNING.clock.timeoutsPerHalf;
      g.warned = false;
      g.clockRunning = false;
      return 'half';
    }
    if (g.quarter >= 4) {
      g.over = true;
      return 'final';
    }
    lines.push(`End of the ${ORD[g.quarter]} quarter.`);
    g.quarter += 1;
    g.clock = g.quarterLen;
    g.warned = false;
    if (!carry) return null;
  }
  return null;
}

function startDrive(g: GameState, ballOn: number) {
  g.ballOn = clamp(Math.round(ballOn), 1, 99);
  g.down = 1;
  g.toGo = Math.min(10, 100 - g.ballOn);
  g.clockRunning = false;
}

// ── opponent offense ─────────────────────────────────────────────────────────

function oppDrive(g: GameState, theirStart: number, rng: Rng, lines: string[]): void {
  const O = TUNING.oppOffense;
  const legend = legendById(g.opponent);
  const r = O.rates[simDifficulty(g)];
  const crowd = g.venue === 'away' ? TUNING.venue.oppAtHome : TUNING.venue.oppOnRoad;
  const off = legend?.offense ?? { td: 1, to: 1 };
  const base = { ...r, td: r.td * off.td * crowd.td, to: r.to * off.to * crowd.to };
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
    lines.push(`They drive ${100 - theirStart} yards for a touchdown (${mins} drive)${xp ? '' : ', extra point missed'}.`);
    startDrive(g, 35);
  } else if (kind === 'fg') {
    g.opp += 3;
    lines.push(`They drive into range and kick a field goal (${mins} drive).`);
    startDrive(g, 35);
  } else if (kind === 'punt') {
    const spot = Math.round(12 + rng() * 18);
    lines.push(`Your defense gets a stop. They punt, and you take over at your ${spot}.`);
    startDrive(g, spot);
  } else {
    const spot = Math.round(25 + rng() * 30);
    lines.push(`Your defense forces a turnover! Ball at the ${fmtSpot(spot)}.`);
    startDrive(g, spot);
  }
}

/** Shared ending for a snap or kick: run the clock, then hand over the ball if needed. */
function afterSnap(g: GameState, secs: number, theirStart: number | null, rng: Rng, lines: string[], opp: string[]): { you: number; opp: number } {
  const halt = tick(g, secs, false, lines);
  const afterYou = { you: g.you, opp: g.opp };
  if (halt === 'final') return afterYou;
  if (halt === 'half') {
    opp.push('Halftime. They receive the second-half kickoff.');
    oppDrive(g, 35, rng, opp);
    return afterYou;
  }
  if (theirStart !== null) oppDrive(g, theirStart, rng, opp);
  return afterYou;
}

function mk(headline: string, lines: string[], tone: Report['tone'], change: Changeover | null, opp: string[], afterYou: { you: number; opp: number }, qb: QbItem[], game: GameState): Report {
  return { headline, lines, tone, change, opp, afterYou, qb, game };
}

// ── between snaps: tempo, timeouts, spike ────────────────────────────────────

export function canTimeout(g: GameState): boolean {
  return g.clockRunning && g.timeouts > 0 && !g.over;
}

export function callTimeout(prev: GameState): GameState {
  const g = clone(prev);
  g.timeouts -= 1;
  g.clockRunning = false;
  return g;
}

/**
 * Time that runs between the last whistle and this snap. Returns a report only if
 * the half or game ends before you can get the snap off.
 */
export function runToSnap(prev: GameState, tempo: Tempo, rng: Rng): { game: GameState; ended: Report | null } {
  const g = clone(prev);
  if (!g.clockRunning) return { game: g, ended: null };
  const lines: string[] = [];
  const opp: string[] = [];
  const secs = tempo === 'hurry' ? TUNING.clock.hurry : TUNING.clock.huddle;
  const halt = tick(g, secs, false, lines);
  if (!halt) return { game: g, ended: null };
  const afterYou = { you: g.you, opp: g.opp };
  if (halt === 'half') {
    lines.push('The clock runs out on the half before you get the snap off.');
    opp.push('Halftime. They receive the second-half kickoff.');
    oppDrive(g, 35, rng, opp);
    return { game: g, ended: mk('Halftime', lines, 'neutral', null, opp, afterYou, [], g) };
  }
  lines.push('The clock runs out.');
  return { game: g, ended: mk('Final', lines, 'neutral', null, opp, afterYou, [], g) };
}

export function canSpike(g: GameState): boolean {
  return g.clockRunning && g.down < 4 && !g.over;
}

export function spike(prev: GameState, rng: Rng): Report {
  const g = clone(prev);
  const lines = ['Hurry to the line and spike it. Clock stopped.'];
  const opp: string[] = [];
  const halt = tick(g, TUNING.clock.spike, false, lines);
  g.down += 1;
  g.clockRunning = false;
  g.stats.att += 1;
  const afterYou = { you: g.you, opp: g.opp };
  if (halt === 'half') {
    opp.push('Halftime. They receive the second-half kickoff.');
    oppDrive(g, 35, rng, opp);
  }
  return mk('Spike', lines, 'neutral', null, opp, afterYou, [], g);
}

export function canKneel(g: GameState): boolean {
  return (g.quarter === 4 || g.quarter === 2) && g.clock <= 150 && g.you > g.opp && !g.over;
}

// ── your snaps ───────────────────────────────────────────────────────────────

/** What a throw is worth on average in this situation: yards, plus the chains, minus the risk of a pick. */
export function optionValue(o: ReadOption, g: GameState): number {
  const R = TUNING.read;
  let v = o.gain;
  if (o.gain >= 100 - g.ballOn) v += R.tdBonus;
  else if (o.gain >= g.toGo) v += g.down >= 3 ? R.conversionBonus : R.firstDownBonus;
  else if (g.down >= 3) v *= R.shortOfSticks[g.down] ?? 1;
  return o.pCatch * v - o.pInt * R.intCost;
}

export interface ReadVerdict {
  verdict: 'best' | 'missed' | 'ok';
  note: string;
  /** The best throw on the field, and why it was there. */
  open: { label: string; who: string; why: string; yours: string | null } | null;
}

const ROLE_WORD: Record<DefRole, string> = {
  DE_L: 'defensive end', DT_L: 'defensive tackle', DT_R: 'defensive tackle', DE_R: 'defensive end',
  WILL: 'linebacker', MIKE: 'middle linebacker', CB_L: 'cornerback', CB_R: 'cornerback', NB: 'nickel back', SS: 'strong safety', FS: 'free safety',
};

/** Plain-language reason a throw was there: how he was covered, how open, and what it was worth. */
function whyOpen(o: ReadOption, g: GameState): string {
  const c = o.cover;
  const yd = (n: number) => `${n.toFixed(1)} yds`;
  const who = (r: DefRole | null) => (r ? `the ${ROLE_WORD[r]}` : 'nobody');
  const parts: string[] = [];
  if (c.how === 'man') {
    parts.push(c.dist >= 2 ? `Man coverage: he had ${yd(c.dist)} on ${who(c.role)} at the catch point.` : `Man coverage: ${who(c.role)} was on his hip (${yd(c.dist)}).`);
    if (c.help && o.sep < c.dist - 0.5) parts.push(`Closest help: ${who(c.help)}, ${yd(o.sep)} away.`);
  } else if (c.how === 'zone') {
    parts.push(o.sep >= 3 ? `Zone: he sat in a soft spot; the closest defender, ${who(c.role)}, was ${yd(o.sep)} away.` : `Zone: ${who(c.role)} was ${yd(o.sep)} away.`);
  } else {
    parts.push(`Nobody was assigned to him; the closest defender was ${yd(o.sep)} away.`);
  }
  if (o.type === 'lob') parts.push(c.under && c.dist < 3 ? 'The defender was trailing underneath, so a lob drops it in over him.' : 'A lob gives him time to run under it.');
  else parts.push(o.gain < 12 ? 'A bullet gets it there before the defense can close.' : 'A bullet fits it in on time.');
  const yds = Math.round(o.gain);
  if (o.gain >= 100 - g.ballOn) parts.push('It was a touchdown look.');
  else if (o.gain >= g.toGo && g.down >= 3) parts.push(`~${yds} yds converts ${ORD[g.down]} & ${g.toGo}.`);
  else if (o.gain >= 20) parts.push(`A ~${yds}-yd shot.`);
  else if (o.gain >= g.toGo) parts.push(`~${yds} yds is a first down.`);
  if (o.pInt >= 0.1) parts.push(`Pick risk ${pct(o.pInt)}.`);
  return parts.join(' ');
}

const pct = (p: number) => `${Math.round(p * 100)}%`;
const odds = (o: ReadOption) => `${pct(o.pCatch)} catch, ~${Math.round(o.gain)} yds`;
function describe(o: ReadOption): string {
  const name = o.route ? o.route.replace(/([A-Z])/g, ' $1').toLowerCase() : '';
  const route = o.route && o.route !== 'custom' ? ` on the ${name}` : '';
  const risk = o.lane ? ', throwing lane jumped' : o.pInt >= 0.1 ? `, ${pct(o.pInt)} pick risk` : '';
  return `${SLOT_NAME[o.slot]}${route}, ${o.type} (${odds(o)}${risk})`;
}

/** Grades the decision at release against every throw that was available. */
export function readVerdict(g: GameState, o: PlayOutcome): ReadVerdict | null {
  const r = o.read;
  if (!r || r.options.length === 0) return null;
  const R = TUNING.read;
  const scored = r.options.map((x) => ({ x, v: optionValue(x, g) })).sort((a, b) => b.v - a.v);
  const mine = scored.find((s) => s.x.slot === r.target && s.x.type === r.type);
  if (!mine) return null;
  const best = scored[0];
  const receivers = new Set(r.options.map((x) => x.slot)).size;
  const sameThrow = best === mine;
  const open = receivers < 2 ? null : {
    label: best.x.pCatch >= R.missMinCatch ? 'Open man' : 'Best option (nobody open)',
    who: describe(best.x),
    why: whyOpen(best.x, g),
    yours: sameThrow ? null : `${SLOT_NAME[mine.x.slot]}, ${mine.x.type}: ${odds(mine.x)}${mine.x.lane ? ', throwing lane jumped' : mine.x.pInt >= 0.1 ? `, ${pct(mine.x.pInt)} pick risk` : ''}.`,
  };
  if (mine.v >= best.v - R.bestMargin) {
    const alt = scored.find((s) => s.x.slot !== r.target);
    if (receivers < 2) return { verdict: 'ok', note: '', open };
    return { verdict: 'best', note: `Read: your throw was the best option on the field${alt ? `. Next best: ${describe(alt.x)}` : ''}.`, open };
  }
  if (best.x.slot === r.target) {
    const other = best.x.type === 'lob' ? 'A lob' : 'A bullet';
    return { verdict: 'ok', note: `Right receiver. ${other} was worth more: ${odds(best.x)} vs. ${odds(mine.x)}.`, open };
  }
  // "Open" means clearly more valuable AND about as catchable: passing up a deep shot for a safe throw isn't a miss.
  if (best.v - mine.v >= R.missMargin && best.x.pCatch >= R.missMinCatch && best.x.pCatch >= mine.x.pCatch - R.missCatchSlack) {
    return { verdict: 'missed', note: `Better option: ${describe(best.x)}. Your throw: ${odds(mine.x)}.`, open };
  }
  if (best.x.pCatch < mine.x.pCatch - R.missCatchSlack) {
    return { verdict: 'ok', note: `Safe throw. A bigger shot was there: ${describe(best.x)}.`, open };
  }
  return { verdict: 'ok', note: `Reasonable throw. Slightly better: ${describe(best.x)}.`, open };
}

function score(g: GameState, kind: 'run' | 'pass', o: PlayOutcome, firstDown: boolean, audibled: boolean, qbRun: boolean): QbItem[] {
  const Q = TUNING.qbScore;
  const st = g.stats;
  const items: QbItem[] = [];
  const mult = Q.difficultyMult[g.difficulty];
  let raw = 0;
  const add = (label: string, pts: number) => {
    if (pts === 0) return;
    raw += pts;
    items.push({ label, pts: Math.round(pts * mult) });
  };
  st.plays += 1;

  if (o.kind === 'complete' || o.kind === 'incomplete' || o.kind === 'int') st.att += 1;
  if (o.kind === 'complete') {
    st.cmp += 1;
    st.yds += o.yards;
    add('Completion', Q.completion + Q.perPassYard * Math.max(0, o.yards));
    if (o.td) {
      st.td += 1;
      add('TD pass', Q.passTd);
    }
  }
  if (o.kind === 'int') {
    st.int += 1;
    add('Interception', Q.interception);
  }
  if (o.kind === 'sack') {
    st.sacks += 1;
    st.sackYds += -o.yards;
    add('Sack', Q.sack);
  }
  if (o.kind === 'run' && qbRun) {
    st.rushAtt += 1;
    st.rushYds += o.yards;
    if (o.td) st.rushTd += 1;
  }
  if (o.kind === 'run') {
    add(o.scramble ? 'Scramble' : 'Run', (o.scramble ? Q.perScrambleYard : Q.perRunYard) * o.yards);
    if (o.td) add('TD run', Q.runTd);
  }
  const v = readVerdict(g, o);
  if (o.read) {
    g.feats.readStreak = v?.verdict === 'best' ? g.feats.readStreak + 1 : 0;
    g.feats.bestReadStreak = Math.max(g.feats.bestReadStreak, g.feats.readStreak);
  }
  if (v?.verdict === 'best') {
    st.bestReads += 1;
    add('Best read', Q.bestRead);
  } else if (v?.verdict === 'missed') {
    add('Missed the open man', Q.missedOpenMan);
  }
  if (firstDown && g.down >= 3 && !o.td) {
    g.feats.conversions += 1;
    add(`${ORD[g.down]}-down conversion`, Q.thirdDownConversion);
  }
  if (audibled && (firstDown || o.td)) add(kind === 'run' ? 'Good check to the run' : 'Good check to the pass', Q.goodCheck);
  st.points += items.reduce((s, i) => s + i.pts, 0);
  st.rawPoints += raw;
  return items;
}

export function applySnap(prev: GameState, kind: 'run' | 'pass', playId: string, o: PlayOutcome, rng: Rng, audibled = false, blitz = false): Report {
  const g = clone(prev);
  trackDeficit(g);
  const before = { you: g.you, opp: g.opp };
  if (o.kind === 'complete' && o.td && blitz) g.feats.blitzTd += 1;
  g.recent = [...g.recent, kind].slice(-12);
  g.recentPlays = [...g.recentPlays, playId].slice(-8);
  if (o.read) g.targets = [...g.targets, o.read.target].slice(-10);
  const lines: string[] = [o.note];
  const opp: string[] = [];
  const C = TUNING.clock;
  const stops = o.kind === 'incomplete' || o.kind === 'throwaway' || !!o.oob;
  const playSecs = o.kind === 'incomplete' || o.kind === 'throwaway' ? C.incomplete : (o.airYards ?? 0) > 20 ? C.deepPlay : C.play;
  g.clockRunning = !stops;

  const firstDown = o.kind !== 'int' && !o.td && o.yards >= g.toGo;
  const qb = score(g, kind, o, firstDown, audibled, !!o.scramble || playId === 'sneak');
  const read = readVerdict(g, o);
  // The full breakdown shows under the defense reveal; only add a line when there's no breakdown.
  if (read?.note && !read.open) lines.push(read.note);

  if (o.kind === 'int') {
    const spot = g.ballOn + (o.intAt ?? 10);
    const theirStart = spot >= 100 ? 20 : 100 - spot;
    lines.push(spot >= 100 ? 'Picked in the end zone: touchback.' : `They take over at the ${fmtSpot(spot)}.`);
    const a = afterSnap(g, playSecs, theirStart, rng, lines, opp);
    return { ...mk('Interception', lines, 'bad', { banner: 'INTERCEPTED', tone: 'bad' }, opp, a, qb, g), read };
  }

  const newSpot = g.ballOn + o.yards;
  if (newSpot >= 100) {
    const xp = rng() < TUNING.kicking.xp;
    g.you += xp ? 7 : 6;
    trackGoAhead(g, before);
    lines.push(xp ? 'Extra point is good.' : 'Extra point is no good.');
    const a = afterSnap(g, playSecs, 35, rng, lines, opp);
    return { ...mk('Touchdown!', lines, 'good', { banner: 'TOUCHDOWN', tone: 'good' }, opp, a, qb, g), read };
  }
  if (newSpot <= 0) {
    g.opp += 2;
    lines.push('Tackled in your own end zone. You kick it back to them.');
    const a = afterSnap(g, playSecs, 40, rng, lines, opp);
    return { ...mk('Safety', lines, 'bad', { banner: 'SAFETY', tone: 'bad' }, opp, a, qb, g), read };
  }

  g.ballOn = newSpot;
  if (firstDown) {
    g.down = 1;
    g.toGo = Math.min(10, 100 - newSpot);
    const a = afterSnap(g, playSecs, null, rng, lines, opp);
    return { ...mk(o.yards >= 20 ? `Big play: +${o.yards}` : 'First down', lines, 'good', null, opp, a, qb, g), read };
  }
  if (g.down >= 4) {
    lines.push(`They take over at the ${fmtSpot(newSpot)}.`);
    const a = afterSnap(g, playSecs, 100 - newSpot, rng, lines, opp);
    return { ...mk('Turnover on downs', lines, 'bad', { banner: 'TURNOVER ON DOWNS', tone: 'bad' }, opp, a, qb, g), read };
  }
  g.down += 1;
  g.toGo -= o.yards;
  const headline = o.kind === 'sack' ? 'Sacked' : o.kind === 'complete' || o.kind === 'run' ? `${o.yards >= 0 ? '+' : ''}${o.yards} yards` : 'Incomplete';
  const tone: Report['tone'] = o.yards > 0 ? 'good' : o.yards < 0 ? 'bad' : 'neutral';
  const a = afterSnap(g, playSecs, null, rng, lines, opp);
  return { ...mk(headline, lines, tone, null, opp, a, qb, g), read };
}

export function kneel(prev: GameState, rng: Rng): Report {
  const r = applySnap(prev, 'run', 'kneel', { kind: 'run', yards: -1, note: 'Victory formation. Take a knee.' }, rng);
  r.game.stats = { ...prev.stats }; // kneels don't count against the QB
  r.qb = [];
  r.game.clockRunning = true;
  return { ...r, headline: 'Kneel down' };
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

function trackDeficit(g: GameState) {
  if (g.quarter >= 3) g.feats.maxDeficit2H = Math.max(g.feats.maxDeficit2H, g.opp - g.you);
}
function trackGoAhead(g: GameState, before: { you: number; opp: number }) {
  if (g.quarter >= 4 && g.clock <= 120 && before.you <= before.opp && g.you > g.opp) g.feats.goAheadLate = true;
}

export function kickFG(prev: GameState, rng: Rng): Report {
  const g = clone(prev);
  const p = fgChance(g) ?? 0;
  const d = fgDistance(g);
  const lines: string[] = [];
  const opp: string[] = [];
  trackDeficit(g);
  if (rng() < p) {
    const before = { you: g.you, opp: g.opp };
    g.you += 3;
    trackGoAhead(g, before);
    lines.push(`The ${d}-yard field goal is good.`);
    const a = afterSnap(g, TUNING.clock.fg, 35, rng, lines, opp);
    return mk('Field goal good', lines, 'good', { banner: 'IT\'S GOOD', tone: 'good' }, opp, a, [], g);
  }
  const theirStart = Math.max(20, 100 - (g.ballOn - 7));
  lines.push(`The ${d}-yard attempt is no good. They take over at their ${theirStart}.`);
  const a = afterSnap(g, TUNING.clock.fg, theirStart, rng, lines, opp);
  return mk('Field goal missed', lines, 'bad', { banner: 'NO GOOD', tone: 'bad' }, opp, a, [], g);
}

export function punt(prev: GameState, rng: Rng): Report {
  const g = clone(prev);
  const K = TUNING.kicking;
  const net = Math.round(K.puntNet + randn(rng) * K.puntSd);
  const land = g.ballOn + net;
  const theirStart = land >= 100 ? 20 : Math.max(5, 100 - land);
  const lines = [`${net}-yard punt${land >= 100 ? ', touchback' : ''}. They start at their ${theirStart}.`];
  const opp: string[] = [];
  const a = afterSnap(g, TUNING.clock.punt, theirStart, rng, lines, opp);
  return mk('Punt', lines, 'neutral', { banner: 'PUNT', tone: 'neutral' }, opp, a, [], g);
}
