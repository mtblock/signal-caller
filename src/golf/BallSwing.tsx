import { useEffect, useRef, useState, type MutableRefObject, type PointerEvent } from 'react';
import type { GolfScene } from './scene3d';

// The swing happens on the ball itself:
//   1. Press on the ball and drag back (down the screen): a power line stretches out behind it.
//   2. Stop dragging: that's the top. A ring starts closing in on the ball.
//   3. Let go when the ring lands on the green circle. Early pulls it left; late pushes it right.
// The backswing only goes one way, and once the ring starts, dragging further does nothing.
// Taps anywhere else on the course set the aim.

const MAX_POWER = 1.12;
const STALL_MS = 70;
const HIT_R = 26;
const START_R = 100;

export interface Swing { power: number; hold: number }

interface Props {
  sceneRef: MutableRefObject<GolfScene | null>;
  disabled: boolean;
  target: number | null;
  window: { lo: number; hi: number; down: number };
  putter: boolean;
  last: { word: string } | null;
  onSwing: (s: Swing) => void;
  onPull: (p: number) => void;
  onTap: (clientX: number, clientY: number) => void;
}

export function BallSwing({ sceneRef, disabled, target, window: win, putter, last, onSwing, onPull, onTap }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [ball, setBall] = useState<{ x: number; y: number } | null>(null);
  const [power, setPower] = useState(0);
  const [t, setT] = useState<number | null>(null);
  const [down, setDown] = useState(false);
  const [range, setRange] = useState(150);
  const st = useRef({ y0: 0, x0: 0, power: 0, lastInc: 0, top: 0, swinging: false, tapping: false });
  const raf = useRef(0);

  // Follow the ball on screen, and keep the clock running during a swing.
  useEffect(() => {
    const loop = () => {
      const sc = sceneRef.current, el = box.current;
      if (sc && el) {
        const p = sc.ballScreen();
        const r = el.getBoundingClientRect();
        setBall((b) => (b && Math.abs(b.x - p.x) < 0.5 && Math.abs(b.y - p.y) < 0.5 ? b : p));
        // Fixed for the view size, so the same drag is always the same power (the camera keeps
        // the ball high enough for a full pull to fit below it).
        setRange(Math.max(80, Math.min(170, r.height * 0.26)));
      }
      const s = st.current;
      if (s.swinging) {
        const now = performance.now();
        if (!s.top && s.power > 0.03 && now - s.lastInc > STALL_MS) s.top = s.lastInc + STALL_MS;
        setT(s.top ? (now - s.top) / 1000 : null);
      }
      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf.current);
  }, [sceneRef]);

  const local = (e: PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    const p = local(e);
    const s = st.current;
    const near = ball && Math.hypot(p.x - ball.x, p.y - ball.y) < 70;
    if (!disabled && near) {
      e.currentTarget.setPointerCapture(e.pointerId);
      st.current = { y0: e.clientY, x0: e.clientX, power: 0, lastInc: performance.now(), top: 0, swinging: true, tapping: false };
      setPower(0);
      setT(null);
      setDown(true);
    } else {
      s.tapping = true;
      s.x0 = e.clientX;
      s.y0 = e.clientY;
    }
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const s = st.current;
    if (!s.swinging || s.top) return;
    const p = Math.max(0, Math.min(MAX_POWER, (e.clientY - s.y0) / range));
    if (p > s.power + 0.003) {
      s.power = p;
      s.lastInc = performance.now();
      setPower(p);
      onPull(p);
    }
  };
  const onUp = (e: PointerEvent<HTMLDivElement>) => {
    const s = st.current;
    if (s.tapping) {
      s.tapping = false;
      if (!disabled && Math.hypot(e.clientX - s.x0, e.clientY - s.y0) < 10) onTap(e.clientX, e.clientY);
      return;
    }
    if (!s.swinging) return;
    s.swinging = false;
    // The top is when you stopped pulling, measured from your last movement, not from screen frames.
    const now = performance.now();
    if (!s.top && s.power > 0.03 && now - s.lastInc > STALL_MS) s.top = s.lastInc + STALL_MS;
    setDown(false);
    setT(null);
    setPower(0);
    if (s.power < 0.03) {
      onPull(0);
      return;
    }
    onSwing({ power: s.power, hold: s.top ? (now - s.top) / 1000 : 0 });
  };

  // The closing ring: reaches the hit circle exactly at the perfect moment, then keeps closing.
  const ringR = t === null ? null : Math.max(4, HIT_R + (START_R - HIT_R) * (1 - t / win.down));
  const pxPerSec = (START_R - HIT_R) / win.down;
  const band = Math.max(3, ((win.hi - win.lo) / 2) * pxPerSec);
  const locked = t !== null;

  return (
    <div ref={box} className={`ball-swing ${disabled ? 'off' : ''}`} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
      {ball && !disabled && (
        <svg className="bs-svg">
          {/* Idle: a pulsing ring says "grab me". */}
          {!down && <circle cx={ball.x} cy={ball.y} r={22} className="bs-idle" />}

          {/* Power: a line pulled back from the ball, with 100% and target marks. */}
          {down && (
            <g>
              <line x1={ball.x} y1={ball.y} x2={ball.x} y2={ball.y + range * MAX_POWER} className="bs-track" />
              <line x1={ball.x} y1={ball.y + range} x2={ball.x} y2={ball.y + range * MAX_POWER} className="bs-over" />
              <line x1={ball.x} y1={ball.y} x2={ball.x} y2={ball.y + range * power} className={`bs-power ${power > 1 ? 'hot' : ''}`} />
              <line x1={ball.x - 12} x2={ball.x + 12} y1={ball.y + range} y2={ball.y + range} className="bs-tick" />
              {target !== null && (
                <g>
                  <line x1={ball.x - 16} x2={ball.x + 16} y1={ball.y + range * Math.min(MAX_POWER, target)} y2={ball.y + range * Math.min(MAX_POWER, target)} className="bs-target" />
                  <text x={ball.x + 20} y={ball.y + range * Math.min(MAX_POWER, target) + 3} className="bs-target-l">{putter ? 'PIN' : 'TARGET'}</text>
                </g>
              )}
              <circle cx={ball.x} cy={ball.y + range * power} r={9} className="bs-knob" />
              <text x={ball.x - 20} y={ball.y + range * power + 4} className="bs-pct" textAnchor="end">{Math.round(power * 100)}%</text>
            </g>
          )}

          {/* Timing: the green circle to hit, and the ring closing in once you stop pulling. */}
          {down && (
            <g>
              <circle cx={ball.x} cy={ball.y} r={HIT_R} className={`bs-zone ${locked ? 'hot' : ''}`} strokeWidth={band * 2} />
              <circle cx={ball.x} cy={ball.y} r={HIT_R} className="bs-pure" />
              {ringR !== null && <circle cx={ball.x} cy={ball.y} r={ringR} className="bs-ring" />}
            </g>
          )}

          <text x={ball.x} y={ball.y - 40} className="bs-hint" textAnchor="middle">
            {down ? (locked ? 'Let go on the green!' : power < 0.03 ? 'Drag back' : 'Stop to swing') : last ? last.word : 'Drag back from the ball'}
          </text>
        </svg>
      )}
    </div>
  );
}
