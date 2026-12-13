// Badges: achievements earned in games or over a career. Any earned badge can be shown next to
// your name (your "username badge" for leaderboards).

import type { Difficulty, GameState } from '../engine/types';
import { LADDER } from './ladder';
import { legendById } from './legends';

export interface BadgeIcon {
  shape: 'shield' | 'circle' | 'star' | 'diamond' | 'hex';
  color: string;
  /** One to three characters drawn on the badge. */
  glyph: string;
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
  name: string;
  /** How to earn it. */
  desc: string;
  icon: BadgeIcon;
  game?: (s: GameSummary) => boolean;
  career?: (c: CareerTotals) => boolean;
  /** Progress toward a career badge: [have, need]. */
  progress?: (c: CareerTotals) => [number, number];
}

const atLeast = (d: Difficulty, min: Difficulty) => ['rookie', 'pro', 'allpro', 'legend'].indexOf(d) >= ['rookie', 'pro', 'allpro', 'legend'].indexOf(min);

export const BADGES: Badge[] = [
  { id: 'firstWin', name: 'First W', desc: 'Win a game.', icon: { shape: 'circle', color: '#46a758', glyph: 'W' }, game: (s) => s.win },
  { id: 'roadWarrior', name: 'Road Warrior', desc: 'Win an away game.', icon: { shape: 'shield', color: '#8e939a', glyph: 'RD' }, game: (s) => s.win && s.g.venue === 'away' },
  { id: 'primetime', name: 'Primetime', desc: 'Win a night game.', icon: { shape: 'star', color: '#39ff6a', glyph: 'PT' }, game: (s) => s.win && s.g.kickoff === 'night' },
  { id: 'shutout', name: 'Goose Egg', desc: 'Win without allowing a point.', icon: { shape: 'circle', color: '#141414', glyph: '0' }, game: (s) => s.win && s.g.opp === 0 },
  { id: 'airShow', name: 'Air Show', desc: 'Throw 4 or more touchdown passes in a game.', icon: { shape: 'star', color: '#5aa9e6', glyph: '4TD' }, game: (s) => s.g.stats.td >= 4 },
  { id: 'threeHundred', name: '300 Club', desc: 'Throw for 300 or more yards in a game.', icon: { shape: 'hex', color: '#f26a1b', glyph: '300' }, game: (s) => s.g.stats.yds >= 300 },
  { id: 'perfect', name: 'Elite Passer', desc: 'Post a passer rating of 140 or better (15+ attempts).', icon: { shape: 'diamond', color: '#e0b23a', glyph: 'PR' }, game: (s) => s.g.stats.att >= 15 && (s.rating ?? 0) >= 140 },
  { id: 'clean', name: 'Clean Jersey', desc: 'Win without throwing an interception or taking a sack.', icon: { shape: 'shield', color: '#f2f2f2', glyph: 'CJ' }, game: (s) => s.win && s.g.stats.int === 0 && s.g.stats.sacks === 0 && s.g.stats.att >= 10 },
  { id: 'moneyDown', name: 'Money Down', desc: 'Convert 4 or more third or fourth downs in a game.', icon: { shape: 'circle', color: '#2e8b57', glyph: '3RD' }, game: (s) => (s.g.feats?.conversions ?? 0) >= 4 },
  { id: 'filmRoom', name: 'Film Room', desc: 'Make the best read 5 throws in a row.', icon: { shape: 'hex', color: '#7a5cff', glyph: 'FR' }, game: (s) => (s.g.feats?.bestReadStreak ?? 0) >= 5 },
  { id: 'blitzBeater', name: 'Blitz Beater', desc: 'Throw a touchdown pass against a blitz.', icon: { shape: 'diamond', color: '#e53935', glyph: 'BB' }, game: (s) => (s.g.feats?.blitzTd ?? 0) >= 1 },
  { id: 'comeback', name: 'Comeback Kid', desc: 'Win after trailing by 10 or more in the second half.', icon: { shape: 'shield', color: '#c8102e', glyph: 'CK' }, game: (s) => s.win && (s.g.feats?.maxDeficit2H ?? 0) >= 10 },
  { id: 'twoMinute', name: 'Two-Minute Drill', desc: 'Win after taking the lead in the final two minutes.', icon: { shape: 'star', color: '#f2b632', glyph: '2:00' }, game: (s) => s.win && !!s.g.feats?.goAheadLate },
  { id: 'dualThreat', name: 'Dual Threat', desc: 'Run for 50+ yards and throw 2+ touchdowns in a game.', icon: { shape: 'hex', color: '#1d6b3a', glyph: 'DT' }, game: (s) => s.g.stats.rushYds >= 50 && s.g.stats.td >= 2 },
  { id: 'honorRoll', name: 'Honor Roll', desc: 'Earn an A or better QB grade in a game.', icon: { shape: 'circle', color: '#1f4fbf', glyph: 'A' }, game: (s) => s.grade.startsWith('A') },
  { id: 'allProWin', name: 'All-Pro', desc: 'Win on All-Pro difficulty or harder.', icon: { shape: 'shield', color: '#1a2238', glyph: 'AP' }, game: (s) => s.win && atLeast(s.g.difficulty, 'allpro') },
  { id: 'legendWin', name: 'Legendary', desc: 'Win a Legend game against any legendary defense.', icon: { shape: 'star', color: '#d4a017', glyph: 'LGD' }, game: (s) => s.win && s.g.difficulty === 'legend' },
  {
    id: 'perfect158', name: 'Perfect 158.3', desc: 'Post a perfect passer rating of 158.3 in a game (10+ attempts).',
    icon: { shape: 'diamond', color: '#e5e4e2', glyph: '158' }, game: isPerfectRating,
  },
  {
    id: 'flawless', name: 'Flawless', desc: 'Post a perfect 158.3 passer rating in 3 games.', icon: { shape: 'star', color: '#b9c2cc', glyph: '3x' },
    career: (c) => c.perfectGames >= 3, progress: (c) => [c.perfectGames, 3],
  },
  {
    id: 'streak3', name: 'Heater', desc: 'Win 3 games in a row.', icon: { shape: 'circle', color: '#e2531b', glyph: 'W3' },
    career: (c) => c.bestStreak >= 3, progress: (c) => [c.bestStreak, 3],
  },
  {
    id: 'streak5', name: 'On Fire', desc: 'Win 5 games in a row.', icon: { shape: 'hex', color: '#ff6a1f', glyph: 'W5' },
    career: (c) => c.bestStreak >= 5, progress: (c) => [c.bestStreak, 5],
  },
  {
    id: 'streak10', name: 'Dynasty', desc: 'Win 10 games in a row.', icon: { shape: 'shield', color: '#7a0f1f', glyph: 'W10' },
    career: (c) => c.bestStreak >= 10, progress: (c) => [c.bestStreak, 10],
  },
  {
    id: 'veteran', name: 'Veteran', desc: 'Play 25 games.', icon: { shape: 'hex', color: '#7a4a26', glyph: '25' },
    career: (c) => c.games >= 25, progress: (c) => [c.games, 25],
  },
  {
    id: 'franchise', name: 'Franchise QB', desc: 'Win 25 games.', icon: { shape: 'shield', color: '#d4a017', glyph: 'FQB' },
    career: (c) => c.wins >= 25, progress: (c) => [c.wins, 25],
  },
  {
    id: 'century', name: 'Century', desc: 'Throw 100 career touchdown passes.', icon: { shape: 'diamond', color: '#5aa9e6', glyph: '100' },
    career: (c) => c.td >= 100, progress: (c) => [c.td, 100],
  },
  // One badge per legendary defense, plus one for beating them all.
  ...LADDER.map((rung) => {
    const l = legendById(rung.id)!;
    return {
      id: `beat_${l.id}`, name: `Beat the ${l.name.slice(0, 4)} D`, desc: `Beat the ${l.name} in a Legend game.`,
      icon: { shape: 'shield' as const, color: l.colors.jersey, glyph: `'${l.name.slice(2, 4)}` },
      game: (s: GameSummary) => s.win && s.g.opponent === l.id && atLeast(s.g.difficulty, rung.min),
    };
  }),
  { id: 'gauntlet', name: 'The Gauntlet', desc: 'Beat all eight legendary defenses.', icon: { shape: 'star', color: '#111111', glyph: '8' } },
];

export const badgeById = (id: string | null | undefined) => BADGES.find((b) => b.id === id) ?? null;
