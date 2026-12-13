// The 3D course view: a ground texture painted from the hole's shapes, low-poly trees and scenery,
// sky and fog, the flag, the ball and the golfer, and a camera that stands behind the ball.
// World units are yards. Hole (x, y) maps to world (x, 0, -y): forward down the hole is -Z.

import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeRng, type Rng } from '../engine/vec';
import { surfaceAt, type CourseStyle, type Hole, type P } from './course';
import type { ShotEventKind } from './physics';
import type { ClubKind, GearLook } from './clubs';

const W = (p: P, h = 0) => new THREE.Vector3(p.x, h, -p.y);

interface Look {
  sky: [string, string];
  fog: string;
  rough: [string, string];
  deep: string;
  fw: [string, string];
  green: [string, string];
  fringe: string;
  sand: string;
  water: string;
  canopy: string[];
  trunk: string;
  hills: string;
  sun: number;
}

const LOOKS: Record<CourseStyle, Look> = {
  parkland: {
    sky: ['#4f8fd8', '#cfe6f5'], fog: '#c4dbe8', rough: ['#3f7d34', '#478a3b'], deep: '#2f6229', fw: ['#62b04a', '#6cbb52'],
    green: ['#7fd062', '#76c85a'], fringe: '#69b852', sand: '#eadba6', water: '#3577c0', canopy: ['#2e6b2f', '#3a7a34', '#285f2c', '#4a8a3a'],
    trunk: '#5a3d22', hills: '#5b8f5a', sun: 1.7,
  },
  links: {
    sky: ['#7d9cb8', '#d9e2e8'], fog: '#d0d9de', rough: ['#8d9c58', '#98a761'], deep: '#a59b6a', fw: ['#a2c35e', '#adcd68'],
    green: ['#b4d872', '#aad069'], fringe: '#a3c762', sand: '#e6d39c', water: '#46708f', canopy: ['#5f6f35'], trunk: '#4a3a24',
    hills: '#9aa47a', sun: 1.3,
  },
  desert: {
    sky: ['#3f86d6', '#f3dcb8'], fog: '#ecd6b4', rough: ['#cfa46b', '#d8af78'], deep: '#c08f58', fw: ['#62ad46', '#6db84f'],
    green: ['#80cc5e', '#76c457'], fringe: '#6dbb52', sand: '#f3e2b0', water: '#2f86c8', canopy: ['#3c7536', '#4b8640'], trunk: '#6b4a2a',
    hills: '#b8754a', sun: 1.9,
  },
  lakes: {
    sky: ['#4a8ad6', '#d4e8f4'], fog: '#c8dcea', rough: ['#3c7835', '#44843c'], deep: '#2d5f2a', fw: ['#5aa947', '#64b44f'],
    green: ['#7acb5f', '#70c357'], fringe: '#64b44f', sand: '#e9d8a2', water: '#2a6fbe', canopy: ['#2c6a33', '#367a37', '#2a5e2e'],
    trunk: '#553a22', hills: '#5f8f6a', sun: 1.7,
  },
};

// ── ground texture ───────────────────────────────────────────────────────────

interface Bounds { x0: number; x1: number; y0: number; y1: number }

function holeBounds(h: Hole): Bounds {
  const xs = h.path.map((p) => p.x);
  return { x0: Math.min(...xs) - h.obWidth - 70, x1: Math.max(...xs) + h.obWidth + 70, y0: -60, y1: h.pin.y + 110 };
}

function paintGround(h: Hole, look: Look, b: Bounds, rng: Rng, slopeArrows: boolean): HTMLCanvasElement {
  const wy = b.x1 - b.x0, hy = b.y1 - b.y0;
  const ppy = Math.min(4, 3072 / Math.max(wy, hy));
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(wy * ppy);
  cv.height = Math.ceil(hy * ppy);
  const c = cv.getContext('2d')!;
  const X = (x: number) => (x - b.x0) * ppy;
  const Y = (y: number) => (b.y1 - y) * ppy;
  const S = (d: number) => d * ppy;
  const ell = (e: { c: P; rx: number; ry: number; rot: number }, grow = 0) => {
    c.beginPath();
    c.ellipse(X(e.c.x), Y(e.c.y), S(e.rx + grow), S(e.ry + grow), -e.rot, 0, Math.PI * 2);
  };

  // Rough, mottled.
  c.fillStyle = look.rough[0];
  c.fillRect(0, 0, cv.width, cv.height);
  for (let i = 0; i < (cv.width * cv.height) / 900; i++) {
    c.fillStyle = rng() < 0.5 ? look.rough[1] : look.rough[0];
    c.globalAlpha = 0.5;
    const r = S(1 + rng() * 3);
    c.beginPath();
    c.arc(rng() * cv.width, rng() * cv.height, r, 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;

  // Beyond the out-of-bounds stakes: deeper, darker.
  const off = (d: number) => h.path.map((p, i) => {
    const a = h.path[Math.max(0, i - 1)], q = h.path[Math.min(h.path.length - 1, i + 1)];
    const dx = q.x - a.x, dy = q.y - a.y, m = Math.hypot(dx, dy) || 1;
    return { x: p.x + (dy / m) * d, y: p.y - (dx / m) * d };
  });
  for (const side of [1, -1]) {
    const line = off(side * h.obWidth);
    c.beginPath();
    c.moveTo(X(line[0].x), Y(b.y0));
    for (const p of line) c.lineTo(X(p.x), Y(p.y));
    c.lineTo(X(line[line.length - 1].x), Y(b.y1));
    c.lineTo(side > 0 ? cv.width : 0, 0);
    c.lineTo(side > 0 ? cv.width : 0, cv.height);
    c.closePath();
    c.fillStyle = look.deep;
    c.globalAlpha = 0.55;
    c.fill();
    c.globalAlpha = 1;
    // Stakes.
    c.fillStyle = '#ffffff';
    for (let i = 0; i < line.length; i++) {
      c.beginPath();
      c.arc(X(line[i].x), Y(line[i].y), S(0.5), 0, Math.PI * 2);
      c.fill();
    }
  }

  // Fairway with mowing stripes.
  if (h.fairway.length) {
    const fw = h.fairway;
    const left: P[] = [], right: P[] = [];
    fw.forEach(({ p, w }, i) => {
      const a = fw[Math.max(0, i - 1)].p, q = fw[Math.min(fw.length - 1, i + 1)].p;
      const dx = q.x - a.x, dy = q.y - a.y, m = Math.hypot(dx, dy) || 1;
      left.push({ x: p.x - (dy / m) * w, y: p.y + (dx / m) * w });
      right.push({ x: p.x + (dy / m) * w, y: p.y - (dx / m) * w });
    });
    c.save();
    c.beginPath();
    [...left, ...right.reverse()].forEach((p, i) => (i ? c.lineTo(X(p.x), Y(p.y)) : c.moveTo(X(p.x), Y(p.y))));
    c.closePath();
    for (const end of [fw[0], fw[fw.length - 1]]) {
      c.moveTo(X(end.p.x) + S(end.w), Y(end.p.y));
      c.arc(X(end.p.x), Y(end.p.y), S(end.w), 0, Math.PI * 2);
    }
    c.fillStyle = look.fw[0];
    c.shadowColor = 'rgba(0,0,0,0.25)';
    c.shadowBlur = S(2);
    c.fill('nonzero');
    c.shadowBlur = 0;
    c.clip('nonzero');
    c.fillStyle = look.fw[1];
    for (let y = b.y0; y < b.y1; y += 16) c.fillRect(0, Y(y + 8), cv.width, S(8));
    c.restore();
  }

  // Tee box.
  c.fillStyle = look.fw[1];
  c.fillRect(X(h.tee.x - 5), Y(h.tee.y + 5), S(10), S(9));
  c.fillStyle = look.fw[0];
  c.fillRect(X(h.tee.x - 5), Y(h.tee.y + 0.5), S(10), S(2));

  // Water with a darker bank.
  for (const w of h.water) {
    ell(w, 1.2);
    c.fillStyle = '#2c4f2a';
    c.fill();
    ell(w);
    c.fillStyle = look.water;
    c.fill();
  }

  // Fringe and green, with a light diamond cut.
  ell(h.green, 2.5);
  c.fillStyle = look.fringe;
  c.fill();
  c.save();
  ell(h.green);
  c.fillStyle = look.green[0];
  c.fill();
  c.clip();
  c.fillStyle = look.green[1];
  c.translate(X(h.green.c.x), Y(h.green.c.y));
  c.rotate(Math.PI / 4);
  for (let i = -30; i < 30; i += 2) c.fillRect(S(i * 1.5), -S(40), S(1.5), S(80));
  c.restore();

  // Slope arrows painted on the green.
  if (slopeArrows) {
    const sm = Math.hypot(h.slope.x, h.slope.y);
    if (sm > 0.001) {
      const d = { x: h.slope.x / sm, y: h.slope.y / sm };
      const len = 1.4 + sm * 6;
      c.strokeStyle = 'rgba(255,255,255,0.45)';
      c.lineWidth = S(0.18);
      const g = h.green;
      for (let u = -g.rx; u <= g.rx; u += 3) {
        for (let v = -g.ry; v <= g.ry; v += 3) {
          if ((u * u) / (g.rx * g.rx) + (v * v) / (g.ry * g.ry) > 0.75) continue;
          const co = Math.cos(g.rot), si = Math.sin(g.rot);
          const p = { x: g.c.x + u * co - v * si, y: g.c.y + u * si + v * co };
          const a = { x: p.x - (d.x * len) / 2, y: p.y - (d.y * len) / 2 }, z = { x: p.x + (d.x * len) / 2, y: p.y + (d.y * len) / 2 };
          const n = { x: -d.y, y: d.x };
          c.beginPath();
          c.moveTo(X(a.x), Y(a.y));
          c.lineTo(X(z.x), Y(z.y));
          c.moveTo(X(z.x - d.x * 0.5 + n.x * 0.35), Y(z.y - d.y * 0.5 + n.y * 0.35));
          c.lineTo(X(z.x), Y(z.y));
          c.lineTo(X(z.x - d.x * 0.5 - n.x * 0.35), Y(z.y - d.y * 0.5 - n.y * 0.35));
          c.stroke();
        }
      }
    }
  }

  // Bunkers: a lip shadow, then raked sand.
  for (const bk of h.bunkers) {
    ell(bk, 0.7);
    c.fillStyle = 'rgba(40,30,10,0.35)';
    c.fill();
    ell(bk);
    c.fillStyle = look.sand;
    c.fill();
    c.save();
    ell(bk);
    c.clip();
    c.strokeStyle = 'rgba(160,130,70,0.25)';
    c.lineWidth = S(0.2);
    for (let i = -20; i < 20; i++) {
      c.beginPath();
      c.moveTo(X(bk.c.x - 20), Y(bk.c.y + i * 0.8));
      c.lineTo(X(bk.c.x + 20), Y(bk.c.y + i * 0.8));
      c.stroke();
    }
    c.restore();
  }

  // Soft tree shadows (the sun is behind-left).
  c.fillStyle = 'rgba(0,0,0,0.28)';
  for (const t of h.trees) {
    c.beginPath();
    c.ellipse(X(t.p.x + t.r * 0.7), Y(t.p.y - t.r * 0.5), S(t.r * 1.1), S(t.r * 0.8), 0.4, 0, Math.PI * 2);
    c.fill();
  }

  // Grain.
  const img = c.getImageData(0, 0, cv.width, cv.height);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rng() - 0.5) * 14;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  c.putImageData(img, 0, 0);
  return cv;
}

/** The green and fringe at high resolution, for the close-up putting view. */
function paintGreen(h: Hole, look: Look, rng: Rng, slopeArrows: boolean): { canvas: HTMLCanvasElement; size: number } {
  const g = h.green;
  const size = Math.max(g.rx, g.ry) * 2 + 10;
  const ppy = 32;
  const cv = document.createElement('canvas');
  cv.width = cv.height = Math.ceil(size * ppy);
  const c = cv.getContext('2d')!;
  const X = (x: number) => (x - (g.c.x - size / 2)) * ppy;
  const Y = (y: number) => (g.c.y + size / 2 - y) * ppy;
  const S = (d: number) => d * ppy;
  const ell = (grow: number) => {
    c.beginPath();
    c.ellipse(X(g.c.x), Y(g.c.y), S(g.rx + grow), S(g.ry + grow), -g.rot, 0, Math.PI * 2);
  };
  // Soft-edged fringe so it blends into the ground texture underneath.
  const grad = c.createRadialGradient(cv.width / 2, cv.height / 2, S(Math.min(g.rx, g.ry)), cv.width / 2, cv.height / 2, S(Math.max(g.rx, g.ry) + 4));
  grad.addColorStop(0, look.fringe);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ell(3.5);
  c.fillStyle = look.fringe;
  c.globalAlpha = 0.9;
  c.fill();
  c.globalAlpha = 1;
  c.save();
  ell(0);
  c.fillStyle = look.green[0];
  c.fill();
  c.clip();
  // Diamond cut.
  c.save();
  c.translate(X(g.c.x), Y(g.c.y));
  c.rotate(Math.PI / 4);
  c.fillStyle = look.green[1];
  for (let i = -40; i < 40; i += 2) c.fillRect(S(i * 1.4), -S(60), S(1.4), S(120));
  c.rotate(Math.PI / 2);
  c.globalAlpha = 0.35;
  for (let i = -40; i < 40; i += 2) c.fillRect(S(i * 1.4), -S(60), S(1.4), S(120));
  c.restore();
  // Fine grain.
  for (let i = 0; i < 30000; i++) {
    c.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)';
    c.fillRect(rng() * cv.width, rng() * cv.height, 2, 2);
  }
  if (slopeArrows) {
    const sm = Math.hypot(h.slope.x, h.slope.y);
    if (sm > 0.001) {
      const d = { x: h.slope.x / sm, y: h.slope.y / sm }, n = { x: -d.y, y: d.x };
      const len = 1.1 + sm * 5;
      c.strokeStyle = 'rgba(255,255,255,0.38)';
      c.lineWidth = S(0.07);
      c.lineCap = 'round';
      for (let u = -g.rx; u <= g.rx; u += 2.5) {
        for (let v = -g.ry; v <= g.ry; v += 2.5) {
          if ((u * u) / (g.rx * g.rx) + (v * v) / (g.ry * g.ry) > 0.8) continue;
          const co = Math.cos(g.rot), si = Math.sin(g.rot);
          const p = { x: g.c.x + u * co - v * si, y: g.c.y + u * si + v * co };
          const z = { x: p.x + (d.x * len) / 2, y: p.y + (d.y * len) / 2 };
          c.beginPath();
          c.moveTo(X(p.x - (d.x * len) / 2), Y(p.y - (d.y * len) / 2));
          c.lineTo(X(z.x), Y(z.y));
          c.moveTo(X(z.x - d.x * 0.4 + n.x * 0.28), Y(z.y - d.y * 0.4 + n.y * 0.28));
          c.lineTo(X(z.x), Y(z.y));
          c.lineTo(X(z.x - d.x * 0.4 - n.x * 0.28), Y(z.y - d.y * 0.4 - n.y * 0.28));
          c.stroke();
        }
      }
    }
  }
  c.restore();
  return { canvas: cv, size };
}

/** Roughens a shape with smooth noise (by vertex position, so shared corners move together) and
 * gives it smooth shading: organic, not boxy. */
function organic(geo: THREE.BufferGeometry, amount: number, freq: number): THREE.BufferGeometry {
  const g = mergeVertices(geo.deleteAttribute('normal').deleteAttribute('uv'));
  const pos = g.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = Math.sin(v.x * freq + 1.3) * Math.cos(v.z * freq * 1.13 + 0.7) * 0.5
      + Math.sin((v.x + v.y + v.z) * freq * 2.3) * 0.3 + Math.sin(v.y * freq * 3.1 + v.x * 1.7) * 0.2;
    const k = 1 + amount * n;
    pos.setXYZ(i, v.x * k, v.y < 0.001 ? v.y : v.y * k, v.z * k);
  }
  g.computeVertexNormals();
  return g;
}

/** A tiling patch of mottled grass for the ground beyond the hole. */
function grassTile(a: string, b: string): THREE.Texture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const c = cv.getContext('2d')!;
  c.fillStyle = a;
  c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    c.fillStyle = Math.random() < 0.5 ? b : 'rgba(0,0,0,0.12)';
    c.globalAlpha = 0.35;
    const x = Math.random() * 256, y = Math.random() * 256, r = 2 + Math.random() * 10;
    for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) {
      c.beginPath();
      c.arc(x + dx, y + dy, r, 0, Math.PI * 2);
      c.fill();
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(220, 220);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A rounded limb (or torso) from a to b. */
function limb(a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number, mat: THREE.Material, capsule = false): THREE.Mesh {
  const len = a.distanceTo(b);
  const geo = capsule ? new THREE.CapsuleGeometry((ra + rb) / 2, Math.max(0.01, len - ra - rb), 6, 12) : new THREE.CylinderGeometry(rb, ra, len, 10);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return mesh;
}

/** Hands, relative to the shoulders, and the clubhead's spot at address (the ball). */
const HANDS = new THREE.Vector3(0.26, -0.52, 0);
const HEAD_AT = new THREE.Vector3(0.58, -1.3, 0);
/** Where the ball sits in the frame: this far below the center of the view. */
const BALL_BELOW_CENTER = (9 * Math.PI) / 180;
/** Golfer stands this far from the ball. */
const BALL_OFFSET = 0.75;
/** Tilt of the swing plane: the shaft's lean at address. */
const SWING_TILT = Math.atan2(HEAD_AT.x - HANDS.x, -(HEAD_AT.y - HANDS.y));

/** The ball's radius as drawn at address (about twice life size, so it's easy to see and press). */
const ADDRESS_BALL_SCALE = 0.5;
const ADDRESS_BALL_R = 0.09 * ADDRESS_BALL_SCALE;

/** Where a clubhead meets the ball: the sweet spot (toward the toe, from the hosel) and the face. */
interface Address { sweet: number; face: number; top: number }

/** A club, built from the hands down to the head behind the ball. */
function buildClub(g: THREE.Group, kind: ClubKind, look: GearLook): Address {
  const m = (color: string, shiny = false) => (shiny ? new THREE.MeshPhongMaterial({ color, shininess: 90, specular: 0x666666 }) : new THREE.MeshLambertMaterial({ color }));
  const toHead = HEAD_AT.clone().sub(HANDS);
  const len = toHead.length();
  const holder = new THREE.Group();
  holder.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), toHead.clone().normalize());
  g.add(holder);
  const s = look.size ?? 1;
  // Grip, shaft, and a band of the accent color.
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.014, 0.26, 8), m('#1b1b1b'));
  grip.position.y = -0.1;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.006, len, 8), m(look.shaft, true));
  shaft.position.y = -len / 2;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.03, 8), m(look.accent));
  band.position.y = -0.24;
  holder.add(grip, shaft, band);
  // The head: undo the shaft's lean so it sits flat on the ground behind the ball, toe out (+x).
  const head = new THREE.Group();
  head.position.y = -len;
  head.quaternion.copy(holder.quaternion).invert();
  holder.add(head);
  const hm = m(look.head, true), am = m(look.accent);
  const put = (mesh: THREE.Mesh, x: number, y: number, z: number) => {
    mesh.position.set(x, y, z);
    head.add(mesh);
    return mesh;
  };
  switch (kind) {
    case 'driver':
    case 'wood':
    case 'hybrid': {
      const r = (kind === 'driver' ? 0.095 : kind === 'wood' ? 0.07 : 0.058) * s;
      const body = put(new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), hm), r * 0.7, r * 0.55, 0);
      body.scale.set(r * 1.15, r * (kind === 'driver' ? 0.62 : 0.55), r);
      const stripe = put(new THREE.Mesh(new THREE.BoxGeometry(r * 1.6, 0.006, r * 0.16), am), r * 0.7, r * 1.1, 0);
      stripe.rotation.y = 0;
      const face = put(new THREE.Mesh(new THREE.BoxGeometry(r * 1.5, r * 0.8, 0.006), m('#3a3f48', true)), r * 0.7, r * 0.5, -r * 0.98);
      face.rotation.x = 0.08;
      return { sweet: r * 0.7, face: r, top: r * (kind === 'driver' ? 1.17 : 1.1) };
    }
    case 'iron':
    case 'wedge': {
      const w = 0.09 * s, h = (kind === 'wedge' ? 0.06 : 0.048) * s;
      const blade = put(new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.02), hm), w * 0.55, h * 0.55, 0);
      blade.rotation.x = kind === 'wedge' ? -0.55 : -0.3;
      const back = put(new THREE.Mesh(new THREE.BoxGeometry(w * 0.6, h * 0.45, 0.012), am), w * 0.55, h * 0.45, 0.016);
      back.rotation.x = blade.rotation.x;
      put(new THREE.Mesh(new THREE.BoxGeometry(w, 0.012, 0.03 * s), hm), w * 0.55, 0.006, 0.004);
      return { sweet: w * 0.55, face: 0.022, top: h * 1.05 };
    }
    case 'putter': {
      if (look.mallet) {
        const mal = put(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 20, 1, false, 0, Math.PI), hm), 0.04, 0.015, 0.0);
        mal.rotation.y = Math.PI / 2;
        mal.scale.set(1.3, 1, 1);
        put(new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.032, 0.05), am), 0.04, 0.016, 0.03);
        put(new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.032, 0.05), am), 0.06, 0.016, 0.03);
      } else {
        put(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.024, 0.026), hm), 0.045, 0.012, 0);
        put(new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.026, 0.004), am), 0.045, 0.026, 0);
      }
      return { sweet: look.mallet ? 0.04 : 0.045, face: 0.016, top: 0.032 };
    }
  }
}

function skyMaterial(top: string, bottom: string) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { top: { value: new THREE.Color(top) }, bottom: { value: new THREE.Color(bottom) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float t = smoothstep(-0.02, 0.45, vP.y); gl_FragColor = vec4(mix(bottom, top, t), 1.0); }',
  });
}

function cloudTexture(): THREE.Texture {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 128;
  const c = cv.getContext('2d')!;
  for (let i = 0; i < 14; i++) {
    const x = 40 + Math.random() * 176, y = 50 + Math.random() * 40, r = 20 + Math.random() * 30;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 128);
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ── the scene ────────────────────────────────────────────────────────────────

export type CamMode = 'address' | 'flight' | 'green';

/** A soft round dot for particles. */
function dotTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.55, 'rgba(255,255,255,0.85)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

export class GolfScene {
  readonly renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(48, 1, 0.1, 5000);
  private holeGroup = new THREE.Group();
  private ball: THREE.Mesh;
  private ballShadow: THREE.Mesh;
  private trail: THREE.Line;
  private aimRing: THREE.Mesh;
  private aimLine: THREE.Line;
  private puttLine: THREE.Line;
  private flag = new THREE.Group();
  private flagCloth: THREE.Mesh;
  private golfer = new THREE.Group();
  private arms = new THREE.Group();
  private pivot = new THREE.Group();
  private club = new THREE.Group();
  /** Where the golfer stands, fixed while the ball is in the air. */
  private stance: { pos: THREE.Vector3; rotY: number } | null = null;
  private look: Look;
  private raf = 0;
  private clock = new THREE.Clock();
  private hole: Hole | null = null;
  private wind: P = { x: 0, y: 0 };

  // Camera state.
  private camPos = new THREE.Vector3(0, 5, 10);
  private camLook = new THREE.Vector3();
  private wantPos = new THREE.Vector3();
  private wantLook = new THREE.Vector3();
  private snapNext = true;

  // Swing animation: target arm angle, and a strike in progress.
  private pull = 0;
  private strikeT = -1;

  private ballPos: P = { x: 0, y: 0 };
  private ballH = 0;
  private aim: P | null = null;
  private mode: CamMode = 'address';
  private travel = new THREE.Vector3(0, 0, -1);

  private host: HTMLElement;

  // Particles (splashes, sand, leaves, turf) and expanding rings on the water.
  private parts: { o: THREE.Sprite | THREE.Mesh; v: THREE.Vector3; life: number; max: number; grav: number; grow: number; fade: number }[] = [];
  private dot = dotTexture();
  /** Pin rattle after the ball drops (decays to 0). */
  private rattle = 0;
  /** The current club's sweet spot and face, to set up with the ball just in front of it. */
  private addr: Address = { sweet: 0, face: 0, top: 0 };

  constructor(host: HTMLElement, style: CourseStyle, colors: { shirt: string; pants: string; cap: string; ball: string }) {
    this.host = host;
    this.look = LOOKS[style];
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(this.renderer.domElement);

    const L = this.look;
    this.scene.fog = new THREE.Fog(L.fog, 260, 1500);
    this.scene.add(new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 16), skyMaterial(L.sky[0], L.sky[1])));
    this.scene.add(new THREE.HemisphereLight(L.sky[1], L.rough[0], 1.1));
    const sun = new THREE.DirectionalLight('#fff6e0', L.sun);
    sun.position.set(-300, 500, 300);
    this.scene.add(sun);

    // Clouds.
    const ct = cloudTexture();
    for (let i = 0; i < 14; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ct, transparent: true, opacity: 0.85, fog: false, depthWrite: false }));
      const a = Math.random() * Math.PI * 2, d = 1200 + Math.random() * 900;
      s.position.set(Math.cos(a) * d, 260 + Math.random() * 380, Math.sin(a) * d - 300);
      s.scale.set(500 + Math.random() * 400, 180 + Math.random() * 120, 1);
      this.scene.add(s);
    }

    this.scene.add(this.holeGroup);

    // Ball (drawn larger than life so you can follow it), its shadow, and the trail.
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), new THREE.MeshLambertMaterial({ color: colors.ball, emissive: colors.ball, emissiveIntensity: 0.25 }));
    this.ballShadow = new THREE.Mesh(new THREE.CircleGeometry(0.1, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }));
    this.trail = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 }));
    this.trail.frustumCulled = false;
    this.scene.add(this.ball, this.ballShadow, this.trail);

    // Aim marker and line, putt preview.
    this.aimRing = new THREE.Mesh(new THREE.RingGeometry(0.75, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.9, depthTest: false }));
    this.aimRing.renderOrder = 5;
    this.aimLine = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineDashedMaterial({ color: 0xffd23f, dashSize: 1.5, gapSize: 1, transparent: true, opacity: 0.8, depthTest: false }));
    this.aimLine.renderOrder = 5;
    this.aimLine.frustumCulled = false;
    this.puttLine = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineDashedMaterial({ color: 0xffffff, dashSize: 0.25, gapSize: 0.18, depthTest: false }));
    this.puttLine.renderOrder = 6;
    this.puttLine.frustumCulled = false;
    this.scene.add(this.aimRing, this.aimLine, this.puttLine);

    // Flag.
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.6, 8), new THREE.MeshLambertMaterial({ color: 0xf4f4f4 }));
    pole.position.y = 1.3;
    this.flagCloth = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.55, 8, 1).translate(0.45, 0, 0), new THREE.MeshLambertMaterial({ color: 0xe53935, side: THREE.DoubleSide }));
    this.flagCloth.position.y = 2.3;
    // The cup sits above the green overlay so it's always visible, with a white liner rim.
    const cup = new THREE.Mesh(new THREE.CircleGeometry(0.15, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x0a0a0a, polygonOffset: true, polygonOffsetFactor: -6 }));
    cup.position.y = 0.05;
    cup.renderOrder = 3;
    const rim = new THREE.Mesh(new THREE.RingGeometry(0.15, 0.175, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xf4f4f4, polygonOffset: true, polygonOffsetFactor: -6 }));
    rim.position.y = 0.05;
    rim.renderOrder = 3;
    this.flag.add(pole, this.flagCloth, cup, rim);
    this.scene.add(this.flag);

    this.buildGolfer(colors);
    this.scene.add(this.golfer);

    this.resize();
    this.loop();
  }

  private buildGolfer(c: { shirt: string; pants: string; cap: string }) {
    // Built facing +x (toward the ball), target toward -z, feet at y = 0.
    const m = (color: string) => new THREE.MeshLambertMaterial({ color });
    const skin = m('#d9a066'), pants = m(c.pants), shirt = m(c.shirt), capM = m(c.cap), shoe = m('#f2f2f2'), glove = m('#fafafa');
    const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    const add = (parent: THREE.Object3D, ...o: THREE.Object3D[]) => o.forEach((x) => parent.add(x));

    // Legs: athletic stance, knees flexed, hips back.
    for (const z of [-0.15, 0.15]) {
      const hip = v(-0.08, 0.9, z * 0.75), knee = v(0.06, 0.5, z), ankle = v(-0.02, 0.08, z * 1.2);
      add(this.golfer, limb(hip, knee, 0.085, 0.075, pants), limb(knee, ankle, 0.07, 0.055, pants));
      const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.16, 4, 8).rotateZ(Math.PI / 2), shoe);
      foot.position.set(0.04, 0.05, z * 1.2);
      add(this.golfer, foot);
    }
    const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), pants);
    pelvis.scale.set(0.9, 0.75, 1.25);
    pelvis.position.set(-0.07, 0.92, 0);
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.04, 14), m('#222222'));
    belt.scale.set(0.95, 1, 1.25);
    belt.position.set(-0.06, 1.0, 0);
    // Torso tilted over the ball, broad through the shoulders.
    // Torso: tapers from the waist up to a chest that meets the shoulder line (the shoulders
    // themselves turn with the arms, below).
    const torso = limb(v(-0.04, 0.96, 0), v(0.14, 1.3, 0), 0.115, 0.125, shirt, true);
    torso.scale.set(1, 1, 1.45);
    // Chest: a flatter block over the top so the upper body is broad, not barrel-shaped.
    const chest = limb(v(0.04, 1.12, 0), v(0.15, 1.31, 0), 0.11, 0.12, shirt, true);
    chest.scale.set(0.9, 1, 1.6);
    this.golfer.add(chest);
    const neck = limb(v(0.17, 1.38, 0), v(0.24, 1.46, 0), 0.05, 0.05, skin);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), skin);
    head.position.set(0.29, 1.53, 0);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.118, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), capM);
    cap.position.set(0.28, 1.56, 0);
    cap.rotation.z = -0.5;
    const bill = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.015, 16, 1, false, -Math.PI / 2, Math.PI), capM);
    bill.position.set(0.37, 1.53, 0);
    bill.rotation.z = -0.35;
    add(this.golfer, pelvis, belt, torso, neck, head, cap, bill);

    // Arms and club swing together in a plane tilted to match the shaft at address:
    // pivot (tilted axis) → swing (turns about it) → untilt → arms and club in body coordinates.
    const S = v(0.17, 1.34, 0);
    this.pivot.position.copy(S);
    this.pivot.rotation.z = SWING_TILT;
    const untilt = new THREE.Group();
    untilt.rotation.z = -SWING_TILT;
    this.pivot.add(this.arms);
    this.arms.add(untilt);
    const hands = HANDS.clone();
    // Shoulders: a squared-off yoke across the top with a rounded cap at each end, so the arms
    // hang from the outside of the body rather than out of the chest.
    const yoke = limb(v(-0.02, 0.0, -0.17), v(-0.02, 0.0, 0.17), 0.075, 0.075, shirt);
    yoke.scale.x = 1.15;
    add(untilt, yoke);
    for (const z of [-0.19, 0.19]) {
      const sh = v(0.0, -0.02, z), elbow = v(0.12, -0.27, z * 0.42);
      const delt = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 10), shirt);
      delt.position.copy(sh);
      add(untilt, delt, limb(sh, elbow, 0.058, 0.046, shirt), limb(elbow, hands, 0.042, 0.036, skin));
    }
    const grip = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), glove);
    grip.position.copy(hands);
    this.club.position.copy(hands);
    add(untilt, grip, this.club);
    add(this.golfer, this.pivot);
  }

  /** Show the club in hand: its shape for the club type, its finish for the set. */
  setClub(kind: ClubKind, look: GearLook) {
    this.club.clear();
    this.addr = buildClub(this.club, kind, look);
  }

  resize() {
    const w = this.host.clientWidth || 1, h = this.host.clientHeight || 1;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.clearHole();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private clearHole() {
    this.holeGroup.traverse((o) => {
      if (o instanceof THREE.Mesh || o instanceof THREE.InstancedMesh) {
        o.geometry.dispose();
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((mt) => {
          (mt as THREE.MeshLambertMaterial).map?.dispose();
          mt.dispose();
        });
      }
    });
    this.holeGroup.clear();
  }

  setHole(h: Hole, style: CourseStyle, slopeArrows = true) {
    this.clearHole();
    this.hole = h;
    this.wind = h.wind;
    this.look = LOOKS[style];
    const L = this.look;
    const rng = makeRng(h.n * 7919 + Math.round(h.pin.y));
    const b = holeBounds(h);

    // Painted ground over the hole, on a much larger plain of rough.
    const tex = new THREE.CanvasTexture(paintGround(h, L, b, rng, false));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(b.x1 - b.x0, b.y1 - b.y0).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: tex }));
    ground.position.set((b.x0 + b.x1) / 2, 0, -(b.y0 + b.y1) / 2);
    // Well below the painted ground, and pushed back in depth, so the two never fight.
    const plain = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: grassTile(L.deep, L.rough[1]), polygonOffset: true, polygonOffsetFactor: 4, polygonOffsetUnits: 4 }));
    plain.position.set(0, -0.6, -h.pin.y / 2);
    plain.renderOrder = -1;
    this.holeGroup.add(plain, ground);

    const gp = paintGreen(h, L, rng, slopeArrows);
    const gtex = new THREE.CanvasTexture(gp.canvas);
    gtex.colorSpace = THREE.SRGBColorSpace;
    gtex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    const greenMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(gp.size, gp.size).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial({ map: gtex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
    );
    greenMesh.position.copy(W(h.green.c, 0.03));
    this.holeGroup.add(greenMesh);

    // Water sheen.
    for (const w of h.water) {
      const m = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), new THREE.MeshPhongMaterial({ color: L.water, shininess: 120, specular: 0x99bbdd, transparent: true, opacity: 0.75, polygonOffset: true, polygonOffsetFactor: -2 }));
      m.scale.set(w.rx, 1, w.ry);
      m.rotation.y = w.rot;
      m.position.copy(W(w.c, 0.04));
      this.holeGroup.add(m);
    }

    // Tee markers.
    for (const dx of [-3, 3]) {
      const t = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), new THREE.MeshLambertMaterial({ color: '#2a62c9' }));
      t.position.copy(W({ x: h.tee.x + dx, y: h.tee.y + 1 }, 0.15));
      this.holeGroup.add(t);
    }

    this.flag.position.copy(W(h.pin));
    this.buildScenery(h, style, rng);
    this.snapNext = true;
  }

  private buildScenery(h: Hole, style: CourseStyle, rng: Rng) {
    const L = this.look;
    const trees: { p: P; r: number; kind: 'round' | 'pine' }[] = h.trees.map((t) => ({ p: t.p, r: t.r, kind: rng() < 0.3 ? 'pine' : 'round' }));
    const tufts: P[] = [];
    const dunes: { p: P; r: number }[] = [];
    const cacti: P[] = [];

    // Woods and dunes beyond the out-of-bounds lines, all along the hole and around the green.
    const side = (i: number, d: number): P => {
      const p = h.path[i], a = h.path[Math.max(0, i - 1)], q = h.path[Math.min(h.path.length - 1, i + 1)];
      const dx = q.x - a.x, dy = q.y - a.y, m = Math.hypot(dx, dy) || 1;
      return { x: p.x + (dy / m) * d, y: p.y - (dx / m) * d };
    };
    for (let i = 0; i < h.path.length; i++) {
      for (const sgn of [-1, 1]) {
        for (let k = 0; k < 9; k++) {
          const d = sgn * (h.obWidth + 6 + rng() * 120);
          const p = side(i, d);
          p.y += (rng() - 0.5) * 24;
          if (style === 'links') {
            if (rng() < 0.35) dunes.push({ p, r: 10 + rng() * 22 });
            else tufts.push(p);
          } else if (style === 'desert') {
            if (rng() < 0.25) cacti.push(p);
            else if (rng() < 0.3) trees.push({ p, r: 2.5 + rng() * 2, kind: 'round' });
          } else {
            trees.push({ p, r: 4 + rng() * 4, kind: rng() < 0.35 ? 'pine' : 'round' });
          }
        }
      }
    }
    // Behind the green and behind the tee.
    for (let k = 0; k < 70; k++) {
      const behindGreen = k % 2 === 0;
      const base = behindGreen ? h.pin : h.tee;
      const p = { x: base.x + (rng() - 0.5) * 220, y: base.y + (behindGreen ? 55 + rng() * 90 : -45 - rng() * 70) };
      if (style === 'links') dunes.push({ p, r: 12 + rng() * 20 });
      else if (style === 'desert') cacti.push(p);
      else trees.push({ p, r: 4 + rng() * 4, kind: rng() < 0.35 ? 'pine' : 'round' });
    }
    // Rough tufts on the links and in the desert.
    if (style === 'links' || style === 'desert') {
      for (let k = 0; k < 500; k++) {
        const i = Math.floor(rng() * h.path.length);
        const p = side(i, (rng() < 0.5 ? -1 : 1) * (24 + rng() * (h.obWidth - 20)));
        tufts.push(p);
      }
    }

    const dummy = new THREE.Object3D();
    const inst = (geo: THREE.BufferGeometry, mat: THREE.Material, list: { pos: THREE.Vector3; scale: THREE.Vector3; rotY?: number; color?: THREE.Color }[]) => {
      if (!list.length) return;
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((it, i) => {
        dummy.position.copy(it.pos);
        dummy.scale.copy(it.scale);
        dummy.rotation.set(0, it.rotY ?? 0, 0);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
        if (it.color) im.setColorAt(i, it.color);
      });
      this.holeGroup.add(im);
    };
    const canopyColors = L.canopy.map((c) => new THREE.Color(c));
    const tint = () => canopyColors[Math.floor(rng() * canopyColors.length)].clone().multiplyScalar(0.85 + rng() * 0.3);

    // Bushes along the edges of the rough, and a distant tree line on the horizon.
    const bushes: { p: P; r: number }[] = [];
    const far: { p: P; r: number }[] = [];
    if (style === 'parkland' || style === 'lakes') {
      for (let i = 0; i < h.path.length; i++) {
        for (const sgn of [-1, 1]) {
          for (let k = 0; k < 3; k++) {
            const p = side(i, sgn * (h.obWidth - 8 + rng() * 16));
            p.y += (rng() - 0.5) * 20;
            bushes.push({ p, r: 1 + rng() * 1.6 });
          }
        }
      }
      const cx0 = h.pin.x / 2, cy0 = h.pin.y / 2;
      for (let k = 0; k < 420; k++) {
        const a = rng() * Math.PI * 2, d = 330 + rng() * 380;
        far.push({ p: { x: cx0 + Math.cos(a) * d * 0.8, y: cy0 + Math.sin(a) * d }, r: 6 + rng() * 6 });
      }
    }

    const round = trees.filter((t) => t.kind === 'round').concat(far.map((f) => ({ ...f, kind: 'round' as const })));
    const pine = trees.filter((t) => t.kind === 'pine');
    const all = [...trees, ...far.map((f) => ({ ...f, kind: 'round' as const }))];
    const trunkMat = new THREE.MeshLambertMaterial({ color: L.trunk });
    const leafMat = new THREE.MeshLambertMaterial();
    inst(new THREE.CylinderGeometry(0.22, 0.38, 1, 8).translate(0, 0.5, 0), trunkMat, all.map((t) => ({ pos: W(t.p), scale: new THREE.Vector3(t.r * 0.25, t.r * (t.kind === 'pine' ? 0.9 : 1.35), t.r * 0.25) })));
    // Leafy canopies: three lumpy blobs each, so no two look quite alike.
    const blob = organic(new THREE.IcosahedronGeometry(1, 3), 0.22, 2.4);
    inst(blob, leafMat, round.flatMap((t) => [
      { pos: W(t.p, t.r * 1.85), scale: new THREE.Vector3(t.r, t.r * 0.8, t.r), rotY: rng() * 6, color: tint() },
      { pos: W({ x: t.p.x + t.r * 0.45, y: t.p.y - t.r * 0.2 }, t.r * 2.35), scale: new THREE.Vector3(t.r * 0.7, t.r * 0.62, t.r * 0.7), rotY: rng() * 6, color: tint() },
      { pos: W({ x: t.p.x - t.r * 0.4, y: t.p.y + t.r * 0.3 }, t.r * 2.2), scale: new THREE.Vector3(t.r * 0.66, t.r * 0.58, t.r * 0.66), rotY: rng() * 6, color: tint() },
    ]));
    const tier = organic(new THREE.ConeGeometry(1, 1, 12, 2).translate(0, 0.5, 0), 0.12, 3);
    inst(tier, leafMat, pine.flatMap((t) => [0, 1, 2].map((k) => ({
      pos: W(t.p, t.r * (0.55 + k * 0.75)), scale: new THREE.Vector3(t.r * (0.95 - k * 0.22), t.r * (1.4 - k * 0.15), t.r * (0.95 - k * 0.22)), rotY: rng() * 6,
      color: tint().multiplyScalar(0.78 + k * 0.06),
    }))));
    if (bushes.length) {
      inst(organic(new THREE.IcosahedronGeometry(1, 2), 0.3, 3), leafMat, bushes.map((b) => ({
        pos: W(b.p, b.r * 0.5), scale: new THREE.Vector3(b.r * 1.3, b.r, b.r * 1.3), rotY: rng() * 6, color: tint().multiplyScalar(1.1),
      })));
    }
    if (dunes.length) {
      inst(organic(new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0.18, 2), new THREE.MeshLambertMaterial({ color: '#b9b27a' }), dunes.map((d) => ({
        pos: W(d.p, -0.5), scale: new THREE.Vector3(d.r, d.r * (0.25 + rng() * 0.2), d.r * (0.6 + rng() * 0.6)), rotY: rng() * 6,
        color: new THREE.Color('#ffffff').multiplyScalar(0.85 + rng() * 0.2),
      })));
    }
    if (tufts.length) {
      inst(organic(new THREE.ConeGeometry(0.5, 1, 7).translate(0, 0.5, 0), 0.25, 5), new THREE.MeshLambertMaterial({ color: style === 'desert' ? '#8f8a4a' : '#b5a764' }), tufts.map((p) => ({
        pos: W(p), scale: new THREE.Vector3(1 + rng(), 0.8 + rng() * 1.2, 1 + rng()), rotY: rng() * 6,
        color: new THREE.Color('#ffffff').multiplyScalar(0.8 + rng() * 0.35),
      })));
    }
    if (cacti.length) {
      const cm = new THREE.MeshLambertMaterial({ color: '#4f7a3a' });
      const scale = cacti.map(() => 3 + rng() * 4);
      const trunkG = new THREE.CapsuleGeometry(0.35, 1, 4, 10).translate(0, 0.5, 0);
      inst(trunkG, cm, cacti.map((p, i) => ({ pos: W(p), scale: new THREE.Vector3(scale[i] * 0.3, scale[i] * 0.8, scale[i] * 0.3) })));
      inst(new THREE.CapsuleGeometry(0.3, 0.6, 4, 8).translate(0, 0.3, 0), cm, cacti.map((p, i) => ({ pos: W({ x: p.x + scale[i] * 0.22, y: p.y }, scale[i] * 0.45), scale: new THREE.Vector3(scale[i] * 0.22, scale[i] * 0.45, scale[i] * 0.22) })));
    }

    // Two rings of hills on the horizon (red rock mesas in the desert), lumpy rather than domes.
    const hillMat = new THREE.MeshLambertMaterial({ color: L.hills });
    const hills: { pos: THREE.Vector3; scale: THREE.Vector3; rotY: number; color: THREE.Color }[] = [];
    const cx = h.pin.x / 2, cy = h.pin.y / 2;
    for (let k = 0; k < 40; k++) {
      const ring = k % 2;
      const a = (k / 40) * Math.PI * 2 + rng() * 0.25;
      const d = (ring ? 1250 : 850) + rng() * 300;
      const r = (ring ? 260 : 160) + rng() * 220;
      hills.push({
        pos: W({ x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d }, -12),
        scale: new THREE.Vector3(r, (style === 'desert' ? 0.55 : ring ? 0.38 : 0.26) * r * (0.6 + rng() * 0.8), r * (0.7 + rng() * 0.5)), rotY: rng() * 6,
        color: new THREE.Color('#ffffff').multiplyScalar(ring ? 1.05 : 0.85 + rng() * 0.15),
      });
    }
    inst(style === 'desert' ? organic(new THREE.CylinderGeometry(0.72, 1, 1, 18, 4).translate(0, 0.5, 0), 0.08, 4) : organic(new THREE.SphereGeometry(1, 36, 14, 0, Math.PI * 2, 0, Math.PI / 2), 0.2, 3), hillMat, hills);
  }

  /** Where the ball is (h = height in yards while flying). */
  setBall(p: P, h = 0, trail?: { x: number; y: number; h: number }[]) {
    if (h > 0.05 || trail) {
      const d = new THREE.Vector3(p.x - this.ballPos.x, 0, -(p.y - this.ballPos.y));
      if (d.lengthSq() > 1e-4) this.travel.copy(d.normalize());
    }
    this.ballPos = p;
    this.ballH = h;
    this.ball.position.copy(W(p, h + 0.09));
    this.ballShadow.position.copy(W(p, 0.02));
    this.ballShadow.visible = h > 0.03;
    (this.ballShadow.material as THREE.MeshBasicMaterial).opacity = Math.max(0.12, 0.4 - h * 0.008);
    if (trail && trail.length > 1) {
      this.trail.geometry.setFromPoints(trail.map((t) => W(t, t.h + 0.09)));
      this.trail.visible = true;
    } else this.trail.visible = false;
  }

  setAim(aim: P | null) {
    this.aim = aim;
    this.aimRing.visible = this.aimLine.visible = !!aim;
    if (!aim) return;
    const d = Math.hypot(aim.x - this.ballPos.x, aim.y - this.ballPos.y);
    const k = Math.max(0.25, Math.min(6, d / 45));
    this.aimRing.scale.set(k, 1, k);
    this.aimRing.position.copy(W(aim, 0.05));
    this.aimLine.geometry.setFromPoints([W(this.ballPos, 0.06), W(aim, 0.06)]);
    this.aimLine.computeLineDistances();
    (this.aimLine.material as THREE.LineDashedMaterial).dashSize = Math.max(0.3, d / 60);
    (this.aimLine.material as THREE.LineDashedMaterial).gapSize = Math.max(0.2, d / 90);
  }

  setPuttLine(pts: P[] | null) {
    this.puttLine.visible = !!pts && pts.length > 1;
    if (!pts || pts.length < 2) return;
    this.puttLine.geometry.setFromPoints(pts.map((p) => W(p, 0.04)));
    this.puttLine.computeLineDistances();
  }

  setMode(m: CamMode) {
    this.mode = m;
  }

  /** Jump the camera instead of gliding (new hole). */
  snap() {
    this.snapNext = true;
  }

  showGolfer(v: boolean) {
    this.golfer.visible = v;
  }

  setPull(p: number) {
    this.pull = p;
  }

  strike() {
    this.strikeT = 0;
  }

  /** Something happened to the ball: water, sand, the trees, the cup, a bounce. */
  burst(kind: ShotEventKind, at: P, h = 0) {
    // Particles are scaled with distance, like the ball, so they read from the chase camera.
    const k = Math.max(0.5, Math.min(3, this.camera.position.distanceTo(W(at, h)) / 10));
    const L = this.look;
    const spray = (n: number, color: string, speed: number, up: number, size: number, life: number, grav = 9) => {
      for (let i = 0; i < n; i++) {
        const m = new THREE.SpriteMaterial({ map: this.dot, color, transparent: true, depthWrite: false });
        const o = new THREE.Sprite(m);
        o.position.copy(W(at, h + 0.05));
        o.scale.setScalar(size * k * (0.6 + Math.random() * 0.8));
        const a = Math.random() * Math.PI * 2, r = Math.random();
        const v = new THREE.Vector3(Math.cos(a) * r * speed, up * (0.6 + Math.random() * 0.6), Math.sin(a) * r * speed).multiplyScalar(k);
        this.scene.add(o);
        this.parts.push({ o, v, life: 0, max: life * (0.7 + Math.random() * 0.5), grav: grav * k, grow: 0.4, fade: 1 });
      }
    };
    if (kind === 'splash') {
      spray(26, '#e8f6ff', 1.6, 5, 0.22, 0.9);
      spray(10, L.water, 1, 3.5, 0.3, 0.7);
      for (let j = 0; j < 2; j++) {
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, depthWrite: false }));
        ring.position.copy(W(at, 0.08));
        ring.scale.setScalar(0.3 * k);
        this.scene.add(ring);
        this.parts.push({ o: ring, v: new THREE.Vector3(), life: -j * 0.25, max: 1.3, grav: 0, grow: 2.2 * k, fade: 1 });
      }
    } else if (kind === 'sand') {
      spray(30, L.sand, 2.2, 3.2, 0.2, 0.8);
      spray(8, '#ffffff', 1.2, 2, 0.3, 1, 3);
    } else if (kind === 'tree') {
      for (let i = 0; i < 14; i++) spray(1, L.canopy[i % L.canopy.length], 1.2, 0.5, 0.25, 2.2, 1.2);
    } else if (kind === 'bounce') {
      const s = this.hole ? surfaceAt(this.hole, at) : 'fairway';
      if (s !== 'green') spray(s === 'rough' ? 8 : 5, s === 'rough' ? L.rough[1] : L.fw[1], 0.8, 1.6, 0.12, 0.5);
    } else if (kind === 'cup') {
      this.rattle = 1;
    }
  }

  private updateParticles(dt: number) {
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.life += dt;
      if (p.life < 0) {
        p.o.visible = false;
        continue;
      }
      p.o.visible = true;
      const k = p.life / p.max;
      const mat = p.o.material as THREE.SpriteMaterial | THREE.MeshBasicMaterial;
      if (k >= 1) {
        this.scene.remove(p.o);
        mat.dispose();
        if (p.o instanceof THREE.Mesh) p.o.geometry.dispose();
        this.parts.splice(i, 1);
        continue;
      }
      p.v.y -= p.grav * dt;
      p.o.position.addScaledVector(p.v, dt);
      if (p.o.position.y < 0.02 && p.grav > 0) {
        p.o.position.y = 0.02;
        p.v.set(0, 0, 0);
      }
      if (p.o instanceof THREE.Mesh) p.o.scale.addScalar(p.grow * dt);
      else p.o.scale.multiplyScalar(1 + p.grow * dt);
      mat.opacity = (1 - k) * (p.o instanceof THREE.Mesh ? 0.8 : 1);
    }
  }

  /** The ball's position in canvas pixels. */
  ballScreen(): { x: number; y: number } {
    const v = this.ball.position.clone().project(this.camera);
    const el = this.renderer.domElement;
    return { x: ((v.x + 1) / 2) * el.clientWidth, y: ((1 - v.y) / 2) * el.clientHeight };
  }

  /** Ground point under a screen position (for tap-to-aim). */
  pick(clientX: number, clientY: number): P | null {
    const r = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const hit = new THREE.Vector3();
    if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit)) return null;
    const p = { x: hit.x, y: -hit.z };
    return Math.hypot(p.x - this.ballPos.x, p.y - this.ballPos.y) < 450 ? p : null;
  }

  private updateCamera(dt: number) {
    const ball = W(this.ballPos, this.ballH);
    if (this.mode === 'flight') {
      const back = this.travel.clone().multiplyScalar(-10 - this.ballH * 0.3);
      this.wantPos.copy(ball).add(back).add(new THREE.Vector3(0, 3.5 + this.ballH * 0.45, 0));
      this.wantLook.copy(ball).add(this.travel.clone().multiplyScalar(18));
      this.wantLook.y = Math.max(0, this.ballH * 0.6);
    } else {
      const target = this.aim ?? this.hole?.pin ?? this.ballPos;
      const dir = new THREE.Vector3(target.x - this.ballPos.x, 0, -(target.y - this.ballPos.y));
      const d = dir.length();
      dir.normalize();
      if (this.mode === 'green') {
        const back = 2.2 + Math.min(d, 20) * 0.18, up = 1.2 + Math.min(d, 20) * 0.09;
        const pitch = Math.max(0.05, Math.atan2(up, back) - BALL_BELOW_CENTER);
        this.wantPos.copy(ball).addScaledVector(dir, -back).add(new THREE.Vector3(0, up, 0));
        this.wantLook.copy(ball).addScaledVector(dir, up / Math.tan(pitch) - back);
      } else {
        // Higher and further back for long shots. Tilt so the ball sits a little below center (room
        // to drag the swing back below it) and the hole runs up the screen toward the horizon.
        const reach = Math.min(Math.max(d, 40), 260);
        const back = 8 + reach * 0.01, up = 3 + reach * 0.008;
        const ballAng = Math.atan2(up, back);
        const pitch = Math.max((1.5 * Math.PI) / 180, ballAng - BALL_BELOW_CENTER);
        this.wantPos.copy(ball).addScaledVector(dir, -back).add(new THREE.Vector3(0, up, 0));
        this.wantLook.copy(ball).addScaledVector(dir, up / Math.tan(pitch) - back);
      }
      this.wantLook.y = 0;
    }
    if (this.snapNext) {
      this.camPos.copy(this.wantPos);
      this.camLook.copy(this.wantLook);
      this.snapNext = false;
    } else {
      const k = 1 - Math.exp(-dt * (this.mode === 'flight' ? 3.2 : 2.6));
      this.camPos.lerp(this.wantPos, k);
      this.camLook.lerp(this.wantLook, k);
    }
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    // The ball is drawn larger than life at a distance so you can follow it, true-ish size up close.
    let k = Math.max(0.3, Math.min(3, this.camera.position.distanceTo(this.ball.position) / 10));
    // Going into the cup (or the water): no bigger than the hole, so it drops out of sight.
    if (this.ballH < 0) k = Math.min(k, 1.1);
    // At address it sits in front of the club at a sensible size, so the head doesn't swallow it.
    else if (this.mode !== 'flight') k = Math.min(k, ADDRESS_BALL_SCALE);
    this.ball.scale.setScalar(k);
    this.ball.position.y = this.ballH + 0.09 * k;
    this.ballShadow.scale.setScalar(k);
  }

  private animateGolfer(dt: number) {
    if (!this.golfer.visible) return;
    if (this.mode !== 'flight' && this.strikeT < 0) {
      const target = this.aim ?? this.hole?.pin ?? this.ballPos;
      const dir = new THREE.Vector3(target.x - this.ballPos.x, 0, -(target.y - this.ballPos.y)).normalize();
      // Stand left of the ball (right-handed), facing it: the target is to the golfer's left.
      const right = new THREE.Vector3(-dir.z, 0, dir.x);
      // Set up so the ball sits just in front of the clubface's sweet spot, not on the hosel.
      // Far enough back that the camera, looking down over the clubhead, still sees the ball.
      const gap = Math.max(ADDRESS_BALL_R + 0.01, (this.addr.top - ADDRESS_BALL_R * 0.6) / 0.36);
      const pos = W(this.ballPos).addScaledVector(right, -(BALL_OFFSET + this.addr.sweet)).addScaledVector(dir, -(this.addr.face + gap));
      this.stance = { pos, rotY: Math.atan2(-dir.z, dir.x) - Math.PI / 2 };
    }
    if (this.stance) {
      this.golfer.position.copy(this.stance.pos);
      this.golfer.rotation.y = this.stance.rotY;
    }
    let ang: number;
    if (this.strikeT >= 0) {
      this.strikeT += dt;
      const t = this.strikeT / 0.35;
      ang = t < 0.4 ? -this.pull * 2.6 * (1 - t / 0.4) : 2.2 * Math.min(1, (t - 0.4) / 0.6);
      if (this.strikeT > 1.2) {
        this.strikeT = -1;
        this.pull = 0;
      }
    } else {
      ang = -this.pull * 2.6;
    }
    this.arms.rotation.x = ang;
  }

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, this.clock.getDelta());
    const t = this.clock.elapsedTime;
    // The flag flies with the wind.
    const wm = Math.hypot(this.wind.x, this.wind.y);
    this.flagCloth.rotation.y = wm ? Math.atan2(this.wind.y, this.wind.x) + Math.sin(t * 3) * 0.08 : Math.sin(t * 0.8) * 0.4;
    const pos = (this.flagCloth.geometry as THREE.BufferGeometry).attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      pos.setZ(i, Math.sin(t * (4 + wm * 0.3) + x * 6) * 0.06 * x);
    }
    pos.needsUpdate = true;
    this.animateGolfer(dt);
    this.updateParticles(dt);
    this.rattle = Math.max(0, this.rattle - dt * 1.6);
    this.flag.rotation.z = Math.sin(t * 38) * 0.05 * this.rattle * this.rattle;
    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);
  };
}
