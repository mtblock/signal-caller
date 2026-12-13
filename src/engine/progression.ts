// Progression: your profile (name, username badge, equipped look), ranks from career QB points,
// badges earned, and what each unlocks. Saved in localStorage.

import { COSMETICS, DEFAULT_LOOK, RANKS, type Cosmetic, type Criterion, type Rank, type Slot } from '../data/cosmetics';
import { BADGES, badgeById, isPerfectRating, type Badge, type CareerTotals, type GameSummary } from '../data/badges';
import { LADDER } from '../data/ladder';
import { legendById } from '../data/legends';
import { DIFFICULTIES, type Career } from './career';
import type { GameState } from './types';
import { passerRating, qbGrade } from './game';

/**
 * Developer switch: everything is available to equip and play, while the locker still shows each
 * item's real unlock criteria and whether you've actually earned it. On only when running the
 * local dev server (npm run dev); the published site has real progression.
 */
export const DEV_UNLOCK_ALL = import.meta.env?.DEV ?? false;

export interface Profile {
  name: string;
  /** Badge shown next to your name. */
  badge: string | null;
  look: Record<Slot, string>;
  /** Badge id → ISO date earned. */
  earned: Record<string, string>;
  /** Current run of consecutive wins (a loss or tie ends it), and the best ever. */
  streak: number;
  bestStreak: number;
  /** Games with a perfect 158.3 passer rating. */
  perfectGames: number;
}

const KEY = 'qbsim.profile.v1';

export function loadProfile(): Profile {
  const base: Profile = { name: 'YOU', badge: null, look: { ...DEFAULT_LOOK }, earned: {}, streak: 0, bestStreak: 0, perfectGames: 0 };
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<Profile>;
      return { ...base, ...p, look: { ...DEFAULT_LOOK, ...(p.look ?? {}) }, earned: { ...(p.earned ?? {}) } };
    }
  } catch {
    // Corrupt or blocked storage: defaults.
  }
  return base;
}

export function saveProfile(p: Profile) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    // Storage blocked; changes last for this session.
  }
}

// ── ranks ────────────────────────────────────────────────────────────────────

export function careerTotals(c: Career, p?: Pick<Profile, 'bestStreak' | 'perfectGames'>): CareerTotals & { points: number } {
  const t = { games: 0, wins: 0, td: 0, points: 0, bestStreak: p?.bestStreak ?? 0, perfectGames: p?.perfectGames ?? 0 };
  for (const d of DIFFICULTIES) {
    t.games += c[d].games;
    t.wins += c[d].wins;
    t.td += c[d].td;
    t.points += c[d].totalPoints;
  }
  return t;
}

export function rankFor(points: number): { rank: Rank; next: Rank | null } {
  let i = 0;
  while (i + 1 < RANKS.length && points >= RANKS[i + 1].points) i++;
  return { rank: RANKS[i], next: RANKS[i + 1] ?? null };
}

// ── unlocks ──────────────────────────────────────────────────────────────────

/** Whether you've genuinely met a criterion (ignores the developer switch). */
export function met(c: Criterion, p: Profile, careerPoints: number): boolean {
  switch (c.kind) {
    case 'free': return true;
    case 'rank': return careerPoints >= RANKS.find((r) => r.id === c.rank)!.points;
    case 'badge': return !!p.earned[c.badge];
    case 'legend': return !!p.earned[`beat_${c.legend}`];
  }
}

/** Whether you can use it now. */
export const available = (c: Criterion, p: Profile, careerPoints: number) => DEV_UNLOCK_ALL || met(c, p, careerPoints);

export function criterionText(c: Criterion): string {
  switch (c.kind) {
    case 'free': return 'Available from the start';
    case 'rank': return `Reach ${RANKS.find((r) => r.id === c.rank)!.name} rank (${RANKS.find((r) => r.id === c.rank)!.points.toLocaleString()} career QB points)`;
    case 'badge': {
      const b = badgeById(c.badge);
      return b ? `Earn the ${b.name} badge: ${b.desc}` : 'Earn a badge';
    }
    case 'legend': return `Beat the ${legendById(c.legend)?.name ?? 'legend'}`;
  }
}

/** Legends ladder: the first rung is open; each one after needs the one before it beaten. */
export function ladderCriterion(id: string): Criterion {
  const i = LADDER.findIndex((r) => r.id === id);
  return i <= 0 ? { kind: 'free' } : { kind: 'legend', legend: LADDER[i - 1].id };
}

// ── awarding ─────────────────────────────────────────────────────────────────

export interface ProgressResult {
  profile: Profile;
  newBadges: Badge[];
  rankUp: Rank | null;
  newUnlocks: Cosmetic[];
  /** Win streak after this game, and the streak this game ended (if it was a loss or tie). */
  streak: number;
  streakEnded: number;
  perfect: boolean;
}

/** Checks a finished game for badges. `before`/`after` are career QB points around this game. */
export function recordProgress(g: GameState, career: Career, beforePoints: number): ProgressResult {
  const p = loadProfile();
  const summary: GameSummary = { g, win: g.you > g.opp, rating: passerRating(g.stats), grade: qbGrade(g.stats) };
  const streakEnded = summary.win ? 0 : p.streak;
  p.streak = summary.win ? p.streak + 1 : 0;
  p.bestStreak = Math.max(p.bestStreak, p.streak);
  const perfect = isPerfectRating(summary);
  if (perfect) p.perfectGames += 1;
  const totals = careerTotals(career, p);
  const today = new Date().toISOString().slice(0, 10);
  const newBadges: Badge[] = [];
  const unlockedBefore = new Set(COSMETICS.filter((c) => met(c.unlock, p, beforePoints)).map((c) => c.id));

  const award = (b: Badge) => {
    if (p.earned[b.id]) return;
    p.earned[b.id] = today;
    newBadges.push(b);
  };
  for (const b of BADGES) {
    if (b.game?.(summary) || b.career?.(totals)) award(b);
  }
  if (LADDER.every((r) => p.earned[`beat_${r.id}`])) award(badgeById('gauntlet')!);

  const was = rankFor(beforePoints).rank;
  const now = rankFor(totals.points).rank;
  const newUnlocks = COSMETICS.filter((c) => !unlockedBefore.has(c.id) && met(c.unlock, p, totals.points));
  saveProfile(p);
  return { profile: p, newBadges, rankUp: now.id !== was.id ? now : null, newUnlocks, streak: p.streak, streakEnded, perfect };
}
