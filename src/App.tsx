import { useEffect, useMemo, useState } from 'react';
import type { DefCall, Difficulty, GameState, Kickoff, Play, PlayOutcome, Tempo, Venue } from './engine/types';
import {
  applySnap, callTimeout, canKneel, canSpike, canTimeout, downText, falseStart, falseStartChance, fmtClock, fmtSpot, kickFG, kneel, newGame, punt,
  qbGrade, runToSnap, spike, type Report,
} from './engine/game';
import { pickDefense } from './engine/defenseAI';
import { offerPlays, type Offer } from './engine/playcall';
import { careerRating, DIFFICULTIES, loadCareer, recordGame, resetCareer, type Career, type GameRecordResult } from './engine/career';
import { Huddle } from './ui/Huddle';
import { LivePlay } from './ui/LivePlay';
import { Banner, DriveSummary, QbPoints } from './ui/Changeover';
import { Playbook } from './ui/Playbook';
import { loadPlaybook, savePlaybook, type PlaybookState } from './engine/playbook';
import type { MotionKind } from './engine/snap';
import { legendById, type DefRatings } from './data/legends';
import { LADDER } from './data/ladder';
import { TUNING } from './data/tuning';
import { badgeById } from './data/badges';
import { available, careerTotals, criterionText, DEV_UNLOCK_ALL, ladderCriterion, loadProfile, met, rankFor, recordProgress, saveProfile, type Profile, type ProgressResult } from './engine/progression';
import { Locker } from './ui/Locker';
import { BadgeIcon } from './ui/BadgeIcon';
import { fieldLook } from './ui/look';
import '@fontsource/press-start-2p/400.css';
import './App.css';

type View = 'menu' | 'huddle' | 'snap' | 'notice' | 'summary' | 'playbook' | 'locker';
interface Snap {
  play: Play;
  audible: Play | null;
  audibled: boolean;
  motion: MotionKind;
  animateMotion: boolean;
  call: DefCall;
  seed: number;
  hurry: boolean;
}

const rng = Math.random;

const DIFFS: { id: Difficulty; name: string; blurb: string }[] = [
  { id: 'rookie', name: 'Rookie', blurb: 'Honest looks, a slower rush, slow motion, and a pocket clock.' },
  { id: 'pro', name: 'Pro', blurb: 'Situational play-calling. Some disguised coverages.' },
  { id: 'allpro', name: 'All-Pro', blurb: 'Disguises half the time, faster defenders, and it learns your tendencies.' },
  { id: 'legend', name: 'Legend', blurb: 'Face a legendary defense: pick from the teams you\'ve unlocked on the legends ladder.' },
];
const RATING_LABEL: [keyof DefRatings, string][] = [
  ['rush', 'Pass rush'], ['cover', 'Coverage'], ['ballHawk', 'Ball skills'], ['runD', 'Run D'], ['tackle', 'Tackling'], ['disguise', 'Disguise'],
];

function OpponentPicker({ value, onChange, profile, points }: { value: string | null; onChange: (id: string | null) => void; profile: Profile; points: number }) {
  const sel = legendById(value);
  return (
    <div className="opponents">
      <div className="opp-grid">
        {LADDER.map((r) => legendById(r.id)!).map((l) => {
          const crit = ladderCriterion(l.id);
          const ok = available(crit, profile, points);
          const real = met(crit, profile, points);
          return (
            <button key={l.id} disabled={!ok} className={`opp-card ${value === l.id ? 'active' : ''} ${ok ? '' : 'locked'}`} onClick={() => onChange(l.id)}>
              <strong>{profile.earned[`beat_${l.id}`] ? '✓ ' : ''}{l.name}</strong>
              <small>{l.tagline}</small>
              {!real && <small className="crit">{ok ? 'Dev unlocked · ' : '🔒 '}{criterionText(crit)}</small>}
            </button>
          );
        })}
      </div>
      {sel && (
        <div className="legend-detail">
          <p>{sel.scheme}</p>
          <div className="ratings">
            {RATING_LABEL.map(([k, label]) => (
              <div key={k} className="rating">
                <span>{label}</span>
                <div className="bar"><div style={{ width: `${sel.ratings[k]}%` }} className={sel.ratings[k] >= 90 ? 'elite' : ''} /></div>
                <b>{sel.ratings[k]}</b>
              </div>
            ))}
          </div>
          <p className="beat">How to attack it: {sel.beatIt}</p>
          <p className="fine">Ratings run 0-99; 50 is an average NFL defense.</p>
        </div>
      )}
    </div>
  );
}

const DIFF_NAME = Object.fromEntries(DIFFS.map((d) => [d.id, d.name])) as Record<Difficulty, string>;

function CareerTable({ career, onReset }: { career: Career; onReset: () => void }) {
  const played = DIFFICULTIES.some((d) => career[d].games > 0);
  if (!played) return <p className="fine">Your career record will show up here after your first game.</p>;
  return (
    <div className="career">
      <h3>Career</h3>
      <table>
        <thead>
          <tr><th></th><th>GP</th><th>W-L-T</th><th>Avg QB pts</th><th>High</th><th>Rating</th><th>Best</th><th>Cmp%</th><th>Yds</th><th>TD</th><th>INT</th></tr>
        </thead>
        <tbody>
          {DIFFICULTIES.filter((d) => career[d].games > 0).map((d) => {
            const r = career[d];
            const rating = careerRating(r);
            return (
              <tr key={d}>
                <td>{DIFF_NAME[d]}</td>
                <td>{r.games}</td>
                <td>{r.wins}-{r.losses}-{r.ties}</td>
                <td>{(r.totalPoints / r.games).toFixed(0)}</td>
                <td>{r.highPoints}</td>
                <td>{rating === null ? '–' : rating.toFixed(1)}</td>
                <td>{r.bestRating ? r.bestRating.toFixed(1) : '–'}</td>
                <td>{r.att ? ((r.cmp / r.att) * 100).toFixed(0) : '–'}%</td>
                <td>{r.yds}</td>
                <td>{r.td}</td>
                <td>{r.int}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <button className="link" onClick={onReset}>Reset career</button>
    </div>
  );
}

export default function App() {
  const [view, setView] = useState<View>('menu');
  const [difficulty, setDifficulty] = useState<Difficulty>('pro');
  const [opponent, setOpponent] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile>(() => loadProfile());
  const [lastProgress, setLastProgress] = useState<ProgressResult | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [legendPicker, setLegendPicker] = useState(false);
  const chooseDifficulty = (d: Difficulty) => {
    setDifficulty(d);
    if (d === 'legend') setLegendPicker(true);
    else setOpponent(null);
  };
  const updateProfile = (p: Profile) => {
    setProfile(p);
    saveProfile(p);
  };
  const [venue, setVenue] = useState<Venue | 'random'>('home');
  const [kickoff, setKickoff] = useState<Kickoff | 'random'>('random');
  const [game, setGame] = useState<GameState | null>(null);
  const [snap, setSnap] = useState<Snap | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [tempo, setTempo] = useState<Tempo>('huddle');
  const [career, setCareer] = useState<Career>(() => loadCareer());
  const [lastRecord, setLastRecord] = useState<GameRecordResult | null>(null);
  const [pb, setPb] = useState<PlaybookState>(() => loadPlaybook());
  const [returnTo, setReturnTo] = useState<View>('menu');

  const updatePb = (next: PlaybookState) => {
    setPb(next);
    savePlaybook(next);
  };
  const openPlaybook = (from: View) => {
    setReturnTo(from);
    setView('playbook');
  };

  // Calls from the sideline, fresh each down.
  const offers = useMemo<Offer[]>(() => (game && !game.over ? offerPlays(game, pb, rng) : []), [game, pb]);

  const start = () => {
    const pick = <T,>(v: T | 'random', all: T[]): T => (v === 'random' ? all[Math.floor(rng() * all.length)] : v);
    if (difficulty === 'legend' && !opponent) return setLegendPicker(true);
    setGame(newGame(difficulty, TUNING.quarterMinutes, difficulty === 'legend' ? opponent : null, pick<Venue>(venue, ['home', 'away']), pick<Kickoff>(kickoff, ['day', 'dusk', 'night'])));
    setReport(null);
    setTempo('huddle');
    setLastRecord(null);
    setLastProgress(null);
    setView('huddle');
  };

  /** Career record and progression, once per finished game. */
  const recordFinished = (g: GameState) => {
    const before = careerTotals(career).points;
    const res = recordGame(g);
    setLastRecord(res);
    setCareer(res.career);
    const prog = recordProgress(g, res.career, before);
    setLastProgress(prog);
    const { earned, streak, bestStreak, perfectGames } = prog.profile;
    setProfile((p) => ({ ...p, earned, streak, bestStreak, perfectGames }));
  };

  /** Late in a half with the clock running, the right tempo is usually obvious: pick it for you. */
  const autoTempo = (g: GameState) => {
    if (!g.clockRunning || (g.quarter !== 2 && g.quarter !== 4)) return;
    const leadingLate = g.quarter === 4 && g.you > g.opp;
    if (leadingLate && g.clock <= 300) setTempo('huddle');
    else if (!leadingLate && g.clock <= 120) setTempo('hurry');
  };

  /** Record the game once, when a report ends it. */
  const showReport = (r: Report, next: View) => {
    setReport(r);
    if (r.game.over && !lastRecord) recordFinished(r.game);
    setView(next);
  };

  const callPlay = (o: Offer) => {
    if (!game) return;
    const { game: g, ended } = runToSnap(game, tempo, rng);
    setGame(g);
    if (ended) return showReport(ended, 'summary');
    const hurry = tempo === 'hurry';
    setSnap({
      play: o.play, audible: hurry ? null : o.audible, audibled: false, motion: false, animateMotion: false,
      call: pickDefense(g, rng, hurry), seed: Math.floor(rng() * 2 ** 31), hurry,
    });
    setReport(null);
    setView('snap');
  };

  const onDone = (outcome: PlayOutcome) => {
    if (!game || !snap) return;
    const r = applySnap(game, snap.play.kind, snap.play.id, outcome, rng, snap.audibled, snap.call.blitz);
    setReport(r);
    if (r.game.over && !lastRecord) recordFinished(r.game);
  };

  /** After your snap or kick: either straight back to the huddle, or on to the opponent's possession. */
  const afterResult = () => {
    if (!report) return;
    setGame(report.game);
    setSnap(null);
    if (report.change || report.opp.length || report.game.over) setView('summary');
    else {
      autoTempo(report.game);
      setReport(null);
      setView('huddle');
    }
  };

  const afterSummary = () => {
    if (report?.game.over) {
      setView('menu');
      setGame(null);
    } else {
      setGame(report?.game ?? game);
      if (report) autoTempo(report.game);
      setView('huddle');
    }
    setReport(null);
  };

  const notice = (fn: (g: GameState, r: typeof rng) => Report, runFirst: Tempo | null = null) => {
    if (!game) return;
    let g = game;
    if (runFirst) {
      const res = runToSnap(game, runFirst, rng);
      if (res.ended) return showReport(res.ended, 'summary');
      g = res.game;
    }
    showReport(fn(g, rng), 'notice');
  };

  const timeout = () => game && canTimeout(game) && setGame(callTimeout(game));

  // Huddle keyboard: 1/2 pick a call, H/U tempo, T timeout, S spike, K kneel. Enter advances notices.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (view === 'huddle' && game) {
        if (/^[1-9]$/.test(k) && offers[Number(k) - 1]) callPlay(offers[Number(k) - 1]);
        else if (k === 'h') setTempo('huddle');
        else if (k === 'u') setTempo('hurry');
        else if (k === 't') timeout();
        else if (k === 's' && canSpike(game)) notice(spike);
        else if (k === 'k' && canKneel(game)) notice(kneel, 'huddle');
      } else if ((view === 'notice' || view === 'summary') && e.key === 'Enter') {
        (view === 'notice' ? afterResult : afterSummary)();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const totals = careerTotals(career, profile);
  const myBadge = badgeById(profile.badge);

  if (view === 'locker') {
    return (
      <Locker
        profile={profile}
        career={career}
        onChange={updateProfile}
        onBack={() => setView('menu')}
        careerTable={<CareerTable career={career} onReset={() => window.confirm('Erase your career record?') && setCareer(resetCareer())} />}
      />
    );
  }

  if (view === 'playbook') {
    return <Playbook pb={pb} onChange={updatePb} onBack={() => setView(returnTo === 'menu' || !game ? 'menu' : 'huddle')} />;
  }

  if (view === 'menu' || !game) {
    const { rank } = rankFor(totals.points);
    const opp = legendById(opponent);
    const label = (v: string) => (v === 'random' ? 'Random' : v[0].toUpperCase() + v.slice(1));
    return (
      <div className="menu">
        <div className="title-card">
          <h1>SIGNAL<span>CALLER</span></h1>
          <p className="sub">Read the defense. Call the play. Make the throw.</p>
        </div>
        <button className="player-card" onClick={() => setView('locker')}>
          {myBadge && <BadgeIcon icon={myBadge.icon} size={34} />}
          <div>
            <strong>{profile.name || 'YOU'}</strong>
            <small>{rank.name} · {totals.points.toLocaleString()} career QB pts</small>
            {profile.streak >= 2 && <small className="streak">🔥 {profile.streak}-game win streak</small>}
          </div>
        </button>
        <button className="settings-summary" onClick={() => setSettingsOpen(true)}>
          <span>⚙ Game settings</span>
          <b>{difficulty === 'legend' ? `Legend: ${opp ? opp.name : 'pick a team'}` : `${DIFF_NAME[difficulty]} · standard defense`} · {label(venue)} · {label(kickoff)}</b>
        </button>
        <div className="menu-actions">
          <button className="primary big" onClick={start}>KICK OFF</button>
          <button className="big" onClick={() => openPlaybook('menu')}>PLAYBOOK</button>
          <button className="big" onClick={() => setView('locker')}>LOCKER</button>
        </div>
        {settingsOpen && (
          <div className="modal-back" onClick={() => setSettingsOpen(false)}>
            <div className="modal settings-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Game settings">
              <h2 className="settings-title">Game settings</h2>

              <section className="setting">
                <h3>Difficulty</h3>
                <div className="seg-control">
                  {DIFFS.map((d) => (
                    <button key={d.id} className={`${difficulty === d.id ? 'active' : ''} ${d.id}`} onClick={() => chooseDifficulty(d.id)}>{d.name}</button>
                  ))}
                </div>
                <p className="setting-desc">{DIFFS.find((d) => d.id === difficulty)!.blurb}</p>
                {difficulty === 'legend' && (
                  <button className="opp-pick" onClick={() => setLegendPicker(true)}>
                    <span>Opponent</span>
                    <b>{opp ? opp.name : 'Pick a legendary defense ▸'}</b>
                  </button>
                )}
              </section>

              <section className="setting">
                <h3>Venue</h3>
                <div className="seg-control">
                  {([['home', 'Home'], ['away', 'Away'], ['random', 'Random']] as [Venue | 'random', string][]).map(([v, l]) => (
                    <button key={v} className={venue === v ? 'active' : ''} onClick={() => setVenue(v)}>{l}</button>
                  ))}
                </div>
                <p className="setting-desc">
                  {venue === 'home' ? 'Your crowd. Your line hears every call.'
                    : venue === 'away' ? 'Their crowd gets loud on big downs: the screen shakes, the rush is a beat quicker, and audibles can draw false starts.'
                    : 'Home or away, decided at kickoff.'}
                </p>
              </section>

              <section className="setting">
                <h3>Kickoff</h3>
                <div className="seg-control">
                  {([['day', 'Day'], ['dusk', 'Dusk'], ['night', 'Night'], ['random', 'Random']] as [Kickoff | 'random', string][]).map(([v, l]) => (
                    <button key={v} className={kickoff === v ? 'active' : ''} onClick={() => setKickoff(v)}>{l}</button>
                  ))}
                </div>
                <p className="setting-desc">Sets the stadium lighting. It doesn't change how the game plays.</p>
              </section>

              <div className="settings-foot">
                <small>Every game: four 5-minute quarters.</small>
                <button className="primary big" onClick={() => setSettingsOpen(false)}>Done</button>
              </div>
            </div>
          </div>
        )}
        {legendPicker && (
          <div className="modal-back" onClick={() => setLegendPicker(false)}>
            <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Pick a legendary defense">
              <div className="modal-head">
                <h2>Legend: pick your opponent</h2>
                <button className="primary" disabled={!opponent} onClick={() => setLegendPicker(false)}>Done</button>
              </div>
              <p className="fine">Climb the ladder: beat a team in a Legend game to unlock the next one.{DEV_UNLOCK_ALL ? ' Developer mode: all are unlocked, and each card shows how it unlocks normally.' : ''}</p>
              <OpponentPicker value={opponent} onChange={setOpponent} profile={profile} points={totals.points} />
            </div>
          </div>
        )}
      </div>
    );
  }

  // Scoreboard shows the state before the snap until you move on from the result.
  const board = view === 'summary' && report ? report.game : game;

  return (
    <div className="app">
      <header className="scoreboard">
        <div className="team you">
          {myBadge && <BadgeIcon icon={myBadge.icon} size={20} />}
          {profile.name || 'YOU'}{board.venue === 'away' ? ' @' : ''} <b>{board.you}</b>
        </div>
        <div className="mid">
          <div>
            Q{board.quarter} · <span className={board.clockRunning ? 'running' : ''}>{fmtClock(board.clock)}</span>
            <span className="tos">{Array.from({ length: 3 }, (_, i) => <i key={i} className={i < board.timeouts ? 'on' : ''} />)}</span>
          </div>
          <div className="dd">{downText(board)} · {fmtSpot(board.ballOn)}</div>
        </div>
        <div className="team opp"><b>{board.opp}</b> {legendById(board.opponent)?.name.toUpperCase() ?? 'OPP'}</div>
        <div className="qb-board">
          {DIFF_NAME[board.difficulty]} · QB pts <b>{board.stats.points}</b> · grade <b>{qbGrade(board.stats)}</b>
        </div>
      </header>

      {view === 'snap' && snap && (
        <LivePlay
          key={`${snap.seed}-${snap.play.id}-${snap.motion}`}
          game={game}
          look={fieldLook(profile.look, game, profile.name)}
          play={snap.play}
          audible={snap.audible}
          call={snap.call}
          seed={snap.seed}
          hurry={snap.hurry}
          motion={snap.motion}
          animateMotion={snap.animateMotion}
          report={report}
          onAudible={() => snap.audible && setSnap({ ...snap, play: snap.audible, audible: null, audibled: true, animateMotion: false })}
          onMotion={(kind) => setSnap({ ...snap, motion: kind, animateMotion: true })}
          onSnapAttempt={() => {
            if (rng() >= falseStartChance(game, snap.audibled, snap.hurry)) return true;
            showReport(falseStart(game), 'notice');
            return false;
          }}
          onDone={onDone}
          onContinue={afterResult}
        />
      )}

      {view === 'notice' && report && (
        <div className="kick-screen">
          <Banner report={report} />
          <div className={`report standalone ${report.tone}`}>
            {!report.change && <h2>{report.headline}</h2>}
            {report.lines.map((l, i) => <p key={i}>{l}</p>)}
            <QbPoints items={report.qb} />
            <button className="primary" onClick={afterResult}>Next ⏎</button>
          </div>
        </div>
      )}

      {view === 'summary' && report && (
        <>
          <DriveSummary report={report} onNext={afterSummary} />
          {report.game.over && lastRecord && (
            <div className="records">
              {lastRecord.newHigh && <span className="badge">🏆 New {DIFF_NAME[report.game.difficulty]} high score: {report.game.stats.points} QB pts</span>}
              {lastRecord.newBestRating && <span className="badge">⭐ Best passer rating</span>}
              {lastProgress?.perfect && <span className="badge perfect">💎 Perfect passer rating: 158.3</span>}
              {lastProgress && lastProgress.streak >= 2 && <span className="badge">🔥 {lastProgress.streak}-game win streak</span>}
              {lastProgress && lastProgress.streakEnded >= 2 && <span className="badge">Win streak ended at {lastProgress.streakEnded}</span>}
              {lastProgress?.rankUp && <span className="badge">⬆ Rank up: {lastProgress.rankUp.name}</span>}
              {lastProgress?.newBadges.map((b) => (
                <span key={b.id} className="badge badge-earned"><BadgeIcon icon={b.icon} size={22} /> New badge: {b.name}</span>
              ))}
              {lastProgress && lastProgress.newUnlocks.length > 0 && (
                <span className="badge">🔓 Unlocked: {lastProgress.newUnlocks.map((c) => c.name).join(', ')}</span>
              )}
              <CareerTable career={career} onReset={() => window.confirm('Erase your career record?') && setCareer(resetCareer())} />
            </div>
          )}
        </>
      )}

      {view === 'huddle' && !game.over && (
        <Huddle
          game={game}
          offers={offers}
          pb={pb}
          onPlaybook={() => openPlaybook('huddle')}
          tempo={tempo}
          onTempo={setTempo}
          onPlay={callPlay}
          onPunt={() => notice(punt, 'huddle')}
          onFG={() => notice(kickFG, 'huddle')}
          onTimeout={timeout}
          onSpike={() => notice(spike)}
          onKneel={() => notice(kneel, 'huddle')}
        />
      )}
    </div>
  );
}
