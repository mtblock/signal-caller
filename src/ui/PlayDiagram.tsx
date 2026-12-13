// Chalkboard play art: offense at the bottom going up, routes with arrowheads, blockers as T's.

import { useMemo } from 'react';
import type { Play } from '../engine/types';
import { createSnap, XC } from '../engine/snap';
import { DEF_CALLS } from '../data/defense';

const TOP = 24;
const BOTTOM = -9;

export function snapForDiagram(play: Play) {
  return createSnap(play, DEF_CALLS[0], 'pro', 1, 30, 10);
}

export function PlayDiagram({ play, className = 'diagram' }: { play: Play; className?: string }) {
  const sim = useMemo(() => snapForDiagram(play), [play]);
  const sy = (y: number) => TOP - Math.min(y, TOP - 0.5);
  const pts = (ps: { x: number; y: number }[]) => ps.map((p) => `${p.x},${sy(p.y)}`).join(' ');
  return (
    <svg className={className} viewBox={`3 0 47.3 ${TOP - BOTTOM}`} preserveAspectRatio="xMidYMid meet">
      <defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" className="diagram-arrowhead" />
        </marker>
      </defs>
      <line x1={3} x2={50.3} y1={sy(0)} y2={sy(0)} className="diagram-los" />
      {sim.receivers.filter((r) => r.route).map((r) => (
        <polyline key={r.slot} points={pts(r.path)} className="diagram-route" markerEnd="url(#arrow)" />
      ))}
      {sim.run && <polyline points={pts(sim.run.displayPath)} className="diagram-route run" markerEnd="url(#arrow)" />}
      {sim.ol.map((p, i) => <rect key={i} x={p.x - 0.8} y={sy(p.y) - 0.8} width={1.6} height={1.6} className="diagram-ol" />)}
      {sim.receivers.filter((r) => !r.route && !(sim.run && r.slot === 'RB')).map((r) => (
        <path key={`b${r.slot}`} d={`M${r.start.x - 1.1},${sy(r.start.y + 1.4)} h2.2 M${r.start.x},${sy(r.start.y + 1.4)} v1.2`} className="diagram-block" />
      ))}
      {sim.receivers.map((r) => <circle key={`o${r.slot}`} cx={r.start.x} cy={sy(r.start.y)} r={1} className="diagram-o" />)}
      <circle cx={XC} cy={sy(sim.qbStart.y)} r={1} className="diagram-o qb" />
    </svg>
  );
}
