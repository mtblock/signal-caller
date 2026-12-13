import { useId, type ReactNode } from 'react';
import type { BadgeIcon as Icon, BadgeShape, Emblem, Tier } from '../data/badges';

// Badges are drawn on a 64×64 grid: a shaped field with a gradient, a metal rim, an emblem, and
// optional text on a ribbon.

function star(points: number, outer: number, inner: number, cx = 32, cy = 32, rot = -Math.PI / 2): string {
  const pts: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 ? inner : outer;
    const a = rot + (i * Math.PI) / points;
    pts.push(`${(cx + Math.cos(a) * r).toFixed(2)},${(cy + Math.sin(a) * r).toFixed(2)}`);
  }
  return `M${pts.join(' L')} Z`;
}
function poly(n: number, r: number, rot: number, cx = 32, cy = 32): string {
  return `M${Array.from({ length: n }, (_, i) => {
    const a = rot + (i * 2 * Math.PI) / n;
    return `${(cx + Math.cos(a) * r).toFixed(2)},${(cy + Math.sin(a) * r).toFixed(2)}`;
  }).join(' L')} Z`;
}
function scallop(n: number, r: number, bump: number, cx = 32, cy = 30): string {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a0 = (i * 2 * Math.PI) / n, a1 = ((i + 1) * 2 * Math.PI) / n, am = (a0 + a1) / 2;
    const p0 = [cx + Math.cos(a0) * r, cy + Math.sin(a0) * r];
    const p1 = [cx + Math.cos(a1) * r, cy + Math.sin(a1) * r];
    const c = [cx + Math.cos(am) * (r + bump), cy + Math.sin(am) * (r + bump)];
    d += `${i === 0 ? `M${p0[0].toFixed(2)},${p0[1].toFixed(2)}` : ''} Q${c[0].toFixed(2)},${c[1].toFixed(2)} ${p1[0].toFixed(2)},${p1[1].toFixed(2)}`;
  }
  return d + ' Z';
}

const BODY: Record<BadgeShape, string> = {
  shield: 'M8,6 H56 V30 Q56,50 32,60 Q8,50 8,30 Z',
  medal: 'M32,12 A22,22 0 1,1 31.99,12 Z',
  circle: 'M32,5 A27,27 0 1,1 31.99,5 Z',
  star: star(5, 30, 15, 32, 34),
  hex: poly(6, 28, Math.PI / 6),
  diamond: 'M32,3 L61,32 L32,61 L3,32 Z',
  pennant: 'M9,5 H55 V50 L32,61 L9,50 Z',
  laurel: 'M32,10 A20,20 0 1,1 31.99,10 Z',
  octagon: poly(8, 28, Math.PI / 8),
  rosette: scallop(14, 21, 4.5),
};

/** Where the emblem sits and how big it is, per shape. */
const CENTER: Record<BadgeShape, [number, number, number]> = {
  shield: [32, 29, 1], medal: [32, 34, 0.85], circle: [32, 32, 1], star: [32, 35, 0.72], hex: [32, 32, 0.95],
  diamond: [32, 32, 0.85], pennant: [32, 30, 0.95], laurel: [32, 30, 0.8], octagon: [32, 32, 0.95], rosette: [32, 30, 0.8],
};

const METAL: Record<Tier, [string, string, string]> = {
  bronze: ['#f0b27a', '#b0693a', '#6b3a1a'],
  silver: ['#ffffff', '#b8c2cc', '#5c6670'],
  gold: ['#fff2a8', '#e2b23a', '#7a5a0c'],
  platinum: ['#ffffff', '#dfe8f0', '#8aa0b5'],
};

function hexToRgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}
function shade(h: string, k: number): string {
  const [r, g, b] = hexToRgb(h);
  const f = (c: number) => Math.round(k >= 0 ? c + (255 - c) * k : c * (1 + k));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
const isLight = (h: string) => {
  const [r, g, b] = hexToRgb(h);
  return 0.299 * r + 0.587 * g + 0.114 * b > 160;
};

/** Emblem artwork, drawn around (0,0) in a ~30-unit box. */
function EmblemArt({ e, ink, accent }: { e: Emblem; ink: string; accent: string }): ReactNode {
  const S = { fill: ink, stroke: 'none' } as const;
  const L = { fill: 'none', stroke: ink, strokeWidth: 2.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (e) {
    case 'football':
      return (
        <g transform="rotate(-35)">
          <path d="M-15,0 Q0,-12 15,0 Q0,12 -15,0 Z" {...S} />
          <path d="M-7,0 H7 M-4,-2.5 V2.5 M0,-2.5 V2.5 M4,-2.5 V2.5" stroke={accent} strokeWidth={1.6} />
        </g>
      );
    case 'helmet':
      return (
        <g>
          <path d="M-14,6 Q-15,-12 2,-13 Q14,-13 14,2 V8 H2 L0,12 H-10 Z" {...S} />
          <path d="M3,-12.5 Q12,-10 13.5,0" stroke={accent} strokeWidth={2.2} fill="none" />
          <path d="M4,4 H16 M8,4 V10 M4,10 H15" stroke={ink} strokeWidth={2} />
          <circle cx={-3} cy={0} r={2.6} fill={accent} />
        </g>
      );
    case 'goalpost':
      return <path d="M-12,-14 V0 H12 V-14 M0,0 V14" {...L} strokeWidth={3} />;
    case 'flame':
      return (
        <g>
          <path d="M0,-15 Q4,-6 10,-2 Q14,4 10,10 Q6,15 0,15 Q-7,15 -10,9 Q-13,2 -7,-5 Q-6,0 -3,1 Q-5,-8 0,-15 Z" {...S} />
          <path d="M0,0 Q4,4 4,8 Q3,12 0,12 Q-4,12 -4,8 Q-4,4 0,0 Z" fill={accent} />
        </g>
      );
    case 'crown':
      return (
        <g>
          <path d="M-14,8 L-15,-9 L-7,-2 L0,-13 L7,-2 L15,-9 L14,8 Z" {...S} />
          <rect x={-14} y={9} width={28} height={4} {...S} />
          <circle cx={0} cy={2} r={2.4} fill={accent} /><circle cx={-8} cy={3} r={1.6} fill={accent} /><circle cx={8} cy={3} r={1.6} fill={accent} />
        </g>
      );
    case 'bolt':
      return <path d="M3,-16 L-10,2 H-1 L-4,16 L10,-3 H1 Z" {...S} />;
    case 'eye':
      return (
        <g>
          <path d="M-16,0 Q0,-14 16,0 Q0,14 -16,0 Z" {...S} />
          <circle r={6} fill={accent} /><circle r={2.8} fill={ink} />
        </g>
      );
    case 'clock':
      return (
        <g>
          <circle r={14} {...L} />
          <path d="M0,-8 V0 L6,4" {...L} />
          <path d="M-3,-17 H3" {...L} />
        </g>
      );
    case 'target':
      return (
        <g>
          <circle r={14} {...L} strokeWidth={2.4} /><circle r={8.5} {...L} strokeWidth={2.4} /><circle r={3.5} {...S} />
        </g>
      );
    case 'lock':
      return (
        <g>
          <path d="M-7,-3 V-8 Q-7,-15 0,-15 Q7,-15 7,-8 V-3" {...L} strokeWidth={3} />
          <rect x={-11} y={-3} width={22} height={17} rx={2} {...S} />
          <circle cx={0} cy={4} r={2.4} fill={accent} />
        </g>
      );
    case 'moon':
      return (
        <g>
          <path d="M4,-15 A15,15 0 1,0 14,8 A11,11 0 1,1 4,-15 Z" {...S} />
          <path d={star(4, 3.5, 1.2, 9, -8, 0)} fill={accent} />
        </g>
      );
    case 'road':
      return (
        <g>
          <path d="M-6,-15 L-15,15 H15 L6,-15 Z" {...S} />
          <path d="M0,-12 V-6 M0,-1 V5 M0,10 V15" stroke={accent} strokeWidth={2.4} />
        </g>
      );
    case 'trophy':
      return (
        <g>
          <path d="M-10,-14 H10 V-4 Q10,6 0,7 Q-10,6 -10,-4 Z" {...S} />
          <path d="M-10,-11 Q-17,-11 -15,-4 Q-13,1 -8,1 M10,-11 Q17,-11 15,-4 Q13,1 8,1" {...L} strokeWidth={2.2} />
          <path d="M-2,7 H2 V11 H7 V15 H-7 V11 H-2 Z" {...S} />
          <path d={star(5, 4, 1.7, 0, -5)} fill={accent} />
        </g>
      );
    case 'star':
      return <path d={star(5, 15, 6.5, 0, 1)} {...S} />;
    case 'flag':
      return (
        <g>
          <path d="M-6,15 V-15" {...L} strokeWidth={2.4} />
          <path d="M-5,-15 L12,-9 L-5,-3 Z" fill={accent} stroke={ink} strokeWidth={1.2} />
          <ellipse cx={-6} cy={15} rx={9} ry={2.6} {...S} opacity={0.7} />
        </g>
      );
    case 'golfball':
      return (
        <g>
          <circle r={13} {...S} />
          {[[-5, -5], [0, -7], [5, -5], [-7, 0], [-2, -1], [3, 0], [7, 1], [-4, 5], [1, 5], [5, 7]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={1.3} fill={accent} opacity={0.55} />
          ))}
        </g>
      );
    case 'bird':
      return (
        <g>
          <path d="M-15,-2 Q-8,-12 0,-4 Q8,-12 15,-2 Q8,-6 2,2 Q0,10 -4,12 Q-3,4 -2,2 Q-8,-6 -15,-2 Z" {...S} />
          <circle cx={1} cy={-3} r={1.2} fill={accent} />
        </g>
      );
    case 'eagle':
      return (
        <g>
          <path d="M-16,-6 Q-10,-2 -6,0 Q-10,-12 0,-14 Q10,-12 6,0 Q10,-2 16,-6 Q14,4 6,6 L4,14 H-4 L-6,6 Q-14,4 -16,-6 Z" {...S} />
          <path d="M-2,-9 L3,-8 L0,-6 Z" fill={accent} />
        </g>
      );
    case 'ace':
      return (
        <g>
          <ellipse cx={0} cy={6} rx={15} ry={6} {...S} />
          <ellipse cx={0} cy={6} rx={6} ry={2.4} fill={accent} />
          <circle cx={0} cy={-6} r={4.5} {...S} />
          <path d="M0,-12 Q6,-18 12,-14" {...L} strokeWidth={1.6} strokeDasharray="2 2" />
        </g>
      );
    case 'sand':
      return (
        <g>
          <path d="M-16,8 Q-8,-4 0,2 Q8,-6 16,8 Z" {...S} />
          <circle cx={3} cy={-6} r={4} fill={accent} stroke={ink} strokeWidth={1} />
          {[[-9, -6], [-5, -11], [9, -10], [12, -4]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={1.3} {...S} />)}
        </g>
      );
    case 'club':
      return (
        <g transform="rotate(25)">
          <path d="M0,-16 V9" {...L} strokeWidth={2.4} />
          <path d="M-1,8 H8 Q10,8 10,11 Q10,14 7,14 H-2 Q-3,14 -3,12 V10 Q-3,8 -1,8 Z" {...S} />
          <rect x={-1.8} y={-17} width={3.6} height={8} rx={1.2} fill={accent} />
        </g>
      );
    case 'calendar':
      return (
        <g>
          <rect x={-13} y={-11} width={26} height={25} rx={2} {...S} />
          <rect x={-13} y={-11} width={26} height={7} fill={accent} />
          <path d="M-7,-15 V-8 M7,-15 V-8" {...L} />
          <path d="M-6,4 L-2,8 L7,-1" stroke={accent} strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );
    case 'fist':
      return (
        <g>
          <rect x={-11} y={-10} width={22} height={14} rx={4} {...S} />
          <path d="M-5,-10 V-3 M1,-10 V-3 M7,-10 V-3" stroke={accent} strokeWidth={1.6} />
          <path d="M-9,4 H9 V14 H-9 Z" {...S} />
        </g>
      );
    case 'mountain':
      return (
        <g>
          <path d="M-16,13 L-5,-6 L0,1 L7,-12 L17,13 Z" {...S} />
          <path d="M7,-12 L7,-18 L13,-16 L7,-14" fill={accent} stroke={ink} strokeWidth={1} />
          <path d="M-12,9 L-3,2 L3,6 L12,-4" stroke={accent} strokeWidth={2} fill="none" strokeDasharray="0" />
        </g>
      );
    case 'chain':
      return (
        <g>
          <path d="M-16,0 H16" stroke={accent} strokeWidth={2} strokeDasharray="3 2" />
          <path d="M-12,-12 V12 M12,-12 V12" {...L} strokeWidth={3} />
          <rect x={-14} y={-14} width={4} height={4} {...S} /><rect x={10} y={-14} width={4} height={4} {...S} />
        </g>
      );
    default:
      return null;
  }
}

export function BadgeIcon({ icon, size = 28, locked = false, title }: { icon: Icon; size?: number; locked?: boolean; title?: string }) {
  const uid = useId().replace(/:/g, '');
  const metal = icon.tier ? METAL[icon.tier] : null;
  const ink = isLight(icon.color) ? '#1a1d24' : '#ffffff';
  const accent = metal ? metal[1] : isLight(icon.color) ? shade(icon.color, -0.45) : shade(icon.color, 0.55);
  const [cx, cy, sc] = CENTER[icon.shape];
  const body = BODY[icon.shape];
  const text = icon.text ?? '';
  const big = icon.emblem === 'none';
  const fs = big ? (text.length >= 5 ? 11 : text.length >= 4 ? 13 : text.length === 3 ? 16 : text.length === 2 ? 21 : 26) : 7.5;

  return (
    <svg className={`badge-icon ${locked ? 'locked' : ''}`} width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={title}>
      {title && <title>{title}</title>}
      <defs>
        <linearGradient id={`f${uid}`} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor={shade(icon.color, 0.35)} />
          <stop offset="0.55" stopColor={icon.color} />
          <stop offset="1" stopColor={shade(icon.color, -0.4)} />
        </linearGradient>
        <linearGradient id={`m${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={metal ? metal[0] : shade(icon.color, 0.25)} />
          <stop offset="0.5" stopColor={metal ? metal[1] : shade(icon.color, -0.25)} />
          <stop offset="1" stopColor={metal ? metal[2] : shade(icon.color, -0.6)} />
        </linearGradient>
        <clipPath id={`c${uid}`}><path d={body} /></clipPath>
      </defs>

      {/* Ribbons behind medals and rosettes. */}
      {(icon.shape === 'medal' || icon.shape === 'rosette') && (
        <g>
          <path d={icon.shape === 'medal' ? 'M18,0 H30 L36,16 H24 Z' : 'M20,40 L14,62 L21,58 L26,63 L30,44 Z'} fill={shade(icon.color, -0.2)} stroke="#000" strokeWidth={1.4} />
          <path d={icon.shape === 'medal' ? 'M46,0 H34 L28,16 H40 Z' : 'M44,40 L50,62 L43,58 L38,63 L34,44 Z'} fill={metal ? metal[1] : shade(icon.color, 0.3)} stroke="#000" strokeWidth={1.4} />
        </g>
      )}

      {/* Laurel wreath. */}
      {icon.shape === 'laurel' && (
        <g fill={metal ? metal[1] : '#5f8f3a'} stroke="#000" strokeWidth={0.8}>
          {Array.from({ length: 7 }, (_, i) => {
            const a = Math.PI * 0.62 + i * 0.27;
            const x = 32 + Math.cos(a) * 26, y = 32 + Math.sin(a) * 26;
            return (
              <g key={i}>
                <ellipse cx={x} cy={y} rx={2.6} ry={5.5} transform={`rotate(${(a * 180) / Math.PI + 20} ${x} ${y})`} />
                <ellipse cx={64 - x} cy={y} rx={2.6} ry={5.5} transform={`rotate(${-(a * 180) / Math.PI - 20} ${64 - x} ${y})`} />
              </g>
            );
          })}
        </g>
      )}

      <path d={body} fill="#000" transform="translate(1.5 2)" opacity={0.5} />
      <path d={body} fill={`url(#f${uid})`} />
      {/* Sheen. */}
      <g clipPath={`url(#c${uid})`}>
        <path d="M-5,-5 L70,-5 L70,14 Q32,26 -5,20 Z" fill="#fff" opacity={0.14} />
      </g>
      <path d={body} fill="none" stroke={`url(#m${uid})`} strokeWidth={metal ? 3.6 : 2.6} strokeLinejoin="round" />
      <path d={body} fill="none" stroke="#000" strokeWidth={0.9} strokeLinejoin="round" />
      <path d={body} fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth={0.8} transform="translate(32 32) scale(0.84) translate(-32 -32)" />

      {!big && (
        <g transform={`translate(${cx} ${cy - (text ? 3 : 0)}) scale(${sc * (text ? 0.85 : 1)})`}>
          <EmblemArt e={icon.emblem} ink={ink} accent={accent} />
        </g>
      )}
      {text && big && (
        <text x={cx} y={cy + 1} textAnchor="middle" dominantBaseline="middle" fontSize={fs} fill={ink} fontFamily="'Press Start 2P', monospace"
          stroke={isLight(icon.color) ? 'none' : 'rgba(0,0,0,0.55)'} strokeWidth={0.8} paintOrder="stroke">
          {text}
        </text>
      )}
      {text && !big && (
        <g>
          <rect x={cx - (text.length * 3.6 + 5)} y={cy + 9} width={text.length * 7.2 + 10} height={11} rx={1.5} fill={metal ? metal[1] : shade(icon.color, -0.5)} stroke="#000" strokeWidth={0.9} />
          <text x={cx} y={cy + 15} textAnchor="middle" dominantBaseline="middle" fontSize={fs} fill={metal ? '#1a1d24' : '#fff'} fontFamily="'Press Start 2P', monospace">{text}</text>
        </g>
      )}
    </svg>
  );
}
