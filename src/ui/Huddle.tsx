import type { GameState, Play } from '../engine/types';
import { fgChance, fgDistance } from '../engine/game';
import { PLAYS } from '../data/plays';
import { FORMATIONS } from '../data/formations';

interface Props {
  game: GameState;
  onPlay: (play: Play) => void;
  onPunt: () => void;
  onFG: () => void;
}

export function Huddle({ game, onPlay, onPunt, onFG }: Props) {
  const fg = fgChance(game);
  const lateHalf = (game.quarter === 2 || game.quarter === 4) && game.clock <= 40;
  const showKicks = game.down === 4 || lateHalf;

  return (
    <div className="huddle">
      {showKicks && (
        <div className="kicks">
          <span>{game.down === 4 ? 'Fourth down. Go for it, or:' : 'Clock is running out:'}</span>
          {game.down === 4 && <button onClick={onPunt}>Punt</button>}
          {fg !== null && (
            <button onClick={onFG}>
              Field goal: {fgDistance(game)} yds ({Math.round(fg * 100)}%)
            </button>
          )}
        </div>
      )}
      <div className="playbook">
        {Object.values(FORMATIONS).map((f) => (
          <section key={f.id}>
            <h3>{f.name}</h3>
            {PLAYS.filter((p) => p.formation === f.id).map((p) => (
              <button key={p.id} className="play-card" onClick={() => onPlay(p)}>
                <span className={`kind ${p.kind}`}>{p.kind}</span>
                <strong>{p.name}</strong>
                <small>{p.desc}</small>
              </button>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
