import { useMemo, useRef, type PointerEvent } from 'react';
import type { CourseStyle, Hole, P } from './course';
import { dist } from './course';

export interface View { x: number; y: number; w: number; h: number }

const PALETTE: Record<CourseStyle, { rough: string; rough2: string; fw: string; fw2: string; green: string; fringe: string; sand: string; water: string; tree: string; tree2: string }> = {
  parkland: { rough: '#3d7a32', rough2: '#43843a', fw: '#5daa44', fw2: '#67b64c', green: '#79cc5e', fringe: '#66b84e', sand: '#ead9a0', water: '#3b7fc6', tree: '#1f4f25', tree2: '#2d6a31' },
  links: { rough: '#8b9a55', rough2: '#94a35c', fw: '#9fc15c', fw2: '#a9ca66', green: '#b0d66e', fringe: '#a1c662', sand: '#e7d49c', water: '#3b6d9e', tree: '#4f5f2f', tree2: '#62743a' },
  desert: { rough: '#c9a067', rough2: '#d2aa72', fw: '#62ad46', fw2: '#6cb84e', green: '#7ccb5c', fringe: '#6fbc52', sand: '#f2dfaa', water: '#3d8ccc', tree: '#3c7536', tree2: '#4d8a44' },
  lakes: { rough: '#3a7634', rough2: '#40803a', fw: '#58a845', fw2: '#62b34d', green: '#76c95e', fringe: '#62b44e', sand: '#e9d8a0', water: '#2c6fbe', tree: '#1e4d26', tree2: '#2b6631' },
};

interface Props {
  hole: Hole;
  style: CourseStyle;
  view: View;
  ball: P;
  /** Height of the ball in yards while it's in the air. */
  ballH?: number;
  trail?: P[];
  aim: P | null;
  /** Full-power reach of the selected club, drawn as an arc. */
  reach?: number;
  puttLine?: P[] | null;
  showSlope: boolean;
  showGolfer: boolean;
  colors: { shirt: string; pants: string; cap: string; ball: string };
  onAim?: (p: P) => void;
}

const Y = (y: number) => -y;

function offsetPoly(pts: { p: P; w: number }[]): string {
  const left: string[] = [], right: string[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)].p, b = pts[Math.min(pts.length - 1, i + 1)].p;
    const dx = b.x - a.x, dy = b.y - a.y, m = Math.hypot(dx, dy) || 1;
    const nx = dy / m, ny = -dx / m;
    const { p, w } = pts[i];
    left.push(`${p.x - nx * w},${Y(p.y - ny * w)}`);
    right.unshift(`${p.x + nx * w},${Y(p.y + ny * w)}`);
  }
  return [...left, ...right].join(' ');
}

function offsetLine(path: P[], off: number): string {
  return path.map((p, i) => {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)];
    const dx = b.x - a.x, dy = b.y - a.y, m = Math.hypot(dx, dy) || 1;
    return `${p.x + (dy / m) * off},${Y(p.y - (dx / m) * off)}`;
  }).join(' ');
}

const ell = (e: { c: P; rx: number; ry: number; rot: number }, grow = 0) => ({
  cx: e.c.x, cy: Y(e.c.y), rx: e.rx + grow, ry: e.ry + grow, transform: `rotate(${(-e.rot * 180) / Math.PI} ${e.c.x} ${Y(e.c.y)})`,
});

export function HoleView({ hole, style, view, ball, ballH = 0, trail, aim, reach, puttLine, showSlope, showGolfer, colors, onAim }: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const C = PALETTE[style];
  const u = view.h / 100;

  const fairway = useMemo(() => (hole.fairway.length ? offsetPoly(hole.fairway) : null), [hole]);
  const fwEnds = hole.fairway.length ? [hole.fairway[0], hole.fairway[hole.fairway.length - 1]] : [];

  const slopeArrows = useMemo(() => {
    if (!showSlope) return [];
    const g = hole.green;
    const out: P[] = [];
    const step = Math.max(2.5, view.h / 4.5);
    for (let x = -g.rx; x <= g.rx; x += step) {
      for (let y = -g.ry; y <= g.ry; y += step) {
        if ((x * x) / (g.rx * g.rx) + (y * y) / (g.ry * g.ry) > 0.8) continue;
        const c = Math.cos(g.rot), s = Math.sin(g.rot);
        out.push({ x: g.c.x + x * c - y * s, y: g.c.y + x * s + y * c });
      }
    }
    return out;
  }, [hole, showSlope, view.h]);
  const sm = Math.hypot(hole.slope.x, hole.slope.y);
  const sd = sm ? { x: hole.slope.x / sm, y: hole.slope.y / sm } : { x: 0, y: 0 };
  const arrowLen = (view.h / 22) * Math.min(1.6, 0.6 + sm * 4);

  const click = (e: PointerEvent<SVGSVGElement>) => {
    if (!onAim || !svg.current) return;
    const m = svg.current.getScreenCTM();
    if (!m) return;
    const pt = svg.current.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const w = pt.matrixTransform(m.inverse());
    onAim({ x: w.x, y: -w.y });
  };

  const aimAng = aim ? Math.atan2(aim.x - ball.x, aim.y - ball.y) : 0;
  const lift = ballH * 0.55;
  const ballR = Math.max(0.35, u * 0.75) * (1 + ballH / 45);

  return (
    <svg
      ref={svg}
      className="hole-view"
      viewBox={`${view.x} ${-(view.y + view.h)} ${view.w} ${view.h}`}
      preserveAspectRatio="xMidYMid slice"
      onPointerDown={click}
    >
      <defs>
        <pattern id="rough" width={8} height={8} patternUnits="userSpaceOnUse">
          <rect width={8} height={8} fill={C.rough} />
          <rect width={4} height={4} fill={C.rough2} /><rect x={4} y={4} width={4} height={4} fill={C.rough2} />
        </pattern>
        <pattern id="mow" width={16} height={16} patternUnits="userSpaceOnUse" patternTransform="rotate(-20)">
          <rect width={16} height={16} fill={C.fw} /><rect width={8} height={16} fill={C.fw2} />
        </pattern>
        <pattern id="mowG" width={4} height={4} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width={4} height={4} fill={C.green} /><rect width={2} height={4} fill={C.fringe} opacity={0.35} />
        </pattern>
      </defs>
      <rect x={view.x - 500} y={-(view.y + view.h) - 500} width={view.w + 1000} height={view.h + 1000} fill="url(#rough)" />

      {/* Out of bounds stakes. */}
      <polyline points={offsetLine(hole.path, hole.obWidth)} fill="none" stroke="#fff" strokeWidth={u * 0.5} strokeDasharray={`${u * 1.5} ${u * 2.5}`} opacity={0.85} />
      <polyline points={offsetLine(hole.path, -hole.obWidth)} fill="none" stroke="#fff" strokeWidth={u * 0.5} strokeDasharray={`${u * 1.5} ${u * 2.5}`} opacity={0.85} />

      {fairway && (
        <g>
          <polygon points={fairway} fill="url(#mow)" />
          {fwEnds.map((f, i) => <circle key={i} cx={f.p.x} cy={Y(f.p.y)} r={f.w} fill="url(#mow)" />)}
        </g>
      )}

      {hole.water.map((w, i) => (
        <g key={i}>
          <ellipse {...ell(w, 1)} fill="#2a5a2a" opacity={0.5} />
          <ellipse {...ell(w)} fill={C.water} />
          <ellipse {...ell(w, -Math.min(w.rx, w.ry) * 0.35)} fill="#fff" opacity={0.08} />
        </g>
      ))}

      <ellipse {...ell(hole.green, 2.5)} fill={C.fringe} />
      <ellipse {...ell(hole.green)} fill="url(#mowG)" />

      {hole.bunkers.map((b, i) => (
        <g key={i}>
          <ellipse {...ell(b, 0.6)} fill="#000" opacity={0.18} />
          <ellipse {...ell(b)} fill={C.sand} />
        </g>
      ))}

      {/* Tee box. */}
      <rect x={hole.tee.x - 4} y={Y(hole.tee.y) - 3} width={8} height={7} fill={C.fw2} stroke="#2a5a2a" strokeWidth={0.3} />
      <circle cx={hole.tee.x - 2.5} cy={Y(hole.tee.y) - 1} r={0.6} fill="#fff" /><circle cx={hole.tee.x + 2.5} cy={Y(hole.tee.y) - 1} r={0.6} fill="#fff" />

      {hole.trees.map((t, i) => (
        <g key={i}>
          <circle cx={t.p.x + t.r * 0.35} cy={Y(t.p.y) + t.r * 0.35} r={t.r} fill="#000" opacity={0.22} />
          <circle cx={t.p.x} cy={Y(t.p.y)} r={t.r} fill={C.tree} />
          <circle cx={t.p.x - t.r * 0.25} cy={Y(t.p.y) - t.r * 0.25} r={t.r * 0.6} fill={C.tree2} />
        </g>
      ))}

      {slopeArrows.map((p, i) => (
        <g key={i} transform={`translate(${p.x} ${Y(p.y)}) rotate(${(Math.atan2(-sd.y, sd.x) * 180) / Math.PI})`} opacity={0.6}>
          <path d={`M${-arrowLen / 2},0 H${arrowLen / 2} M${arrowLen * 0.25},${-arrowLen * 0.22} L${arrowLen / 2},0 L${arrowLen * 0.25},${arrowLen * 0.22}`} stroke="#fff" strokeWidth={arrowLen * 0.09} fill="none" />
        </g>
      ))}

      {/* Aim. */}
      {aim && (
        <g pointerEvents="none">
          {reach !== undefined && reach > 0 && (
            <path
              d={`M${ball.x + Math.sin(aimAng - 0.35) * reach},${Y(ball.y + Math.cos(aimAng - 0.35) * reach)} A${reach},${reach} 0 0,1 ${ball.x + Math.sin(aimAng + 0.35) * reach},${Y(ball.y + Math.cos(aimAng + 0.35) * reach)}`}
              fill="none" stroke="#fff" strokeWidth={u * 0.3} strokeDasharray={`${u} ${u}`} opacity={0.45}
            />
          )}
          <line x1={ball.x} y1={Y(ball.y)} x2={aim.x} y2={Y(aim.y)} stroke="#ffd23f" strokeWidth={u * 0.35} strokeDasharray={`${u * 1.2} ${u * 0.8}`} />
          <circle cx={aim.x} cy={Y(aim.y)} r={u * 2} fill="none" stroke="#ffd23f" strokeWidth={u * 0.4} />
          <circle cx={aim.x} cy={Y(aim.y)} r={u * 0.5} fill="#ffd23f" />
        </g>
      )}

      {puttLine && puttLine.length > 1 && (
        <polyline points={puttLine.map((p) => `${p.x},${Y(p.y)}`).join(' ')} fill="none" stroke="#fff" strokeWidth={Math.max(0.12, u * 0.25)} strokeDasharray={`${u * 0.6} ${u * 0.5}`} opacity={0.9} pointerEvents="none" />
      )}

      {/* Cup and flag. */}
      <ellipse cx={hole.pin.x} cy={Y(hole.pin.y)} rx={0.22} ry={0.16} fill="#111" />
      <g pointerEvents="none">
        <line x1={hole.pin.x} y1={Y(hole.pin.y)} x2={hole.pin.x} y2={Y(hole.pin.y) - Math.max(2.4, u * 7)} stroke="#f5f5f5" strokeWidth={Math.max(0.12, u * 0.35)} />
        <path d={`M${hole.pin.x},${Y(hole.pin.y) - Math.max(2.4, u * 7)} l${Math.max(1.4, u * 4)},${Math.max(0.5, u * 1.3)} l${-Math.max(1.4, u * 4)},${Math.max(0.5, u * 1.3)} Z`} fill="#e53935" />
      </g>

      {trail && trail.length > 1 && (
        <polyline points={trail.map((p) => `${p.x},${Y(p.y)}`).join(' ')} fill="none" stroke="#fff" strokeWidth={Math.max(0.1, u * 0.25)} opacity={0.5} pointerEvents="none" />
      )}

      {/* Golfer, standing to the left of the ball. */}
      {showGolfer && (
        <g transform={`translate(${ball.x} ${Y(ball.y)}) rotate(${(aimAng * 180) / Math.PI}) scale(${Math.max(0.28, u * 0.9)})`} pointerEvents="none">
          <ellipse cx={-1.6} cy={0.3} rx={1.6} ry={1.2} fill="#000" opacity={0.25} />
          <rect x={-2.6} y={-0.8} width={1.6} height={1.6} fill={colors.pants} />
          <rect x={-2.8} y={-1.3} width={2} height={2.6} rx={0.8} fill={colors.shirt} stroke="#000" strokeWidth={0.15} />
          <circle cx={-1.8} cy={0} r={0.75} fill="#d9a066" />
          <path d="M-2.4,-0.6 A0.8,0.8 0 0,1 -1.2,-0.6 Z" fill={colors.cap} />
          <line x1={-1.2} y1={0.3} x2={-0.3} y2={0.6} stroke="#ccc" strokeWidth={0.2} />
        </g>
      )}

      {/* Ball, with its shadow on the ground. */}
      <g pointerEvents="none">
        {ballH > 0.3 && <ellipse cx={ball.x} cy={Y(ball.y)} rx={ballR * 0.9} ry={ballR * 0.6} fill="#000" opacity={0.3} />}
        <circle cx={ball.x} cy={Y(ball.y) - lift} r={ballR} fill={colors.ball} stroke="#000" strokeWidth={ballR * 0.25} />
      </g>
    </svg>
  );
}

/** Where the camera should look for this shot. */
export function frameShot(hole: Hole, ball: P, aim: P | null, reach: number, onGreen: boolean, aspect: number): View {
  const pts: P[] = [ball, hole.pin];
  let minH = 70;
  if (onGreen) {
    minH = Math.max(14, dist(ball, hole.pin) * 1.9);
  } else {
    const dp = dist(ball, hole.pin);
    if (aim) pts.push(aim);
    if (dp > reach + 60) pts.splice(1, 1);
    if (aim && reach > 0) {
      const a = Math.atan2(aim.x - ball.x, aim.y - ball.y);
      pts.push({ x: ball.x + Math.sin(a) * reach, y: ball.y + Math.cos(a) * reach });
    }
    minH = dp < 60 ? 55 : 90;
  }
  let x0 = Math.min(...pts.map((p) => p.x));
  const x1 = Math.max(...pts.map((p) => p.x));
  let y0 = Math.min(...pts.map((p) => p.y));
  const y1 = Math.max(...pts.map((p) => p.y));
  const pad = onGreen ? 0.25 : 0.12;
  let h = Math.max(minH, (y1 - y0) * (1 + pad * 2) + (onGreen ? 0 : 20));
  let w = Math.max((x1 - x0) * (1 + pad * 2) + 10, h * aspect);
  h = Math.max(h, w / aspect);
  w = h * aspect;
  const cx = (x0 + x1) / 2;
  // On the green, center everything; elsewhere keep the ball low in the frame, looking up the hole.
  const bottom = onGreen ? (y0 + y1) / 2 - h / 2 : Math.min(ball.y - h * 0.12, y0 - 5);
  x0 = cx - w / 2;
  y0 = bottom;
  return { x: x0, y: y0, w, h };
}
