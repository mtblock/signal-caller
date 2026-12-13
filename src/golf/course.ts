// Golf courses: holes generated from a seed, so a course is the same every time it's played and a
// daily course is the same for everyone. Units are yards; x runs across the hole (right +), y runs
// from the tee toward the green.

import { makeRng, type Rng } from '../engine/vec';

export interface P { x: number; y: number }
export interface Ellipse { c: P; rx: number; ry: number; rot: number }
export interface Tree { p: P; r: number }

export type Surface = 'tee' | 'fairway' | 'rough' | 'sand' | 'water' | 'green' | 'fringe' | 'trees' | 'ob';
export type CourseStyle = 'parkland' | 'links' | 'desert' | 'lakes';

export interface Hole {
  n: number;
  par: 3 | 4 | 5;
  /** Yards from tee to pin along the centerline. */
  yards: number;
  tee: P;
  pin: P;
  /** Centerline from tee to green, for aiming and drawing. */
  path: P[];
  /** Fairway: points along the centerline with a half-width each. Empty on par 3s. */
  fairway: { p: P; w: number }[];
  green: Ellipse;
  bunkers: Ellipse[];
  water: Ellipse[];
  trees: Tree[];
  /** Green slope: the acceleration (yd/s²) a rolling ball feels downhill. */
  slope: P;
  /** Wind in mph: x across (+ toward the right), y along the hole (+ helping). */
  wind: P;
  /** Out of bounds beyond this distance either side of the centerline. */
  obWidth: number;
}

export interface Course {
  id: string;
  name: string;
  style: CourseStyle;
  blurb: string;
  holes: Hole[];
  par: number;
}

// ── geometry ─────────────────────────────────────────────────────────────────

export const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y);

export function inEllipse(p: P, e: Ellipse, grow = 0): boolean {
  const c = Math.cos(-e.rot), s = Math.sin(-e.rot);
  const dx = p.x - e.c.x, dy = p.y - e.c.y;
  const u = dx * c - dy * s, v = dx * s + dy * c;
  return (u * u) / ((e.rx + grow) ** 2) + (v * v) / ((e.ry + grow) ** 2) <= 1;
}

/** Distance from p to the polyline, and the interpolated half-width there. */
function nearFairway(p: P, fw: Hole['fairway']): { d: number; w: number } {
  let best = { d: Infinity, w: 0 };
  for (let i = 0; i + 1 < fw.length; i++) {
    const a = fw[i].p, b = fw[i + 1].p;
    const abx = b.x - a.x, aby = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby) / (abx * abx + aby * aby || 1)));
    const d = Math.hypot(p.x - (a.x + abx * t), p.y - (a.y + aby * t));
    if (d < best.d) best = { d, w: fw[i].w + (fw[i + 1].w - fw[i].w) * t };
  }
  return best;
}

/** Lateral distance from the centerline (for out of bounds). */
export function offLine(p: P, path: P[]): number {
  let best = Infinity;
  for (let i = 0; i + 1 < path.length; i++) {
    const a = path[i], b = path[i + 1];
    const abx = b.x - a.x, aby = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby) / (abx * abx + aby * aby || 1)));
    best = Math.min(best, Math.hypot(p.x - (a.x + abx * t), p.y - (a.y + aby * t)));
  }
  return best;
}

export function surfaceAt(h: Hole, p: P): Surface {
  if (offLine(p, h.path) > h.obWidth || p.y < h.tee.y - 25 || p.y > h.pin.y + 60) return 'ob';
  if (h.water.some((w) => inEllipse(p, w))) return 'water';
  if (h.bunkers.some((b) => inEllipse(p, b))) return 'sand';
  if (inEllipse(p, h.green)) return 'green';
  if (inEllipse(p, h.green, 2.5)) return 'fringe';
  if (dist(p, h.tee) < 5) return 'tee';
  const f = nearFairway(p, h.fairway);
  if (f.d <= f.w) return 'fairway';
  if (h.trees.some((t) => dist(p, t.p) < t.r)) return 'trees';
  return 'rough';
}

// ── generation ───────────────────────────────────────────────────────────────

const STYLE = {
  parkland: { fwHalf: [15, 20], trees: 0.9, water: 0.35, bunkers: 2, wind: 8, slope: 0.16, desc: 'Tree-lined fairways and a few ponds.' },
  links: { fwHalf: [18, 25], trees: 0, water: 0.15, bunkers: 4, wind: 16, slope: 0.2, desc: 'Wide open, pot bunkers everywhere, and the wind never stops.' },
  desert: { fwHalf: [14, 19], trees: 0.25, water: 0.2, bunkers: 3, wind: 10, slope: 0.18, desc: 'Narrow strips of green through sandy waste. Miss the short grass and pay.' },
  lakes: { fwHalf: [16, 21], trees: 0.5, water: 0.85, bunkers: 2, wind: 9, slope: 0.15, desc: 'Water in play on almost every hole.' },
} as const;

const between = (r: Rng, a: number, b: number) => a + (b - a) * r();

function bezier(a: P, c: P, b: P, t: number): P {
  const u = 1 - t;
  return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y };
}

export function makeHole(n: number, par: 3 | 4 | 5, style: CourseStyle, seed: number): Hole {
  const r = makeRng(seed);
  const S = STYLE[style];
  const len = par === 3 ? between(r, 135, 215) : par === 4 ? between(r, 340, 455) : between(r, 490, 570);
  const tee = { x: 0, y: 0 };

  // A dogleg: straight to the corner, then turn toward the green.
  const cornerY = par === 3 ? len * 0.5 : between(r, 235, 275);
  const turn = par === 3 ? between(r, -0.12, 0.12) : between(r, -0.5, 0.5);
  const leg2 = len - cornerY;
  const pin0 = { x: Math.sin(turn) * leg2, y: cornerY + Math.cos(turn) * leg2 };
  const corner = { x: 0, y: cornerY };
  const path = Array.from({ length: 25 }, (_, i) => bezier(tee, corner, pin0, i / 24));

  const along = (d: number): P => {
    // Point at distance d along the path.
    let acc = 0;
    for (let i = 0; i + 1 < path.length; i++) {
      const seg = dist(path[i], path[i + 1]);
      if (acc + seg >= d) {
        const t = (d - acc) / seg;
        return { x: path[i].x + (path[i + 1].x - path[i].x) * t, y: path[i].y + (path[i + 1].y - path[i].y) * t };
      }
      acc += seg;
    }
    return path[path.length - 1];
  };
  let pathLen = 0;
  for (let i = 0; i + 1 < path.length; i++) pathLen += dist(path[i], path[i + 1]);
  const heading = (d: number) => {
    const a = along(Math.max(0, d - 3)), b = along(Math.min(pathLen, d + 3));
    return Math.atan2(b.x - a.x, b.y - a.y);
  };

  // Green, centered just past the end of the path, turned to face the approach.
  const gHead = heading(pathLen - 5);
  const green: Ellipse = { c: pin0, rx: between(r, 11, 16), ry: between(r, 14, 20), rot: -gHead };
  const pr = { u: between(r, -0.55, 0.55) * green.rx, v: between(r, -0.55, 0.55) * green.ry };
  const pin = { x: pin0.x + pr.u * Math.cos(gHead) + pr.v * Math.sin(gHead), y: pin0.y - pr.u * Math.sin(gHead) + pr.v * Math.cos(gHead) };

  // Fairway from the landing area to the front of the green.
  const fairway: Hole['fairway'] = [];
  if (par !== 3) {
    const start = between(r, 150, 185);
    const end = pathLen - green.ry - 4;
    const base = between(r, S.fwHalf[0], S.fwHalf[1]);
    const phase = r() * 6;
    for (let d = start; d <= end; d += 12) fairway.push({ p: along(d), w: base + Math.sin(d / 45 + phase) * 4 });
  }

  const side = (d: number, off: number): P => {
    const p = along(d);
    const h = heading(d);
    return { x: p.x + Math.cos(h) * off, y: p.y - Math.sin(h) * off };
  };

  // Bunkers: greenside, plus fairway bunkers where drives land.
  const bunkers: Ellipse[] = [];
  const greenside = 1 + Math.floor(r() * 2.5);
  for (let i = 0; i < greenside; i++) {
    const a = gHead + (r() < 0.5 ? 1 : -1) * between(r, 0.6, 2.2) + Math.PI / 2 * 0;
    const rr = Math.max(green.rx, green.ry) + 3;
    bunkers.push({ c: { x: green.c.x + Math.sin(a) * rr, y: green.c.y + Math.cos(a) * rr }, rx: between(r, 4, 7), ry: between(r, 3, 5), rot: r() * 3 });
  }
  if (par !== 3) {
    for (let i = 0; i < S.bunkers - 1; i++) {
      const d = between(r, 225, 290);
      if (d > pathLen - 60) continue;
      const w = fairway.length ? fairway[0].w : 18;
      const off = (r() < 0.5 ? -1 : 1) * (style === 'links' ? between(r, 0, w + 4) : w + between(r, 1, 6));
      bunkers.push({ c: side(d, off), rx: style === 'links' ? between(r, 3, 4.5) : between(r, 6, 11), ry: between(r, 3, 6), rot: r() * 3 });
    }
  }

  // Water: a pond beside the landing area, or guarding the green.
  const water: Ellipse[] = [];
  if (r() < S.water) {
    if (par === 3 || r() < 0.45) {
      const d = pathLen - green.ry - between(r, 14, 30);
      water.push({ c: side(d, between(r, -8, 8)), rx: between(r, 18, 30), ry: between(r, 7, 12), rot: -gHead + Math.PI / 2 * 0 });
    } else {
      const d = between(r, 200, Math.min(300, pathLen - 80));
      const sgn = r() < 0.5 ? -1 : 1;
      water.push({ c: side(d, sgn * between(r, 32, 40)), rx: between(r, 10, 16), ry: between(r, 25, 45), rot: -heading(d) });
    }
  }
  if (style === 'lakes' && r() < 0.5) {
    const d = between(r, 120, pathLen - 40);
    water.push({ c: side(d, (r() < 0.5 ? -1 : 1) * between(r, 36, 46)), rx: between(r, 9, 14), ry: between(r, 30, 55), rot: -heading(d) });
  }

  // Trees lining the rough.
  const trees: Tree[] = [];
  if (S.trees > 0) {
    for (let d = 40; d < pathLen - 10; d += between(r, 14, 26)) {
      for (const sgn of [-1, 1]) {
        if (r() > S.trees) continue;
        const p = side(d, sgn * between(r, 34, 48));
        if (water.some((w) => inEllipse(p, w, 4)) || bunkers.some((b) => inEllipse(p, b, 3)) || inEllipse(p, green, 6)) continue;
        trees.push({ p, r: style === 'desert' ? between(r, 2, 3) : between(r, 4.5, 7.5) });
      }
    }
  }

  const sa = r() * Math.PI * 2;
  const sm = S.slope * between(r, 0.4, 1.2);
  const wa = r() * Math.PI * 2;
  const wm = Math.round(S.wind * between(r, 0.2, 1.2));

  return {
    n, par, yards: Math.round(pathLen), tee, pin, path, fairway, green, bunkers, water, trees,
    slope: { x: Math.cos(sa) * sm, y: Math.sin(sa) * sm },
    wind: { x: Math.round(Math.cos(wa) * wm), y: Math.round(Math.sin(wa) * wm) },
    obWidth: style === 'links' ? 85 : 62,
  };
}

const PARS: Record<CourseStyle, (3 | 4 | 5)[]> = {
  parkland: [4, 3, 5, 4, 4, 3, 4, 5, 4],
  links: [4, 4, 3, 5, 4, 4, 3, 5, 4],
  desert: [5, 4, 3, 4, 4, 5, 3, 4, 4],
  lakes: [4, 3, 4, 5, 3, 4, 4, 5, 4],
};

export function makeCourse(id: string, name: string, style: CourseStyle, seed: number, blurb?: string): Course {
  const holes = PARS[style].map((par, i) => makeHole(i + 1, par, style, seed * 31 + i * 7919));
  return { id, name, style, blurb: blurb ?? STYLE[style].desc, holes, par: holes.reduce((s, h) => s + h.par, 0) };
}

export const COURSES: Course[] = [
  makeCourse('cedar', 'Cedar Hollow', 'parkland', 1201),
  makeCourse('gull', 'Gull Point Links', 'links', 3407),
  makeCourse('mesa', 'Red Mesa', 'desert', 5113),
  makeCourse('lantern', 'Lantern Lake', 'lakes', 7741),
];

export const courseById = (id: string) => COURSES.find((c) => c.id === id) ?? null;

const STYLES: CourseStyle[] = ['parkland', 'links', 'desert', 'lakes'];

/** Today's course: the same nine holes for everyone on a given date. */
export function dailyCourse(dateKey: string, seed: number): Course {
  const style = STYLES[seed % STYLES.length];
  return makeCourse(`daily-${dateKey}`, `Daily · ${dateKey}`, style, seed, STYLE[style].desc);
}

/** Point at distance d along a polyline. */
export function pathAlong(path: P[], d: number): P {
  let acc = 0;
  for (let i = 0; i + 1 < path.length; i++) {
    const seg = dist(path[i], path[i + 1]);
    if (acc + seg >= d) {
      const t = (d - acc) / (seg || 1);
      return { x: path[i].x + (path[i + 1].x - path[i].x) * t, y: path[i].y + (path[i + 1].y - path[i].y) * t };
    }
    acc += seg;
  }
  return path[path.length - 1];
}

/** How far along the polyline the closest point to p is. */
export function pathProgress(path: P[], p: P): number {
  let best = Infinity, at = 0, acc = 0;
  for (let i = 0; i + 1 < path.length; i++) {
    const a = path[i], b = path[i + 1];
    const seg = dist(a, b);
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (seg * seg || 1)));
    const d = Math.hypot(p.x - (a.x + (b.x - a.x) * t), p.y - (a.y + (b.y - a.y) * t));
    if (d < best) {
      best = d;
      at = acc + seg * t;
    }
    acc += seg;
  }
  return at;
}
