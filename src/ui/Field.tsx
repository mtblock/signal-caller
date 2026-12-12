import type { Slot } from '../engine/types';
import { FIELD_W, type SnapSim } from '../engine/snap';

const TOP = 33; // yards visible above the line of scrimmage (camera at 0)
const BOTTOM = -12;
const H = TOP - BOTTOM;
const PAD = 1.5;

interface Props {
  sim: SnapSim;
  toGo: number;
  live: boolean;
  showRoutes: boolean;
  onReceiver?: (slot: Slot) => void;
}

export function Field({ sim, toGo, live, showRoutes, onReceiver }: Props) {
  const cam = sim.cam;
  const sy = (y: number) => TOP - (y - cam);
  const ballOn = sim.ballOn;

  // Yard lines every 5 yards (absolute yard line 0..100).
  const lines: number[] = [];
  for (let abs = 0; abs <= 100; abs += 5) {
    const rel = abs - ballOn;
    if (rel >= BOTTOM + cam - 1 && rel <= TOP + cam + 1) lines.push(abs);
  }
  const goalAhead = 100 - ballOn;
  const firstDown = ballOn + toGo < 100 ? toGo : null;

  return (
    <svg className="field" viewBox={`${-PAD} 0 ${FIELD_W + PAD * 2} ${H}`} preserveAspectRatio="xMidYMid meet">
      <rect x={-PAD} y={0} width={FIELD_W + PAD * 2} height={H} className="turf-edge" />
      <rect x={0} y={0} width={FIELD_W} height={H} className="turf" />
      {/* End zones */}
      <rect x={0} y={sy(goalAhead + 10)} width={FIELD_W} height={10} className="endzone" />
      <rect x={0} y={sy(-ballOn)} width={FIELD_W} height={10} className="endzone" />

      {lines.map((abs) => {
        const y = sy(abs - ballOn);
        const num = abs <= 50 ? abs : 100 - abs;
        return (
          <g key={abs}>
            <line x1={0} x2={FIELD_W} y1={y} y2={y} className={abs === 0 || abs === 100 ? 'goal-line' : 'yard-line'} />
            {abs % 10 === 0 && abs > 0 && abs < 100 && (
              <>
                <text x={10} y={y + 0.9} className="yard-num">{num}</text>
                <text x={FIELD_W - 10} y={y + 0.9} className="yard-num">{num}</text>
              </>
            )}
          </g>
        );
      })}
      {/* Hash marks */}
      {Array.from({ length: Math.ceil(H) + 2 }, (_, i) => {
        const y = Math.floor(BOTTOM + cam) + i;
        const abs = y + ballOn;
        if (abs <= 0 || abs >= 100 || abs % 5 === 0) return null;
        return (
          <g key={`h${i}`} className="hash">
            <line x1={23.58} x2={24.3} y1={sy(y)} y2={sy(y)} />
            <line x1={29.03} x2={29.75} y1={sy(y)} y2={sy(y)} />
          </g>
        );
      })}

      <line x1={0} x2={FIELD_W} y1={sy(0)} y2={sy(0)} className="los" />
      {firstDown !== null && <line x1={0} x2={FIELD_W} y1={sy(firstDown)} y2={sy(firstDown)} className="first-down" />}

      {/* Play art */}
      {showRoutes && sim.receivers.filter((r) => r.route).map((r) => (
        <polyline key={`rt${r.slot}`} points={r.path.map((p) => `${p.x},${sy(p.y)}`).join(' ')} className={live ? 'route faint' : 'route'} />
      ))}
      {showRoutes && sim.run && (
        <polyline points={sim.run.displayPath.map((p) => `${p.x},${sy(p.y)}`).join(' ')} className={live ? 'route run faint' : 'route run'} />
      )}

      {/* Offensive line */}
      {sim.ol.map((p, i) => (
        <rect key={`ol${i}`} x={p.x - 0.75} y={sy(p.y) - 0.75} width={1.5} height={1.5} rx={0.3} className="off ol" />
      ))}

      {/* Defense */}
      {sim.defenders.map((d) => (
        <g key={d.role} transform={`translate(${d.pos.x},${sy(d.pos.y)})`}>
          <circle r={0.95} className={`def ${d.job.kind === 'rush' && live ? 'rushing' : ''}`} />
          <text y={0.4} className="def-label">{d.label}</text>
        </g>
      ))}

      {/* Receivers */}
      {sim.receivers.map((r) => {
        const target = live && r.key > 0 && !sim.ball && !sim.outcome;
        return (
          <g
            key={r.slot}
            transform={`translate(${r.pos.x},${sy(r.pos.y)})`}
            className={target ? 'receiver clickable' : 'receiver'}
            onPointerDown={target && onReceiver ? () => onReceiver(r.slot) : undefined}
          >
            {target && <circle r={2.4} className="hit" />}
            <circle r={1} className="off" />
            <text y={0.4} className="off-label">{r.slot === 'RB' ? 'R' : r.slot}</text>
            {r.key > 0 && <text x={1.5} y={-1.1} className="key-badge">{r.key}</text>}
          </g>
        );
      })}

      {/* QB */}
      <g transform={`translate(${sim.qb.x},${sy(sim.qb.y)})`}>
        <circle r={1} className="off qb" />
        <text y={0.4} className="off-label">Q</text>
      </g>

      {/* Ball */}
      {sim.ball && !sim.yac && sim.ballHeight > 0.05 && (
        <ellipse cx={sim.ballPos.x} cy={sy(sim.ballPos.y)} rx={0.45} ry={0.25} className="ball-shadow" />
      )}
      <ellipse
        cx={sim.ballPos.x}
        cy={sy(sim.ballPos.y) - sim.ballHeight * 0.35}
        rx={0.42 + sim.ballHeight * 0.02}
        ry={0.62 + sim.ballHeight * 0.03}
        className="ball"
      />
    </svg>
  );
}
