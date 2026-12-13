import { careerRating, DIFFICULTIES, type Career } from '../engine/career';
import type { Difficulty } from '../engine/types';

export const FOOTBALL_DIFF_NAME: Record<Difficulty, string> = { rookie: 'Rookie', pro: 'Pro', allpro: 'All-Pro', legend: 'Legend' };
const DIFF_NAME = FOOTBALL_DIFF_NAME;

export function CareerTable({ career, onReset }: { career: Career; onReset: () => void }) {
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
