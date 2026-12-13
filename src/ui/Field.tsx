// Vertical arcade field. The offense drives up the screen. The downfield axis is squashed
// slightly for a 3/4 view; sprites stand upright and are drawn back to front.

import { useMemo, useRef } from 'react';
import type { Slot, Vec } from '../engine/types';
import { FIELD_W, type SnapSim } from '../engine/snap';
import { makeRng } from '../engine/vec';
import { Sprite, teamPalette, type Frame } from './sprites';
import type { FieldLook } from './look';

const Y_TOP = 33; // yards visible past the line of scrimmage (camera at 0)
const Y_BOTTOM = -12; // yards visible behind it
const K = 0.85; // downfield squash
const STANDS = 4; // crowd width on each sideline
const PAD_TOP = 3.2; // headroom so sprites at the top edge aren't clipped
const VIEW_W = FIELD_W + STANDS * 2;
const VIEW_H = PAD_TOP + (Y_TOP - Y_BOTTOM) * K;
const TAG_Y = 3.4; // key tag height above a player's feet

interface Props {
  sim: SnapSim;
  toGo: number;
  live: boolean;
  showRoutes: boolean;
  showLabels?: boolean;
  /** alt = right-click (throws the other type). */
  onReceiver?: (slot: Slot, alt: boolean) => void;
  /** Uniforms, turf, end zones and crowd. Defaults to the classic look. */
  look?: FieldLook;
}

const CROWD = ['#6d5d8a', '#8a6d5d', '#5d7a8a', '#9a9a7a', '#7a4f4f', '#4f6a7a', '#a08060', '#55556a', '#c0b090', '#b85c5c', '#5c86b8'];

/** Static crowd along one sideline for the whole stadium, built once. y is in absolute yards. */
function Crowd({ x0, cols, colors }: { x0: number; cols: number; colors: string[] }) {
  const key = colors.join(',');
  const rects = useMemo(() => {
    const team = key ? key.split(',') : [];
    const rng = makeRng(cols * 977 + Math.round(x0 * 13) + 5);
    const out: React.ReactElement[] = [];
    const size = 0.62;
    for (let row = 0; row < 170 / size; row++) {
      for (let c = 0; c < cols; c++) {
        if (rng() < 0.12) continue;
        const y = -35 + row * size;
        const x = x0 + c * size;
        out.push(<rect key={`${row}-${c}`} x={x} y={y} width={size * 0.9} height={size * 0.9} fill={team.length && rng() < 0.8 ? team[Math.floor(rng() * team.length)] : CROWD[Math.floor(rng() * CROWD.length)]} />);
        if (rng() < 0.5) out.push(<rect key={`h${row}-${c}`} x={x + 0.15} y={y + size * 0.55} width={size * 0.55} height={size * 0.3} fill="#e8c9a0" opacity={0.8} />);
      }
    }
    return out;
  }, [x0, cols, key]);
  return <>{rects}</>;
}

/** Turf, mow pattern and wear between the goal lines. */
function Turf({ look, sx, absY }: { look: FieldLook['turf']; sx: (x: number) => number; absY: (y: number) => number }) {
  const [a, b, c] = look.colors;
  const out: React.ReactElement[] = [];
  for (let i = 0; i < 20; i++) {
    const y = absY(i * 5 + 5);
    if (look.pattern === 'checker') {
      for (let k = 0; k < 8; k++) {
        out.push(<rect key={`${i}-${k}`} x={sx((FIELD_W / 8) * k)} y={y} width={FIELD_W / 8 + 0.02} height={5 * K + 0.02} fill={(i + k) % 2 ? b : a} />);
      }
    } else out.push(<rect key={i} x={sx(0)} y={y} width={FIELD_W} height={5 * K + 0.02} fill={i % 2 ? b : a} />);
  }
  if (look.pattern === 'worn' && c) {
    // Bare patches between the hashes, worst in the middle of the field.
    for (let yd = 10; yd <= 90; yd += 10) {
      const w = 10 - Math.abs(50 - yd) / 8;
      out.push(<ellipse key={`w${yd}`} cx={sx(FIELD_W / 2)} cy={absY(yd)} rx={w} ry={3.2} fill={c} opacity={0.55} />);
    }
  }
  if (look.pattern === 'snow' && c) {
    const rng = makeRng(77);
    for (let i = 0; i < 260; i++) {
      out.push(<circle key={`s${i}`} cx={sx(rng() * FIELD_W)} cy={absY(rng() * 100)} r={0.25 + rng() * 0.45} fill={c} opacity={0.35} />);
    }
  }
  return <>{out}</>;
}

/** One end zone: solid, diagonal stripes, checkered, or black with gold trim. */
function EndZone({ y, color, accent, pattern, word, id, sx }: { y: number; color: string; accent: string; pattern: string; word: string; id: string; sx: (x: number) => number }) {
  const h = 10 * K;
  return (
    <g>
      <defs>
        <pattern id={`ez-${id}`} width={2.4} height={2.4} patternUnits="userSpaceOnUse" patternTransform={pattern === 'diagonal' ? 'rotate(45)' : undefined}>
          {pattern === 'diagonal' && <rect width={1.1} height={2.4} fill={accent} opacity={0.5} />}
          {pattern === 'checker' && <><rect width={1.2} height={1.2} fill={accent} opacity={0.45} /><rect x={1.2} y={1.2} width={1.2} height={1.2} fill={accent} opacity={0.45} /></>}
        </pattern>
      </defs>
      <rect x={sx(0)} y={y} width={FIELD_W} height={h} fill={color} />
      {(pattern === 'diagonal' || pattern === 'checker') && <rect x={sx(0)} y={y} width={FIELD_W} height={h} fill={`url(#ez-${id})`} />}
      {pattern === 'gold' && <rect x={sx(0.6)} y={y + 0.6} width={FIELD_W - 1.2} height={h - 1.2} fill="none" stroke="#e0b23a" strokeWidth={0.35} />}
      <text x={sx(FIELD_W / 2)} y={y + h / 2} className="ez-word" style={pattern === 'gold' ? { fill: '#e0b23a' } : undefined}>{word}</text>
    </g>
  );
}

const CLASSIC: FieldLook = {
  you: { o: '#0b0b14', H: '#f2b632', h: '#ffffff', m: '#cfcfcf', J: '#1f4fbf', n: '#ffffff', P: '#f2b632', w: '#ffffff', k: '#141414' },
  them: { o: '#0b0b14', H: '#1c1c1c', h: '#e53935', m: '#9e9e9e', J: '#c62828', n: '#111111', P: '#e8e8e8', w: '#c62828', k: '#141414' },
  turf: { colors: ['#48a248', '#3f9140'], pattern: 'stripes' },
  endzone: { yours: '#1f4fbf', theirs: '#a8322b', accent: '#ffffff', theirAccent: '#111111', pattern: 'solid' },
  crowd: [],
  yourName: 'SIGNAL CALLER',
  theirName: 'VISITORS',
};

export function Field({ sim, toGo, live, showRoutes, showLabels, onReceiver, look = CLASSIC }: Props) {
  const prev = useRef(new Map<string, Vec>());
  const facingMem = useRef(new Map<string, 1 | -1>());
  const cam = sim.cam;
  const ballOn = sim.ballOn;
  const sx = (x: number) => x + STANDS;
  const sy = (y: number) => PAD_TOP + (Y_TOP - (y - cam)) * K;
  const absY = (abs: number) => sy(abs - ballOn);
  // Absolute yard line → screen y is affine; the crowd group uses it as one transform.
  const crowdTransform = `translate(0,${absY(0)}) scale(1,${-K})`;
  const fieldTop = PAD_TOP;
  const fieldBottom = VIEW_H;

  const firstDown = ballOn + toGo < 100 ? toGo : null;
  const lines: number[] = [];
  for (let abs = 0; abs <= 100; abs += 5) {
    const y = absY(abs);
    if (y > -2 && y < VIEW_H + 2) lines.push(abs);
  }

  // Animation frame from movement since the last render.
  const step = Math.floor(sim.t * 9) % 2 === 0;
  const pose = (id: string, p: Vec, home: boolean, throwing = false): { frame: Frame; facing: 1 | -1 } => {
    const last = prev.current.get(id);
    prev.current.set(id, { ...p });
    const dx = last ? p.x - last.x : 0;
    const moving = last ? Math.hypot(dx, p.y - last.y) > 0.004 : false;
    let facing = facingMem.current.get(id) ?? (home ? 1 : -1);
    if (Math.abs(dx) > 0.01) facing = dx > 0 ? 1 : -1;
    facingMem.current.set(id, facing);
    if (throwing) return { frame: 'arms', facing };
    return { frame: moving ? (step ? 'runA' : 'runB') : 'stand', facing };
  };

  type Body = { id: string; p: Vec; home: boolean; skin: number; scale: number; slot?: Slot; key?: number; label?: string; throwing?: boolean };
  const bodies: Body[] = [
    ...sim.ol.map((p, i) => ({ id: `ol${i}`, p, home: true, skin: i * 2 + 1, scale: 1.12 })),
    ...sim.receivers.map((r, i) => ({ id: r.slot, p: r.pos, home: true, skin: i + 2, scale: 1, slot: r.slot, key: r.key })),
    { id: 'qb', p: sim.qb, home: true, skin: 4, scale: 1, label: 'QB', throwing: !!sim.ball && sim.t - sim.ball.t0 < 0.35 },
    ...sim.defenders.map((d, i) => ({
      id: d.role, p: d.pos, home: false, skin: i * 3, scale: ['DE_L', 'DT_L', 'DT_R', 'DE_R'].includes(d.role) ? 1.12 : 1, label: d.label,
    })),
    // Further downfield is further from the camera: draw it first.
  ].sort((a, b) => b.p.y - a.p.y);

  const targets = live && !sim.ball && !sim.outcome && !sim.run;
  const across = (y: number, cls: string, key?: string | number) => (
    <line key={key} x1={sx(0)} x2={sx(FIELD_W)} y1={y} y2={y} className={cls} />
  );

  return (
    <svg className={`field turf-${look.turf.pattern}`} onContextMenu={(e) => e.preventDefault()} viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} preserveAspectRatio="xMidYMid meet">
      {/* Stands */}
      <rect x={0} y={0} width={VIEW_W} height={VIEW_H} fill="#20202c" />
      <g transform={crowdTransform}>
        <Crowd x0={0.1} cols={5} colors={look.crowd} />
        <Crowd x0={STANDS + FIELD_W + 0.9} cols={5} colors={look.crowd} />
      </g>
      <rect x={STANDS - 0.9} y={0} width={0.55} height={VIEW_H} fill="#2c6e3a" />
      <rect x={STANDS - 0.35} y={0} width={0.35} height={VIEW_H} fill="#f2f2f2" opacity={0.85} />
      <rect x={sx(FIELD_W)} y={0} width={0.35} height={VIEW_H} fill="#f2f2f2" opacity={0.85} />
      <rect x={sx(FIELD_W) + 0.35} y={0} width={0.55} height={VIEW_H} fill="#2c6e3a" />

      {/* Turf, end zones, and out of bounds beyond the end lines */}
      <clipPath id="turf-clip"><rect x={sx(0)} y={fieldTop - PAD_TOP} width={FIELD_W} height={fieldBottom} /></clipPath>
      <g clipPath="url(#turf-clip)">
        <Turf look={look.turf} sx={sx} absY={absY} />
        <EndZone id="theirs" y={absY(110)} color={look.endzone.theirs} accent={look.endzone.theirAccent} pattern={look.endzone.pattern} word={look.theirName} sx={sx} />
        <EndZone id="yours" y={absY(0)} color={look.endzone.yours} accent={look.endzone.accent} pattern={look.endzone.pattern} word={look.yourName} sx={sx} />
        <rect x={sx(0)} y={absY(150)} width={FIELD_W} height={40 * K} fill="#20202c" />
        <rect x={sx(0)} y={absY(-10)} width={FIELD_W} height={40 * K} fill="#20202c" />
      </g>

      {lines.map((abs) => {
        const y = absY(abs);
        const num = abs <= 50 ? abs : 100 - abs;
        return (
          <g key={abs}>
            {across(y, abs === 0 || abs === 100 ? 'goal-line' : 'yard-line')}
            {abs % 10 === 0 && abs > 0 && abs < 100 && (
              <>
                <text x={sx(7)} y={y} className="yard-num">{num}</text>
                <text x={sx(FIELD_W - 7)} y={y} className="yard-num">{num}</text>
              </>
            )}
          </g>
        );
      })}
      {/* Hash marks */}
      {Array.from({ length: Y_TOP - Y_BOTTOM + 4 }, (_, i) => {
        const abs = Math.floor(ballOn + cam + Y_BOTTOM) + i;
        if (abs <= 0 || abs >= 100 || abs % 5 === 0) return null;
        const y = absY(abs);
        return (
          <g key={`h${abs}`} className="hash">
            <line x1={sx(23.1)} x2={sx(24)} y1={y} y2={y} />
            <line x1={sx(29.3)} x2={sx(30.2)} y1={y} y2={y} />
            <line x1={sx(0.2)} x2={sx(1.1)} y1={y} y2={y} />
            <line x1={sx(52.2)} x2={sx(53.1)} y1={y} y2={y} />
          </g>
        );
      })}
      {across(absY(110), 'goal-line')}
      <g className="goalpost">
        <line x1={sx(23.6)} x2={sx(29.7)} y1={absY(110)} y2={absY(110)} />
        <line x1={sx(23.6)} x2={sx(23.6)} y1={absY(110)} y2={absY(110) - 4} />
        <line x1={sx(29.7)} x2={sx(29.7)} y1={absY(110)} y2={absY(110) - 4} />
      </g>

      {across(sy(0), 'los')}
      {firstDown !== null && across(sy(firstDown), 'first-down')}

      {/* Play art */}
      {showRoutes && sim.receivers.filter((r) => r.route).map((r) => (
        <polyline
          key={`rt${r.slot}`}
          points={r.path.map((p) => `${sx(p.x)},${sy(p.y)}`).join(' ')}
          className={`route ${live ? 'faint' : ''} ${sim.ball?.target === r.slot ? 'thrown' : ''}`}
        />
      ))}
      {showRoutes && sim.run && (
        <polyline points={sim.run.displayPath.map((p) => `${sx(p.x)},${sy(p.y)}`).join(' ')} className={live ? 'route run faint' : 'route run'} />
      )}

      {/* Target rings under throwable receivers */}
      {targets && sim.receivers.filter((r) => r.key > 0).map((r) => (
        <ellipse key={`ring${r.slot}`} cx={sx(r.pos.x)} cy={sy(r.pos.y)} rx={1.4} ry={0.6} className="target-ring" />
      ))}

      {/* Players, back to front */}
      {bodies.map((b) => {
        const { frame, facing } = pose(b.id, b.p, b.home, b.throwing);
        const px = sx(b.p.x);
        const py = sy(b.p.y);
        const throwable = targets && !!b.key && !!b.slot;
        return (
          <g
            key={b.id}
            className={throwable ? 'body clickable' : 'body'}
            onPointerDown={throwable && onReceiver ? (e) => onReceiver(b.slot!, e.button === 2) : undefined}
          >
            {throwable && <rect x={px - 1.5} y={py - 3.3} width={3} height={3.9} fill="transparent" />}
            <Sprite x={px} y={py} palette={teamPalette(b.home ? 'home' : 'away', b.skin, b.home ? look.you : look.them)} frame={frame} facing={facing} scale={b.scale} />
            {b.key ? (
              <g transform={`translate(${px},${py - TAG_Y})`}>
                <rect x={-0.6} y={-0.8} width={1.2} height={1.1} className="key-tag" />
                <text y={0.05} className="key-text">{b.key}</text>
              </g>
            ) : null}
            {showLabels && !b.home && b.label && <text x={px} y={py - 2.9} className="def-tag">{b.label}</text>}
          </g>
        );
      })}

      {/* Ball */}
      {sim.ballHeight > 0.05 && <ellipse cx={sx(sim.ballPos.x)} cy={sy(sim.ballPos.y)} rx={0.35} ry={0.16} className="ball-shadow" />}
      <ellipse cx={sx(sim.ballPos.x)} cy={sy(sim.ballPos.y) - 1.3 - sim.ballHeight * 0.6} rx={0.27} ry={0.42} className="ball" />
    </svg>
  );
}
