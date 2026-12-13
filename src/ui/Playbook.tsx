import { useMemo, useRef, useState } from 'react';
import type { Fit, Formation, PassPlay, Play, RouteName, RunConcept, RunPlay, Slot, Vec } from '../engine/types';
import { FORMATIONS } from '../data/formations';
import { ROUTES } from '../data/routes';
import { clamp } from '../engine/vec';
import { FIELD_W, XC } from '../engine/snap';
import {
  allPlays, maxDepth, newFormationId, newPlayId, playbookProblems, playsUsing, playTags, rbInBackfield, registerFormations, STYLES,
  type CallMode, type PlaybookState, type StyleId,
} from '../engine/playbook';
import { PlayDiagram, snapForDiagram } from './PlayDiagram';
import { FormationEditor } from './FormationEditor';

const FITS: Fit[] = ['short', 'medium', 'long', 'xlong'];
const FIT_LABEL: Record<Fit, string> = { short: '1-3 yds', medium: '4-7', long: '8-12', xlong: '13+' };
const CONCEPTS: { id: RunConcept; name: string }[] = [
  { id: 'insideZone', name: 'Inside Zone' }, { id: 'outsideZone', name: 'Outside Zone' }, { id: 'power', name: 'Power' },
  { id: 'draw', name: 'Draw' }, { id: 'qbDraw', name: 'QB Draw' }, { id: 'sneak', name: 'QB Sneak' },
];
const QB_RUNS: RunConcept[] = ['qbDraw', 'sneak'];
const formationPreview = (f: Formation): Play => ({ kind: 'pass', id: `_f_${f.id}`, name: f.name, formation: f.id, fits: [], routes: {}, desc: '' });
const LIBRARY = (Object.keys(ROUTES) as RouteName[]).filter((r) => r !== 'custom');

interface Props {
  pb: PlaybookState;
  onChange: (pb: PlaybookState) => void;
  onBack: () => void;
}

export function Playbook({ pb, onChange, onBack }: Props) {
  const [editing, setEditing] = useState<Play | 'new' | null>(null);
  const [editingF, setEditingF] = useState<Formation | 'new' | null>(null);
  const problem = playbookProblems(pb);
  const plays = allPlays(pb);

  const toggle = (id: string) => {
    const disabled = pb.disabled.includes(id) ? pb.disabled.filter((x) => x !== id) : [...pb.disabled, id];
    const next = { ...pb, disabled };
    if (!playbookProblems(next) || pb.disabled.includes(id)) onChange(next);
  };
  const save = (play: Play) => {
    const custom = pb.custom.some((p) => p.id === play.id) ? pb.custom.map((p) => (p.id === play.id ? play : p)) : [...pb.custom, play];
    onChange({ ...pb, custom });
    setEditing(null);
  };
  const remove = (id: string) => {
    if (!window.confirm('Delete this play?')) return;
    const next = { ...pb, custom: pb.custom.filter((p) => p.id !== id), disabled: pb.disabled.filter((x) => x !== id) };
    if (playbookProblems(next)) return window.alert(playbookProblems(next));
    onChange(next);
  };

  const saveFormation = (f: Formation) => {
    const handoffs = playsUsing(pb, f.id).filter((p) => p.kind === 'run' && !QB_RUNS.includes(p.concept));
    if (!rbInBackfield(f) && handoffs.length) {
      return window.alert(`Move the back into the backfield: ${handoffs.map((p) => p.name).join(', ')} hand off to him.`);
    }
    const formations = pb.formations.some((x) => x.id === f.id) ? pb.formations.map((x) => (x.id === f.id ? f : x)) : [...pb.formations, f];
    registerFormations(formations);
    onChange({ ...pb, formations });
    setEditingF(null);
  };
  const removeFormation = (f: Formation) => {
    const used = playsUsing(pb, f.id);
    if (used.length) return window.alert(`${f.name} is used by: ${used.map((p) => p.name).join(', ')}. Delete or move those plays first.`);
    if (!window.confirm(`Delete ${f.name}?`)) return;
    const formations = pb.formations.filter((x) => x.id !== f.id);
    registerFormations(formations);
    onChange({ ...pb, formations });
  };

  if (editingF) {
    return <FormationEditor initial={editingF === 'new' ? null : editingF} onSave={saveFormation} onCancel={() => setEditingF(null)} />;
  }
  if (editing) {
    return <PlayEditor initial={editing === 'new' ? null : editing} onSave={save} onCancel={() => setEditing(null)} />;
  }

  return (
    <div className="screen playbook-screen">
      <div className="screen-head">
        <h1>Playbook</h1>
        <button onClick={onBack}>◀ Back</button>
      </div>

      <section className="panel">
        <h2>Offensive style</h2>
        <div className="style-grid">
          {(Object.keys(STYLES) as StyleId[]).map((id) => (
            <button key={id} className={`style-card ${pb.style === id ? 'active' : ''}`} onClick={() => onChange({ ...pb, style: id })}>
              <strong>{STYLES[id].name}</strong>
              <small>{STYLES[id].desc}</small>
            </button>
          ))}
        </div>
        <h2>Play calling</h2>
        <div className="mode-row">
          {([[2, 'Sideline sends 2'], [3, 'Sideline sends 3'], ['full', 'Call your own (whole playbook)']] as [CallMode, string][]).map(([m, label]) => (
            <button key={String(m)} className={pb.callMode === m ? 'active' : ''} onClick={() => onChange({ ...pb, callMode: m })}>{label}</button>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>Formations <small>{pb.formations.length} of your own</small></h2>
          <button className="primary" onClick={() => setEditingF('new')}>+ New formation</button>
        </div>
        <div className="play-grid">
          {Object.values(FORMATIONS).map((f) => (
            <div key={f.id} className="pb-card">
              <PlayDiagram play={formationPreview(f)} />
              <div className="pb-name">{f.name}{f.user && <span className="mine">MINE</span>}</div>
              <div className="pb-tags">{f.underCenter ? 'Under center' : 'Shotgun'} · {allPlays(pb).filter((p) => p.formation === f.id).length} plays</div>
              <div className="pb-actions">
                {f.user ? (
                  <>
                    <button onClick={() => setEditingF(f)}>Edit</button>
                    <button onClick={() => removeFormation(f)}>✕</button>
                  </>
                ) : (
                  <button onClick={() => setEditingF({ ...f, spots: { ...f.spots }, id: newFormationId(), name: `${f.name} (mine)`, user: true })}>Copy & edit</button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>Plays <small>{plays.length - pb.disabled.length} active of {plays.length}</small></h2>
          <button className="primary" onClick={() => setEditing('new')}>+ Draw a new play</button>
        </div>
        {problem && <p className="warn">{problem}</p>}
        {Object.values(FORMATIONS).map((f) => {
          const inF = plays.filter((p) => p.formation === f.id);
          if (!inF.length) return null;
          return (
            <div key={f.id} className="formation-group">
              <h3>{f.name}</h3>
              <div className="play-grid">
                {inF.map((p) => {
                  const on = !pb.disabled.includes(p.id);
                  return (
                    <div key={p.id} className={`pb-card ${on ? '' : 'off'}`}>
                      <PlayDiagram play={p} />
                      <div className="pb-name"><span className={`kind ${p.kind}`}>{p.kind}</span> {p.name}{p.user && <span className="mine">MINE</span>}</div>
                      <div className="pb-tags">{playTags(p).join(' · ') || '—'}</div>
                      <div className="pb-actions">
                        <button className={on ? 'on' : ''} onClick={() => toggle(p.id)}>{on ? 'ON' : 'OFF'}</button>
                        {p.user ? (
                          <>
                            <button onClick={() => setEditing(p)}>Edit</button>
                            <button onClick={() => remove(p.id)}>✕</button>
                          </>
                        ) : (
                          <button onClick={() => setEditing({ ...p, id: newPlayId(), name: `${p.name} (mine)`, user: true })}>Copy & edit</button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}

// ── editor ───────────────────────────────────────────────────────────────────

const B_TOP = 26;
const B_BOTTOM = -10;

function suggestFits(play: Play): Fit[] {
  if (play.kind === 'run') return play.concept === 'sneak' ? ['short'] : ['short', 'medium', 'long'];
  const d = maxDepth(play);
  if (d <= 6) return ['short', 'medium'];
  if (d <= 13) return ['medium', 'long'];
  return ['long', 'xlong'];
}

function PlayEditor({ initial, onSave, onCancel }: { initial: Play | null; onSave: (p: Play) => void; onCancel: () => void }) {
  const [draft, setDraft] = useState<Play>(
    () => initial ?? { kind: 'pass', id: newPlayId(), user: true, name: '', formation: 'doubles', fits: ['medium', 'long'], routes: {}, custom: {}, desc: '' },
  );
  const [sel, setSel] = useState<Slot | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const sim = useMemo(() => snapForDiagram(draft), [draft]);
  const f = FORMATIONS[draft.formation];
  const pass = draft.kind === 'pass' ? draft : null;

  const setPass = (fn: (p: PassPlay) => PassPlay) => pass && setDraft(fn(pass));
  const setRoute = (slot: Slot, route: RouteName | null) =>
    setPass((p) => {
      const routes = { ...p.routes };
      const custom = { ...(p.custom ?? {}) };
      delete custom[slot];
      if (route) routes[slot] = route;
      else delete routes[slot];
      return { ...p, routes, custom };
    });
  const addPoint = (slot: Slot, pt: Vec) =>
    setPass((p) => {
      const start = f.spots[slot];
      const rel = { x: Math.round((clamp(pt.x, 0.8, FIELD_W - 0.8) - start.x) * 2) / 2, y: Math.round((clamp(pt.y, -6, 45) - start.y) * 2) / 2 };
      const routes = { ...p.routes };
      // Drawing replaces a library route; keep a placeholder so the slot counts as a receiver.
      routes[slot] = 'custom';
      return { ...p, routes, custom: { ...(p.custom ?? {}), [slot]: [...(p.custom?.[slot] ?? []), rel] } };
    });
  const undoPoint = (slot: Slot) =>
    setPass((p) => {
      const pts = (p.custom?.[slot] ?? []).slice(0, -1);
      const custom = { ...(p.custom ?? {}), [slot]: pts };
      const routes = { ...p.routes };
      if (!pts.length) {
        delete custom[slot];
        delete routes[slot];
      }
      return { ...p, custom, routes };
    });

  const boardClick = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!pass || !sel || !svgRef.current) return;
    const pt = svgRef.current.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(svgRef.current.getScreenCTM()!.inverse());
    addPoint(sel, { x: p.x, y: B_TOP - p.y });
  };

  const changeKind = (kind: Play['kind']) => {
    if (kind === draft.kind) return;
    const base = { id: draft.id, user: true as const, name: draft.name, formation: draft.formation, desc: draft.desc };
    setSel(null);
    setDraft(kind === 'run'
      ? ({ ...base, kind: 'run', concept: rbInBackfield(f) ? 'insideZone' : 'qbDraw', fits: ['short', 'medium', 'long'] } as RunPlay)
      : ({ ...base, kind: 'pass', routes: {}, custom: {}, fits: ['medium', 'long'] } as PassPlay));
  };

  const valid = draft.name.trim().length > 0 && draft.fits.length > 0 && (draft.kind === 'run' || Object.keys(draft.routes).length > 0);
  const sy = (y: number) => B_TOP - y;

  return (
    <div className="screen editor-screen">
      <div className="screen-head">
        <h1>{initial ? 'Edit play' : 'New play'}</h1>
        <div>
          <button onClick={onCancel}>Cancel</button>{' '}
          <button className="primary" disabled={!valid} onClick={() => onSave({ ...draft, name: draft.name.trim(), desc: draft.desc || 'Your own design.' })}>Save play</button>
        </div>
      </div>

      <div className="editor">
        <div className="board-wrap">
          <svg
            ref={svgRef}
            className={`board ${pass && sel ? 'drawing' : ''}`}
            viewBox={`0 0 ${FIELD_W} ${B_TOP - B_BOTTOM}`}
            onPointerDown={boardClick}
          >
            {Array.from({ length: 8 }, (_, i) => i * 5 - 5).map((y) => (
              <g key={y}>
                <line x1={0} x2={FIELD_W} y1={sy(y)} y2={sy(y)} className={y === 0 ? 'board-los' : 'board-line'} />
                {y > 0 && <text x={1.2} y={sy(y) - 0.4} className="board-num">{y}</text>}
              </g>
            ))}
            {sim.receivers.filter((r) => r.route).map((r) => (
              <polyline key={r.slot} points={r.path.map((p) => `${p.x},${sy(Math.min(p.y, B_TOP - 0.5))}`).join(' ')} className={`board-route ${sel === r.slot ? 'sel' : ''}`} />
            ))}
            {pass && sel && (pass.custom?.[sel] ?? []).map((p, i) => (
              <circle key={i} cx={f.spots[sel].x + p.x} cy={sy(f.spots[sel].y + p.y)} r={0.5} className="board-pt" />
            ))}
            {sim.run && <polyline points={sim.run.displayPath.map((p) => `${p.x},${sy(p.y)}`).join(' ')} className="board-route run" />}
            {sim.ol.map((p, i) => <rect key={i} x={p.x - 0.8} y={sy(p.y) - 0.8} width={1.6} height={1.6} className="board-ol" />)}
            <circle cx={XC} cy={sy(sim.qbStart.y)} r={1.1} className="board-o qb" />
            {(Object.keys(f.spots) as Slot[]).map((slot) => (
              <g
                key={slot}
                className="board-player"
                onPointerDown={(e) => {
                  if (!pass) return;
                  e.stopPropagation();
                  setSel(sel === slot ? null : slot);
                }}
              >
                <circle cx={f.spots[slot].x} cy={sy(f.spots[slot].y)} r={1.4} className={`board-o ${sel === slot ? 'sel' : ''}`} />
                <text x={f.spots[slot].x} y={sy(f.spots[slot].y) + 0.5} className="board-label">{slot === 'RB' ? 'R' : slot}</text>
              </g>
            ))}
          </svg>
          <p className="fine">
            {pass ? (sel ? `Drawing for ${sel}: click the board to add points, or pick a route from the list.` : 'Click a player to give him a route.') : 'Run plays use a blocking concept; pick one on the right.'}
          </p>
        </div>

        <div className="editor-side">
          <label>Name <input value={draft.name} maxLength={24} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="e.g. Sluggo Seam" /></label>
          <div className="seg">
            <button className={draft.kind === 'pass' ? 'active' : ''} onClick={() => changeKind('pass')}>Pass</button>
            <button className={draft.kind === 'run' ? 'active' : ''} onClick={() => changeKind('run')}>Run</button>
          </div>
          <label>Formation
            <select value={draft.formation} onChange={(e) => {
              setSel(null);
              const fm = FORMATIONS[e.target.value];
              const next = { ...draft, formation: e.target.value };
              if (next.kind === 'run' && !rbInBackfield(fm) && !QB_RUNS.includes(next.concept)) next.concept = 'qbDraw';
              setDraft(next);
            }}>
              {Object.values(FORMATIONS).map((fm) => <option key={fm.id} value={fm.id}>{fm.name}</option>)}
            </select>
          </label>

          {draft.kind === 'run' && (
            <label>Run concept
              <select value={draft.concept} onChange={(e) => setDraft({ ...draft, concept: e.target.value as RunConcept })}>
                {CONCEPTS.filter((c) => rbInBackfield(f) || QB_RUNS.includes(c.id)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
          )}

          {pass && (
            <>
              <label className="check"><input type="checkbox" checked={!!pass.playAction} onChange={(e) => setPass((p) => ({ ...p, playAction: e.target.checked }))} /> Play-action fake</label>
              {sel ? (
                <div className="route-pick">
                  <h4>{sel === 'RB' ? 'Running back' : sel}: route</h4>
                  <div className="route-list">
                    {LIBRARY.map((r) => (
                      <button key={r} className={pass.routes[sel] === r && !pass.custom?.[sel] ? 'active' : ''} onClick={() => setRoute(sel, r)}>{r}</button>
                    ))}
                  </div>
                  <div className="route-tools">
                    <button onClick={() => setRoute(sel, null)}>Block (stay in)</button>
                    <button disabled={!pass.custom?.[sel]?.length} onClick={() => undoPoint(sel)}>Undo point</button>
                  </div>
                </div>
              ) : (
                <p className="fine">Players without a route stay in to block.</p>
              )}
            </>
          )}

          <h4>Called on</h4>
          <div className="fits">
            {FITS.map((fit) => (
              <label key={fit} className="check">
                <input
                  type="checkbox"
                  checked={draft.fits.includes(fit)}
                  onChange={(e) => setDraft({ ...draft, fits: e.target.checked ? [...draft.fits, fit] : draft.fits.filter((x) => x !== fit) })}
                /> {FIT_LABEL[fit]} to go
              </label>
            ))}
          </div>
          <button className="link" onClick={() => setDraft({ ...draft, fits: suggestFits(draft) })}>Suggest from route depth</button>
          <label>Notes <input value={draft.desc} maxLength={90} onChange={(e) => setDraft({ ...draft, desc: e.target.value })} placeholder="What this play is for" /></label>
        </div>
      </div>
    </div>
  );
}
