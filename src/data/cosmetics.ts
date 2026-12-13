import type { GolfStatKey } from '../golf/clubs';
// Unlockable looks: uniforms, helmets, gear, field and stadium. Pure cosmetics: nothing here
// changes how a game plays, so scores stay comparable no matter what you wear.

export type Criterion =
  | { kind: 'free' }
  | { kind: 'rank'; rank: RankId }
  | { kind: 'badge'; badge: string }
  | { kind: 'legend'; legend: string }
  | { kind: 'golf'; stat: GolfStatKey; n: number };

export type RankId = 'backup' | 'starter' | 'proBowl' | 'allPro' | 'mvp' | 'hof';

export interface Rank {
  id: RankId;
  name: string;
  /** Career QB points (all difficulties) needed. */
  points: number;
}

export const RANKS: Rank[] = [
  { id: 'backup', name: 'Backup', points: 0 },
  { id: 'starter', name: 'Starter', points: 400 },
  { id: 'proBowl', name: 'Pro Bowler', points: 1500 },
  { id: 'allPro', name: 'All-Pro', points: 4000 },
  { id: 'mvp', name: 'MVP', points: 8000 },
  { id: 'hof', name: 'Hall of Famer', points: 16000 },
];

export type Slot = 'jersey' | 'helmet' | 'facemask' | 'sleeves' | 'socks' | 'cleats' | 'turf' | 'endzone' | 'crowd';

export interface Cosmetic {
  id: string;
  slot: Slot;
  name: string;
  /** Tier label shown in the locker (Base, Starter, Pro Bowl, ... or the badge/legend it comes from). */
  unlock: Criterion;
  /** Colors this item contributes; meaning depends on the slot. */
  colors: string[];
  /** Turf/end-zone pattern. */
  pattern?: string;
}

const free = { kind: 'free' } as const;
const rank = (r: RankId): Criterion => ({ kind: 'rank', rank: r });
const badge = (b: string): Criterion => ({ kind: 'badge', badge: b });
const legend = (l: string): Criterion => ({ kind: 'legend', legend: l });

// Jersey colors: [jersey, numbers/trim, pants, default socks].
const J = (id: string, name: string, unlock: Criterion, jersey: string, trim: string, pants: string, socks: string): Cosmetic =>
  ({ id, slot: 'jersey', name, unlock, colors: [jersey, trim, pants, socks] });
// Helmet: [shell, stripe].
const H = (id: string, name: string, unlock: Criterion, shell: string, stripe: string): Cosmetic => ({ id, slot: 'helmet', name, unlock, colors: [shell, stripe] });
const one = (slot: Slot) => (id: string, name: string, unlock: Criterion, color: string): Cosmetic => ({ id, slot, name, unlock, colors: [color] });
const FM = one('facemask');
const SL = one('sleeves');
const SO = one('socks');
const CL = one('cleats');

export const COSMETICS: Cosmetic[] = [
  // ── jerseys ──
  J('royal', 'Royal & Gold', free, '#1f4fbf', '#ffffff', '#f2b632', '#ffffff'),
  J('crimson', 'Crimson', free, '#b3202a', '#ffffff', '#f0f0f0', '#b3202a'),
  J('forest', 'Forest', free, '#1d6b3a', '#ffffff', '#e8e2c8', '#1d6b3a'),
  J('midnight', 'Midnight', free, '#1a2238', '#c9d1e0', '#c9d1e0', '#1a2238'),
  J('sky', 'Sky Blue', rank('starter'), '#5aa9e6', '#0d2b52', '#ffffff', '#5aa9e6'),
  J('tangerine', 'Tangerine', rank('starter'), '#f26a1b', '#ffffff', '#1a1a1a', '#f26a1b'),
  J('teal', 'Teal Wave', rank('starter'), '#00838f', '#ffffff', '#ffffff', '#1a1a1a'),
  J('ice', 'Ice White', rank('proBowl'), '#f4f6fa', '#1a2a5a', '#1a2a5a', '#f4f6fa'),
  J('proRed', 'Pro Bowl Red', rank('proBowl'), '#d11f2a', '#ffffff', '#ffffff', '#d11f2a'),
  J('leather', 'Leather Era', rank('allPro'), '#7a4a26', '#f1e3c2', '#f1e3c2', '#7a4a26'),
  J('vintageNavy', 'Vintage Navy', rank('allPro'), '#14254a', '#f3e9cf', '#f3e9cf', '#c23b22'),
  J('monoRed', 'Color Rush: Red', rank('mvp'), '#c8102e', '#ffffff', '#c8102e', '#c8102e'),
  J('monoBlack', 'Color Rush: Black', rank('mvp'), '#141414', '#e6c25a', '#141414', '#141414'),
  J('monoWhite', 'Color Rush: White', rank('mvp'), '#f5f5f5', '#141414', '#f5f5f5', '#f5f5f5'),
  J('gold', 'Gold Standard', rank('hof'), '#d4a017', '#2a1e00', '#f6d76b', '#d4a017'),
  J('chrome', 'Chrome', rank('hof'), '#b9c2cc', '#20262e', '#dfe5ea', '#8d98a4'),
  J('heat', 'Heat Check', badge('streak3'), '#e2531b', '#ffd23f', '#1a1a1a', '#e2531b'),
  J('dynasty', 'Dynasty Crimson', badge('streak10'), '#7a0f1f', '#e0b23a', '#e0b23a', '#7a0f1f'),
  J('platinum', 'Platinum', badge('perfect158'), '#d9dde3', '#2b3340', '#2b3340', '#d9dde3'),
  J('roadGrey', 'Road Grey', badge('roadWarrior'), '#8e939a', '#1c1f24', '#1c1f24', '#8e939a'),
  J('neon', 'Neon Night', badge('primetime'), '#141414', '#39ff6a', '#141414', '#39ff6a'),
  J('shutoutBlack', 'Blackout', badge('shutout'), '#0d0d0d', '#ffffff', '#0d0d0d', '#ffffff'),
  // Colors that nod to each legendary defense you beat (colors only: no names, numbers or logos).
  J('l85', "'85 Navy & Orange", legend('bears85'), '#0b1c3d', '#e9661e', '#ffffff', '#0b1c3d'),
  J('l76', "'76 Black & Gold", legend('steelers76'), '#111111', '#f2b632', '#f2b632', '#111111'),
  J('l86', "'86 Royal & Red", legend('giants86'), '#1438a6', '#e8e8e8', '#e8e8e8', '#c8102e'),
  J('l00', "'00 Purple & Black", legend('ravens00'), '#2b1a5e', '#d4a017', '#111111', '#2b1a5e'),
  J('l02', "'02 Pewter & Red", legend('bucs02'), '#c8102e', '#ffffff', '#6d6a63', '#c8102e'),
  J('l03', "'03 Navy & Silver", legend('patriots03'), '#0a2240', '#c8102e', '#b0b7bc', '#0a2240'),
  J('l13', "'13 Navy & Green", legend('seahawks13'), '#0c2340', '#69be28', '#0c2340', '#69be28'),
  J('l23', "'23 Purple & Gold", legend('vikings23'), '#4f2683', '#ffc62f', '#ffffff', '#4f2683'),

  // ── helmets ──
  H('hGold', 'Gold', free, '#f2b632', '#ffffff'),
  H('hWhite', 'White', free, '#f2f2f2', '#1f4fbf'),
  H('hSilver', 'Silver', free, '#b8bec6', '#1a2238'),
  H('hBlack', 'Black', rank('starter'), '#1c1c1c', '#e53935'),
  H('hNavy', 'Navy, Orange Stripe', rank('starter'), '#14254a', '#f26a1b'),
  H('hRed', 'Red, White Stripe', rank('proBowl'), '#c8102e', '#ffffff'),
  H('hMatte', 'Matte Black', rank('allPro'), '#2b2b2b', '#2b2b2b'),
  H('hCream', 'Throwback Cream', rank('allPro'), '#efe3c4', '#7a4a26'),
  H('hChrome', 'Chrome', rank('mvp'), '#d9e0e6', '#8d98a4'),
  H('hGoldChrome', 'Gold Chrome', rank('hof'), '#e8c04a', '#fff3c4'),
  H('hFlame', 'Flame Stripe', badge('streak5'), '#1a1a1a', '#ff6a1f'),
  H('hPlatinum', 'Platinum Chrome', badge('flawless'), '#eef1f4', '#b9c2cc'),
  H('hNight', 'Glow Stripe', badge('primetime'), '#141414', '#39ff6a'),
  H('hLadder', 'Gauntlet Gold', badge('gauntlet'), '#111111', '#f2b632'),

  // ── facemasks ──
  FM('fmGray', 'Gray', free, '#a8a8a8'),
  FM('fmWhite', 'White', free, '#f2f2f2'),
  FM('fmBlack', 'Black', rank('starter'), '#141414'),
  FM('fmNavy', 'Navy', rank('proBowl'), '#14254a'),
  FM('fmGold', 'Gold', rank('allPro'), '#e0b23a'),
  FM('fmOrange', 'Orange', badge('blitzBeater'), '#f26a1b'),
  FM('fmPlatinum', 'Platinum', badge('perfect158'), '#e5e4e2'),

  // ── gear ──
  SL('slNone', 'No sleeves', free, ''),
  SL('slBlack', 'Black sleeves', rank('starter'), '#141414'),
  SL('slWhite', 'White sleeves', rank('starter'), '#f2f2f2'),
  SL('slTeam', 'Team-color sleeves', badge('filmRoom'), 'team'),
  SL('slGold', 'Gold sleeves', rank('mvp'), '#e0b23a'),
  SL('slPlatinum', 'Platinum sleeves', badge('flawless'), '#d9dde3'),
  SO('soTeam', 'Uniform socks', free, 'uniform'),
  SO('soWhite', 'White socks', free, '#f2f2f2'),
  SO('soBlack', 'Black socks', rank('starter'), '#141414'),
  SO('soStriped', 'Throwback stripes', rank('allPro'), '#c23b22'),
  CL('clBlack', 'Black cleats', free, '#141414'),
  CL('clWhite', 'White cleats', free, '#f2f2f2'),
  CL('clGold', 'Gold cleats', rank('proBowl'), '#e0b23a'),
  CL('clNeon', 'Neon cleats', badge('airShow'), '#39ff6a'),
  CL('clRed', 'Red cleats', badge('comeback'), '#e53935'),
  CL('clFire', 'Fire cleats', badge('streak3'), '#ff6a1f'),

  // ── field: turf [light, dark] ──
  { id: 'tClassic', slot: 'turf', name: 'Classic stripes', unlock: free, colors: ['#48a248', '#3f9140'], pattern: 'stripes' },
  { id: 'tDeep', slot: 'turf', name: 'Deep green', unlock: rank('starter'), colors: ['#2f7d36', '#286e2f'], pattern: 'stripes' },
  { id: 'tChecker', slot: 'turf', name: 'Checkerboard mow', unlock: rank('proBowl'), colors: ['#4aa64a', '#3c8f3d'], pattern: 'checker' },
  { id: 'tOld', slot: 'turf', name: 'Worn-in grass', unlock: rank('allPro'), colors: ['#5c9a46', '#4f8a3e', '#8a7a4e'], pattern: 'worn' },
  { id: 'tMud', slot: 'turf', name: 'Mud bowl', unlock: badge('dualThreat'), colors: ['#5a7a3a', '#4c6b33', '#6b4f2c'], pattern: 'worn' },
  { id: 'tSnow', slot: 'turf', name: 'Snow globe', unlock: badge('comeback'), colors: ['#dfe8ee', '#cdd9e2', '#9fb89a'], pattern: 'snow' },
  { id: 'tNeon', slot: 'turf', name: 'Arcade neon', unlock: rank('hof'), colors: ['#1d4d2a', '#16401f'], pattern: 'neon' },

  // ── end zones [yours, theirs] ──
  { id: 'ezClassic', slot: 'endzone', name: 'Classic blue & red', unlock: free, colors: ['#1f4fbf', '#a8322b'], pattern: 'solid' },
  { id: 'ezTeam', slot: 'endzone', name: 'Your colors', unlock: rank('starter'), colors: ['team', 'opp'], pattern: 'solid' },
  { id: 'ezDiag', slot: 'endzone', name: 'Diagonal stripes', unlock: rank('proBowl'), colors: ['team', 'opp'], pattern: 'diagonal' },
  { id: 'ezChecker', slot: 'endzone', name: 'Checkered', unlock: badge('perfect'), colors: ['team', 'opp'], pattern: 'checker' },
  { id: 'ezDynasty', slot: 'endzone', name: 'Dynasty gold trim', unlock: badge('streak10'), colors: ['team', 'opp'], pattern: 'gold' },
  { id: 'ezBlackGold', slot: 'endzone', name: 'Black & gold', unlock: badge('gauntlet'), colors: ['#111111', '#111111'], pattern: 'gold' },

  // ── stadium: your home crowd ──
  { id: 'crMixed', slot: 'crowd', name: 'Mixed crowd', unlock: free, colors: [] },
  { id: 'crSea', slot: 'crowd', name: 'Sea of your colors', unlock: rank('starter'), colors: ['team'] },
  { id: 'crWhite', slot: 'crowd', name: 'Whiteout', unlock: badge('franchise'), colors: ['#f2f2f2', '#dcdcdc', '#c8c8c8'] },
  { id: 'crBlack', slot: 'crowd', name: 'Blackout', unlock: badge('shutout'), colors: ['#141414', '#262626', '#383838'] },
  { id: 'crFire', slot: 'crowd', name: 'Sea of flames', unlock: badge('streak5'), colors: ['#ff6a1f', '#e2531b', '#ffd23f'] },
  { id: 'crGold', slot: 'crowd', name: 'Gold rush', unlock: rank('hof'), colors: ['#e0b23a', '#c8981e', '#f6d76b'] },
];

export const byId = (id: string) => COSMETICS.find((c) => c.id === id);
export const DEFAULT_LOOK: Record<Slot, string> = {
  jersey: 'royal', helmet: 'hGold', facemask: 'fmGray', sleeves: 'slNone', socks: 'soTeam', cleats: 'clBlack',
  turf: 'tClassic', endzone: 'ezClassic', crowd: 'crMixed',
};
export const SLOT_LABEL: Record<Slot, string> = {
  jersey: 'Jersey', helmet: 'Helmet', facemask: 'Facemask', sleeves: 'Sleeves', socks: 'Socks', cleats: 'Cleats',
  turf: 'Turf', endzone: 'End zones', crowd: 'Home crowd',
};
