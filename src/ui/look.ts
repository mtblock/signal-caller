// Turns your equipped cosmetics (and the opponent) into the colors the field draws with.

import { byId, DEFAULT_LOOK, type Slot } from '../data/cosmetics';
import { legendById, STANDARD_COLORS, type TeamColors } from '../data/legends';
import type { GameState } from '../engine/types';
import type { Uniform } from './sprites';

export interface FieldLook {
  you: Uniform;
  them: Uniform;
  turf: { colors: string[]; pattern: string };
  endzone: { yours: string; theirs: string; accent: string; theirAccent: string; pattern: string };
  /** Crowd colors; empty = the default mixed crowd. */
  crowd: string[];
  yourName: string;
  theirName: string;
}

const pick = (look: Record<Slot, string>, slot: Slot) => byId(look[slot]) ?? byId(DEFAULT_LOOK[slot])!;

export function yourUniform(look: Record<Slot, string>): Uniform {
  const [J, n, P, socks] = pick(look, 'jersey').colors;
  const [H, h] = pick(look, 'helmet').colors;
  const m = pick(look, 'facemask').colors[0];
  const sl = pick(look, 'sleeves').colors[0];
  const so = pick(look, 'socks').colors[0];
  const k = pick(look, 'cleats').colors[0];
  return {
    o: '#0b0b14', H, h, m, J, n, P, k,
    w: so === 'uniform' ? socks : so,
    a: sl === 'team' ? J : sl,
  };
}

export function teamUniform(c: TeamColors): Uniform {
  return { o: '#0b0b14', H: c.helmet, h: c.stripe, m: '#9e9e9e', J: c.jersey, n: c.trim, P: c.pants, w: c.jersey, k: '#141414' };
}

export function fieldLook(look: Record<Slot, string>, g: Pick<GameState, 'opponent' | 'venue'>, name: string): FieldLook {
  const you = yourUniform(look);
  const legend = legendById(g.opponent);
  const tc = legend?.colors ?? STANDARD_COLORS;
  const them = teamUniform(tc);
  const ez = pick(look, 'endzone');
  const color = (c: string) => (c === 'team' ? you.J : c === 'opp' ? tc.jersey : c);
  const cr = pick(look, 'crowd');
  // On the road it's their crowd, in their colors.
  const crowd = g.venue === 'away'
    ? [tc.jersey, tc.trim, tc.jersey, tc.pants]
    : cr.colors.map((c) => (c === 'team' ? [you.J, you.n, you.J, you.P] : [c])).flat();
  return {
    you, them,
    turf: { colors: pick(look, 'turf').colors, pattern: pick(look, 'turf').pattern ?? 'stripes' },
    endzone: { yours: color(ez.colors[0]), theirs: color(ez.colors[1]), accent: you.n, theirAccent: tc.trim, pattern: ez.pattern ?? 'solid' },
    crowd,
    yourName: (name && name !== 'YOU' ? name : 'SIGNAL CALLER').toUpperCase().slice(0, 14),
    theirName: legend ? legend.name.replace(/^\d{4} /, '').split(' ').slice(0, -1).join(' ').toUpperCase() : 'VISITORS',
  };
}
