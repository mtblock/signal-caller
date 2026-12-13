import type { Formation } from '../engine/types';

// x is absolute across the field (ball at 26.67); y is relative to the line of scrimmage.
export const FORMATIONS: Record<string, Formation> = {
  doubles: {
    id: 'doubles',
    name: 'Gun Doubles',
    underCenter: false,
    spots: {
      X: { x: 9, y: 0 },
      H: { x: 17, y: -1 },
      Y: { x: 36.3, y: -1 },
      Z: { x: 44.3, y: 0 },
      RB: { x: 24.4, y: -5 },
    },
  },
  tripsR: {
    id: 'tripsR',
    name: 'Gun Trips Right',
    underCenter: false,
    spots: {
      X: { x: 9, y: 0 },
      Y: { x: 33.4, y: -0.6 },
      H: { x: 39.5, y: -1 },
      Z: { x: 45.3, y: 0 },
      RB: { x: 24.4, y: -5 },
    },
  },
  ace: {
    id: 'ace',
    name: 'Ace (Under Center)',
    underCenter: true,
    spots: {
      X: { x: 9, y: 0 },
      H: { x: 17, y: -1 },
      Y: { x: 33.4, y: -0.6 },
      Z: { x: 44.3, y: 0 },
      RB: { x: 26.67, y: -7 },
    },
  },
  bunchR: {
    id: 'bunchR',
    name: 'Gun Bunch Right',
    underCenter: false,
    spots: {
      X: { x: 9, y: 0 },
      Y: { x: 36.5, y: -0.4 },
      H: { x: 38, y: -1.6 },
      Z: { x: 39.5, y: -0.4 },
      RB: { x: 24.4, y: -5 },
    },
  },
  empty: {
    id: 'empty',
    name: 'Empty',
    underCenter: false,
    spots: {
      X: { x: 8, y: 0 },
      H: { x: 14, y: -1 },
      RB: { x: 19.5, y: -1 },
      Y: { x: 37.5, y: -1 },
      Z: { x: 45.3, y: 0 },
    },
  },
  iform: {
    id: 'iform',
    name: 'I-Form',
    underCenter: true,
    spots: {
      X: { x: 9, y: 0 },
      Y: { x: 33.4, y: -0.6 },
      Z: { x: 44.3, y: 0 },
      H: { x: 26.67, y: -4.5 },
      RB: { x: 26.67, y: -7.5 },
    },
  },
};
