import type { QbStats } from '../engine/types';
import type { QbItem, Report } from '../engine/game';
import { downText, fmtClock, fmtSpot, passerRating, qbGrade } from '../engine/game';

/** Full-screen moment when the ball changes hands. */
export function Banner({ report }: { report: Report }) {
  if (!report.change) return null;
  return (
    <div className={`banner ${report.change.tone}`}>
      <div className="banner-text">{report.change.banner}</div>
      <div className="banner-score">
        YOU {report.afterYou.you} · {report.afterYou.opp} OPP
      </div>
    </div>
  );
}

/** QB points earned on one snap. */
export function QbPoints({ items }: { items: QbItem[] }) {
  if (!items.length) return null;
  const total = items.reduce((s, i) => s + i.pts, 0);
  return (
    <div className="qb-points">
      <span className={`qb-total ${total >= 0 ? 'pos' : 'neg'}`}>{total >= 0 ? '+' : ''}{total} QB pts</span>
      {items.map((i) => (
        <span key={i.label} className={`chip ${i.pts >= 0 ? 'pos' : 'neg'}`}>{i.label} {i.pts >= 0 ? '+' : ''}{i.pts}</span>
      ))}
    </div>
  );
}

export function StatLine({ s, big = false }: { s: QbStats; big?: boolean }) {
  const rating = passerRating(s);
  return (
    <div className={big ? 'statline big' : 'statline'}>
      <div><b>{s.cmp}/{s.att}</b><span>Comp/Att</span></div>
      <div><b>{s.yds}</b><span>Pass yds</span></div>
      <div><b>{s.td}</b><span>TD</span></div>
      <div><b>{s.int}</b><span>INT</span></div>
      <div><b>{s.sacks}</b><span>Sacks</span></div>
      <div><b>{s.rushAtt ? `${s.rushYds}` : '0'}</b><span>Rush yds</span></div>
      <div><b>{rating === null ? '–' : rating.toFixed(1)}</b><span>Rating</span></div>
      <div><b>{s.points}</b><span>QB pts</span></div>
      <div className="grade"><b>{qbGrade(s)}</b><span>Grade</span></div>
    </div>
  );
}

/** Summary of the opponent's possession and where you get the ball back. */
export function DriveSummary({ report, onNext }: { report: Report; onNext: () => void }) {
  const g = report.game;
  const result = g.you > g.opp ? 'You win!' : g.you < g.opp ? 'You lose.' : 'Tie game.';
  return (
    <div className="summary">
      <h2>{g.over ? 'Final' : report.opp.length ? 'Their possession' : report.headline}</h2>
      {report.opp.length > 0 && (
        <ul className="opp-lines">
          {report.opp.map((l, i) => <li key={i}>{l}</li>)}
        </ul>
      )}
      <div className="summary-score">
        <div><span>YOU</span><b>{g.you}</b></div>
        <div className="dash">–</div>
        <div><b>{g.opp}</b><span>OPP</span></div>
      </div>
      {g.over ? (
        <>
          <p className="takeover">{result}</p>
          <h2>Your game</h2>
          <StatLine s={g.stats} big />
          <p className="fine">{g.stats.bestReads} best reads · {g.stats.plays} snaps</p>
          <button className="primary big" onClick={onNext}>Play again</button>
        </>
      ) : (
        <>
          <p className="takeover">
            You take over: <b>{downText(g)}</b> at the <b>{fmtSpot(g.ballOn)}</b> · Q{g.quarter} {fmtClock(g.clock)}
          </p>
          <StatLine s={g.stats} />
          <button className="primary big" onClick={onNext}>Take the field ⏎</button>
        </>
      )}
    </div>
  );
}
