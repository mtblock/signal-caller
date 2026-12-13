import { useState, type ReactNode } from 'react';
import { COSMETICS, RANKS, SLOT_LABEL, type Cosmetic, type Slot } from '../data/cosmetics';
import { BADGES } from '../data/badges';
import { LADDER } from '../data/ladder';
import { legendById } from '../data/legends';
import type { Career } from '../engine/career';
import {
  available, careerTotals, criterionText, DEV_UNLOCK_ALL, ladderCriterion, met, rankFor, type Profile,
} from '../engine/progression';
import { BadgeIcon } from './BadgeIcon';
import { Sprite, teamPalette } from './sprites';
import { yourUniform } from './look';

type Tab = 'profile' | 'uniform' | 'field' | 'ladder' | 'career';
const TABS: [Tab, string][] = [['profile', 'Profile & badges'], ['uniform', 'Uniform'], ['field', 'Field & stadium'], ['ladder', 'Legends ladder'], ['career', 'Career']];
const UNIFORM_SLOTS: Slot[] = ['jersey', 'helmet', 'facemask', 'sleeves', 'socks', 'cleats'];
const FIELD_SLOTS: Slot[] = ['turf', 'endzone', 'crowd'];

interface Props {
  profile: Profile;
  career: Career;
  onChange: (p: Profile) => void;
  onBack: () => void;
  careerTable: ReactNode;
}

/** A small preview of one item. */
function Swatch({ c, team }: { c: Cosmetic; team: string }) {
  const col = (x: string) => (x === 'team' ? team : x === 'opp' ? '#a8322b' : x === 'uniform' ? team : x || '#c68642');
  switch (c.slot) {
    case 'jersey':
      return (
        <svg viewBox="0 0 20 20" className="swatch">
          <path d="M4,3 L8,2 Q10,4 12,2 L16,3 L19,7 L16,9 V18 H4 V9 L1,7 Z" fill={c.colors[0]} stroke="#000" strokeWidth={0.8} />
          <text x={10} y={13} textAnchor="middle" fontSize={6} fill={c.colors[1]} fontFamily="'Press Start 2P', monospace">7</text>
          <rect x={4} y={17} width={12} height={2} fill={c.colors[2]} />
        </svg>
      );
    case 'helmet':
      return (
        <svg viewBox="0 0 20 20" className="swatch">
          <path d="M3,13 Q3,3 11,3 Q18,3 18,11 L18,14 H9 L8,17 H4 Z" fill={c.colors[0]} stroke="#000" strokeWidth={0.8} />
          <path d="M10,3.2 Q15,3.5 17,8" fill="none" stroke={c.colors[1]} strokeWidth={1.6} />
        </svg>
      );
    case 'turf':
      return (
        <svg viewBox="0 0 20 20" className="swatch">
          {[0, 1, 2, 3].map((i) => <rect key={i} x={0} y={i * 5} width={20} height={5} fill={c.colors[i % 2]} />)}
          {c.colors[2] && <ellipse cx={10} cy={10} rx={5} ry={3} fill={c.colors[2]} opacity={0.6} />}
        </svg>
      );
    case 'endzone':
      return (
        <svg viewBox="0 0 20 20" className="swatch">
          <rect x={0} y={0} width={20} height={9} fill={col(c.colors[1])} />
          <rect x={0} y={11} width={20} height={9} fill={col(c.colors[0])} />
          {c.pattern === 'diagonal' && <path d="M0,20 L9,11 M6,20 L15,11 M12,20 L20,12" stroke="#fff" strokeWidth={1.4} opacity={0.5} />}
          {c.pattern === 'checker' && <path d="M0,11 h3 v3 h-3z M6,11 h3 v3 h-3z M12,11 h3 v3 h-3z M3,14 h3 v3 h-3z M9,14 h3 v3 h-3z M15,14 h3 v3 h-3z" fill="#fff" opacity={0.45} />}
          {c.pattern === 'gold' && <rect x={1} y={12} width={18} height={7} fill="none" stroke="#e0b23a" strokeWidth={0.8} />}
        </svg>
      );
    case 'crowd': {
      const cols = c.colors.length ? c.colors.map(col) : ['#6d5d8a', '#8a6d5d', '#5d7a8a', '#9a9a7a', '#7a4f4f', '#4f6a7a'];
      return (
        <svg viewBox="0 0 20 20" className="swatch">
          {Array.from({ length: 25 }, (_, i) => <rect key={i} x={(i % 5) * 4 + 0.4} y={Math.floor(i / 5) * 4 + 0.4} width={3.2} height={3.2} fill={cols[(i * 7) % cols.length]} />)}
        </svg>
      );
    }
    default:
      return <svg viewBox="0 0 20 20" className="swatch"><rect x={2} y={2} width={16} height={16} fill={col(c.colors[0])} stroke="#000" strokeWidth={0.8} /></svg>;
  }
}

function Status({ earned }: { earned: boolean }) {
  if (earned) return <span className="st earned">✓ Earned</span>;
  return DEV_UNLOCK_ALL ? <span className="st dev">Dev unlocked</span> : <span className="st locked">🔒 Locked</span>;
}

export function Locker({ profile, career, onChange, onBack, careerTable }: Props) {
  const [tab, setTab] = useState<Tab>('profile');
  const totals = careerTotals(career, profile);
  const { rank, next } = rankFor(totals.points);
  const uni = yourUniform(profile.look);
  const equip = (c: Cosmetic) => available(c.unlock, profile, totals.points) && onChange({ ...profile, look: { ...profile.look, [c.slot]: c.id } });
  const earnedCount = BADGES.filter((b) => profile.earned[b.id]).length;

  const itemGrid = (slots: Slot[]) =>
    slots.map((slot) => (
      <section key={slot} className="locker-slot">
        <h3>{SLOT_LABEL[slot]}</h3>
        <div className="item-grid">
          {COSMETICS.filter((c) => c.slot === slot).map((c) => {
            const ok = available(c.unlock, profile, totals.points);
            const isMet = met(c.unlock, profile, totals.points);
            return (
              <button key={c.id} className={`item ${profile.look[slot] === c.id ? 'on' : ''} ${ok ? '' : 'locked'}`} onClick={() => equip(c)} disabled={!ok}>
                <Swatch c={c} team={uni.J} />
                <span className="item-name">{c.name}</span>
                <span className="item-crit">{criterionText(c.unlock)}</span>
                <Status earned={isMet} />
              </button>
            );
          })}
        </div>
      </section>
    ));

  return (
    <div className="screen locker-screen">
      <div className="screen-head">
        <h1>Locker room</h1>
        <button onClick={onBack}>◀ Back</button>
      </div>
      {DEV_UNLOCK_ALL && <p className="fine dev-note">Developer mode: everything is unlocked to use. Each item still shows how it's earned and whether you've earned it for real.</p>}

      <div className="rank-card">
        <div>
          <div className="rank-name">{rank.name}</div>
          <small>{totals.points.toLocaleString()} career QB points · {totals.games} games</small>
        </div>
        <div className="rank-bar">
          {next ? (
            <>
              <div className="bar"><div style={{ width: `${Math.min(100, ((totals.points - rank.points) / (next.points - rank.points)) * 100)}%` }} /></div>
              <small>{(next.points - totals.points).toLocaleString()} to {next.name}</small>
            </>
          ) : <small>Top rank reached.</small>}
        </div>
      </div>

      <div className="tabs">
        {TABS.map(([id, label]) => <button key={id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>{label}</button>)}
      </div>

      {tab === 'profile' && (
        <>
          <section className="panel">
            <h2>Your name</h2>
            <div className="name-row">
              <input value={profile.name} maxLength={12} onChange={(e) => onChange({ ...profile, name: e.target.value.toUpperCase() })} placeholder="YOUR NAME" />
              <span className="name-preview">
                {profile.badge && BADGES.find((b) => b.id === profile.badge) && <BadgeIcon icon={BADGES.find((b) => b.id === profile.badge)!.icon} size={24} />}
                {profile.name || 'YOU'}
              </span>
            </div>
            <p className="fine">Your name goes on the scoreboard and in your end zone. Pick any badge below to show next to it.</p>
          </section>
          <section className="panel">
            <h2>Badges <small>{earnedCount} of {BADGES.length} earned</small></h2>
            <div className="badge-grid">
              {BADGES.map((b) => {
                const earned = !!profile.earned[b.id];
                const ok = DEV_UNLOCK_ALL || earned;
                const prog = b.progress?.(totals);
                return (
                  <div key={b.id} className={`badge-card ${earned ? 'earned' : ''} ${profile.badge === b.id ? 'on' : ''}`}>
                    <BadgeIcon icon={b.icon} size={40} locked={!earned} title={b.name} />
                    <div className="badge-text">
                      <strong>{b.name}</strong>
                      <small>{b.desc}</small>
                      {prog && !earned && <small className="prog">{Math.min(prog[0], prog[1])} / {prog[1]}</small>}
                      {earned ? <span className="st earned">✓ Earned {profile.earned[b.id]}</span> : <Status earned={false} />}
                    </div>
                    <button disabled={!ok} onClick={() => onChange({ ...profile, badge: profile.badge === b.id ? null : b.id })}>
                      {profile.badge === b.id ? 'Showing' : 'Show'}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
          <section className="panel">
            <h2>Ranks</h2>
            <div className="ranks">
              {RANKS.map((r) => (
                <div key={r.id} className={`rank-step ${totals.points >= r.points ? 'reached' : ''}`}>
                  <strong>{r.name}</strong>
                  <small>{r.points.toLocaleString()} pts</small>
                </div>
              ))}
            </div>
            <p className="fine">Career QB points from every game, any difficulty. Harder difficulties score more points per play. Ranks unlock uniforms, helmets, gear and field looks.</p>
          </section>
        </>
      )}

      {tab === 'uniform' && (
        <div className="locker-split">
          <div className="preview">
            <svg viewBox="-3.5 -3.4 7 3.8" className="uni-preview">
              <Sprite x={-2.2} y={0} palette={teamPalette('home', 1, uni)} frame="stand" facing={1} scale={1} />
              <Sprite x={0} y={0} palette={teamPalette('home', 4, uni)} frame="arms" facing={1} scale={1} />
              <Sprite x={2.2} y={0} palette={teamPalette('home', 2, uni)} frame="runA" facing={-1} scale={1} />
            </svg>
          </div>
          <div>{itemGrid(UNIFORM_SLOTS)}</div>
        </div>
      )}

      {tab === 'field' && (
        <div>
          <p className="fine">Your field and home crowd show up in home games. On the road you play in their stadium, in front of their crowd.</p>
          {itemGrid(FIELD_SLOTS)}
        </div>
      )}

      {tab === 'ladder' && (
        <section className="panel">
          <h2>Legends ladder</h2>
          <p className="fine">Beat each legendary defense to unlock the next one, and its colors for your locker. Beat all eight for The Gauntlet.</p>
          <ol className="ladder">
            {LADDER.map((r, i) => {
              const l = legendById(r.id)!;
              const beaten = !!profile.earned[`beat_${r.id}`];
              const crit = ladderCriterion(r.id);
              const open = met(crit, profile, totals.points);
              return (
                <li key={r.id} className={`rung ${beaten ? 'beaten' : open ? 'open' : 'closed'}`}>
                  <span className="rung-n">{i + 1}</span>
                  <span className="rung-swatch" style={{ background: l.colors.jersey, borderColor: l.colors.trim }} />
                  <div>
                    <strong>{l.name}</strong>
                    <small>{l.tagline}</small>
                    <small>To play: {crit.kind === 'free' ? 'open from the start' : criterionText(crit)}. To beat: win a Legend game against them.</small>
                  </div>
                  <span className="st">{beaten ? '✓ Beaten' : open ? 'Unlocked' : DEV_UNLOCK_ALL ? 'Dev unlocked' : '🔒'}</span>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {tab === 'career' && careerTable}
    </div>
  );
}
