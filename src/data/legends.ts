// Legendary defenses: a historic unit's scheme (which calls it leans on) and how good its players were.
// Ratings are 0-99 with 50 as a league-average defense; they stack on top of the chosen difficulty.
// Team and season names only: no real players' names, numbers or logos.

import type { DefCall } from '../engine/types';

export interface DefRatings {
  /** How fast the rush gets home. */
  rush: number;
  /** Tightness in man, how fast zone defenders close, and reaction to the ball. */
  cover: number;
  /** Turning contested throws into interceptions. */
  ballHawk: number;
  /** Yards per carry and stops behind the line. */
  runD: number;
  /** Limits yards after the catch. */
  tackle: number;
  /** How often the pre-snap look is a lie. */
  disguise: number;
}

export interface Legend {
  id: string;
  name: string;
  /** One-line identity on the menu card. */
  tagline: string;
  scheme: string;
  /** Ways to attack it, shown on the menu card. */
  beatIt: string;
  ratings: DefRatings;
  /** Base weight of each defensive call (replaces the normal mix). Situation still shapes it. */
  calls: Record<string, number>;
  /** Their offense: multiplies touchdown and turnover rates in simulated drives. */
  offense: { td: number; to: number };
  /** Reads your tendencies every game, at every difficulty. */
  adapts?: boolean;
  /** Takes away your favorite receiver with a bracket. */
  takeaway?: boolean;
  /** Uniform colors for their players on the field (colors only). */
  colors: TeamColors;
}

export interface TeamColors {
  jersey: string;
  trim: string;
  pants: string;
  helmet: string;
  stripe: string;
}

/** A standard opponent's uniform. */
export const STANDARD_COLORS: TeamColors = { jersey: '#c62828', trim: '#111111', pants: '#e8e8e8', helmet: '#1c1c1c', stripe: '#e53935' };

/** The sim adjustments a legend's ratings produce. Neutral values change nothing. */
export interface DefMods {
  /** Seconds added to the time the rush needs (negative = faster). */
  pressure: number;
  speed: number;
  react: number;
  manLag: number;
  squeeze: number;
  ballHawk: number;
  runStop: number;
  tfl: number;
  tackling: number;
  disguise: number;
}

export const NO_MODS: DefMods = { pressure: 0, speed: 1, react: 0, manLag: 1, squeeze: 0, ballHawk: 1, runStop: 0, tfl: 0, tackling: 1, disguise: 0 };

/** Converts ratings to sim adjustments: 50 is neutral, 99 is the top of the scale. */
export function modsFor(r: DefRatings): DefMods {
  const k = (v: number) => (v - 50) / 50;
  return {
    pressure: -0.42 * k(r.rush),
    speed: 1 + 0.04 * k(r.cover),
    react: -0.04 * k(r.cover),
    manLag: Math.max(0.4, 1 - 0.32 * k(r.cover)),
    squeeze: 0.03 * k(r.cover),
    ballHawk: Math.max(0.5, 1 + 0.4 * k(r.ballHawk)),
    runStop: 1.1 * k(r.runD),
    tfl: 0.03 * k(r.runD),
    tackling: Math.max(0.5, 1 - 0.3 * k(r.tackle)),
    disguise: 0.35 * k(r.disguise),
  };
}

// ── signature calls ──────────────────────────────────────────────────────────

export const LEGEND_CALLS: DefCall[] = [
  {
    id: 'bear46', name: '46 Defense', shell: 1, box: 8, blitz: true, press: true,
    assign: {
      CB_L: { kind: 'man', target: 'L1' }, CB_R: { kind: 'man', target: 'R1' }, NB: { kind: 'man', target: 'L2' },
      SS: { kind: 'man', target: 'R2' }, MIKE: { kind: 'man', target: 'RB' }, FS: { kind: 'zone', zone: 'deepMid' },
    },
    mug: ['WILL'],
    desc: 'Eight in the box, the line covering the center and both guards, a linebacker coming off the edge. Man coverage behind it with one deep safety.',
    beatIt: 'Hot routes and quick slants into the space the blitzer leaves. Linebackers and safeties are covering slots: win with speed in the slot.',
  },
  {
    id: 'bear46Max', name: '46 Max Blitz', shell: 0, box: 8, blitz: true, press: true,
    assign: {
      CB_L: { kind: 'man', target: 'L1' }, CB_R: { kind: 'man', target: 'R1' }, NB: { kind: 'man', target: 'L2' },
      SS: { kind: 'man', target: 'R2' }, FS: { kind: 'man', target: 'RB' },
    },
    mug: ['WILL', 'MIKE'],
    desc: 'Both linebackers blitz behind the four-man line. Six rushers, man everywhere, nobody deep.',
    beatIt: 'Get it out now. A slant or fade beats single coverage with no safety help: one missed tackle is six points.',
  },
  {
    id: 'zeroOverload', name: 'Cover 0 Overload', shell: 0, box: 8, blitz: true, press: true,
    assign: {
      CB_L: { kind: 'man', target: 'L1' }, CB_R: { kind: 'man', target: 'R1' }, SS: { kind: 'man', target: 'L2' },
      FS: { kind: 'man', target: 'R2' }, WILL: { kind: 'man', target: 'RB' },
    },
    mug: ['NB', 'MIKE', 'WILL', 'SS'],
    desc: 'Seven on the line before the snap, six of them come. Pure man behind it, no safety.',
    beatIt: 'Identify the hot read before the snap and throw it on rhythm. Any receiver who wins clean is gone.',
  },
  {
    id: 'simPressure', name: 'Simulated Pressure', shell: 1, box: 7, blitz: false, press: false,
    assign: {
      CB_L: { kind: 'zone', zone: 'deepL3' }, FS: { kind: 'zone', zone: 'deepM3' }, CB_R: { kind: 'zone', zone: 'deepR3' },
      DE_L: { kind: 'zone', zone: 'hookL' }, WILL: { kind: 'zone', zone: 'hookR' }, NB: { kind: 'zone', zone: 'cflatL' }, SS: { kind: 'zone', zone: 'cflatR' },
    },
    mug: ['NB', 'MIKE', 'WILL', 'SS'],
    desc: 'Shows the same seven-man blitz look, then only four rush: a defensive end drops into the hot throw while Cover 3 plays behind.',
    beatIt: 'The hot throw is where the dropping end lands. Hold it a beat: you have time, and the seams behind the droppers are open.',
  },
];

// ── the legends ──────────────────────────────────────────────────────────────

const NO_EXOTICS = { bear46: 0, bear46Max: 0, zeroOverload: 0, simPressure: 0 };

export const LEGENDS: Legend[] = [
  {
    id: 'bears85', name: '1985 Chicago Bears', tagline: 'The 46. Eight in the box and coming every down.',
    scheme: 'The 46 defense: the line covers the center and both guards, a safety walks down, and linebackers blitz from everywhere with man coverage behind it.',
    beatIt: 'Quick throws and hot routes. Slot receivers draw linebackers and safeties in man. Runs into eight-man boxes go nowhere.',
    ratings: { rush: 97, cover: 78, ballHawk: 88, runD: 96, tackle: 90, disguise: 55 },
    calls: { ...NO_EXOTICS, bear46: 30, bear46Max: 10, cover1: 12, cover1Blitz: 6, cover3: 10, cover2: 6, twoMan: 3, cover0: 4, runBlitz: 8, fireZone: 0, quarters: 0, tampa2: 0, prevent: 0.2 },
    colors: { jersey: '#0b1c3d', trim: '#e9661e', pants: '#ffffff', helmet: '#0b1c3d', stripe: '#e9661e' },
    offense: { td: 1.15, to: 0.9 },
  },
  {
    id: 'steelers76', name: '1976 Pittsburgh Steelers', tagline: 'Four rushers is plenty. Cover 2 and hit you.',
    scheme: 'A four-man line that wins on its own, with Cover 2 and big, physical corners. They rarely blitz because they rarely need to.',
    beatIt: 'Cover 2 holes: the deep middle between the safeties and the sideline hole behind the corner. Few blitzes means few hot throws.',
    ratings: { rush: 88, cover: 85, ballHawk: 82, runD: 92, tackle: 90, disguise: 45 },
    calls: { ...NO_EXOTICS, cover2: 34, cover3: 18, cover1: 10, twoMan: 4, cover1Blitz: 3, fireZone: 2, runBlitz: 5, cover0: 1, quarters: 0, tampa2: 0, prevent: 0.3 },
    colors: { jersey: '#111111', trim: '#f2b632', pants: '#f2b632', helmet: '#111111', stripe: '#f2b632' },
    offense: { td: 1.0, to: 0.95 },
  },
  {
    id: 'giants86', name: '1986 New York Giants', tagline: 'A 3-4 built around the best edge rusher in football.',
    scheme: 'A 3-4 front with outside linebackers who rush or drop, Cover 3 and Cover 1 behind it, and a defense that wins on run downs.',
    beatIt: 'Play-action against their run defense, quick game against the outside-linebacker blitz. Their corners are good, not great.',
    ratings: { rush: 94, cover: 76, ballHawk: 70, runD: 93, tackle: 90, disguise: 60 },
    calls: { ...NO_EXOTICS, cover3: 22, cover1: 16, cover1Blitz: 12, fireZone: 12, cover2: 8, runBlitz: 8, cover0: 5, twoMan: 3, quarters: 0, tampa2: 0, prevent: 0.3 },
    colors: { jersey: '#1438a6', trim: '#e8e8e8', pants: '#e8e8e8', helmet: '#1438a6', stripe: '#c8102e' },
    offense: { td: 1.05, to: 0.85 },
  },
  {
    id: 'ravens00', name: '2000 Baltimore Ravens', tagline: 'You will not run the ball.',
    scheme: 'A 4-3 with huge tackles keeping the linebackers clean. Best run defense ever; a sound mix of Cover 3, Cover 1 and quarters.',
    beatIt: 'Throw on first down. Their coverage is very good but beatable; their run defense is not.',
    ratings: { rush: 82, cover: 84, ballHawk: 85, runD: 99, tackle: 95, disguise: 60 },
    calls: { ...NO_EXOTICS, cover3: 22, cover1: 18, runBlitz: 10, quarters: 10, cover2: 8, cover1Blitz: 8, fireZone: 6, twoMan: 4, cover0: 3, tampa2: 2, prevent: 0.3 },
    colors: { jersey: '#2b1a5e', trim: '#d4a017', pants: '#111111', helmet: '#111111', stripe: '#2b1a5e' },
    offense: { td: 0.85, to: 0.9 },
  },
  {
    id: 'bucs02', name: '2002 Tampa Bay Buccaneers', tagline: 'Tampa 2: speed everywhere, every ball contested.',
    scheme: 'Tampa 2: a fast four-man rush, the middle linebacker running the deep middle, and defenders who break on the ball and take it away.',
    beatIt: 'Corners and deep outs behind the flat defenders, hooks the Mike vacates. Throws over the middle get picked.',
    ratings: { rush: 88, cover: 88, ballHawk: 92, runD: 80, tackle: 88, disguise: 50 },
    calls: { ...NO_EXOTICS, tampa2: 40, cover2: 12, cover3: 14, cover1: 6, quarters: 4, twoMan: 3, fireZone: 3, cover1Blitz: 2, runBlitz: 3, cover0: 1, prevent: 0.3 },
    colors: { jersey: '#c8102e', trim: '#ffffff', pants: '#6d6a63', helmet: '#6d6a63', stripe: '#c8102e' },
    offense: { td: 0.95, to: 0.95 },
  },
  {
    id: 'patriots03', name: '2003 New England Patriots', tagline: 'Takes away whatever you like most.',
    scheme: 'A game-plan defense: different looks every week, disguised shells, and your favorite receiver bracketed once you lean on him.',
    beatIt: 'Spread the ball around. If they bracket a receiver, someone else is in single coverage; vary run and pass so they can’t sit on either.',
    ratings: { rush: 78, cover: 86, ballHawk: 88, runD: 82, tackle: 85, disguise: 90 },
    calls: { ...NO_EXOTICS, cover1: 22, twoMan: 12, quarters: 12, cover3: 12, cover2: 10, fireZone: 8, cover1Blitz: 8, cover0: 3, tampa2: 4, runBlitz: 4, prevent: 0.3 },
    colors: { jersey: '#0a2240', trim: '#c8102e', pants: '#b0b7bc', helmet: '#b0b7bc', stripe: '#c8102e' },
    offense: { td: 1.0, to: 0.85 },
    adapts: true,
    takeaway: true,
  },
  {
    id: 'seahawks13', name: '2013 Seattle Seahawks', tagline: 'Cover 3, press corners, and they hit you.',
    scheme: 'Single-high almost every snap: Cover 3 and Cover 1 with long, physical corners and a center fielder who covers everything deep.',
    beatIt: 'Seams and in-breakers underneath the deep thirds. Don’t expect much after the catch.',
    ratings: { rush: 82, cover: 95, ballHawk: 90, runD: 85, tackle: 92, disguise: 50 },
    calls: { ...NO_EXOTICS, cover3: 48, cover1: 24, cover1Blitz: 4, fireZone: 4, cover2: 3, quarters: 3, twoMan: 2, runBlitz: 4, cover0: 2, tampa2: 0, prevent: 0.2 },
    colors: { jersey: '#0c2340', trim: '#69be28', pants: '#0c2340', helmet: '#0c2340', stripe: '#69be28' },
    offense: { td: 1.1, to: 0.85 },
  },
  {
    id: 'vikings23', name: '2023 Minnesota Vikings', tagline: 'Seven on the line. Who’s really coming?',
    scheme: 'Pressure by confusion: seven defenders crowd the line before the snap, then either six come with nobody deep or four come and the rest drop.',
    beatIt: 'You can’t tell before the snap, so have a hot read on every play. When they drop, the seams behind the droppers are open.',
    ratings: { rush: 74, cover: 70, ballHawk: 76, runD: 72, tackle: 72, disguise: 97 },
    calls: { zeroOverload: 18, simPressure: 20, bear46: 0, bear46Max: 0, cover0: 6, fireZone: 10, cover1Blitz: 8, cover1: 10, cover3: 8, quarters: 8, twoMan: 4, cover2: 4, runBlitz: 4, tampa2: 0, prevent: 0.2 },
    colors: { jersey: '#4f2683', trim: '#ffc62f', pants: '#ffffff', helmet: '#4f2683', stripe: '#ffc62f' },
    offense: { td: 0.95, to: 1.0 },
  },
];

export const legendById = (id: string | null | undefined): Legend | null => LEGENDS.find((l) => l.id === id) ?? null;
export const legendMods = (id: string | null | undefined): DefMods => {
  const l = legendById(id);
  return l ? modsFor(l.ratings) : NO_MODS;
};
