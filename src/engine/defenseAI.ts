import type { DefCall, GameState } from './types';
import { DEF_CALLS } from '../data/defense';
import { TUNING } from '../data/tuning';
import { legendById } from '../data/legends';
import { pickWeighted, type Rng } from './vec';

/** Which situational buckets apply right now. */
export function situations(g: GameState): string[] {
  const s: string[] = [];
  const short = g.toGo <= 2;
  const long = g.toGo >= 7;
  if (g.down === 1) s.push('firstDown');
  if (g.down === 2) s.push(long ? 'secondLong' : g.toGo <= 3 ? 'secondShort' : '');
  if (g.down >= 3) s.push(short ? 'thirdShort' : long ? 'thirdLong' : 'thirdMedium');
  const goal = g.ballOn + g.toGo >= 100;
  if (goal && g.ballOn >= 95) s.push('goalLine');
  else if (g.ballOn >= 80) s.push('redZone');
  const late = (g.quarter === 2 || g.quarter === 4) && g.clock <= 120;
  const lead = g.opp - g.you;
  if ((g.quarter === 4 && g.clock <= 300 && lead >= 9) || (g.quarter === 2 && g.clock <= 30 && g.ballOn < 60)) s.push('protectLead');
  else if (late && lead >= 0) s.push('twoMinute');
  return s.filter(Boolean);
}

export function pickDefense(g: GameState, rng: Rng, hurry = false): DefCall {
  const A = TUNING.ai;
  const sits = situations(g);
  // In hurry-up the defense can't get its best call in.
  const strength = A.situationalStrength[g.difficulty] * (hurry ? TUNING.hurryUp.situationalMult : 1);

  const legend = legendById(g.opponent);
  let adapt: Record<string, number> = {};
  if ((g.difficulty === 'allpro' || g.difficulty === 'legend' || legend?.adapts) && g.recent.length >= A.adapt.window) {
    const w = g.recent.slice(-A.adapt.window);
    const passRate = w.filter((x) => x === 'pass').length / w.length;
    if (passRate >= A.adapt.passHeavyAt) adapt = A.adapt.passHeavy;
    else if (1 - passRate >= A.adapt.runHeavyAt) adapt = A.adapt.runHeavy;
  }

  const items: [DefCall, number][] = DEF_CALLS.map((c) => {
    let w = legend ? legend.calls[c.id] ?? 0 : A.base[c.id] ?? 1;
    for (const k of sits) w *= Math.pow(A.situational[k]?.[c.id] ?? 1, strength);
    w *= adapt[c.id] ?? 1;
    return [c, w];
  });
  return pickWeighted(rng, items);
}
