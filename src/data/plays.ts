import type { Play } from '../engine/types';

export const PLAYS: Play[] = [
  // ── Gun Doubles ────────────────────────────────────────────────
  {
    kind: 'pass', id: 'fourVerts', name: 'Four Verticals', formation: 'doubles', weight: 0.45, shot: true, fits: ['long', 'xlong'],
    routes: { X: 'go', H: 'seam', Y: 'seam', Z: 'go', RB: 'check' },
    desc: 'Four deep. Beats single-high by stretching the middle safety. Back checks down.',
  },
  {
    kind: 'pass', id: 'smash', name: 'Smash', formation: 'doubles', fits: ['medium', 'long'],
    routes: { X: 'hitch', H: 'corner', Y: 'corner', Z: 'hitch', RB: 'check' },
    desc: 'Hitch under a corner. Puts the Cover 2 corner in a bind.',
  },
  {
    kind: 'pass', id: 'mesh', name: 'Mesh', formation: 'doubles', fits: ['short', 'medium'],
    routes: { X: 'post', H: 'drag', Y: 'under', Z: 'curl', RB: 'flat' },
    desc: 'Two shallow crossers rub past each other. Strong against man.',
  },
  {
    kind: 'pass', id: 'slantFlat', name: 'Slant-Flat', formation: 'doubles', fits: ['short', 'medium'],
    routes: { X: 'slant', H: 'flat', Y: 'flat', Z: 'slant' },
    desc: 'Quick game. Get it out fast against pressure. Back stays in to block.',
  },
  {
    kind: 'pass', id: 'dagger', name: 'Dagger', formation: 'doubles', fits: ['long', 'xlong'],
    routes: { X: 'dig', H: 'seam', Y: 'hitch', Z: 'go', RB: 'check' },
    desc: 'The seam clears the safety, the dig comes in behind it.',
  },
  {
    kind: 'pass', id: 'quickOuts', name: 'Outs & Sticks', formation: 'doubles', fits: ['short', 'medium'],
    routes: { X: 'speedOut', H: 'stick', Y: 'stick', Z: 'speedOut' },
    desc: 'Short, safe throws for the sticks. Good against soft zone.',
  },
  { kind: 'run', id: 'gunZone', name: 'Inside Zone', formation: 'doubles', fits: ['short', 'medium', 'long'], concept: 'insideZone', desc: 'Downhill run between the tackles. Best against a light box.' },
  { kind: 'run', id: 'draw', name: 'Draw', formation: 'doubles', fits: ['medium', 'long', 'xlong'], concept: 'draw', desc: 'Show pass, hand it late. Punishes blitzes and pass rush.' },

  // ── Gun Trips Right ────────────────────────────────────────────
  {
    kind: 'pass', id: 'flood', name: 'Flood', formation: 'tripsR', fits: ['medium', 'long'],
    routes: { Z: 'go', H: 'out', Y: 'flat', X: 'dig' },
    desc: 'Three levels to the right. Overloads the flat/deep defenders in zone.',
  },
  {
    kind: 'pass', id: 'stick', name: 'Stick', formation: 'tripsR', fits: ['short', 'medium'],
    routes: { Z: 'go', H: 'stick', Y: 'flat', X: 'slant', RB: 'check' },
    desc: 'Stick and flat read on the hook/curl defender. Reliable on 3rd and medium.',
  },
  {
    kind: 'pass', id: 'tripsSeams', name: 'Trips Seams', formation: 'tripsR', weight: 0.7, shot: true, fits: ['long', 'xlong'],
    routes: { Z: 'go', H: 'seam', Y: 'seam', X: 'post', RB: 'check' },
    desc: 'Vertical stretch from trips. Look for the seam that splits the safeties.',
  },
  { kind: 'run', id: 'tripsZone', name: 'Inside Zone', formation: 'tripsR', fits: ['short', 'medium', 'long'], concept: 'insideZone', desc: 'Trips pulls defenders to the right. Run inside.' },

  // ── Ace, under center ──────────────────────────────────────────
  {
    kind: 'pass', id: 'paCross', name: 'PA Crossers', formation: 'ace', fits: ['medium', 'long'], playAction: true,
    routes: { X: 'post', H: 'deepCross', Y: 'drag', Z: 'dig' },
    desc: 'Fake the run to pull linebackers up, then hit the voids behind them.',
  },
  {
    kind: 'pass', id: 'yCross', name: 'Y-Cross', formation: 'ace', weight: 0.8, fits: ['long', 'xlong'],
    routes: { Y: 'deepCross', X: 'go', Z: 'comeback', H: 'flat', RB: 'check' },
    desc: 'The tight end runs a deep cross under the go. Read high to low.',
  },
  {
    kind: 'pass', id: 'paShot', name: 'PA Shot', formation: 'ace', weight: 0.5, shot: true, fits: ['long'], playAction: true,
    routes: { X: 'go', Z: 'post', H: 'corner' },
    desc: 'Max protection, three deep routes. Take a shot when the safety bites.',
  },
  { kind: 'run', id: 'aceZone', name: 'Inside Zone', formation: 'ace', fits: ['short', 'medium', 'long'], concept: 'insideZone', desc: 'Base run. Steady gains against a normal box.' },
  { kind: 'run', id: 'stretch', name: 'Outside Zone', formation: 'ace', fits: ['medium', 'long'], concept: 'outsideZone', desc: 'Stretch to the edge. Boom or bust.' },
  { kind: 'run', id: 'power', name: 'Power', formation: 'ace', fits: ['short', 'medium'], concept: 'power', desc: 'Pulling guard leads through the hole. Good in short yardage.' },
  { kind: 'run', id: 'sneak', name: 'QB Sneak', formation: 'ace', fits: ['short'], concept: 'sneak', desc: 'Push forward behind the center. For a yard or two.' },

  // ── Gun Bunch Right ────────────────────────────────────────────
  {
    kind: 'pass', id: 'bunchSnag', name: 'Bunch Snag', formation: 'bunchR', fits: ['short', 'medium'],
    routes: { Z: 'corner', H: 'snag', Y: 'flat', X: 'slant', RB: 'check' },
    desc: 'Corner, snag and flat out of the bunch. A triangle read on the flat defender.',
  },
  {
    kind: 'pass', id: 'bunchDrive', name: 'Bunch Drive', formation: 'bunchR', fits: ['medium', 'long'],
    routes: { Y: 'drag', H: 'dig', Z: 'go', X: 'curl', RB: 'check' },
    desc: 'Drag underneath a dig. The bunch release makes man coverage trip over itself.',
  },
  {
    kind: 'pass', id: 'bunchSail', name: 'Bunch Sail', formation: 'bunchR', fits: ['medium', 'long'],
    routes: { Z: 'go', H: 'sail', Y: 'whip', X: 'post' },
    desc: 'Clear out deep, sail route to the sideline at 16, whip underneath.',
  },
  { kind: 'run', id: 'bunchZone', name: 'Inside Zone', formation: 'bunchR', fits: ['short', 'medium', 'long'], concept: 'insideZone', desc: 'The bunch draws the defense wide. Hit it inside.' },

  // ── Empty ──────────────────────────────────────────────────────
  {
    kind: 'pass', id: 'emptySpacing', name: 'Spacing', formation: 'empty', fits: ['short', 'medium'],
    routes: { X: 'hitch', H: 'stick', RB: 'flat', Y: 'stick', Z: 'hitch' },
    desc: 'Five receivers spread evenly underneath. Throw to the window.',
  },
  {
    kind: 'pass', id: 'emptyCrossers', name: 'Empty Crossers', formation: 'empty', weight: 0.8, fits: ['long', 'xlong'],
    routes: { X: 'go', H: 'deepCross', RB: 'drag', Y: 'seam', Z: 'dig' },
    desc: 'Five out. Deep cross and dig attack the middle; the back drags underneath.',
  },
  {
    kind: 'pass', id: 'emptySlants', name: 'Empty Slants', formation: 'empty', fits: ['short', 'medium'],
    routes: { X: 'slant', H: 'slant', RB: 'whip', Y: 'slant', Z: 'slant' },
    desc: 'Everybody slants. Ball out in under two seconds against the blitz.',
  },
  { kind: 'run', id: 'qbDraw', name: 'QB Draw', formation: 'empty', fits: ['medium', 'long', 'xlong'], concept: 'qbDraw', desc: 'Five wide pulls everyone out of the box. QB keeps it up the middle.' },

  // ── I-Form ─────────────────────────────────────────────────────
  { kind: 'run', id: 'iso', name: 'Iso', formation: 'iform', fits: ['short', 'medium', 'long'], concept: 'insideZone', desc: 'Fullback leads straight up into the linebacker.' },
  { kind: 'run', id: 'powerO', name: 'Power O', formation: 'iform', fits: ['short', 'medium'], concept: 'power', desc: 'Downhill power with a pulling guard and a lead fullback.' },
  { kind: 'run', id: 'toss', name: 'Toss Sweep', formation: 'iform', fits: ['medium', 'long'], concept: 'outsideZone', desc: 'Pitch it outside and let the back run to the edge.' },
  {
    kind: 'pass', id: 'iPaPost', name: 'PA Post-Dig', formation: 'iform', playAction: true, weight: 0.7, fits: ['medium', 'long'],
    routes: { X: 'post', Z: 'dig', Y: 'drag', H: 'flat' },
    desc: 'Hard run fake. Post over the top, dig behind the linebackers.',
  },
  {
    kind: 'pass', id: 'iFbFlat', name: 'PA Fullback Flat', formation: 'iform', playAction: true, fits: ['short', 'medium'],
    routes: { X: 'curl', Z: 'out', Y: 'seam', H: 'flat' },
    desc: 'Linebackers bite on the fake; the fullback leaks out wide open.',
  },
];

export const playById = (id: string): Play => {
  const p = PLAYS.find((x) => x.id === id);
  if (!p) throw new Error(`Unknown play ${id}`);
  return p;
};
