import { useEffect, useRef, useState } from 'react';
import type { DefCall, GameState, Play, PlayOutcome, Slot, ThrowType } from '../engine/types';
import {
  canScramble, canThrow, createSnap, motionSlot, preSnapRead, scramble, stepMotion, stepSnap, throwAway, throwTo, SLOT_NAME,
  type MotionKind, type SnapSim,
} from '../engine/snap';
import { crowdNoise, favoriteTarget, simDifficulty, type Report } from '../engine/game';
import { legendMods } from '../data/legends';
import type { FieldLook } from './look';
import { FORMATIONS } from '../data/formations';
import { TUNING } from '../data/tuning';
import { Field } from './Field';
import { Banner, QbPoints } from './Changeover';

interface Props {
  game: GameState;
  look?: FieldLook;
  play: Play;
  /** The one audible available, or null once it's been used (or in hurry-up). */
  audible: Play | null;
  call: DefCall;
  seed: number;
  hurry: boolean;
  motion: MotionKind;
  /** Play the motion animation (false when remounting after an audible). */
  animateMotion: boolean;
  report: Report | null;
  onAudible: () => void;
  onMotion: (kind: 'real' | 'dummy') => void;
  onDone: (outcome: PlayOutcome) => void;
  /** Called when you snap; return false if the snap didn't happen (a false start). */
  onSnapAttempt?: () => boolean;
  onContinue: () => void;
}

const SHELL_GUESS: Record<number, string> = {
  0: 'No deep safety: expect Cover 0 and a blitz. Find your hot throw.',
  1: 'One high safety: likely Cover 1 (man) or Cover 3 (zone).',
  2: 'Two high safeties: likely Cover 2, Cover 4 or 2-Man.',
};

const other = (t: ThrowType): ThrowType => (t === 'bullet' ? 'lob' : 'bullet');
const easy = (g: GameState) => g.difficulty === 'rookie' || g.difficulty === 'pro';

export function LivePlay(props: Props) {
  const { game, look, play, audible, call, seed, hurry, motion, animateMotion, report, onAudible, onMotion, onDone, onContinue, onSnapAttempt } = props;
  const noise = crowdNoise(game);
  const [sim] = useState<SnapSim>(() => {
    const s = createSnap(play, call, simDifficulty(game), seed, game.ballOn, game.toGo, hurry, motion, {
      mods: legendMods(game.opponent), bracket: favoriteTarget(game)?.slot ?? null, noise: game.venue === 'home' ? -1 : noise,
    });
    if (!animateMotion) stepMotion(s, 99);
    return s;
  });
  const [phase, setPhase] = useState<'line' | 'live'>('line');
  const [throwType, setThrowType] = useState<ThrowType>('bullet');
  // Rookie and Pro: picking a receiver pauses the play so you can choose bullet or lob.
  const pauseToPick = easy(game);
  const [picking, setPicking] = useState<Slot | null>(null);
  const pickingRef = useRef<Slot | null>(null);
  useEffect(() => {
    pickingRef.current = picking;
  });
  const [, setFrame] = useState(0);
  const reported = useRef(false);
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  });
  const moving = sim.motionT < 1;

  // Pre-snap motion animation.
  useEffect(() => {
    if (phase !== 'line' || sim.motionT >= 1) return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const still = stepMotion(sim, Math.min(0.05, (now - last) / 1000));
      last = now;
      setFrame((f) => f + 1);
      if (still) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase, sim]);

  const simDiff = simDifficulty(game);
  // The play itself.
  useEffect(() => {
    if (phase !== 'live') return;
    let raf = 0;
    let last = performance.now();
    const scale = TUNING.timeScale[simDiff];
    const loop = (now: number) => {
      let rem = pickingRef.current ? 0 : Math.min(0.05, (now - last) / 1000) * scale;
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
  }, [phase, sim, simDiff]);

  const snapBall = () => {
    if (moving) return;
    if (onSnapAttempt && !onSnapAttempt()) return;
    setPhase('live');
  };
  const throwToSlot = (slot: Slot, type: ThrowType) => {
    setPicking(null);
    if (throwTo(sim, slot, type)) setFrame((f) => f + 1);
  };
  /** Clicking or keying a receiver: throw now (All-Pro, Legend), or pause to pick the throw (Rookie, Pro). */
  // Rookie can switch receivers (or back out) while paused; on Pro the first pick is locked in.
  const canRetarget = game.difficulty === 'rookie';
  const chooseReceiver = (slot: Slot, alt: boolean) => {
    if (!canThrow(sim)) return;
    if (picking && !canRetarget) return;
    if (pauseToPick) setPicking(slot);
    else throwToSlot(slot, alt ? other(throwType) : throwType);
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
      const k = e.key.toLowerCase();
      if (picking) {
        if (k === 'b') throwToSlot(picking, 'bullet');
        else if (k === 'l') throwToSlot(picking, 'lob');
        else if (!canRetarget) return;
        else if (e.key === 'Escape') setPicking(null);
        else {
          const m = /^Digit([1-5])$/.exec(e.code);
          const r = m && sim.receivers.find((x) => x.key === Number(m[1]));
          if (r) setPicking(r.slot);
        }
        return;
      }
      if (k === 'b') return setThrowType('bullet');
      if (k === 'l') return setThrowType('lob');
      if (phase === 'line') {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          snapBall();
        } else if (k === 'a' && audible) onAudible();
        else if (k === 'm' && !motion && !moving) onMotion('real');
        else if (k === 'd' && !motion && !moving) onMotion('dummy');
        return;
      }
      if (k === 't') throwAway(sim);
      else if (k === 'r') scramble(sim);
      else {
        // Shift+number throws the other type. e.code keeps digits readable with Shift held.
        const m = /^Digit([1-5])$/.exec(e.code);
        if (!m) return;
        const r = sim.receivers.find((x) => x.key === Number(m[1]));
        if (r) chooseReceiver(r.slot, e.shiftKey);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const read = preSnapRead(sim);
  const pocket = phase === 'live' && play.kind === 'pass' && !sim.ball && !sim.outcome && !sim.run ? Math.min(1, sim.t / sim.pressureTime) : null;
  const mover = SLOT_NAME[motionSlot(play)];
  // The road crowd shakes the screen before the snap and until the ball is out.
  const shaking = noise > 0 && !report && !sim.ball && !sim.outcome && (phase === 'line' || !sim.run);

  return (
    <div className="play-screen">
      <div
        className={`field-wrap ${game.kickoff ?? 'day'} ${shaking ? 'shake' : ''}`}
        style={{ '--shake': `${(0.6 + noise * 3.4).toFixed(1)}px` } as React.CSSProperties}
      >
        <div className="lighting" />
        <Field
          sim={sim}
          look={look}
          toGo={game.toGo}
          live={phase === 'live'}
          showRoutes
          showLabels={game.difficulty === 'rookie'}
          onReceiver={chooseReceiver}
        />
        {picking && !report && (
          <div className="throw-pick">
            <p>Throw to the <b>{SLOT_NAME[picking]}</b></p>
            <div className="throw-pick-buttons">
              <button className="primary" onClick={() => throwToSlot(picking, 'bullet')}>Bullet (B)<small>Fast and flat</small></button>
              <button className="primary" onClick={() => throwToSlot(picking, 'lob')}>Lob (L)<small>Over the top</small></button>
            </div>
            {canRetarget
              ? <p className="fine">Click another receiver or press his number to switch. Esc cancels.</p>
              : <p className="fine">Locked in: pick the throw.</p>}
            {canRetarget && <button className="link" onClick={() => setPicking(null)}>Cancel (Esc)</button>}
          </div>
        )}
        {report && report.change && <Banner report={report} />}
        {report && (
          <div className={`report ${report.tone} ${report.change ? 'under-banner' : ''}`}>
            {!report.change && <h2>{report.headline}</h2>}
            {report.lines.map((l, i) => <p key={i}>{l}</p>)}
            <QbPoints items={report.qb} />
            <div className="reveal">
              <strong>Defense: {call.name}</strong> · {sim.rushers} rushers
              {sim.disguised && <em> · disguised: showed {sim.displayShell}-high, played {call.shell}-high</em>}
              <p>{call.desc}</p>
              <p className="beat">How to beat it: {call.beatIt}</p>
              {sim.bracket && <p className="beat">Takeaway: they bracketed your {SLOT_NAME[sim.bracket]}, your favorite target lately. Someone else had single coverage.</p>}
              {report.read?.open && (
                <div className={`open-man ${report.read.verdict}`}>
                  <p><strong>{report.read.open.label}{report.read.open.yours ? '' : ' (your throw)'}:</strong> {report.read.open.who}</p>
                  <p>Why: {report.read.open.why}</p>
                  {report.read.open.yours && <p>Your throw: {report.read.open.yours}</p>}
                </div>
              )}
            </div>
            <button className="primary" onClick={onContinue}>{report.change || report.opp.length || report.game.over ? 'Next ⏎' : 'Continue ⏎'}</button>
          </div>
        )}
      </div>

      <aside className="side">
        <div className="call-card">
          <div className="tag">{FORMATIONS[play.formation].name}{hurry ? ' · hurry-up' : ''}</div>
          <h3><span className={`kind ${play.kind}`}>{play.kind}</span> {play.name}</h3>
          <p>{play.desc}</p>
        </div>

        {play.kind === 'pass' && !report && !sim.run && !pauseToPick && (
          <div className="throw-type">
            <button className={throwType === 'bullet' ? 'active' : ''} onClick={() => setThrowType('bullet')}>
              Bullet (B)<small>Fast and flat. Can be batted down underneath.</small>
            </button>
            <button className={throwType === 'lob' ? 'active' : ''} onClick={() => setThrowType('lob')}>
              Lob (L)<small>Clears underneath defenders. Safeties get time to close.</small>
            </button>
          </div>
        )}

        {phase === 'line' && (
          <>
            {game.venue === 'away' && (
              <div className="crowd">
                <span>Crowd</span>
                <div className="meter">{Array.from({ length: 5 }, (_, i) => <i key={i} className={i < Math.round(noise * 5) ? 'on' : ''} />)}</div>
                {noise >= 0.6 && <small>{easy(game) ? 'Loud: changing the play risks a false start, and the line is a beat late.' : 'Loud.'}</small>}
              </div>
            )}
            <div className="read">
              <h4>Pre-snap read</h4>
              <p>Deep safeties: <b>{read.high}</b> · In the box: <b>{read.box}</b></p>
              {game.difficulty === 'rookie' && <p className="hint">{SHELL_GUESS[read.high]}</p>}
              {sim.bracket && easy(game) && (
                <p className="hint">They've put a linebacker on your {SLOT_NAME[sim.bracket]} too: you keep going to him. Look elsewhere.</p>
              )}
              {sim.motion && !moving && (
                easy(game)
                  ? <p className="hint">{sim.motion.tell === 'man'
                    ? 'A defender ran across with the motion: that\'s man coverage.'
                    : 'Nobody followed the motion; the defense just bumped over. That\'s zone.'}</p>
                  : <p className="fine">Watch who followed the motion.</p>
              )}
            </div>
            <button className="primary big" disabled={moving} onClick={snapBall}>Snap (space)</button>
            {!motion && (
              <div className="motion-row">
                <button className="audible" disabled={moving} onClick={() => onMotion('real')}>
                  Motion (M): send the {mover} across
                  <small>A defender following him means man; a shift means zone.</small>
                </button>
                <button className="audible" disabled={moving} onClick={() => onMotion('dummy')}>
                  Dummy motion (D)
                  <small>He goes across and comes back to his spot. Same tell, same play.</small>
                </button>
              </div>
            )}
            {audible ? (
              <button className="audible" disabled={moving} onClick={onAudible}>
                Audible (A) to <span className={`kind ${audible.kind}`}>{audible.kind}</span> {audible.name}
                <small>No going back once you change it.</small>
              </button>
            ) : (
              <p className="fine">{hurry ? 'Hurry-up: no time to audible.' : 'Audible used. This is the call.'}</p>
            )}
          </>
        )}

        {phase === 'live' && play.kind === 'pass' && !report && (
          <div className="controls">
            <p>{pauseToPick
              ? canRetarget
                ? 'Click a receiver or press his number: the play pauses so you can pick bullet or lob, or switch receivers.'
                : 'Click a receiver or press his number: the play pauses so you can pick bullet or lob. No switching once you pick.'
              : 'Click a receiver or press his number. Right-click or Shift+number throws the other type.'}</p>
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
            <div className="escape">
              <button disabled={!canScramble(sim)} onClick={() => scramble(sim)}>🏃 Scramble (R)</button>
              <button disabled={!canThrow(sim)} onClick={() => throwAway(sim)}>Throw it away (T)</button>
            </div>
          </div>
        )}
        {phase === 'live' && play.kind === 'run' && <p className="controls">Run play: watch the back.</p>}
      </aside>
    </div>
  );
}
