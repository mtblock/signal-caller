import { useEffect, useMemo, useRef, useState } from 'react';
import { COURSES, courseById, dailyCourse, dist, type Course, type Hole, type P } from './course';
import { clubKind, CLUBS, gearFor, outfitColor, STANDARD_BAG, type ClubDef } from './clubs';
import { ClubIcon } from './ClubIcon';
import {
  canUse, GOLF_DIFFS, hitShot, lieEffect, powerFor, previewPutt, suggestClub, tempoWindow, timingError, timingWord, TEMPO, LIE_ZONE, confidenceZone, windEffect, angleTo,
  type GolfDifficulty, type ShotResult,
} from './physics';
import { applyShot, autoAim, currentHole, fmtDist, lieWord, newRound, nextHole, toParSoFar, HOLES_PER_ROUND, type GolfRoundState } from './round';
import { fmtToPar, loadGolfCareer, recordRound, scoreName, summarize, type GolfRecordResult, type RoundSummary } from './stats';
import { HoleView, type View } from './HoleView';
import { Golf3D } from './Golf3D';
import type { GolfScene } from './scene3d';
import { BallSwing, type Swing } from './BallSwing';
import { makeRng } from '../engine/vec';
import { dailySeed, todayKey } from '../engine/daily';
import { finishDaily, loadProfile, recordGolfProgress, type GolfProgressResult, type Profile } from '../engine/progression';
import { badgeById, type Badge } from '../data/badges';
import { BadgeIcon } from '../ui/BadgeIcon';
import './golf.css';

const DIFF_NAME = Object.fromEntries(GOLF_DIFFS.map((d) => [d.id, d.name])) as Record<GolfDifficulty, string>;

interface Props {
  onExit: () => void;
  /** Start straight into today's round. */
  daily?: boolean;
}

export function GolfApp({ onExit, daily = false }: Props) {
  const [profile] = useState<Profile>(() => loadProfile());
  const [courseId, setCourseId] = useState(COURSES[0].id);
  const [diff, setDiff] = useState<GolfDifficulty>('pro');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [round, setRound] = useState<GolfRoundState | null>(() => (daily ? newRound(dailyCourse(todayKey(), dailySeed('golf')), 'pro', STANDARD_BAG, true) : null));

  if (round) return <GolfRound key={round.course.id + round.difficulty} initial={round} profile={profile} onQuit={() => (daily ? onExit() : setRound(null))} />;

  const course = courseById(courseId)!;
  const myBadge = badgeById(profile.badge);
  const career = loadGolfCareer();
  return (
    <div className="menu golf-menu">
      <div className="title-card golf-title">
        <h1>PIN<span>SEEKER</span></h1>
        <p className="sub">Pick a club. Pull back. Let it fly.</p>
      </div>
      <div className="player-card">
        {myBadge && <BadgeIcon icon={myBadge.icon} size={40} />}
        <div>
          <strong>{profile.name || 'YOU'}</strong>
          <small>{career.rounds ? `${career.rounds} rounds · best ${fmtToPar(career.bestToPar ?? 0)}` : 'No rounds yet'}</small>
        </div>
      </div>
      <button className="settings-summary" onClick={() => setSettingsOpen(true)}>
        <span>⚙ Round settings</span>
        <b>{course.name} · {DIFF_NAME[diff]}</b>
      </button>
      <div className="menu-actions two">
        <button className="primary big" onClick={() => setRound(newRound(course, diff, profile.bag))}>TEE OFF</button>
        <button className="big" onClick={onExit}>◀ SPORTS</button>
      </div>
      {settingsOpen && (
        <div className="modal-back" onClick={() => setSettingsOpen(false)}>
          <div className="modal settings-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Round settings">
            <h2 className="settings-title">Round settings</h2>
            <section className="setting">
              <h3>Course</h3>
              <div className="course-grid">
                {COURSES.map((c) => (
                  <button key={c.id} className={`course-card ${courseId === c.id ? 'active' : ''} style-${c.style}`} onClick={() => setCourseId(c.id)}>
                    <strong>{c.name}</strong>
                    <small>{c.blurb}</small>
                    <small className="cc-meta">Par {c.par} · {c.holes.reduce((s, h) => s + h.yards, 0).toLocaleString()} yds{career.best[c.id] !== undefined ? ` · best ${fmtToPar(career.best[c.id])}` : ''}</small>
                  </button>
                ))}
              </div>
            </section>
            <section className="setting">
              <h3>Difficulty</h3>
              <div className="seg-control">
                {GOLF_DIFFS.map((d) => <button key={d.id} className={diff === d.id ? 'active' : ''} onClick={() => setDiff(d.id)}>{d.name}</button>)}
              </div>
              <p className="setting-desc">{GOLF_DIFFS.find((d) => d.id === diff)!.blurb}</p>
            </section>
            <div className="settings-foot">
              <small>Every round: 9 holes. Your bag is set in the Locker Room.</small>
              <button className="primary big" onClick={() => setSettingsOpen(false)}>Done</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── playing a round ──────────────────────────────────────────────────────────

type Phase = 'aim' | 'flying' | 'holeDone' | 'roundDone';

interface Anim {
  res: ShotResult;
  from: P;
  clubId: string;
  t0: number;
}

/** The whole hole, for the mini-map. */
function fullView(h: Hole, aspect: number): View {
  const xs = h.path.map((p) => p.x);
  const x0 = Math.min(...xs) - 40, x1 = Math.max(...xs) + 40;
  const y0 = h.tee.y - 15, y1 = h.pin.y + 25;
  let w = x1 - x0, ht = y1 - y0;
  if (w / ht < aspect) w = ht * aspect;
  else ht = w / aspect;
  return { x: (x0 + x1) / 2 - w / 2, y: (y0 + y1) / 2 - ht / 2, w, h: ht };
}

function windText(w: P): string {
  const mph = Math.round(Math.hypot(w.x, w.y));
  return mph ? `${mph} mph` : 'Calm';
}

function GolfRound({ initial, profile, onQuit }: { initial: GolfRoundState; profile: Profile; onQuit: () => void }) {
  const [round, setRound] = useState(initial);
  const [phase, setPhase] = useState<Phase>('aim');
  const [aim, setAim] = useState<P | null>(null);
  const [clubId, setClubId] = useState('D');
  const [msg, setMsg] = useState<string>('');
  const [last, setLast] = useState<{ hold: number; power: number; word: string } | null>(null);
  const [anim, setAnim] = useState<Anim | null>(null);
  const [animPos, setAnimPos] = useState<{ p: P; h: number; trail: P[] } | null>(null);
  const sceneRef = useRef<GolfScene | null>(null);
  const [done, setDone] = useState<{ summary: RoundSummary; rec: GolfRecordResult; prog: GolfProgressResult; daily: Badge[]; official: boolean } | null>(null);
  const rng = useMemo(() => makeRng(round.daily ? dailySeed('golf') : Math.floor(Math.random() * 2 ** 31)), [round.daily]);

  const hole = currentHole(round);
  const onGreen = round.lie === 'green';
  const gearOf = (c: ClubDef) => gearFor(round.bag, c.cat);
  const club = CLUBS.find((c) => c.id === clubId)!;
  const gear = gearOf(club);
  const usable = CLUBS.filter((c) => canUse(c, round.lie, onGreen));
  const lie = lieEffect(round.lie, club, gear);
  const reach = club.id === 'PT' ? 0 : club.carry * gear.dist * lie.dist;
  const toPin = dist(round.ball, hole.pin);
  const T = TEMPO[round.difficulty];

  // New ball position: aim and pick a club.
  useEffect(() => {
    if (phase !== 'aim') return;
    const longest = Math.max(...CLUBS.filter((c) => c.id !== 'PT' && canUse(c, round.lie, false)).map((c) => c.carry * gearOf(c).dist * lieEffect(round.lie, c, gearOf(c)).dist + c.roll * 0.4));
    const a = autoAim(hole, round.ball, longest, onGreen);
    setAim(a);
    const c = suggestClub(gearOf, dist(round.ball, a), round.lie, toPin < 30, onGreen, CLUBS);
    setClubId(c.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round.ball, round.hole, phase === 'aim']);

  const miniView = useMemo(() => fullView(hole, 0.5), [hole]);

  /** Turn the aim around the ball (degrees; finer on the green). */
  const nudge = (deg: number) => {
    if (!aim) return;
    const a = angleTo(round.ball, aim) + (deg * Math.PI) / 180;
    const d = dist(round.ball, aim);
    setAim({ x: round.ball.x + Math.sin(a) * d, y: round.ball.y + Math.cos(a) * d });
  };

  // Suggested power and the putting line.
  const withWind = T.power === 'wind';
  const targetPower = useMemo(
    () => (aim && T.power !== 'none' ? powerFor(hole, round.ball, aim, club, gear, round.lie, withWind) : null),
    [aim, T.power, hole, round.ball, club, gear, round.lie, withWind],
  );
  const puttLine = useMemo(() => {
    if (!onGreen || !aim || round.difficulty === 'tour') return null;
    const p = powerFor(hole, round.ball, aim, club, gear, round.lie, false);
    const path = previewPutt(hole, round.ball, aim, p, round.difficulty);
    const share = round.difficulty === 'rookie' ? 1 : gear.read ?? 0.4;
    return path.slice(0, Math.max(2, Math.ceil(path.length * share)));
  }, [onGreen, aim, hole, round.ball, round.difficulty, club, gear, round.lie]);

  const win = tempoWindow(round.difficulty, gear, round.lie, round.confidence);
  const zoneWords = (() => {
    const lieW = LIE_ZONE[round.lie] > 1.05 ? 'clean lie' : LIE_ZONE[round.lie] < 0.95 ? `${lieWord(round.lie)}: tight` : '';
    const conf = round.confidence >= 0.6 ? 'confident' : round.confidence <= -0.6 ? 'shaky' : '';
    const words = [lieW, conf].filter(Boolean).join(' · ');
    const wide = LIE_ZONE[round.lie] * confidenceZone(round.confidence) * gear.forgive;
    return `Impact zone ${wide > 1.08 ? 'wide' : wide < 0.92 ? 'narrow' : 'normal'}${words ? ` (${words})` : ''}`;
  })();

  const swing = (s: Swing) => {
    if (phase !== 'aim' || !aim) return;
    const e = timingError(s.hold, win);
    setLast({ hold: s.hold, power: s.power, word: timingWord(e) });
    const res = hitShot({ hole, from: round.ball, lie: round.lie, aim, club, gear, power: s.power, timing: e, diff: round.difficulty }, rng);
    sceneRef.current?.strike();
    setAnim({ res, from: round.ball, clubId: club.id, t0: performance.now() + 250 });
    setMsg('');
    setPhase('flying');
  };

  // Ball animation: play the shot's timed path (flight, bounces, roll, the cup), firing its events.
  useEffect(() => {
    if (!anim) return;
    let id = 0;
    const { path, events, airEnd } = anim.res;
    const end = path[path.length - 1]?.t ?? 0;
    let i = 0, ev = 0;
    const step = () => {
      const t = Math.max(0, (performance.now() - anim.t0) / 1000);
      if (t >= end || !path.length) {
        finishShot(anim);
        return;
      }
      while (i < path.length - 2 && path[i + 1].t <= t) i++;
      const a = path[i], b = path[i + 1] ?? a;
      const k = b.t > a.t ? Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))) : 1;
      const p = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
      const h = a.h + (b.h - a.h) * k;
      while (ev < events.length && events[ev].t <= t) {
        const e = events[ev++];
        sceneRef.current?.burst(e.kind, e.at, e.h);
      }
      // The trail follows the flight, then stays drawn while it bounces and rolls.
      const air = t < airEnd ? [...path.slice(0, i + 1), { ...p, h }] : path.filter((s) => s.t <= airEnd);
      setAnimPos({ p, h, trail: air });
      id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anim]);

  const finishShot = (a: Anim) => {
    const out = applyShot(round, a.from, a.clubId, a.res);
    setRound(out.round);
    setAnim(null);
    setAnimPos(null);
    setMsg(out.message);
    setPhase(out.round.holeDone ? 'holeDone' : 'aim');
  };

  const advance = () => {
    const n = nextHole(round);
    if (n.over) {
      finishRound(n);
      return;
    }
    setRound(n);
    setMsg('');
    setLast(null);
    setPhase('aim');
  };

  const finishRound = (r: GolfRoundState) => {
    const summary = summarize({ courseId: r.course.id, courseName: r.course.name, difficulty: r.difficulty, daily: r.daily, holes: r.card });
    const before = structuredClone(loadGolfCareer());
    const rec = recordRound(summary);
    const prog = recordGolfProgress(summary, before, rec.career);
    let dailyBadges: Badge[] = [];
    let official = false;
    if (r.daily) {
      const d = finishDaily('golf', { score: `${fmtToPar(summary.toPar)} (${summary.strokes})`, value: -summary.toPar, detail: `${r.course.style} · par ${summary.par}` });
      official = d.official;
      dailyBadges = d.badges;
    }
    setRound({ ...r, over: true });
    setDone({ summary, rec, prog, daily: dailyBadges, official });
    setPhase('roundDone');
  };

  // Keyboard: [ and ] change clubs.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase !== 'aim') return;
      const i = usable.findIndex((c) => c.id === clubId);
      if (e.key === '[' || e.key === 'ArrowUp') setClubId(usable[Math.max(0, i - 1)].id);
      if (e.key === ']' || e.key === 'ArrowDown') setClubId(usable[Math.min(usable.length - 1, i + 1)].id);
      if (e.key === 'Enter' && phase === 'aim') return;
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Enter' && phase === 'holeDone' && advance();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const colors = {
    shirt: outfitColor(profile.outfit, 'shirt'), pants: outfitColor(profile.outfit, 'pants'), cap: outfitColor(profile.outfit, 'cap'), ball: outfitColor(profile.outfit, 'ball'),
  };

  if (phase === 'roundDone' && done) return <RoundSummaryView done={done} course={round.course} onExit={onQuit} />;

  const total = toParSoFar(round);
  const wind = windEffect(hole, aim ? angleTo(round.ball, aim) : 0, 150, 1);
  const holeCard = round.card[round.hole];
  const ballShown = animPos ? animPos.p : round.ball;
  const playsLike = aim && club.id !== 'PT' && withWind ? Math.round(dist(round.ball, aim) - windEffect(hole, angleTo(round.ball, aim), dist(round.ball, aim), gear.flight).along) : null;

  return (
    <div className="golf-screen">
      <header className="golf-hud">
        <div className="gh-hole"><b>HOLE {hole.n}</b><span>Par {hole.par} · {hole.yards} yds</span></div>
        <div className="gh-score"><b className={total < 0 ? 'under' : total > 0 ? 'over' : ''}>{fmtToPar(total)}</b><span>thru {round.card.length}</span></div>
        <div className="gh-strokes"><b>{round.strokes}</b><span>strokes</span></div>
        <div className="gh-conf" title="Confidence: birdies build it, bogeys cost it. It widens or narrows your impact zone.">
          <b>{[-2, -1, 0, 1, 2].map((i) => <i key={i} className={i === 0 ? 'mid' : (i < 0 ? round.confidence <= i + 0.5 : round.confidence >= i - 0.5) ? (i < 0 ? 'neg' : 'pos') : ''} />)}</b>
          <span>confidence</span>
        </div>
        <div className="gh-wind">
          <svg viewBox="-10 -10 20 20" width={34} height={34}>
            <circle r={9} fill="none" stroke="#3a3f70" strokeWidth={1.5} />
            {(hole.wind.x || hole.wind.y) && (
              <g transform={`rotate(${((Math.atan2(hole.wind.x, hole.wind.y) - (aim ? angleTo(round.ball, aim) : 0)) * 180) / Math.PI})`}>
                <path d="M0,7 V-6 M-3,-3 L0,-7 L3,-3" stroke="#3ee6ff" strokeWidth={2} fill="none" />
              </g>
            )}
          </svg>
          <span>{windText(hole.wind)}<small>{Math.round(wind.along) ? `${wind.along > 0 ? 'helping' : 'into you'}` : ''}{Math.abs(wind.across) > 1.5 ? `${Math.round(wind.along) ? ', ' : ''}${wind.across > 0 ? 'L→R' : 'R→L'}` : ''}</small></span>
        </div>
        <button className="gh-quit" onClick={() => window.confirm('Quit this round? It won\'t be recorded.') && onQuit()}>Quit</button>
      </header>

      <div className="golf-main">
        <div className="golf-map">
          <Golf3D
            hole={hole}
            style={round.course.style}
            colors={colors}
            ball={ballShown}
            ballH={animPos?.h ?? 0}
            trail={animPos?.trail}
            aim={phase === 'aim' ? aim : null}
            puttLine={phase === 'aim' ? puttLine : null}
            mode={phase === 'flying' ? 'flight' : onGreen || toPin < 45 ? 'green' : 'address'}
            showGolfer={phase === 'aim' || phase === 'flying'}
            club={{ kind: clubKind(club), look: gear.look }}
            sceneRef={sceneRef}
          />
          <BallSwing
            sceneRef={sceneRef}
            disabled={phase !== 'aim'}
            target={targetPower}
            window={win}
            putter={club.id === 'PT'}
            last={last}
            onSwing={swing}
            onPull={(p) => sceneRef.current?.setPull(p)}
            onTap={(x, y) => {
              const p = sceneRef.current?.pick(x, y);
              if (p) setAim(p);
            }}
          />
          <div className="minimap">
            <HoleView
              hole={hole}
              style={round.course.style}
              view={miniView}
              ball={ballShown}
              aim={phase === 'aim' ? aim : null}
              showSlope={false}
              showGolfer={false}
              colors={colors}
              onAim={phase === 'aim' ? setAim : undefined}
            />
          </div>
          {phase === 'aim' && (
            <div className="aim-nudge">
              <button onClick={() => nudge(onGreen ? -0.5 : -1.5)} aria-label="Aim left">◀</button>
              <span>aim</span>
              <button onClick={() => nudge(onGreen ? 0.5 : 1.5)} aria-label="Aim right">▶</button>
            </div>
          )}
          <div className="map-tip">{phase === 'aim' ? 'Tap the course or the map to aim' : ''}</div>
          {msg && phase !== 'holeDone' && <div className="shot-msg">{msg}</div>}
          {phase === 'holeDone' && holeCard && (
            <div className="hole-done">
              <h2 className={holeCard.strokes < holeCard.par ? 'under' : holeCard.strokes > holeCard.par ? 'over' : ''}>{holeCard.pickedUp ? 'Picked up' : scoreName(holeCard.strokes, holeCard.par)}</h2>
              <p>{msg}</p>
              <p className="fine">{holeCard.strokes} strokes · {holeCard.putts} putt{holeCard.putts === 1 ? '' : 's'}{holeCard.penalties ? ` · ${holeCard.penalties} penalty` : ''}</p>
              <Scorecard round={round} />
              <button className="primary big" onClick={advance}>{round.hole + 1 >= HOLES_PER_ROUND ? 'Finish round ⏎' : 'Next hole ⏎'}</button>
            </div>
          )}
        </div>

        <aside className="golf-side">
          <div className="lie-box">
            <div><span>To pin</span><b>{fmtDist(toPin, onGreen)}</b></div>
            {aim && <div><span>To target</span><b>{fmtDist(dist(round.ball, aim), onGreen)}</b></div>}
            {playsLike !== null && <div><span>Plays like</span><b>{playsLike} yds</b></div>}
            <div><span>Lie</span><b className={`lie-${round.lie}`}>{lieWord(round.lie)}</b></div>
          </div>
          {lie.note && round.lie !== 'tee' && round.lie !== 'fairway' && round.lie !== 'green' && <p className="lie-note">{lie.note}</p>}

          <div className="club-pick">
            {usable.map((c) => {
              const g = gearOf(c);
              const yd = c.id === 'PT' ? null : Math.round(c.carry * g.dist * lieEffect(round.lie, c, g).dist);
              return (
                <button key={c.id} disabled={phase !== 'aim'} className={clubId === c.id ? 'active' : ''} onClick={() => setClubId(c.id)} title={c.name}>
                  <ClubIcon kind={clubKind(c)} look={g.look} size={26} />
                  <b>{c.short}</b><small>{yd ?? '—'}</small>
                </button>
              );
            })}
          </div>
          <p className="club-info">{club.name}{club.id !== 'PT' && <> · {Math.round(reach)} yd carry</>} · <i>{gear.name}</i></p>

          <div className="swing-help">
            <b>Swing</b>
            <ol>
              <li>Press on the ball and drag back. Further back = more power{targetPower !== null ? ' (match the target mark)' : ''}.</li>
              <li>Stop: a ring closes in on the ball.</li>
              <li>Let go as it lands on the green circle.</li>
            </ol>
            <small>{zoneWords}</small>
            {last && <small className="last-word">Last swing: {last.word}</small>}
          </div>
        </aside>
      </div>
    </div>
  );
}

function Scorecard({ round }: { round: GolfRoundState }) {
  const holes = round.course.holes.slice(0, HOLES_PER_ROUND);
  return (
    <table className="scorecard">
      <tbody>
        <tr><th>Hole</th>{holes.map((h) => <td key={h.n}>{h.n}</td>)}<td>Tot</td></tr>
        <tr><th>Par</th>{holes.map((h) => <td key={h.n}>{h.par}</td>)}<td>{holes.reduce((s, h) => s + h.par, 0)}</td></tr>
        <tr>
          <th>You</th>
          {holes.map((h, i) => {
            const c = round.card[i];
            if (!c) return <td key={h.n}></td>;
            const d = c.strokes - c.par;
            return <td key={h.n}><span className={`sc ${d <= -2 ? 'eagle' : d === -1 ? 'birdie' : d === 1 ? 'bogey' : d >= 2 ? 'double' : ''}`}>{c.strokes}</span></td>;
          })}
          <td>{round.card.reduce((s, c) => s + c.strokes, 0) || ''}</td>
        </tr>
      </tbody>
    </table>
  );
}

function RoundSummaryView({ done, course, onExit }: { done: { summary: RoundSummary; rec: GolfRecordResult; prog: GolfProgressResult; daily: Badge[]; official: boolean }; course: Course; onExit: () => void }) {
  const { summary: s, prog } = done;
  const fw = s.holes.filter((h) => h.fairway !== null);
  const badges = [...prog.newBadges, ...done.daily];
  return (
    <div className="screen golf-summary">
      <div className="panel">
        <h2>{course.name} · {DIFF_NAME[s.difficulty]}</h2>
        <div className="big-score">
          <b className={s.toPar < 0 ? 'under' : s.toPar > 0 ? 'over' : ''}>{fmtToPar(s.toPar)}</b>
          <span>{s.strokes} strokes · par {s.par}</span>
        </div>
        <Scorecard round={{ course, card: s.holes } as GolfRoundState} />
        <div className="round-stats">
          <div><b>{fw.filter((h) => h.fairway).length}/{fw.length}</b><span>Fairways</span></div>
          <div><b>{s.holes.filter((h) => h.gir).length}/{s.holes.length}</b><span>Greens in reg.</span></div>
          <div><b>{s.holes.reduce((a, h) => a + h.putts, 0)}</b><span>Putts</span></div>
          <div><b>{Math.round(Math.max(0, ...s.holes.map((h) => h.drive)))}</b><span>Longest drive</span></div>
          <div><b>{s.holes.reduce((a, h) => a + h.penalties, 0)}</b><span>Penalties</span></div>
        </div>
        <div className="records">
          {s.daily && <span className="badge">{done.official ? '📅 Official daily score recorded' : '📅 Practice: your first daily round of today already counted'}</span>}
          {done.rec.newBest && <span className="badge">🏆 New course best</span>}
          {badges.map((b) => <span key={b.id} className="badge badge-earned"><BadgeIcon icon={b.icon} size={28} /> New badge: {b.name}</span>)}
          {prog.newUnlocks.length > 0 && <span className="badge">🔓 Unlocked: {prog.newUnlocks.join(', ')}</span>}
        </div>
        <button className="primary big" onClick={onExit}>Done</button>
      </div>
    </div>
  );
}
