import type { ClubKind, GearLook, GearSlot } from './clubs';

/** A side-on drawing of a club head and the bottom of its shaft, in the set's colors. */
export function ClubIcon({ kind, look, size = 40 }: { kind: ClubKind; look: GearLook; size?: number }) {
  const s = look.size ?? 1;
  const head = (() => {
    switch (kind) {
      case 'driver':
      case 'wood':
      case 'hybrid': {
        const w = (kind === 'driver' ? 15 : kind === 'wood' ? 12 : 10) * s, h = (kind === 'driver' ? 9 : 8) * s;
        return (
          <g>
            <ellipse cx={22} cy={33 - h / 2} rx={w} ry={h} fill={look.head} stroke="#000" strokeWidth={1} />
            <path d={`M${22 - w * 0.7},${33 - h * 1.1} Q22,${33 - h * 1.8} ${22 + w * 0.8},${33 - h * 0.9}`} fill="none" stroke={look.accent} strokeWidth={2} />
            <ellipse cx={22 - w * 0.4} cy={33 - h * 0.9} rx={w * 0.25} ry={h * 0.2} fill="#fff" opacity={0.35} />
          </g>
        );
      }
      case 'iron':
      case 'wedge': {
        const w = 18 * s, h = (kind === 'wedge' ? 13 : 10) * s;
        return (
          <g>
            <path d={`M${14 - w / 2 + 8},34 L${14 + w / 2 + 8},34 L${14 + w / 2 + 10},${34 - h} L${14 - w / 2 + 6},${34 - h * 0.7} Z`} fill={look.head} stroke="#000" strokeWidth={1} />
            <rect x={14 - w / 4 + 8} y={34 - h * 0.6} width={w / 2} height={h * 0.35} fill={look.accent} />
            {kind === 'wedge' && [0.3, 0.5, 0.7].map((k) => <line key={k} x1={14 - w / 2 + 9} x2={14 + w / 2 + 8} y1={34 - h * k} y2={34 - h * k} stroke="#000" strokeWidth={0.4} opacity={0.5} />)}
          </g>
        );
      }
      case 'putter':
        return look.mallet ? (
          <g>
            <path d="M8,34 H32 Q34,24 22,22 Q10,22 8,34 Z" fill={look.head} stroke="#000" strokeWidth={1} />
            <line x1={18} y1={25} x2={18} y2={33} stroke={look.accent} strokeWidth={1.5} />
            <line x1={24} y1={25} x2={24} y2={33} stroke={look.accent} strokeWidth={1.5} />
          </g>
        ) : (
          <g>
            <rect x={8} y={27} width={26} height={7} rx={1} fill={look.head} stroke="#000" strokeWidth={1} />
            <line x1={21} y1={27} x2={21} y2={34} stroke={look.accent} strokeWidth={1.5} />
          </g>
        );
    }
  })();
  const hosel = kind === 'putter' ? 20 : kind === 'iron' || kind === 'wedge' ? 12 : 10;
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} className="club-icon">
      <line x1={hosel} y1={30} x2={hosel + 14} y2={2} stroke={look.shaft} strokeWidth={2.2} strokeLinecap="round" />
      <line x1={hosel + 11} y1={8} x2={hosel + 12.5} y2={5} stroke={look.accent} strokeWidth={3} />
      {head}
    </svg>
  );
}

/** The club that represents each part of the bag in the locker. */
export const SLOT_KIND: Record<GearSlot, ClubKind> = { driver: 'driver', woods: 'wood', irons: 'iron', wedges: 'wedge', putter: 'putter' };
