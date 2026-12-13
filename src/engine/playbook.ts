// Your playbook: which plays are active, your own drawn plays, your offensive style,
// and how plays get called. Saved in the browser's localStorage.

import type { Formation, Play, PlayTag, Slot } from './types';
import { PLAYS } from '../data/plays';
import { FORMATIONS } from '../data/formations';
import { ROUTE_DEPTH } from '../data/routes';

export type StyleId = 'balanced' | 'airRaid' | 'westCoast' | 'groundPound' | 'vertical';
/** 2 or 3 calls from the sideline, or pick anything from the full playbook. */
export type CallMode = 2 | 3 | 'full';

export interface OffenseStyle {
  name: string;
  desc: string;
  /** Multiplies the chance a run is offered. */
  runMult: number;
  /** Multiplies a play's weight for each tag it has. */
  tagMult: Partial<Record<PlayTag, number>>;
}

export const STYLES: Record<StyleId, OffenseStyle> = {
  balanced: { name: 'Balanced', desc: 'A bit of everything. Takes what the defense gives.', runMult: 1, tagMult: {} },
  airRaid: {
    name: 'Air Raid', desc: 'Spread them out and throw it. Lots of shotgun, empty and four-wide.',
    runMult: 0.4, tagMult: { spread: 1.8, quick: 1.3, deep: 1.3, pa: 0.4, power: 0.3 },
  },
  westCoast: {
    name: 'West Coast', desc: 'Short, timed throws that move the chains. Pass to set up the run.',
    runMult: 0.8, tagMult: { quick: 3.2, deep: 0.35, pa: 1.2 },
  },
  groundPound: {
    name: 'Ground & Pound', desc: 'Run it down their throats, then hit them with play-action.',
    runMult: 1.7, tagMult: { power: 2.2, pa: 1.8, spread: 0.5, quick: 0.8, deep: 0.8 },
  },
  vertical: {
    name: 'Vertical', desc: 'Push the ball downfield. Big plays, more risk.',
    runMult: 0.9, tagMult: { deep: 2.4, pa: 1.5, quick: 0.6 },
  },
};

export interface PlaybookState {
  custom: Play[];
  /** Ids of plays turned off. */
  disabled: string[];
  style: StyleId;
  callMode: CallMode;
  /** Your own formations, available to every play. */
  formations: Formation[];
}

const KEY = 'qbsim.playbook.v1';

export function loadPlaybook(): PlaybookState {
  const base: PlaybookState = { custom: [], disabled: [], style: 'balanced', callMode: 2, formations: [] };
  let pb = base;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) pb = { ...base, ...(JSON.parse(raw) as Partial<PlaybookState>) };
  } catch {
    // Corrupt or unavailable storage: defaults.
  }
  registerFormations(pb.formations);
  // Drop plays whose formation no longer exists.
  return { ...pb, custom: pb.custom.filter((p) => FORMATIONS[p.formation]) };
}

/** Makes your formations available everywhere formations are looked up. */
export function registerFormations(list: Formation[]) {
  for (const id of Object.keys(FORMATIONS)) if (FORMATIONS[id].user) delete FORMATIONS[id];
  for (const f of list) FORMATIONS[f.id] = { ...f, user: true };
}

export const OL_X = [22.2, 24.4, 26.67, 28.9, 31.1];
const XC = 26.67;
export const FORM_BOUNDS = { minX: 1, maxX: 52.3, minY: -8, maxY: 0 };

/** Handoffs need the back lined up behind the line, near the quarterback. */
export const rbInBackfield = (f: Formation) => f.spots.RB.y <= -2.5 && Math.abs(f.spots.RB.x - XC) <= 6;

/** Problems that would make a formation unusable, or null if it's fine. */
export function formationProblems(f: Formation): string | null {
  const slots = Object.keys(f.spots) as Slot[];
  const qb = { x: XC, y: f.underCenter ? -1 : -5 };
  for (const s of slots) {
    const p = f.spots[s];
    if (p.x > OL_X[0] - 1.4 && p.x < OL_X[4] + 1.4 && p.y > -1.8) return `${s} is lined up inside the offensive line.`;
    if (Math.hypot(p.x - qb.x, p.y - qb.y) < 1.6) return `${s} is standing on the quarterback.`;
  }
  for (let i = 0; i < slots.length; i++)
    for (let j = i + 1; j < slots.length; j++)
      if (Math.hypot(f.spots[slots[i]].x - f.spots[slots[j]].x, f.spots[slots[i]].y - f.spots[slots[j]].y) < 1.4) return `${slots[i]} and ${slots[j]} are on top of each other.`;
  // The defense matches up to three receivers per side.
  const wide = slots.filter((s) => s !== 'RB');
  const left = wide.filter((s) => f.spots[s].x < XC).length;
  if (left > 3 || wide.length - left > 3) return 'At most 3 receivers (X, Z, H, Y) can line up on one side.';
  if (!f.name.trim()) return 'Give the formation a name.';
  return null;
}

/** Custom plays drawn from this formation. */
export const playsUsing = (pb: PlaybookState, formationId: string) => pb.custom.filter((p) => p.formation === formationId);

export function newFormationId(): string {
  return `f${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`;
}

export function savePlaybook(pb: PlaybookState) {
  registerFormations(pb.formations);
  try {
    localStorage.setItem(KEY, JSON.stringify(pb));
  } catch {
    // Storage blocked; changes last for this session only.
  }
}

export const allPlays = (pb: PlaybookState): Play[] => [...PLAYS, ...pb.custom];
export const activePlays = (pb: PlaybookState): Play[] => allPlays(pb).filter((p) => !pb.disabled.includes(p.id));

/** How deep each receiver's route goes, in yards past the line (capped at 30). */
export function routeDepths(play: Play): number[] {
  if (play.kind !== 'pass') return [];
  const out: number[] = [];
  for (const slot of Object.keys(FORMATIONS[play.formation].spots) as Slot[]) {
    const drawn = play.custom?.[slot];
    if (drawn?.length) out.push(Math.min(30, Math.max(0, ...drawn.map((p) => p.y))));
    else if (play.routes[slot] && play.routes[slot] !== 'custom') out.push(ROUTE_DEPTH[play.routes[slot]!]);
  }
  return out;
}

export function maxDepth(play: Play): number {
  return Math.max(0, ...routeDepths(play));
}

export function playTags(play: Play): PlayTag[] {
  const f = FORMATIONS[play.formation];
  const tags: PlayTag[] = [];
  if (play.kind === 'run') {
    if (f.underCenter || play.concept === 'power' || play.concept === 'sneak') tags.push('power');
    if (play.concept === 'outsideZone') tags.push('outside');
    return tags;
  }
  const d = routeDepths(play);
  // Deep: a vertical concept with two or more deep routes (a single clear-out doesn't count).
  if (d.filter((x) => x >= 18).length >= 2 || play.shot) tags.push('deep');
  // Quick: most routes break short.
  if (d.length && d.filter((x) => x <= 8).length / d.length >= 0.6) tags.push('quick');
  if (play.playAction) tags.push('pa');
  if (!f.underCenter && d.length >= 4) tags.push('spread');
  return tags;
}

export function styleWeight(play: Play, style: StyleId): number {
  const s = STYLES[style];
  return playTags(play).reduce((w, t) => w * (s.tagMult[t] ?? 1), play.weight ?? 1);
}

/** The playbook needs a few passes and runs to work with. */
export function playbookProblems(pb: PlaybookState): string | null {
  const act = activePlays(pb);
  const passes = act.filter((p) => p.kind === 'pass').length;
  const runs = act.filter((p) => p.kind === 'run').length;
  if (passes < 3) return 'Keep at least 3 pass plays active.';
  if (runs < 2) return 'Keep at least 2 run plays active.';
  return null;
}

export function newPlayId(): string {
  return `u${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`;
}
