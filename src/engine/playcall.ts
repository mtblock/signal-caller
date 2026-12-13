// Your sideline: offers plays that fit the situation and your offensive style, each with one
// fixed audible to the opposite kind (pass ↔ run), out of the same formation when possible.

import type { Fit, GameState, Play } from './types';
import { TUNING } from '../data/tuning';
import { pickWeighted, type Rng } from './vec';
import { activePlays, STYLES, styleWeight, type PlaybookState } from './playbook';

export interface Offer {
  play: Play;
  audible: Play;
  /** Fits the down and distance (used to highlight plays in full-playbook mode). */
  suggested: boolean;
}

export function fitFor(toGo: number): Fit {
  if (toGo <= 3) return 'short';
  if (toGo <= 7) return 'medium';
  if (toGo <= 12) return 'long';
  return 'xlong';
}

/** Weighted pick: base weight × style, less likely if you've called it recently. */
function pickPlay(rng: Rng, xs: Play[], g: GameState, pb: PlaybookState): Play {
  const [last3, last6] = TUNING.playcall.recentPenalty;
  const recent = g.recentPlays;
  const items: [Play, number][] = xs.map((p) => {
    let w = styleWeight(p, pb.style);
    if (recent.slice(-3).includes(p.id)) w *= last3;
    else if (recent.slice(-6).includes(p.id)) w *= last6;
    return [p, w];
  });
  return pickWeighted(rng, items);
}

export const usable = (p: Play, g: GameState) =>
  !(p.kind === 'run' && p.id === 'sneak' && g.toGo > 2) && !(p.shot && 100 - g.ballOn < TUNING.playcall.shotMinField);

export const fits = (p: Play, g: GameState) => usable(p, g) && p.fits.includes(fitFor(g.toGo));

function candidates(g: GameState, pb: PlaybookState, kind: Play['kind'], formation?: string): Play[] {
  const pool = activePlays(pb).filter((p) => p.kind === kind && usable(p, g) && (!formation || p.formation === formation));
  const fitting = pool.filter((p) => fits(p, g));
  return fitting.length ? fitting : pool;
}

/** Chance one of the offered calls is a run. */
function runChance(g: GameState, pb: PlaybookState): number {
  const R = TUNING.playcall.runChance;
  const trailingLate = g.quarter === 4 && g.clock <= 240 && g.you < g.opp;
  let p: number;
  if (trailingLate || ((g.quarter === 2 || g.quarter === 4) && g.clock <= 120 && g.you <= g.opp)) p = R.hurryUp;
  else if (g.down === 1) p = R.first;
  else if (g.down === 2) p = g.toGo <= 6 ? R.secondShort : R.secondLong;
  else if (g.toGo <= 2) p = R.thirdShort;
  else if (g.toGo <= 5) p = R.thirdMedium;
  else p = R.thirdLong;
  return Math.min(0.95, p * STYLES[pb.style].runMult);
}

export function audibleFor(play: Play, g: GameState, pb: PlaybookState, rng: Rng): Play {
  const other = play.kind === 'pass' ? 'run' : 'pass';
  const same = candidates(g, pb, other, play.formation);
  return pickPlay(rng, same.length ? same : candidates(g, pb, other), g, pb);
}

export function offerPlays(g: GameState, pb: PlaybookState, rng: Rng): Offer[] {
  if (pb.callMode === 'full') {
    // Every active play, suggested ones first.
    return activePlays(pb)
      .filter((p) => usable(p, g))
      .map((play) => ({ play, audible: audibleFor(play, g, pb, rng), suggested: fits(play, g) }))
      .sort((a, b) => Number(b.suggested) - Number(a.suggested));
  }
  const n = pb.callMode;
  const picked: Play[] = [];
  const passes = () => candidates(g, pb, 'pass').filter((p) => !picked.includes(p));
  const runs = () => candidates(g, pb, 'run').filter((p) => !picked.includes(p));
  if (rng() < runChance(g, pb) && runs().length) picked.push(pickPlay(rng, runs(), g, pb));
  // A heavy run style can offer a second run on 3-call mode.
  if (n === 3 && picked.length && rng() < runChance(g, pb) * 0.5 && runs().length) picked.push(pickPlay(rng, runs(), g, pb));
  while (picked.length < n) {
    const pool = passes();
    if (!pool.length) break;
    // Prefer a different formation from what's already offered, for variety.
    const fresh = pool.filter((p) => !picked.some((q) => q.formation === p.formation));
    picked.push(pickPlay(rng, fresh.length ? fresh : pool, g, pb));
  }
  const offers = picked.map((play) => ({ play, audible: audibleFor(play, g, pb, rng), suggested: true }));
  for (let i = offers.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [offers[i], offers[j]] = [offers[j], offers[i]];
  }
  return offers;
}
