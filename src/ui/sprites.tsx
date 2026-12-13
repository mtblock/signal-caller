// Original pixel-art player sprites (12×16), facing right. Each frame/palette combination is
// rendered once to an SVG data URL and cached, so the field only draws one <image> per player.

const TOP = [
  '...oooo.....',
  '..oHHHHo....',
  '.oHhhHHHo...',
  '.oHHHHHmmo..',
  '.oHHHHsmmo..',
  '..ooossso...',
  '.oJJJJJJJo..',
  'oJJJJJJJJJo.',
  'oJJnnJJJJao.',
  'oJJJJJJJJao.',
  '.oJJJJJJJo..',
  '..oPPPPPo...',
];

const LEGS: Record<Frame, string[]> = {
  stand: ['..oPPoPPo...', '..oPPoPPo...', '..owwowwo...', '.okkkokkko..'],
  runA: ['.oPPo.oPPo..', 'oPPo...oPPo.', 'oww.....wwo.', 'kkk.....kkk.'],
  runB: ['..oPPPPo....', '...oPPo.....', '...owwo.....', '...okkko....'],
  // Hands up: throwing / catching.
  arms: ['..oPPoPPo...', '..oPPoPPo...', '..owwowwo...', '.okkkokkko..'],
};

export type Frame = 'stand' | 'runA' | 'runB' | 'arms';

export interface Palette {
  o: string; // outline
  H: string; // helmet
  h: string; // helmet stripe
  m: string; // facemask
  s: string; // skin
  J: string; // jersey
  n: string; // jersey trim/number
  P: string; // pants
  w: string; // socks
  k: string; // shoes
  a: string; // arm (skin, or a sleeve)
}

export const SKIN = ['#8d5524', '#c68642', '#e0ac69', '#6b3e1e', '#f1c27d', '#a86b3c'];

const HOME: Omit<Palette, 's' | 'a'> = { o: '#0b0b14', H: '#f2b632', h: '#ffffff', m: '#cfcfcf', J: '#1f4fbf', n: '#ffffff', P: '#f2b632', w: '#ffffff', k: '#141414' };
const AWAY: Omit<Palette, 's' | 'a'> = { o: '#0b0b14', H: '#1c1c1c', h: '#e53935', m: '#9e9e9e', J: '#c62828', n: '#111111', P: '#e8e8e8', w: '#c62828', k: '#141414' };

/** A team's uniform without the player's skin tone; `a` (arm) empty means bare arms. */
export type Uniform = Omit<Palette, 's' | 'a'> & { a?: string };

export const DEFAULT_HOME: Uniform = HOME;
export const DEFAULT_AWAY: Uniform = AWAY;

export function teamPalette(team: 'home' | 'away', skin: number, uni?: Uniform): Palette {
  const u: Uniform = uni ?? (team === 'home' ? HOME : AWAY);
  const s = SKIN[skin % SKIN.length];
  return { ...u, s, a: u.a || s };
}

const cache = new Map<string, string>();

/** SVG data URL for one sprite frame. */
export function spriteUrl(p: Palette, frame: Frame): string {
  const key = `${frame}|${Object.values(p).join(',')}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const rows = [...TOP, ...LEGS[frame]];
  if (frame === 'arms') {
    // Raise the hand above the helmet.
    rows[0] = '...oooo.os..';
    rows[1] = '..oHHHHoos..';
  }
  let rects = '';
  rows.forEach((row, y) => {
    [...row].forEach((c, x) => {
      if (c === '.') return;
      const color = (p as unknown as Record<string, string>)[c];
      rects += `<rect x="${x}" y="${y}" width="1" height="1" fill="${color}"/>`;
    });
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 16" shape-rendering="crispEdges">${rects}</svg>`;
  const url = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  cache.set(key, url);
  return url;
}

/** Sprite size in field yards. */
export const SPRITE_W = 2.0;
export const SPRITE_H = 2.67;

interface SpriteProps {
  x: number;
  y: number;
  palette: Palette;
  frame: Frame;
  facing: 1 | -1;
  scale?: number;
}

/** A player standing at (x, y): the point between his feet. */
export function Sprite({ x, y, palette, frame, facing, scale = 1 }: SpriteProps) {
  const w = SPRITE_W * scale;
  const h = SPRITE_H * scale;
  return (
    <g transform={`translate(${x},${y}) scale(${facing},1)`}>
      <ellipse cx={0} cy={0} rx={w * 0.42} ry={w * 0.16} className="sprite-shadow" />
      <image href={spriteUrl(palette, frame)} x={-w / 2} y={-h} width={w} height={h} preserveAspectRatio="none" style={{ imageRendering: 'pixelated' }} />
    </g>
  );
}
