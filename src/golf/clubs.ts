// The bag: thirteen clubs, and unlockable equipment for each part of the bag. Equipment has real
// tradeoffs (longer drivers are less forgiving, spinny wedges stop fast but are touchy, and so on).
// Daily rounds use the standard bag so everyone's scores compare.

import type { Criterion } from '../data/cosmetics';

export type GearSlot = 'driver' | 'woods' | 'irons' | 'wedges' | 'putter';

export interface ClubDef {
  id: string;
  name: string;
  /** Short label for the club button. */
  short: string;
  cat: GearSlot;
  /** Carry yards with a full, pure swing from a good lie, before wind. */
  carry: number;
  /** Rollout yards after landing on fairway. */
  roll: number;
  /** Peak height in yards. */
  apex: number;
}

export const CLUBS: ClubDef[] = [
  { id: 'D', name: 'Driver', short: 'DR', cat: 'driver', carry: 250, roll: 24, apex: 30 },
  { id: '3W', name: '3 Wood', short: '3W', cat: 'woods', carry: 228, roll: 16, apex: 28 },
  { id: '5W', name: '5 Wood', short: '5W', cat: 'woods', carry: 212, roll: 12, apex: 30 },
  { id: '4H', name: '4 Hybrid', short: '4H', cat: 'woods', carry: 198, roll: 10, apex: 30 },
  { id: '5i', name: '5 Iron', short: '5i', cat: 'irons', carry: 186, roll: 8, apex: 30 },
  { id: '6i', name: '6 Iron', short: '6i', cat: 'irons', carry: 175, roll: 7, apex: 31 },
  { id: '7i', name: '7 Iron', short: '7i', cat: 'irons', carry: 164, roll: 6, apex: 32 },
  { id: '8i', name: '8 Iron', short: '8i', cat: 'irons', carry: 152, roll: 5, apex: 33 },
  { id: '9i', name: '9 Iron', short: '9i', cat: 'irons', carry: 140, roll: 4, apex: 34 },
  { id: 'PW', name: 'Pitching Wedge', short: 'PW', cat: 'wedges', carry: 126, roll: 3, apex: 34 },
  { id: 'GW', name: 'Gap Wedge', short: 'GW', cat: 'wedges', carry: 108, roll: 2, apex: 33 },
  { id: 'SW', name: 'Sand Wedge', short: 'SW', cat: 'wedges', carry: 88, roll: 1.5, apex: 30 },
  { id: 'LW', name: 'Lob Wedge', short: 'LW', cat: 'wedges', carry: 66, roll: 1, apex: 28 },
  { id: 'PT', name: 'Putter', short: 'PT', cat: 'putter', carry: 0, roll: 0, apex: 0 },
];

export const clubById = (id: string) => CLUBS.find((c) => c.id === id)!;

export interface Gear {
  id: string;
  slot: GearSlot;
  name: string;
  blurb: string;
  unlock: Criterion;
  /** Carry multiplier. */
  dist: number;
  /** Timing forgiveness: widens the tempo window and tightens the spread. */
  forgive: number;
  /** Backspin: higher stops the ball faster after it lands. */
  spin: number;
  /** How much the wind moves it (lower flies under the wind). */
  flight: number;
  /** Share of the usual rough penalty that still applies (1 = all of it). */
  rough?: number;
  /** Share of the usual bunker penalty that still applies. */
  sand?: number;
  /** Putters: share of the putt line shown as a read on Pro (Rookie always sees the whole line). */
  read?: number;
  look: GearLook;
}

/** How a set looks: head finish, shaft, an accent color, head size, and the putter style. */
export interface GearLook { head: string; shaft: string; accent: string; size?: number; mallet?: boolean }

export type ClubKind = 'driver' | 'wood' | 'hybrid' | 'iron' | 'wedge' | 'putter';
export const clubKind = (c: ClubDef): ClubKind =>
  c.id === 'D' ? 'driver' : c.id === '4H' ? 'hybrid' : c.cat === 'woods' ? 'wood' : c.cat === 'irons' ? 'iron' : c.cat === 'wedges' ? 'wedge' : 'putter';

const free = { kind: 'free' } as const;
const golf = (stat: GolfStatKey, n: number): Criterion => ({ kind: 'golf', stat, n });
const badge = (b: string): Criterion => ({ kind: 'badge', badge: b });

/** Golf career numbers a criterion can point at. */
export type GolfStatKey = 'rounds' | 'birdies' | 'eagles' | 'aces' | 'fairwaysHit' | 'gir' | 'onePutts' | 'underParRounds' | 'sandSaves' | 'longestDrive';

const G = (slot: GearSlot) => (id: string, name: string, blurb: string, unlock: Criterion, stats: Partial<Omit<Gear, 'id' | 'slot' | 'name' | 'blurb' | 'unlock' | 'look'>>, look: GearLook): Gear =>
  ({ id, slot, name, blurb, unlock, dist: 1, forgive: 1, spin: 1, flight: 1, ...stats, look });

const DR = G('driver'), WD = G('woods'), IR = G('irons'), WG = G('wedges'), PT = G('putter');

export const GEAR: Gear[] = [
  DR('drStd', 'Standard Driver', 'Balanced. Does everything fine.', free, {}, { head: '#2b2f36', shaft: '#b9c0c8', accent: '#c8202e' }),
  DR('drFinder', 'Fairway Finder', 'Big sweet spot, a little shorter.', golf('rounds', 2), { dist: 0.96, forgive: 1.35 }, { head: '#1f4f8f', shaft: '#2b2f36', accent: '#ffffff', size: 1.12 }),
  DR('drBomber', 'Bomber', 'Extra 12 yards if you time it. Unforgiving if you don\'t.', golf('longestDrive', 285), { dist: 1.05, forgive: 0.75 }, { head: '#111111', shaft: '#ff3b1f', accent: '#ff3b1f', size: 1.2 }),
  DR('drStinger', 'Stinger', 'Low, piercing flight: bores through wind and runs out.', golf('fairwaysHit', 40), { flight: 0.6, spin: 0.75 }, { head: '#4a4f57', shaft: '#1a1a1a', accent: '#ff8a00', size: 0.95 }),
  DR('drTour', 'Tour Driver', 'Long and stable. For finished swings.', badge('golf_under'), { dist: 1.03, forgive: 1.1 }, { head: '#0b0b0e', shaft: '#d9dde3', accent: '#d9dde3' }),

  WD('wdStd', 'Standard Woods', 'Fairway woods and a hybrid.', free, {}, { head: '#2b2f36', shaft: '#b9c0c8', accent: '#c8202e' }),
  WD('wdRescue', 'Rescue Hybrids', 'Cut through rough like it isn\'t there.', golf('rounds', 5), { forgive: 1.2, rough: 0.35, dist: 0.98 }, { head: '#5b2a86', shaft: '#2b2f36', accent: '#ffd23f', size: 1.1 }),
  WD('wdTour', 'Tour Woods', 'Hotter face, smaller head.', golf('eagles', 1), { dist: 1.04, forgive: 0.9 }, { head: '#0b0b0e', shaft: '#e0b23a', accent: '#e0b23a' }),

  IR('irCavity', 'Cavity Backs', 'Standard irons.', free, {}, { head: '#c9ced6', shaft: '#b9c0c8', accent: '#1f4fbf' }),
  IR('irGame', 'Game Improvement', 'Wide soles, forgiving, a bit hot. Less spin.', golf('rounds', 1), { forgive: 1.3, dist: 1.02, spin: 0.85 }, { head: '#8f98a3', shaft: '#2b2f36', accent: '#e53935', size: 1.2 }),
  IR('irBlade', 'Muscle Blades', 'Pure strikes spin and stop. Mishits hurt.', golf('gir', 60), { forgive: 0.8, spin: 1.35 }, { head: '#f4f7fa', shaft: '#dfe5ea', accent: '#f4f7fa', size: 0.85 }),
  IR('irForged', 'Forged Tour', 'Soft feel, high spin, still kind.', badge('golf_flagHunter'), { forgive: 1.05, spin: 1.25, dist: 1.02 }, { head: '#d8c08a', shaft: '#1a1a1a', accent: '#1a1a1a' }),

  WG('wgStd', 'Standard Wedges', 'PW, GW, SW and LW.', free, {}, { head: '#c9ced6', shaft: '#b9c0c8', accent: '#1f4fbf' }),
  WG('wgSpin', 'Spin Milled', 'Grooves that grab: the ball checks up on the green.', golf('birdies', 15), { spin: 1.7 }, { head: '#b87333', shaft: '#3a2a1a', accent: '#3a2a1a' }),
  WG('wgBounce', 'High Bounce', 'Splashes out of sand with ease.', golf('sandSaves', 3), { sand: 0.3, forgive: 1.1 }, { head: '#2b2f36', shaft: '#2b2f36', accent: '#ffd23f', size: 1.1 }),

  PT('ptBlade', 'Classic Blade', 'Pure feel.', free, {}, { head: '#c9ced6', shaft: '#b9c0c8', accent: '#111111' }),
  PT('ptMallet', 'Mallet', 'Stable through the stroke: forgives a rushed or late putt.', golf('onePutts', 15), { forgive: 1.5 }, { head: '#1a1a1a', shaft: '#b9c0c8', accent: '#e53935', mallet: true }),
  PT('ptLine', 'Alignment Mallet', 'Sight lines show more of the break on Pro.', golf('rounds', 3), { read: 0.8, forgive: 1.1 }, { head: '#f4f4f4', shaft: '#2b2f36', accent: '#e53935', mallet: true }),
  PT('ptTour', 'Tour Blade', 'Stroke it pure.', badge('golf_ace'), { forgive: 1.25, read: 0.6 }, { head: '#8f98a3', shaft: '#1a1a1a', accent: '#e0b23a' }),
];

export const gearById = (id: string) => GEAR.find((g) => g.id === id) ?? null;

export const GEAR_SLOTS: [GearSlot, string][] = [['driver', 'Driver'], ['woods', 'Woods & hybrid'], ['irons', 'Irons'], ['wedges', 'Wedges'], ['putter', 'Putter']];

export type Bag = Record<GearSlot, string>;
export const STANDARD_BAG: Bag = { driver: 'drStd', woods: 'wdStd', irons: 'irCavity', wedges: 'wgStd', putter: 'ptBlade' };

export const gearFor = (bag: Bag, slot: GearSlot): Gear => gearById(bag[slot]) ?? gearById(STANDARD_BAG[slot])!;

// ── outfit (pure cosmetics) ──────────────────────────────────────────────────

export type OutfitSlot = 'shirt' | 'pants' | 'cap' | 'ball';
export interface OutfitItem { id: string; slot: OutfitSlot; name: string; color: string; unlock: Criterion }

const O = (slot: OutfitSlot) => (id: string, name: string, color: string, unlock: Criterion = free): OutfitItem => ({ id, slot, name, color, unlock });
const SH = O('shirt'), PA = O('pants'), CA = O('cap'), BA = O('ball');

export const OUTFIT: OutfitItem[] = [
  SH('shWhite', 'White polo', '#f4f4f4'), SH('shNavy', 'Navy polo', '#1a2a5a'), SH('shRed', 'Red polo', '#c8202e'),
  SH('shPink', 'Pink polo', '#f28db2', golf('birdies', 5)), SH('shGreen', 'Champion green', '#1f6b3a', badge('golf_under')),
  SH('shSunday', 'Sunday red', '#b00018', golf('underParRounds', 3)),
  PA('paKhaki', 'Khaki', '#c9b48a'), PA('paNavy', 'Navy', '#1a2238'), PA('paWhite', 'White', '#efefef'),
  PA('paPlaid', 'Loud plaid', '#7b3f8c', golf('rounds', 10)),
  CA('caWhite', 'White cap', '#f2f2f2'), CA('caBlack', 'Black cap', '#1b1b1b'), CA('caBucket', 'Bucket hat', '#7e8a5a', golf('rounds', 4)),
  CA('caVisor', 'Gold visor', '#e0b23a', golf('eagles', 1)),
  BA('baWhite', 'White', '#ffffff'), BA('baYellow', 'Optic yellow', '#e8ff3a'), BA('baOrange', 'Orange', '#ff7a1a', golf('birdies', 3)),
  BA('baPink', 'Pink', '#ff6fb5', golf('onePutts', 10)), BA('baGold', 'Gold', '#f2c230', badge('golf_ace')),
];

export type Outfit = Record<OutfitSlot, string>;
export const DEFAULT_OUTFIT: Outfit = { shirt: 'shWhite', pants: 'paKhaki', cap: 'caWhite', ball: 'baWhite' };
export const outfitColor = (o: Outfit, slot: OutfitSlot) =>
  (OUTFIT.find((i) => i.id === o[slot]) ?? OUTFIT.find((i) => i.id === DEFAULT_OUTFIT[slot])!).color;
