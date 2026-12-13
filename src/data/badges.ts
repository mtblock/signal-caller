// Badges: achievements earned in games or over a career. Any earned badge can be shown next to
// your name (your "username badge" for leaderboards).

import type { Difficulty, GameState } from '../engine/types';
import { LADDER } from './ladder';
import { legendById } from './legends';
import type { GolfCareer, RoundSummary } from '../golf/stats';

export type BadgeShape = 'shield' | 'medal' | 'star' | 'hex' | 'diamond' | 'pennant' | 'laurel' | 'octagon' | 'rosette' | 'circle';
export type Emblem =
  | 'none' | 'football' | 'helmet' | 'goalpost' | 'flame' | 'crown' | 'bolt' | 'eye' | 'clock' | 'target' | 'lock' | 'moon'
  | 'road' | 'trophy' | 'star' | 'flag' | 'golfball' | 'bird' | 'eagle' | 'ace' | 'sand' | 'club' | 'calendar' | 'fist' | 'mountain' | 'chain';
export type Tier = 'bronze' | 'silver' | 'gold' | 'platinum';
export type Sport = 'football' | 'golf' | 'all';

export interface BadgeIcon {
  shape: BadgeShape;
  /** Main field color. */
  color: string;
  emblem: Emblem;
  /** Short text: on a ribbon under the emblem, or big in the middle when there's no emblem. */
  text?: string;
  /** Metal rim. */
  tier?: Tier;
}

/** What a finished game looked like, for checking badges. */
export interface GameSummary {
  g: GameState;
  win: boolean;
  rating: number | null;
  grade: string;
}

export interface CareerTotals {
  games: number;
  wins: number;
  td: number;
  /** Longest run of consecutive wins. */
  bestStreak: number;
  /** Games with a perfect 158.3 passer rating. */
  perfectGames: number;
}

/** A perfect passer rating: every component maxed (10+ attempts). */
export const isPerfectRating = (s: GameSummary) => s.g.stats.att >= 10 && (s.rating ?? 0) >= 158.3;

export interface Badge {
  id: string;
  sport: Sport;
  name: string;
  /** How to earn it. */
  desc: string;
  icon: BadgeIcon;
  game?: (s: GameSummary) => boolean;
  career?: (c: CareerTotals) => boolean;
  /** Progress toward a career badge: [have, need]. */
  progress?: (c: CareerTotals) => [number, number];
  golfRound?: (r: RoundSummary) => boolean;
  golfCareer?: (c: GolfCareer) => boolean;
  golfProgress?: (c: GolfCareer) => [number, number];
}

const atLeast = (d: Difficulty, min: Difficulty) => ['rookie', 'pro', 'allpro', 'legend'].indexOf(d) >= ['rookie', 'pro', 'allpro', 'legend'].indexOf(min);

export const BADGES: Badge[] = [
  { sport: 'football', id: 'firstWin', name: 'First W', desc: 'Win a game.', icon: { shape: 'medal', color: '#2f8f46', emblem: 'football', tier: 'bronze' }, game: (s) => s.win },
  { sport: 'football', id: 'roadWarrior', name: 'Road Warrior', desc: 'Win an away game.', icon: { shape: 'shield', color: '#5d636b', emblem: 'road' }, game: (s) => s.win && s.g.venue === 'away' },
  { sport: 'football', id: 'primetime', name: 'Primetime', desc: 'Win a night game.', icon: { shape: 'octagon', color: '#14182e', emblem: 'moon', tier: 'silver' }, game: (s) => s.win && s.g.kickoff === 'night' },
  { sport: 'football', id: 'shutout', name: 'Goose Egg', desc: 'Win without allowing a point.', icon: { shape: 'hex', color: '#141414', emblem: 'lock', text: '0' }, game: (s) => s.win && s.g.opp === 0 },
  { sport: 'football', id: 'airShow', name: 'Air Show', desc: 'Throw 4 or more touchdown passes in a game.', icon: { shape: 'star', color: '#3d8fd6', emblem: 'football', text: '4 TD', tier: 'silver' }, game: (s) => s.g.stats.td >= 4 },
  { sport: 'football', id: 'threeHundred', name: '300 Club', desc: 'Throw for 300 or more yards in a game.', icon: { shape: 'pennant', color: '#e0591a', emblem: 'none', text: '300' }, game: (s) => s.g.stats.yds >= 300 },
  { sport: 'football', id: 'perfect', name: 'Elite Passer', desc: 'Post a passer rating of 140 or better (15+ attempts).', icon: { shape: 'diamond', color: '#b98a12', emblem: 'target', tier: 'gold' }, game: (s) => s.g.stats.att >= 15 && (s.rating ?? 0) >= 140 },
  { sport: 'football', id: 'clean', name: 'Clean Jersey', desc: 'Win without throwing an interception or taking a sack.', icon: { shape: 'shield', color: '#e9edf2', emblem: 'helmet', tier: 'silver' }, game: (s) => s.win && s.g.stats.int === 0 && s.g.stats.sacks === 0 && s.g.stats.att >= 10 },
  { sport: 'football', id: 'moneyDown', name: 'Money Down', desc: 'Convert 4 or more third or fourth downs in a game.', icon: { shape: 'circle', color: '#22794a', emblem: 'chain', text: '3RD' }, game: (s) => (s.g.feats?.conversions ?? 0) >= 4 },
  { sport: 'football', id: 'filmRoom', name: 'Film Room', desc: 'Make the best read 5 throws in a row.', icon: { shape: 'hex', color: '#5b3fd6', emblem: 'eye' }, game: (s) => (s.g.feats?.bestReadStreak ?? 0) >= 5 },
  { sport: 'football', id: 'blitzBeater', name: 'Blitz Beater', desc: 'Throw a touchdown pass against a blitz.', icon: { shape: 'diamond', color: '#c62828', emblem: 'bolt' }, game: (s) => (s.g.feats?.blitzTd ?? 0) >= 1 },
  { sport: 'football', id: 'comeback', name: 'Comeback Kid', desc: 'Win after trailing by 10 or more in the second half.', icon: { shape: 'pennant', color: '#a50d24', emblem: 'mountain' }, game: (s) => s.win && (s.g.feats?.maxDeficit2H ?? 0) >= 10 },
  { sport: 'football', id: 'twoMinute', name: 'Two-Minute Drill', desc: 'Win after taking the lead in the final two minutes.', icon: { shape: 'rosette', color: '#d99a1a', emblem: 'clock', tier: 'gold' }, game: (s) => s.win && !!s.g.feats?.goAheadLate },
  { sport: 'football', id: 'dualThreat', name: 'Dual Threat', desc: 'Run for 50+ yards and throw 2+ touchdowns in a game.', icon: { shape: 'hex', color: '#1d6b3a', emblem: 'fist' }, game: (s) => s.g.stats.rushYds >= 50 && s.g.stats.td >= 2 },
  { sport: 'football', id: 'honorRoll', name: 'Honor Roll', desc: 'Earn an A or better QB grade in a game.', icon: { shape: 'laurel', color: '#1f4fbf', emblem: 'none', text: 'A' }, game: (s) => s.grade.startsWith('A') },
  { sport: 'football', id: 'allProWin', name: 'All-Pro', desc: 'Win on All-Pro difficulty or harder.', icon: { shape: 'shield', color: '#18213d', emblem: 'star', tier: 'gold' }, game: (s) => s.win && atLeast(s.g.difficulty, 'allpro') },
  { sport: 'football', id: 'legendWin', name: 'Legendary', desc: 'Win a Legend game against any legendary defense.', icon: { shape: 'laurel', color: '#7a5a0c', emblem: 'crown', tier: 'gold' }, game: (s) => s.win && s.g.difficulty === 'legend' },
  {
    sport: 'football', id: 'perfect158', name: 'Perfect 158.3', desc: 'Post a perfect passer rating of 158.3 in a game (10+ attempts).',
    icon: { shape: 'diamond', color: '#9aa6b5', emblem: 'none', text: '158.3', tier: 'platinum' }, game: isPerfectRating,
  },
  {
    sport: 'football', id: 'flawless', name: 'Flawless', desc: 'Post a perfect 158.3 passer rating in 3 games.', icon: { shape: 'star', color: '#7d8a99', emblem: 'target', text: '3X', tier: 'platinum' },
    career: (c) => c.perfectGames >= 3, progress: (c) => [c.perfectGames, 3],
  },
  {
    sport: 'football', id: 'streak3', name: 'Heater', desc: 'Win 3 games in a row.', icon: { shape: 'circle', color: '#d4471a', emblem: 'flame', text: '3' },
    career: (c) => c.bestStreak >= 3, progress: (c) => [c.bestStreak, 3],
  },
  {
    sport: 'football', id: 'streak5', name: 'On Fire', desc: 'Win 5 games in a row.', icon: { shape: 'hex', color: '#e0601a', emblem: 'flame', text: '5', tier: 'silver' },
    career: (c) => c.bestStreak >= 5, progress: (c) => [c.bestStreak, 5],
  },
  {
    sport: 'football', id: 'streak10', name: 'Dynasty', desc: 'Win 10 games in a row.', icon: { shape: 'laurel', color: '#6b0d1c', emblem: 'flame', text: '10', tier: 'gold' },
    career: (c) => c.bestStreak >= 10, progress: (c) => [c.bestStreak, 10],
  },
  {
    sport: 'football', id: 'veteran', name: 'Veteran', desc: 'Play 25 games.', icon: { shape: 'shield', color: '#6b4222', emblem: 'none', text: '25', tier: 'bronze' },
    career: (c) => c.games >= 25, progress: (c) => [c.games, 25],
  },
  {
    sport: 'football', id: 'franchise', name: 'Franchise QB', desc: 'Win 25 games.', icon: { shape: 'rosette', color: '#a57d10', emblem: 'trophy', tier: 'gold' },
    career: (c) => c.wins >= 25, progress: (c) => [c.wins, 25],
  },
  {
    sport: 'football', id: 'century', name: 'Century', desc: 'Throw 100 career touchdown passes.', icon: { shape: 'medal', color: '#2a6fb0', emblem: 'none', text: '100', tier: 'platinum' },
    career: (c) => c.td >= 100, progress: (c) => [c.td, 100],
  },
  // One badge per legendary defense, plus one for beating them all.
  ...LADDER.map((rung) => {
    const l = legendById(rung.id)!;
    return {
      sport: 'football' as const, id: `beat_${l.id}`, name: `Beat the ${l.name.slice(0, 4)} D`, desc: `Beat the ${l.name} in a Legend game.`,
      icon: { shape: 'shield' as const, color: l.colors.jersey, emblem: 'none' as const, text: `'${l.name.slice(2, 4)}`, tier: 'bronze' as const },
      game: (s: GameSummary) => s.win && s.g.opponent === l.id && atLeast(s.g.difficulty, rung.min),
    };
  }),
  { sport: 'football', id: 'gauntlet', name: 'The Gauntlet', desc: 'Beat all eight legendary defenses.', icon: { shape: 'star', color: '#111111', emblem: 'crown', text: '8/8', tier: 'platinum' } },
];


// ── golf ─────────────────────────────────────────────────────────────────────

const birdieRun = (r: RoundSummary, n: number) => {
  let run = 0;
  for (const h of r.holes) {
    run = h.strokes < h.par ? run + 1 : 0;
    if (run >= n) return true;
  }
  return false;
};

BADGES.push(
  { sport: 'golf', id: 'golf_first', name: 'Out for Nine', desc: 'Finish a round of golf.', icon: { shape: 'pennant', color: '#2e7d4a', emblem: 'flag' }, golfRound: () => true },
  { sport: 'golf', id: 'golf_birdie', name: 'Birdie', desc: 'Make a birdie.', icon: { shape: 'circle', color: '#3a9ad9', emblem: 'bird' }, golfRound: (r) => r.holes.some((h) => h.strokes === h.par - 1) },
  { sport: 'golf', id: 'golf_eagle', name: 'Eagle', desc: 'Make an eagle (two under on a hole).', icon: { shape: 'shield', color: '#5b3a1a', emblem: 'eagle', tier: 'gold' }, golfRound: (r) => r.holes.some((h) => h.strokes <= h.par - 2) },
  { sport: 'golf', id: 'golf_ace', name: 'Ace', desc: 'Make a hole in one.', icon: { shape: 'star', color: '#c8102e', emblem: 'ace', tier: 'platinum' }, golfRound: (r) => r.holes.some((h) => h.strokes === 1) },
  { sport: 'golf', id: 'golf_under', name: 'Red Number', desc: 'Finish a round under par.', icon: { shape: 'medal', color: '#b3202a', emblem: 'none', text: '-1', tier: 'gold' }, golfRound: (r) => r.toPar < 0 },
  { sport: 'golf', id: 'golf_flagHunter', name: 'Flag Hunter', desc: 'Hit 7 or more greens in regulation in a round.', icon: { shape: 'hex', color: '#1d6b3a', emblem: 'target', tier: 'silver' }, golfRound: (r) => r.holes.filter((h) => h.gir).length >= 7 },
  { sport: 'golf', id: 'golf_straight', name: 'Straight Shooter', desc: 'Hit every fairway in a round.', icon: { shape: 'diamond', color: '#4a8f2a', emblem: 'club' }, golfRound: (r) => r.holes.every((h) => h.fairway !== false) },
  { sport: 'golf', id: 'golf_bogeyFree', name: 'Bogey Free', desc: 'Finish a round without a bogey or worse.', icon: { shape: 'laurel', color: '#22603a', emblem: 'none', text: '0', tier: 'silver' }, golfRound: (r) => r.holes.every((h) => h.strokes <= h.par) },
  { sport: 'golf', id: 'golf_flatStick', name: 'Flat Stick', desc: 'Take 12 or fewer putts in a round.', icon: { shape: 'octagon', color: '#334155', emblem: 'golfball', text: '12' }, golfRound: (r) => r.holes.reduce((s, h) => s + h.putts, 0) <= 12 },
  { sport: 'golf', id: 'golf_sandy', name: 'Sandy', desc: 'Get up and down from a greenside bunker for par or better.', icon: { shape: 'circle', color: '#c9a24a', emblem: 'sand' }, golfRound: (r) => r.holes.some((h) => h.sandSave) },
  { sport: 'golf', id: 'golf_longBall', name: 'Long Ball', desc: 'Hit a drive 300 yards or more.', icon: { shape: 'pennant', color: '#0f4c81', emblem: 'none', text: '300Y', tier: 'silver' }, golfRound: (r) => r.holes.some((h) => h.drive >= 300) },
  { sport: 'golf', id: 'golf_birdieTrain', name: 'Birdie Train', desc: 'Make birdie or better on three holes in a row.', icon: { shape: 'rosette', color: '#2a7fc0', emblem: 'bird', text: '3', tier: 'gold' }, golfRound: (r) => birdieRun(r, 3) },
  { sport: 'golf', id: 'golf_tour', name: 'Tour Card', desc: 'Finish under par on Tour difficulty.', icon: { shape: 'shield', color: '#10221a', emblem: 'trophy', tier: 'platinum' }, golfRound: (r) => r.difficulty === 'tour' && r.toPar < 0 },
  {
    sport: 'golf', id: 'golf_regular', name: 'Weekend Regular', desc: 'Play 10 rounds.', icon: { shape: 'hex', color: '#6b5a2a', emblem: 'golfball', text: '10', tier: 'bronze' },
    golfCareer: (c) => c.rounds >= 10, golfProgress: (c) => [c.rounds, 10],
  },
  {
    sport: 'golf', id: 'golf_birdieMachine', name: 'Birdie Machine', desc: 'Make 50 career birdies.', icon: { shape: 'star', color: '#1f6fb3', emblem: 'bird', text: '50', tier: 'gold' },
    golfCareer: (c) => c.birdies >= 50, golfProgress: (c) => [c.birdies, 50],
  },
  {
    sport: 'golf', id: 'golf_collector', name: 'Course Collector', desc: 'Finish a round on all four courses.', icon: { shape: 'laurel', color: '#3d5a2a', emblem: 'flag', text: '4', tier: 'gold' },
    golfCareer: (c) => Object.keys(c.best).length >= 4, golfProgress: (c) => [Object.keys(c.best).length, 4],
  },
);

// ── every sport ──────────────────────────────────────────────────────────────

BADGES.push(
  { sport: 'all', id: 'daily_first', name: 'Daily Grind', desc: 'Finish a Play Today challenge.', icon: { shape: 'octagon', color: '#7a2fa8', emblem: 'calendar' } },
  { sport: 'all', id: 'daily_double', name: 'Doubleheader', desc: 'Finish both Play Today challenges on the same day.', icon: { shape: 'rosette', color: '#4b2a8a', emblem: 'calendar', text: '2', tier: 'gold' } },
  { sport: 'all', id: 'twoSport', name: 'Two-Sport Star', desc: 'Win a football game and finish a round of golf under par.', icon: { shape: 'star', color: '#0e6b6b', emblem: 'none', text: '2', tier: 'platinum' } },
);

export const badgeById = (id: string | null | undefined) => BADGES.find((b) => b.id === id) ?? null;
