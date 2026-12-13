import type { RouteName, Vec } from '../engine/types';

// Waypoints relative to the receiver's alignment.
// +x = toward the middle of the field, -x = toward his sideline, +y = downfield.
// Routes that should keep going (go, post, drag) end far away; routes that
// settle (curl, hitch, stick) end where the receiver sits down.
export const ROUTES: Record<RouteName, Vec[]> = {
  go: [{ x: 0, y: 45 }],
  fade: [{ x: -1, y: 8 }, { x: -3, y: 45 }],
  seam: [{ x: 1, y: 8 }, { x: 2, y: 45 }],
  slant: [{ x: 0, y: 2 }, { x: 4, y: 6 }, { x: 16, y: 16 }],
  out: [{ x: 0, y: 10 }, { x: -12, y: 10 }],
  speedOut: [{ x: 0, y: 5 }, { x: -12, y: 5 }],
  in: [{ x: 0, y: 6 }, { x: 20, y: 6 }],
  dig: [{ x: 0, y: 12 }, { x: 22, y: 12 }],
  curl: [{ x: 0, y: 12 }, { x: 1.5, y: 10.5 }],
  hitch: [{ x: 0, y: 6 }, { x: 0.5, y: 5 }],
  comeback: [{ x: 0, y: 15 }, { x: -2, y: 13 }],
  post: [{ x: 0, y: 12 }, { x: 10, y: 30 }, { x: 14, y: 45 }],
  corner: [{ x: 0, y: 11 }, { x: -9, y: 24 }, { x: -12, y: 34 }],
  flat: [{ x: -2, y: 1 }, { x: -9, y: 3 }, { x: -16, y: 3.5 }],
  wheel: [{ x: -7, y: 1.5 }, { x: -10, y: 5 }, { x: -10.5, y: 45 }],
  drag: [{ x: 1, y: 2 }, { x: 18, y: 5 }, { x: 34, y: 5 }],
  under: [{ x: 1, y: 1.5 }, { x: 16, y: 3 }, { x: 32, y: 3 }],
  stick: [{ x: 0, y: 6 }, { x: -1, y: 6 }],
  check: [{ x: -3, y: 1 }, { x: -5, y: 4 }],
  deepCross: [{ x: 1, y: 6 }, { x: 22, y: 16 }, { x: 34, y: 19 }],
  whip: [{ x: 2, y: 4 }, { x: 3, y: 5 }, { x: -8, y: 5 }],
  snag: [{ x: 0, y: 4 }, { x: 3, y: 6 }],
  sail: [{ x: 0, y: 8 }, { x: -8, y: 16 }, { x: -11, y: 17 }],
  custom: [],
};

/** Where each route is typically thrown, in yards past the line. Used to tag plays (quick / deep). */
export const ROUTE_DEPTH: Record<RouteName, number> = {
  go: 30, fade: 30, seam: 28, slant: 6, out: 10, speedOut: 5, in: 6, dig: 12, curl: 11, hitch: 5,
  comeback: 13, post: 25, corner: 22, flat: 3, wheel: 25, drag: 5, under: 3, stick: 6, check: 3,
  deepCross: 18, whip: 5, snag: 6, sail: 16, custom: 0,
};
