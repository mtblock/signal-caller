import type { BadgeIcon as Icon } from '../data/badges';

const SHAPES: Record<Icon['shape'], string> = {
  shield: 'M2,2 H18 V10 Q18,17 10,19 Q2,17 2,10 Z',
  circle: 'M10,1 A9,9 0 1,1 9.99,1 Z',
  star: 'M10,1 L12.6,7 L19,7.4 L14,11.6 L15.6,18.4 L10,14.8 L4.4,18.4 L6,11.6 L1,7.4 L7.4,7 Z',
  diamond: 'M10,1 L19,10 L10,19 L1,10 Z',
  hex: 'M5,1.5 H15 L19.5,10 L15,18.5 H5 L0.5,10 Z',
};

/** Light text on dark badges, dark text on light ones. */
function ink(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const lum = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return lum > 150 ? '#141414' : '#ffffff';
}

export function BadgeIcon({ icon, size = 28, locked = false, title }: { icon: Icon; size?: number; locked?: boolean; title?: string }) {
  const fs = icon.glyph.length >= 3 ? 4.6 : icon.glyph.length === 2 ? 6 : 8;
  return (
    <svg className={`badge-icon ${locked ? 'locked' : ''}`} width={size} height={size} viewBox="0 0 20 20" role="img" aria-label={title}>
      {title && <title>{title}</title>}
      <path d={SHAPES[icon.shape]} fill={icon.color} stroke="#000" strokeWidth={1.2} strokeLinejoin="round" />
      <path d={SHAPES[icon.shape]} fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth={0.5} transform="translate(10 10) scale(0.82) translate(-10 -10)" />
      <text x={10} y={icon.shape === 'shield' ? 10.6 : 10.8} textAnchor="middle" dominantBaseline="middle" fontSize={fs} fill={ink(icon.color)} fontFamily="'Press Start 2P', monospace">
        {icon.glyph}
      </text>
    </svg>
  );
}
