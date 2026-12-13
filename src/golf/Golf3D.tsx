import { useEffect, useRef, type MutableRefObject } from 'react';
import type { CourseStyle, Hole, P } from './course';
import { GolfScene, type CamMode } from './scene3d';
import type { ClubKind, GearLook } from './clubs';

interface Props {
  hole: Hole;
  style: CourseStyle;
  colors: { shirt: string; pants: string; cap: string; ball: string };
  ball: P;
  ballH: number;
  trail?: { x: number; y: number; h?: number }[];
  aim: P | null;
  puttLine: P[] | null;
  mode: CamMode;
  showGolfer: boolean;
  club: { kind: ClubKind; look: GearLook };
  onAim?: (p: P) => void;
  /** The scene, for live swing animation. */
  sceneRef: MutableRefObject<GolfScene | null>;
}

export function Golf3D({ hole, style, colors, ball, ballH, trail, aim, puttLine, mode, showGolfer, club, onAim, sceneRef }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const down = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const scene = new GolfScene(host.current!, style, colors);
    sceneRef.current = scene;
    const ro = new ResizeObserver(() => scene.resize());
    ro.observe(host.current!);
    return () => {
      ro.disconnect();
      scene.dispose();
      sceneRef.current = null;
    };
    // The scene is built once per round; colors and style don't change mid-round.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    sceneRef.current?.setHole(hole, style);
  }, [hole, style, sceneRef]);

  useEffect(() => {
    sceneRef.current?.setBall(ball, ballH, trail?.map((t) => ({ x: t.x, y: t.y, h: t.h ?? 0 })));
  }, [ball, ballH, trail, sceneRef]);

  useEffect(() => {
    sceneRef.current?.setAim(aim);
  }, [aim, ball, sceneRef]);

  useEffect(() => {
    sceneRef.current?.setPuttLine(puttLine);
  }, [puttLine, sceneRef]);

  useEffect(() => {
    sceneRef.current?.setMode(mode);
  }, [mode, sceneRef]);

  useEffect(() => {
    sceneRef.current?.setClub(club.kind, club.look);
  }, [club.kind, club.look, sceneRef]);

  useEffect(() => {
    sceneRef.current?.showGolfer(showGolfer);
  }, [showGolfer, sceneRef]);

  return (
    <div
      ref={host}
      className="golf-3d"
      onPointerDown={(e) => (down.current = { x: e.clientX, y: e.clientY })}
      onPointerUp={(e) => {
        const d = down.current;
        down.current = null;
        if (!d || !onAim || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 10) return;
        const p = sceneRef.current?.pick(e.clientX, e.clientY);
        if (p) onAim(p);
      }}
    />
  );
}
