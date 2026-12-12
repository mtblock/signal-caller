import { useState } from 'react';
import type { DefCall, Difficulty, GameState, Play, PlayOutcome } from './engine/types';
import { applySnap, downText, fmtClock, fmtSpot, kickFG, newGame, punt, type Report } from './engine/game';
import { pickDefense } from './engine/defenseAI';
import { Huddle } from './ui/Huddle';
import { LivePlay } from './ui/LivePlay';
import './App.css';

type View = 'menu' | 'huddle' | 'snap' | 'kick';
interface Snap { play: Play; call: DefCall; seed: number }

const rng = Math.random;

const DIFFS: { id: Difficulty; name: string; blurb: string }[] = [
  { id: 'rookie', name: 'Rookie', blurb: 'Honest looks, a slower rush, slow motion, and a pocket clock.' },
  { id: 'pro', name: 'Pro', blurb: 'Situational play-calling. Some disguised coverages.' },
  { id: 'allpro', name: 'All-Pro', blurb: 'Disguises half the time, faster defenders, and it learns your tendencies.' },
];

export default function App() {
  const [view, setView] = useState<View>('menu');
  const [difficulty, setDifficulty] = useState<Difficulty>('pro');
  const [quarterMin, setQuarterMin] = useState(8);
  const [game, setGame] = useState<GameState | null>(null);
  const [snap, setSnap] = useState<Snap | null>(null);
  const [report, setReport] = useState<Report | null>(null);

  const start = () => {
    setGame(newGame(difficulty, quarterMin));
    setReport(null);
    setView('huddle');
  };

  const callPlay = (play: Play) => {
    if (!game) return;
    setSnap({ play, call: pickDefense(game, rng), seed: Math.floor(rng() * 2 ** 31) });
    setReport(null);
    setView('snap');
  };

  const onDone = (outcome: PlayOutcome) => {
    if (!game || !snap) return;
    setReport(applySnap(game, snap.play, outcome, rng));
  };

  const onContinue = () => {
    if (!report) return;
    setGame(report.game);
    setReport(null);
    setSnap(null);
    setView('huddle');
  };

  const kick = (fn: typeof punt) => {
    if (!game) return;
    setReport(fn(game, rng));
    setView('kick');
  };

  if (view === 'menu' || !game) {
    return (
      <div className="menu">
        <h1>QB Sim</h1>
        <p className="sub">You're the quarterback. Read the defense, call the play, make the throw.</p>
        <div className="diffs">
          {DIFFS.map((d) => (
            <button key={d.id} className={difficulty === d.id ? 'diff active' : 'diff'} onClick={() => setDifficulty(d.id)}>
              <strong>{d.name}</strong>
              <small>{d.blurb}</small>
            </button>
          ))}
        </div>
        <div className="qlen">
          Quarter length:
          {[5, 8, 15].map((m) => (
            <button key={m} className={quarterMin === m ? 'active' : ''} onClick={() => setQuarterMin(m)}>{m} min</button>
          ))}
        </div>
        <button className="primary big" onClick={start}>Kick off</button>
        <p className="fine">You get the ball first. When the defense is on the field, their drives are simulated.</p>
      </div>
    );
  }

  const shown = game;
  const final = !!report?.game.over || (game.over && !report);

  return (
    <div className="app">
      <header className="scoreboard">
        <div className="team you">YOU <b>{(report?.game ?? shown).you}</b></div>
        <div className="mid">
          <div>Q{shown.quarter} · {fmtClock(shown.clock)}</div>
          <div className="dd">{downText(shown)} · {fmtSpot(shown.ballOn)}</div>
        </div>
        <div className="team opp"><b>{(report?.game ?? shown).opp}</b> OPP</div>
      </header>

      {view === 'snap' && snap && (
        <LivePlay
          key={`${snap.seed}-${snap.play.id}`}
          game={game}
          play={snap.play}
          call={snap.call}
          seed={snap.seed}
          report={report}
          onAudible={(p) => setSnap({ ...snap, play: p })}
          onDone={onDone}
          onContinue={final ? () => setView('menu') : onContinue}
        />
      )}

      {view === 'kick' && report && (
        <div className={`report standalone ${report.tone}`}>
          <h2>{report.headline}</h2>
          {report.lines.map((l, i) => <p key={i}>{l}</p>)}
          <button className="primary" onClick={final ? () => setView('menu') : onContinue}>Continue</button>
        </div>
      )}

      {view === 'huddle' && !game.over && (
        <Huddle game={game} onPlay={callPlay} onPunt={() => kick(punt)} onFG={() => kick(kickFG)} />
      )}

      {final && report && (
        <div className="final-banner">
          Final: You {report.game.you}, Opponent {report.game.opp}.{' '}
          {report.game.you > report.game.opp ? 'You win!' : report.game.you < report.game.opp ? 'You lose.' : 'Tie game.'}
        </div>
      )}
    </div>
  );
}
