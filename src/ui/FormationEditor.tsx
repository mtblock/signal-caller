import { useRef, useState } from 'react';
import type { Formation, Slot, Vec } from '../engine/types';
import { FORMATIONS } from '../data/formations';
import { clamp } from '../engine/vec';
import { FIELD_W, XC } from '../engine/snap';
import { FORM_BOUNDS, OL_X, formationProblems, newFormationId, rbInBackfield } from '../engine/playbook';

const TOP = 5;
const BOTTOM = -10;
const SLOTS: Slot[] = ['X', 'Z', 'H', 'Y', 'RB'];
const SLOT_HINT: Record<Slot, string> = { X: 'Outside receiver', Z: 'Outside receiver', H: 'Slot', Y: 'Tight end / slot', RB: 'Running back' };

interface Props {
  initial: Formation | null;
  onSave: (f: Formation) => void;
  onCancel: () => void;
}

const snap = (v: number) => Math.round(v * 2) / 2;

export function FormationEditor({ initial, onSave, onCancel }: Props) {
  const [draft, setDraft] = useState<Formation>(
    () => initial ?? { ...FORMATIONS.doubles, spots: { ...FORMATIONS.doubles.spots }, id: newFormationId(), name: '', user: true },
  );
  const [drag, setDrag] = useState<Slot | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const sy = (y: number) => TOP - y;
  const problem = formationProblems(draft);
  const qbY = draft.underCenter ? -1 : -5;

  const toBoard = (e: React.PointerEvent): Vec | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM()!.inverse());
    return { x: snap(clamp(p.x, FORM_BOUNDS.minX, FORM_BOUNDS.maxX)), y: snap(clamp(TOP - p.y, FORM_BOUNDS.minY, FORM_BOUNDS.maxY)) };
  };
  const move = (e: React.PointerEvent) => {
    if (!drag) return;
    const p = toBoard(e);
    if (p) setDraft((d) => ({ ...d, spots: { ...d.spots, [drag]: p } }));
  };
  const startFrom = (id: string) => {
    const f = FORMATIONS[id];
    setDraft((d) => ({ ...d, underCenter: f.underCenter, spots: { ...f.spots } }));
  };
  const mirror = () =>
    setDraft((d) => ({
      ...d,
      spots: Object.fromEntries(SLOTS.map((s) => [s, { x: snap(2 * XC - d.spots[s].x), y: d.spots[s].y }])) as Formation['spots'],
    }));

  return (
    <div className="screen editor-screen">
      <div className="screen-head">
        <h1>{initial ? 'Edit formation' : 'New formation'}</h1>
        <div>
          <button onClick={onCancel}>Cancel</button>{' '}
          <button className="primary" disabled={!!problem} onClick={() => onSave({ ...draft, name: draft.name.trim(), user: true })}>Save formation</button>
        </div>
      </div>

      <div className="editor">
        <div className="board-wrap">
          <svg
            ref={svgRef}
            className={`board formation-board ${drag ? 'dragging' : ''}`}
            viewBox={`0 0 ${FIELD_W} ${TOP - BOTTOM}`}
            onPointerMove={move}
            onPointerUp={() => setDrag(null)}
            onPointerLeave={() => setDrag(null)}
          >
            {[-10, -5, 0, 5].map((y) => (
              <line key={y} x1={0} x2={FIELD_W} y1={sy(y)} y2={sy(y)} className={y === 0 ? 'board-los' : 'board-line'} />
            ))}
            {/* Hash marks help line players up. */}
            {[FIELD_W * 0.4, FIELD_W * 0.6].map((x) => (
              <line key={x} x1={x} x2={x} y1={sy(0.6)} y2={sy(-0.6)} className="board-line" />
            ))}
            {/* Off-limits: the offensive line. */}
            <rect x={OL_X[0] - 1.4} y={sy(0.3)} width={OL_X[4] - OL_X[0] + 2.8} height={2.1} className="board-zone" />
            {OL_X.map((x) => <rect key={x} x={x - 0.8} y={sy(-0.6) - 0.8} width={1.6} height={1.6} className="board-ol" />)}
            <circle cx={XC} cy={sy(qbY)} r={1.1} className="board-o qb" />
            <text x={XC} y={sy(qbY) + 0.5} className="board-label">Q</text>
            {SLOTS.map((slot) => {
              const p = draft.spots[slot];
              return (
                <g
                  key={slot}
                  className="board-player draggable"
                  onPointerDown={(e) => {
                    (e.target as Element).setPointerCapture?.(e.pointerId);
                    setDrag(slot);
                  }}
                >
                  <circle cx={p.x} cy={sy(p.y)} r={1.4} className={`board-o ${drag === slot ? 'sel' : ''}`} />
                  <text x={p.x} y={sy(p.y) + 0.5} className="board-label">{slot === 'RB' ? 'R' : slot}</text>
                </g>
              );
            })}
          </svg>
          <p className="fine">Drag players to place them. Positions snap to half a yard; the shaded box is the offensive line.</p>
        </div>

        <div className="editor-side">
          <label>Name <input value={draft.name} maxLength={24} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="e.g. Gun Trips Left" /></label>
          <div className="seg">
            <button className={!draft.underCenter ? 'active' : ''} onClick={() => setDraft({ ...draft, underCenter: false })}>Shotgun</button>
            <button className={draft.underCenter ? 'active' : ''} onClick={() => setDraft({ ...draft, underCenter: true })}>Under center</button>
          </div>
          <label>Start from
            <select value="" onChange={(e) => e.target.value && startFrom(e.target.value)}>
              <option value="">Pick a formation…</option>
              {Object.values(FORMATIONS).filter((f) => f.id !== draft.id).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
          </label>
          <button onClick={mirror}>⇋ Flip left / right</button>

          <h4>Players</h4>
          <ul className="slot-list">
            {SLOTS.map((s) => (
              <li key={s}><b>{s === 'RB' ? 'R' : s}</b> {SLOT_HINT[s]}</li>
            ))}
          </ul>
          <p className="fine">
            Under center the quarterback takes a deeper drop; shotgun is quicker to throw. Up to 3 receivers can line up on each side.
            {draft.underCenter ? ' Plays from under center count as power for your offensive style.' : ''}
          </p>
          {!rbInBackfield(draft) && <p className="fine">The back isn't in the backfield, so this formation can only run QB sneaks and QB draws.</p>}
          {problem && <p className="warn">{problem}</p>}
        </div>
      </div>
    </div>
  );
}
