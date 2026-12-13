// The legends ladder: beat each legendary defense to unlock the next. Easiest first, the '85 Bears last.

import type { Difficulty } from '../engine/types';

export interface Rung {
  id: string;
  /** Difficulty you must win on (or harder) to count as beating it. Legend games are always 'legend'. */
  min: Difficulty;
  minLabel: string;
}

export const LADDER: Rung[] = [
  { id: 'vikings23', min: 'legend', minLabel: 'Legend' },
  { id: 'bucs02', min: 'legend', minLabel: 'Legend' },
  { id: 'steelers76', min: 'legend', minLabel: 'Legend' },
  { id: 'giants86', min: 'legend', minLabel: 'Legend' },
  { id: 'patriots03', min: 'legend', minLabel: 'Legend' },
  { id: 'seahawks13', min: 'legend', minLabel: 'Legend' },
  { id: 'ravens00', min: 'legend', minLabel: 'Legend' },
  { id: 'bears85', min: 'legend', minLabel: 'Legend' },
];
