import type { GameState, Play, Tempo } from '../engine/types';
import type { Offer } from '../engine/playcall';
import { canKneel, canSpike, canTimeout, downText, fgChance, fgDistance, fmtClock, fmtSpot } from '../engine/game';
import { FORMATIONS } from '../data/formations';
import { TUNING } from '../data/tuning';
import { STYLES, type PlaybookState } from '../engine/playbook';
import { PlayDiagram } from './PlayDiagram';

interface Props {
  game: GameState;
  offers: Offer[];
  pb: PlaybookState;
  tempo: Tempo;
  onTempo: (t: Tempo) => void;
  onPlay: (offer: Offer) => void;
  onPunt: () => void;
  onFG: () => void;
  onTimeout: () => void;
  onSpike: () => void;
  onKneel: () => void;
  onPlaybook: () => void;
}

const Kind = ({ p }: { p: Play }) => <span className={`kind ${p.kind}`}>{p.kind}</span>;

export function Huddle(props: Props) {
  const { game, offers, pb, tempo, onTempo, onPlay, onPunt, onFG, onTimeout, onSpike, onKneel, onPlaybook } = props;
  const fg = fgChance(game);
  const lateHalf = (game.quarter === 2 || game.quarter === 4) && game.clock <= 40;
  const showKicks = game.down === 4 || lateHalf;
  const C = TUNING.clock;
  const full = pb.callMode === 'full';
  // With the clock running, what the clock will read at the snap for each tempo.
  const endOfHalf = game.quarter === 2 || game.quarter === 4;
  const snapAt = (secs: number) => Math.max(0, game.clock - secs);
  const expires = (secs: number) => game.clockRunning && endOfHalf && snapAt(secs) <= 0;
  const leading = game.quarter === 4 && game.you > game.opp;
  const danger = !leading && expires(tempo === 'hurry' ? C.hurry : C.huddle);
  const tempoNote = (secs: number) =>
    !game.clockRunning ? 'clock stopped' : expires(secs) ? 'CLOCK RUNS OUT' : endOfHalf && game.clock <= 180 ? `snap at ${fmtClock(snapAt(secs))}` : `−${secs}s`;

  return (
    <div className="huddle">
      <div className="huddle-top">
        <div className="sit">
          <div className="sit-dd">{downText(game)}</div>
          <div className="sit-spot">at the {fmtSpot(game.ballOn)}</div>
        </div>
        <div className="tempo">
          <button className={`${tempo === 'huddle' ? 'active' : ''} ${expires(C.huddle) && !leading ? 'danger' : ''}`} onClick={() => onTempo('huddle')}>
            HUDDLE <kbd>H</kbd><small>{tempoNote(C.huddle)} · can audible</small>
          </button>
          <button className={`${tempo === 'hurry' ? 'active' : ''} ${expires(C.hurry) && !leading ? 'danger' : ''}`} onClick={() => onTempo('hurry')}>
            HURRY-UP <kbd>U</kbd><small>{tempoNote(C.hurry)} · no audible · fewer disguises</small>
          </button>
        </div>
        <div className="clock-actions">
          <span className={game.clockRunning ? 'clock-state running' : 'clock-state'}>{game.clockRunning ? '● CLOCK RUNNING' : '■ CLOCK STOPPED'}</span>
          <button disabled={!canTimeout(game)} onClick={onTimeout}>TIMEOUT <kbd>T</kbd> ×{game.timeouts}</button>
          {canSpike(game) && <button onClick={onSpike}>SPIKE <kbd>S</kbd></button>}
          {canKneel(game) && <button onClick={onKneel}>KNEEL <kbd>K</kbd></button>}
        </div>
      </div>

      {danger && (
        <div className="clock-warning">
          ⚠ The clock will run out before you snap it.{' '}
          {tempo === 'huddle' && !expires(C.hurry) ? 'Go hurry-up (U)' : ''}
          {canTimeout(game) ? `${tempo === 'huddle' && !expires(C.hurry) ? ', ' : ''}call a timeout (T)` : ''}
          {canSpike(game) ? ' or spike it (S)' : ''}.
        </div>
      )}

      {showKicks && (
        <div className="kicks">
          <span>{game.down === 4 ? '4TH DOWN — GO FOR IT, OR' : 'CLOCK IS RUNNING OUT'}</span>
          {game.down === 4 && <button onClick={onPunt}>PUNT</button>}
          {fg !== null && <button onClick={onFG}>FIELD GOAL {fgDistance(game)} YDS · {Math.round(fg * 100)}%</button>}
        </div>
      )}

      <div className="huddle-head">
        <h2>{full ? 'Call a play' : 'Pick a play'}</h2>
        <span className="style-tag">{STYLES[pb.style].name} offense</span>
        <button className="link" onClick={onPlaybook}>Edit playbook</button>
      </div>
      <div className={`offers ${full ? 'full' : `n${offers.length}`}`}>
        {offers.map((o, i) => (
          <button key={o.play.id} className={`offer ${o.suggested ? '' : 'dim'}`} onClick={() => onPlay(o)}>
            {i < 9 && <span className="offer-key">{i + 1}</span>}
            {full && o.suggested && <span className="fits-tag">★ FITS</span>}
            <PlayDiagram play={o.play} />
            <span className="offer-name"><Kind p={o.play} /> {o.play.name}</span>
            <span className="tag">{FORMATIONS[o.play.formation].name}</span>
            {!full && <small>{o.play.desc}</small>}
            {!full && (
              <span className="offer-audible">
                {tempo === 'hurry' ? 'No audible in hurry-up' : <>AUDIBLE → <Kind p={o.audible} /> {o.audible.name}</>}
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
