import { useEffect, useRef, useState } from 'react';
import type { DefCall, GameState, Play, PlayOutcome, Slot } from '../engine/types';
import { canThrow, createSnap, preSnapRead, stepSnap, throwAway, throwTo, type SnapSim } from '../engine/snap';
import type { Report } from '../engine/game';
import { PLAYS } from '../data/plays';
import { FORMATIONS } from '../data/formations';
import { TUNING } from '../data/tuning';
import { Field } from './Field';

interface Props {
  game: GameState;
  play: Play;
  call: DefCall;
  seed: number;
  report: Report | null;
  onAudible: (play: Play) => void;
  onDone: (outcome: PlayOutcome) => void;
  onContinue: () => void;
}

const SHELL_GUESS: Record<number, string> = {
  0: 'No deep safety: expect Cover 0 and a blitz. Find your hot throw.',
  1: 'One high safety: likely Cover 1 (man) or Cover 3 (zone).',
  2: 'Two high safeties: likely Cover 2, Cover 4 or 2-Man.',
};

export function LivePlay({ game, play, call, seed, report, onAudible, onDone, onContinue }: Props) {
  const [sim] = useState<SnapSim>(() => createSnap(play, call, game.difficulty, seed, game.ballOn, game.toGo));
  const [phase, setPhase] = useState<'line' | 'live'>('line');
  const [showAudibles, setShowAudibles] = useState(false);
  const [, setFrame] = useState(0);
  const reported = useRef(false);
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  });

  useEffect(() => {
    if (phase !== 'live') return;
    let raf = 0;
    let last = performance.now();
    const scale = TUNING.timeScale[game.difficulty];
    const loop = (now: number) => {
      let rem = Math.min(0.05, (now - last) / 1000) * scale;
      last = now;
      while (rem > 0) {
        const h = Math.min(rem, 1 / 120);
        stepSnap(sim, h);
        rem -= h;
      }
      setFrame((f) => f + 1);
      if (sim.finished) {
        if (!reported.current) {
          reported.current = true;
          doneRef.current(sim.outcome!);
        }
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase, sim, game.difficulty]);

  const snapBall = () => {
    setShowAudibles(false);
    setPhase('live');
  };
  const throwToSlot = (slot: Slot) => {
    if (throwTo(sim, slot)) setFrame((f) => f + 1);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (report) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onContinue();
        }
        return;
      }
      if (phase === 'line') {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          snapBall();
        }
        return;
      }
      const n = Number(e.key);
      if (n >= 1 && n <= 5) {
        const r = sim.receivers.find((x) => x.key === n);
        if (r) throwToSlot(r.slot);
      } else if (e.key === 't' || e.key === 'T') {
        throwAway(sim);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const read = preSnapRead(sim);
  const audibles = PLAYS.filter((p) => p.formation === play.formation && p.id !== play.id);
  const pocket = phase === 'live' && play.kind === 'pass' && !sim.ball && !sim.outcome ? Math.min(1, sim.t / sim.pressureTime) : null;

  return (
    <div className="play-screen">
      <div className="field-wrap">
        <Field sim={sim} toGo={game.toGo} live={phase === 'live'} showRoutes onReceiver={throwToSlot} />
        {report && (
          <div className={`report ${report.tone}`}>
            <h2>{report.headline}</h2>
            {report.lines.map((l, i) => <p key={i}>{l}</p>)}
            <div className="reveal">
              <strong>Defense: {call.name}</strong> · {sim.rushers} rushers
              {sim.disguised && <em> · disguised: showed {sim.displayShell}-high, played {call.shell}-high</em>}
              <p>{call.desc}</p>
              <p className="beat">How to beat it: {call.beatIt}</p>
            </div>
            <button className="primary" onClick={onContinue}>Continue ⏎</button>
          </div>
        )}
      </div>

      <aside className="side">
        <div className="call-card">
          <div className="tag">{FORMATIONS[play.formation].name}</div>
          <h3>{play.name}</h3>
          <p>{play.desc}</p>
        </div>

        {phase === 'line' && (
          <>
            <div className="read">
              <h4>Pre-snap read</h4>
              <p>Deep safeties: <b>{read.high}</b> · In the box: <b>{read.box}</b></p>
              {game.difficulty === 'rookie' && <p className="hint">{SHELL_GUESS[read.high]}</p>}
            </div>
            <button className="primary big" onClick={snapBall}>Snap (space)</button>
            <button onClick={() => setShowAudibles((v) => !v)}>{showAudibles ? 'Keep the call' : 'Audible…'}</button>
            {showAudibles && (
              <div className="audibles">
                {audibles.map((p) => (
                  <button key={p.id} onClick={() => onAudible(p)}>
                    <span className={`kind ${p.kind}`}>{p.kind}</span> {p.name}
                  </button>
                ))}
              </div>
            )}
          </>
        )}

        {phase === 'live' && play.kind === 'pass' && (
          <div className="controls">
            <p>Click a receiver or press his number to throw. <b>T</b> throws it away.</p>
            {pocket !== null && (
              <div className="pocket">
                <span>Pocket</span>
                <div className="bar">
                  <div
                    className="fill"
                    style={{
                      width: game.difficulty === 'rookie' ? `${pocket * 100}%` : '100%',
                      background: game.difficulty === 'rookie' ? (pocket > 0.75 ? '#e5484d' : pocket > 0.5 ? '#f5a524' : '#46a758') : '#556',
                    }}
                  />
                </div>
              </div>
            )}
            <button disabled={!canThrow(sim)} onClick={() => throwAway(sim)}>Throw it away (T)</button>
          </div>
        )}
        {phase === 'live' && play.kind === 'run' && <p className="controls">Run play: watch the back.</p>}
      </aside>
    </div>
  );
}
