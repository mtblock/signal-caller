import { useState } from 'react';
import type { Route } from '../App';
import { badgeById, BADGES } from '../data/badges';
import { BadgeIcon } from '../ui/BadgeIcon';
import { CareerTable } from '../ui/CareerTable';
import { loadCareer, resetCareer } from '../engine/career';
import { careerTotals, loadProfile, rankFor, type Profile } from '../engine/progression';
import { dailyHistory, dailyResult, footballDaily, todayKey } from '../engine/daily';
import { fmtToPar, loadGolfCareer, resetGolfCareer, type GolfCareer } from '../golf/stats';
import { COURSES, dailyCourse } from '../golf/course';
import { dailySeed } from '../engine/daily';

type Go = (r: Route) => void;

function PlayerCard({ profile }: { profile: Profile }) {
  const b = badgeById(profile.badge);
  const fb = careerTotals(loadCareer(), profile);
  const golf = loadGolfCareer();
  const earned = BADGES.filter((x) => profile.earned[x.id]).length;
  return (
    <div className="player-card">
      {b && <BadgeIcon icon={b.icon} size={44} />}
      <div>
        <strong>{profile.name || 'YOU'}</strong>
        <small>
          🏈 {rankFor(fb.points).rank.name} · ⛳ {golf.rounds ? `best ${fmtToPar(golf.bestToPar ?? 0)}` : 'no rounds yet'} · {earned} badges
        </small>
        {profile.streak >= 2 && <small className="streak">🔥 {profile.streak}-game win streak</small>}
      </div>
    </div>
  );
}

export function Home({ profile, go }: { profile: Profile; go: Go }) {
  return (
    <div className="menu hub">
      <div className="title-card hub-title">
        <h1>SIGNAL<span>CALLER</span></h1>
        <p className="sub">Pick a sport. Beat today's challenge.</p>
      </div>
      <PlayerCard profile={profile} />
      <div className="hub-grid">
        <button className="hub-btn primary" onClick={() => go({ to: 'sports' })}>
          <b>PLAY FOR FUN</b><small>Pick a sport and set up any game you like.</small>
        </button>
        <button className="hub-btn today" onClick={() => go({ to: 'today' })}>
          <b>PLAY TODAY</b><small>One setup per sport, the same for everyone, every day.</small>
        </button>
        <button className="hub-btn" onClick={() => go({ to: 'locker' })}>
          <b>LOCKER ROOM</b><small>Your name, badges, uniforms and golf bag.</small>
        </button>
        <button className="hub-btn" onClick={() => go({ to: 'stats' })}>
          <b>STATISTICS</b><small>Career numbers for every sport.</small>
        </button>
      </div>
    </div>
  );
}

const SPORTS: { id: string; name: string; icon: string; desc: string; route?: Route }[] = [
  { id: 'football', name: 'Football', icon: '🏈', desc: 'Read the defense, call the play, make the throw.', route: { to: 'football' } },
  { id: 'golf', name: 'Golf', icon: '⛳', desc: 'Pick a club, pull back, let it fly. Nine holes.', route: { to: 'golf' } },
  { id: 'baseball', name: 'Baseball', icon: '⚾', desc: 'Coming soon' },
  { id: 'basketball', name: 'Basketball', icon: '🏀', desc: 'Coming soon' },
  { id: 'hockey', name: 'Hockey', icon: '🏒', desc: 'Coming soon' },
  { id: 'soccer', name: 'Soccer', icon: '⚽', desc: 'Coming soon' },
];

export function SportSelect({ go }: { go: Go }) {
  return (
    <div className="menu hub">
      <h1 className="hub-h">PICK A SPORT</h1>
      <div className="sport-grid">
        {SPORTS.map((s) => (
          <button key={s.id} className={`sport-card ${s.route ? '' : 'soon'}`} disabled={!s.route} onClick={() => s.route && go(s.route)}>
            <span className="sport-icon">{s.icon}</span>
            <b>{s.name}</b>
            <small>{s.desc}</small>
          </button>
        ))}
      </div>
      <button className="big" onClick={() => go({ to: 'home' })}>◀ BACK</button>
    </div>
  );
}

export function Today({ go }: { go: Go }) {
  const key = todayKey();
  const fd = footballDaily(key);
  const course = dailyCourse(key, dailySeed('golf', key));
  const fr = dailyResult('football', key);
  const gr = dailyResult('golf', key);
  const history = dailyHistory().filter(([k]) => k !== key).slice(0, 7);
  return (
    <div className="menu hub">
      <h1 className="hub-h">PLAY TODAY</h1>
      <p className="fine">{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })} · Everyone gets the same setup today. Your first finish is your official score; you can replay for practice.</p>
      <div className="today-grid">
        <div className="today-card">
          <span className="sport-icon">🏈</span>
          <b>Today's game</b>
          <small>Pro · standard defense · {fd.venue === 'home' ? 'home' : 'on the road'} · {fd.kickoff} kickoff · four 5-minute quarters</small>
          {fr ? <div className="today-result"><span>Official</span><b>{fr.score}</b><small>{fr.detail}</small></div> : <div className="today-result open">Not played yet</div>}
          <button className={fr ? '' : 'primary'} onClick={() => go({ to: 'football', daily: true })}>{fr ? 'Replay (practice)' : 'Play'}</button>
        </div>
        <div className="today-card">
          <span className="sport-icon">⛳</span>
          <b>Today's round</b>
          <small>Pro · {course.style} course · par {course.par} · {course.holes.reduce((s, h) => s + h.yards, 0).toLocaleString()} yds · 9 holes · standard bag</small>
          {gr ? <div className="today-result"><span>Official</span><b>{gr.score}</b><small>{gr.detail}</small></div> : <div className="today-result open">Not played yet</div>}
          <button className={gr ? '' : 'primary'} onClick={() => go({ to: 'golf', daily: true })}>{gr ? 'Replay (practice)' : 'Play'}</button>
        </div>
      </div>
      <p className="fine">Leaderboards are next: once they're on, your official daily scores will rank against everyone else's.</p>
      {history.length > 0 && (
        <div className="panel daily-history">
          <h2>Past days</h2>
          <table>
            <thead><tr><th>Date</th><th>🏈 Game</th><th>⛳ Round</th></tr></thead>
            <tbody>{history.map(([k, r]) => <tr key={k}><td>{k}</td><td>{r.football?.score ?? '–'}</td><td>{r.golf?.score ?? '–'}</td></tr>)}</tbody>
          </table>
        </div>
      )}
      <button className="big" onClick={() => go({ to: 'home' })}>◀ BACK</button>
    </div>
  );
}

function GolfStats({ c }: { c: GolfCareer }) {
  if (!c.rounds) return <p className="fine">Your golf numbers will show up here after your first round.</p>;
  const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '–');
  const tiles: [string, string][] = [
    ['Rounds', String(c.rounds)],
    ['Scoring avg', fmtToPar(Math.round((c.toParTotal / c.rounds) * 10) / 10)],
    ['Best round', c.bestToPar === null ? '–' : fmtToPar(c.bestToPar)],
    ['Fairways', pct(c.fairwaysHit, c.fairwaysTried)],
    ['Greens in reg.', pct(c.gir, c.holes)],
    ['Putts / round', (c.putts / c.rounds).toFixed(1)],
    ['Birdies', String(c.birdies)],
    ['Eagles', String(c.eagles)],
    ['Holes in one', String(c.aces)],
    ['Pars', String(c.pars)],
    ['Longest drive', c.longestDrive ? `${c.longestDrive} yds` : '–'],
    ['Sand saves', String(c.sandSaves)],
  ];
  return (
    <>
      <div className="stat-tiles">{tiles.map(([l, v]) => <div key={l}><b>{v}</b><span>{l}</span></div>)}</div>
      <h3>Course bests</h3>
      <table className="course-bests">
        <tbody>
          {COURSES.map((co) => <tr key={co.id}><td>{co.name}</td><td>par {co.par}</td><td>{c.best[co.id] === undefined ? '–' : fmtToPar(c.best[co.id])}</td></tr>)}
        </tbody>
      </table>
      {c.history.length > 1 && (
        <div className="spark">
          <span>Last {c.history.length} rounds</span>
          <div>{c.history.map((t, i) => <i key={i} title={fmtToPar(t)} style={{ height: `${Math.max(6, Math.min(100, 50 + t * 5))}%` }} className={t < 0 ? 'under' : ''} />)}</div>
        </div>
      )}
    </>
  );
}

export function Statistics({ onBack }: { onBack: () => void }) {
  const [tab, setTab] = useState<'football' | 'golf'>('football');
  const [career, setCareer] = useState(() => loadCareer());
  const [golf, setGolf] = useState(() => loadGolfCareer());
  const profile = loadProfile();
  const totals = careerTotals(career, profile);
  return (
    <div className="screen stats-screen">
      <div className="screen-head">
        <h1>Statistics</h1>
        <button onClick={onBack}>◀ Back</button>
      </div>
      <div className="tabs">
        <button className={tab === 'football' ? 'active' : ''} onClick={() => setTab('football')}>🏈 Football</button>
        <button className={tab === 'golf' ? 'active' : ''} onClick={() => setTab('golf')}>⛳ Golf</button>
      </div>
      {tab === 'football' && (
        <section className="panel">
          <div className="stat-tiles">
            <div><b>{totals.games}</b><span>Games</span></div>
            <div><b>{totals.wins}</b><span>Wins</span></div>
            <div><b>{totals.points.toLocaleString()}</b><span>Career QB pts</span></div>
            <div><b>{rankFor(totals.points).rank.name}</b><span>Rank</span></div>
            <div><b>{totals.td}</b><span>TD passes</span></div>
            <div><b>{profile.bestStreak}</b><span>Best win streak</span></div>
          </div>
          <CareerTable career={career} onReset={() => window.confirm('Erase your football career record?') && setCareer(resetCareer())} />
        </section>
      )}
      {tab === 'golf' && (
        <section className="panel">
          <GolfStats c={golf} />
          {golf.rounds > 0 && <button className="link" onClick={() => window.confirm('Erase your golf record?') && setGolf(resetGolfCareer())}>Reset golf record</button>}
        </section>
      )}
    </div>
  );
}
