import type { Play } from '../engine/types';

export const PLAYS: Play[] = [
  // ── Gun Doubles ────────────────────────────────────────────────
  {
    kind: 'pass', id: 'fourVerts', name: 'Four Verticals', formation: 'doubles',
    routes: { X: 'go', H: 'seam', Y: 'seam', Z: 'go', RB: 'check' },
    desc: 'Four deep. Beats single-high by stretching the middle safety. Back checks down.',
  },
  {
    kind: 'pass', id: 'smash', name: 'Smash', formation: 'doubles',
    routes: { X: 'hitch', H: 'corner', Y: 'corner', Z: 'hitch', RB: 'check' },
    desc: 'Hitch under a corner. Puts the Cover 2 corner in a bind.',
  },
  {
    kind: 'pass', id: 'mesh', name: 'Mesh', formation: 'doubles',
    routes: { X: 'post', H: 'drag', Y: 'under', Z: 'curl', RB: 'flat' },
    desc: 'Two shallow crossers rub past each other. Strong against man.',
  },
  {
    kind: 'pass', id: 'slantFlat', name: 'Slant-Flat', formation: 'doubles',
    routes: { X: 'slant', H: 'flat', Y: 'flat', Z: 'slant' },
    desc: 'Quick game. Get it out fast against pressure. Back stays in to block.',
  },
  {
    kind: 'pass', id: 'dagger', name: 'Dagger', formation: 'doubles',
    routes: { X: 'dig', H: 'seam', Y: 'hitch', Z: 'go', RB: 'check' },
    desc: 'The seam clears the safety, the dig comes in behind it.',
  },
  {
    kind: 'pass', id: 'quickOuts', name: 'Outs & Sticks', formation: 'doubles',
    routes: { X: 'speedOut', H: 'stick', Y: 'stick', Z: 'speedOut' },
    desc: 'Short, safe throws for the sticks. Good against soft zone.',
  },
  { kind: 'run', id: 'gunZone', name: 'Inside Zone', formation: 'doubles', concept: 'insideZone', desc: 'Downhill run between the tackles. Best against a light box.' },
  { kind: 'run', id: 'draw', name: 'Draw', formation: 'doubles', concept: 'draw', desc: 'Show pass, hand it late. Punishes blitzes and pass rush.' },

  // ── Gun Trips Right ────────────────────────────────────────────
  {
    kind: 'pass', id: 'flood', name: 'Flood', formation: 'tripsR',
    routes: { Z: 'go', H: 'out', Y: 'flat', X: 'dig' },
    desc: 'Three levels to the right. Overloads the flat/deep defenders in zone.',
  },
  {
    kind: 'pass', id: 'stick', name: 'Stick', formation: 'tripsR',
    routes: { Z: 'go', H: 'stick', Y: 'flat', X: 'slant', RB: 'check' },
    desc: 'Stick and flat read on the hook/curl defender. Reliable on 3rd and medium.',
  },
  {
    kind: 'pass', id: 'tripsSeams', name: 'Trips Seams', formation: 'tripsR',
    routes: { Z: 'go', H: 'seam', Y: 'seam', X: 'post', RB: 'check' },
    desc: 'Vertical stretch from trips. Look for the seam that splits the safeties.',
  },
  { kind: 'run', id: 'tripsZone', name: 'Inside Zone', formation: 'tripsR', concept: 'insideZone', desc: 'Trips pulls defenders to the right. Run inside.' },

  // ── Ace, under center ──────────────────────────────────────────
  {
    kind: 'pass', id: 'paCross', name: 'PA Crossers', formation: 'ace', playAction: true,
    routes: { X: 'post', H: 'deepCross', Y: 'drag', Z: 'dig' },
    desc: 'Fake the run to pull linebackers up, then hit the voids behind them.',
  },
  {
    kind: 'pass', id: 'yCross', name: 'Y-Cross', formation: 'ace',
    routes: { Y: 'deepCross', X: 'go', Z: 'comeback', H: 'flat', RB: 'check' },
    desc: 'The tight end runs a deep cross under the go. Read high to low.',
  },
  {
    kind: 'pass', id: 'paShot', name: 'PA Shot', formation: 'ace', playAction: true,
    routes: { X: 'go', Z: 'post', H: 'corner' },
    desc: 'Max protection, three deep routes. Take a shot when the safety bites.',
  },
  { kind: 'run', id: 'aceZone', name: 'Inside Zone', formation: 'ace', concept: 'insideZone', desc: 'Base run. Steady gains against a normal box.' },
  { kind: 'run', id: 'stretch', name: 'Outside Zone', formation: 'ace', concept: 'outsideZone', desc: 'Stretch to the edge. Boom or bust.' },
  { kind: 'run', id: 'power', name: 'Power', formation: 'ace', concept: 'power', desc: 'Pulling guard leads through the hole. Good in short yardage.' },
  { kind: 'run', id: 'sneak', name: 'QB Sneak', formation: 'ace', concept: 'sneak', desc: 'Push forward behind the center. For a yard or two.' },
];

export const playById = (id: string): Play => {
  const p = PLAYS.find((x) => x.id === id);
  if (!p) throw new Error(`Unknown play ${id}`);
  return p;
};
