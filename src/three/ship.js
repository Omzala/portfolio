import * as THREE from 'three';
import { BRASS, INK, LEAF, MADDER, MIST, NIGHT, PERI, Part, ROSE, SALT, outline, solids } from './world/miniatures/kit.js';

// The Trash Panda, Bandit's mothership, as painted solids from the same kit as the project miniatures. The nose
// points along +x. The bridge is Bandit's own helmet, which mothership.js puts on the front.
// It runs in the browser and in Node (scripts/bake-shading.mjs), and must give the same vertices in both.
const PI = Math.PI, { sin, cos } = Math;
const range = n => Array.from({ length: n }, (_, i) => i);

// Where the helmet sits, how much larger than Bandit's own it is, and the height of its middle in Bandit's units.
export const BRIDGE = { x: 1.66, y: 0.16, size: 1.55, middle: 0.64 };
export const RING_X = -0.98;
export const HANGAR = { x: 0.86, y: -1.4 };
export const TAIL = { x: -2.98, y: 0.72, length: 2.7, joints: 11 };
export const ENGINES = [[-3.54, 0.12, 0, 1], [-3.46, -0.36, -0.42, 0.62], [-3.46, -0.36, 0.42, 0.62], [-3.6, 0.14, -2.2, 0.66], [-3.6, 0.14, 2.2, 0.66]];
// Where the name goes on the hull: its middle, its length, and how far up the side it sits.
export const NAME = { x: 0.02, long: 1.22, up: 0.52, radius: 1.075 };

// Rounds the corners of an outline of [along, radius] points, and splits its long runs so shading can land on them.
function soft(points, r, step = 0.15) {
  const out = [];
  const put = (x, y) => {
    const last = out.at(-1);
    if (last) {
      const cuts = Math.ceil(Math.abs(x - last[0]) / step);
      if (Math.hypot(x - last[0], y - last[1]) < 1e-5) return;
      for (let i = 1; i < cuts; i++) out.push([last[0] + ((x - last[0]) * i) / cuts, last[1] + ((y - last[1]) * i) / cuts]);
    }
    out.push([x, y]);
  };
  points.forEach(([x, y], i) => {
    const a = points[i - 1], b = points[i + 1];
    if (!a || !b) { put(x, y); return; }
    const la = Math.hypot(a[0] - x, a[1] - y), lb = Math.hypot(b[0] - x, b[1] - y);
    const ax = (a[0] - x) / la, ay = (a[1] - y) / la, bx = (b[0] - x) / lb, by = (b[1] - y) / lb;
    if (ax * bx + ay * by < -0.94) { put(x, y); return; }
    const k = Math.min(r, la * 0.45, lb * 0.45);
    if (la > k * 2.4) put(x + ax * k * 1.5, y + ay * k * 1.5);
    for (let s = 0; s <= 3; s++) { const t = s / 3, u = 1 - t; put(x + ax * k * u * u + bx * k * t * t, y + ay * k * u * u + by * k * t * t); }
    if (lb > k * 2.4) put(x + bx * k * 1.5, y + by * k * 1.5);
  });
  return out;
}
// A solid turned about the ship's long axis (or a line beside it).
const turn = (part, points, color, { at = [0, 0, 0], r = 0.03, sides = 60, gloss = 0.55, lit = 0, step } = {}) =>
  part.raw(new THREE.LatheGeometry(soft(points, r, step).map(([x, y]) => new THREE.Vector2(Math.max(y, 0), x)), sides).rotateZ(-PI / 2).translate(...at), color, gloss, lit);

// A band of the hull between two points. Its ends turn inwards just far enough not to show the hollow behind them.
const band = (part, from, to, a, b, color, options) => turn(part, [[from, a - 0.16], [from, a], ...(options?.through ?? []), [to, b], [to, b - 0.16]], color, options);

export function buildShip() {
  const hull = new Part(-1), ring = new Part(-1), dish = new Part(-1), tail = new Part(-1);

  // The hull: turned sections with a hair's breadth between them.
  turn(hull, [[-3.48, 0], [-3.48, 0.6], [-3.36, 0.68], [-3.36, 0.5]], NIGHT, { r: 0.04 });
  band(hull, -3.35, -2.92, 0.72, 0.93, INK, { r: 0.035 });
  band(hull, -2.905, -2.68, 0.97, 1.01, MADDER, { r: 0.045, gloss: 0.7 });
  band(hull, -2.66, -1.28, 1.0, 1.08, SALT, { r: 0.03, through: [[-2.08, 1.055]], gloss: 0.6 });
  band(hull, -1.265, -0.695, 1.13, 1.13, INK, { r: 0.05 });
  band(hull, -0.68, 0.72, 1.08, 1.03, SALT, { r: 0.03, through: [[-0.2, 1.08], [0.3, 1.07]], gloss: 0.6 });
  band(hull, 0.735, 1.0, 1.1, 1.08, MADDER, { r: 0.075, gloss: 0.7 });
  [-1.12, -0.84].forEach(x => turn(hull, [[x - 0.018, 1.1], [x - 0.018, 1.145], [x + 0.018, 1.145], [x + 0.018, 1.1]], BRASS, { r: 0.012, gloss: 0.8 }));

  // Portholes with a rim, a hatch, and vents. `side` is -1 or 1, `up` the angle above the middle.
  const flank = (x, radius, up, side) => [[x, sin(up) * radius, side * cos(up) * radius], [side > 0 ? -up : up - PI, 0, 0]];
  const stud = (x, radius, up, side, size, color, options) => { const [at, [a]] = flank(x, radius, up, side); hull.can(size, color, at, { rot: [a + PI / 2, 0, 0], sides: 26, ...options }); };
  for (const side of [-1, 1]) {
    [0.48, 0.17, -0.14, -0.45].forEach(x => { stud(x, 1.065, 0.16, side, [0.128, 0.118, 0.06], INK, { r: 0.018, gloss: 0.6 }); stud(x, 1.083, 0.16, side, [0.088, 0.088, 0.06], 0xffd9a0, { r: 0.01, lit: 1 }); });
    const panel = (x, up, w, h, color, options) => { const [at, rot] = flank(x, 1.068, up, side); hull.box([w, h, 0.03], color, at, { rot, r: 0.02, bend: 2, gloss: 0.5, ...options }); };
    panel(0.29, -0.4, 0.6, 0.2, MIST);
    range(5).forEach(i => panel(0.07 + i * 0.11, -0.4, 0.06, 0.13, INK, { size: [1, 1, 1.35] }));
    panel(-0.36, -0.4, 0.34, 0.26, MIST);
    stud(-0.25, 1.082, -0.4, side, [0.024, 0.024, 0.05], INK, { r: 0.008 });
    // A brass handrail along the shoulder.
    hull.cord([[[-2.48, 0.74, side * 0.74], [-2.43, 0.8, side * 0.8], [-1.9, 0.82, side * 0.82], [-1.43, 0.82, side * 0.82], [-1.38, 0.76, side * 0.76]], 0.016], BRASS, [0, 0, 0], { steps: 30, gloss: 0.8 });
  }

  // The keel, with headlights in its chin and the hangar under it.
  hull.plate([[[2.54, -0.7], [2.44, -1.0], [2.1, -1.27], [0.02, -1.36], [-0.2, -1.2], [-0.2, -0.7]], 1.14], INK, [0, 0, 0], { bevel: 0.09, gloss: 0.5 });
  hull.plate([outline.round(1.36, 0.94, 0.14), 0.07, [outline.round(1.08, 0.68, 0.08)]], BRASS, [HANGAR.x, HANGAR.y + 0.045, 0], { rot: [PI / 2, 0, 0], bevel: 0.018, gloss: 0.75 });
  hull.box([1.04, 0.05, 0.64], 0xdfe8ff, [HANGAR.x, HANGAR.y + 0.06, 0], { lit: 1, r: 0.02 });
  for (const z of [-0.33, 0.33]) hull.can([0.15, 0.16, 0.16], MIST, [2.45, -0.84, z], { rot: [0, 0, -PI / 2 - 0.34], gloss: 0.7, sides: 30, r: 0.03 }).can([0.112, 0.112, 0.04], 0xfff0d0, [2.525, -0.866, z], { rot: [0, 0, -PI / 2 - 0.34], lit: 1, sides: 28, r: 0.012 });

  // The console in front of the pilot.
  hull.box([0.2, 0.2, 1.1], INK, [2.32, -0.5, 0], { rot: [0, 0, -0.45], r: 0.04, bend: 2, gloss: 0.6 });
  range(5).forEach(i => hull.can([0.03, 0.03, 0.03], [0xffd9a0, 0x9fc4ee, MADDER, 0x9fc4ee, 0xffd9a0][i], [2.29, -0.398, -0.32 + i * 0.16], { rot: [0, 0, -0.45], sides: 14, r: 0.008, lit: 1 }));

  // Swept wings, each with an engine pod on its tip.
  for (const side of [-1, 1]) {
    const lay = [PI / 2 - side * 0.1, 0, 0], out = z => side * z;
    hull.plate([[[-1.43, out(0.9)], [-2.84, out(0.9)], [-3.38, out(2.16)], [-2.5, out(2.16)]], 0.13], SALT, [0, -0.17, 0], { rot: lay, bevel: 0.05, gloss: 0.6 });
    hull.plate([[[-2.08, out(1.52)], [-3.11, out(1.52)], [-3.205, out(1.74)], [-2.27, out(1.74)]], 0.165], MADDER, [0, -0.17, 0], { rot: lay, bevel: 0.05, gloss: 0.7 });
    const pod = [-0.48, 0.14, out(2.2)];
    turn(hull, [[-2.98, 0], [-2.98, 0.24], [-2.7, 0.33], [-2.35, 0.36], [-1.98, 0.345], [-1.98, 0]], SALT, { at: pod, sides: 40, gloss: 0.6 });
    turn(hull, [[-1.965, 0], [-1.965, 0.352], [-1.84, 0.335], [-1.84, 0]], MADDER, { at: pod, sides: 40, gloss: 0.7, r: 0.02 });
    turn(hull, [[-1.825, 0], [-1.825, 0.325], [-1.66, 0.285], [-1.53, 0.21], [-1.45, 0.11], [-1.425, 0.05], [-1.42, 0]], INK, { at: pod, sides: 40, gloss: 0.65, r: 0.02 });
    range(5).forEach(i => hull.box([0.05, 0.012, 0.2], INK, [-3.1 + i * 0.1, 0.14 + 0.352, out(2.2)], { r: 0.005 }));
  }

  // Engine bells. The plumes start from ENGINES, at their mouths.
  ENGINES.forEach(([x, y, z, size]) => {
    const at = [x, y, z], s = size;
    turn(hull, [[0.36 * s, 0.2 * s], [0.2 * s, 0.2 * s], [0.1 * s, 0.25 * s], [-0.1 * s, 0.36 * s], [-0.3 * s, 0.43 * s], [-0.3 * s, 0.395 * s], [-0.08 * s, 0.32 * s], [0.12 * s, 0.2 * s], [0.14 * s, 0]].reverse(), 0x5b6090, { at, sides: s < 1 ? 26 : 36, r: 0.008, gloss: 0.75, step: 0.3 });
    turn(hull, [[0.05 * s, 0], [0.05 * s, 0.21 * s]], 0xffe9c8, { at, sides: 28, lit: 1 });
  });

  // The cargo deck: containers full of finds, with the ones that wouldn't fit strapped on top.
  hull.box([1.32, 0.12, 1.12], INK, [-1.98, 1.08, 0], { r: 0.04, bend: 2, cut: 6 });
  const crate = (x, y, z, color, spin = 0) => {
    const c = cos(spin), s = sin(spin), at = (dx, dy, dz) => [x + dx * c + dz * s, y + dy, z - dx * s + dz * c], turned = { rot: [0, spin, 0] };
    hull.box([0.56, 0.29, 0.36], color, at(0, 0.145, 0), { ...turned, r: 0.028, bend: 2, cut: 3, gloss: 0.5 });
    for (const dz of [-0.182, 0.182]) if (y > 1.3 || dz * z > 0) range(6).forEach(i => hull.box([0.036, 0.2, 0.018], color, at(-0.2 + i * 0.08, 0.145, dz), { ...turned, r: 0.006, gloss: 0.5 }));
    for (const dx of [-0.262, 0.262]) hull.box([0.045, 0.305, 0.375], INK, at(dx, 0.145, 0), { ...turned, r: 0.014, gloss: 0.6 });
  };
  crate(-1.67, 1.14, -0.24, MADDER); crate(-1.67, 1.14, 0.24, PERI); crate(-2.29, 1.14, -0.24, BRASS); crate(-2.29, 1.14, 0.24, LEAF);
  crate(-1.95, 1.435, -0.2, PERI, 0.07); crate(-2.01, 1.435, 0.24, ROSE, -0.05);
  hull.plate([outline.star(9, 0.17, 0.12), 0.07, [outline.arc(0, 0.055, 0, PI * 2).getPoints(18).slice(0, -1).map(p => [p.x, p.y])]], BRASS, [-1.85, 1.86, -0.18], { rot: [0.25, 0.3, 0.2], bevel: 0.016, gloss: 0.85 });
  hull.cord([[[-2.27, 1.76, -0.1], [-2.09, 1.79, -0.16], [-2.04, 1.9, -0.18], [-2.11, 2.02, -0.2]], 0.045], MIST, [0, 0, 0], { gloss: 0.75, steps: 20 });

  // The radar's mast, and a socket for the tail.
  hull.can([0.12, 0.07, 0.12], INK, [0.24, 1.1, 0], { sides: 24 }).can([0.032, 0.026, 0.36], MIST, [0.24, 1.3, 0], { sides: 14, gloss: 0.7 });
  turn(hull, [[-0.16, 0], [-0.16, 0.3], [0.1, 0.34], [0.1, 0]], MIST, { at: [TAIL.x + 0.12, TAIL.y - 0.02, 0], sides: 40, r: 0.05 });

  // The habitat ring turns about the hull. Its rooms look out forwards and outwards.
  const hoop = (points, color, options) => turn(ring, [...points, points[0]], color, { sides: 84, ...options });
  hoop([[-0.2, 1.94], [-0.2, 2.17], [0.2, 2.17], [0.2, 1.94]], SALT, { r: 0.06, gloss: 0.6 });
  hoop([[-0.13, 1.9], [-0.13, 1.96], [0.13, 1.96], [0.13, 1.9]], INK, { r: 0.02 });
  for (const x of [-0.185, 0.185]) hoop([[x - 0.03, 1.985], [x - 0.03, 2.125], [x + 0.03, 2.125], [x + 0.03, 1.985]], INK, { r: 0.014, gloss: 0.6 });
  hoop([[-0.05, 2.15], [-0.05, 2.195], [0.05, 2.195], [0.05, 2.15]], MADDER, { r: 0.015, gloss: 0.7 });
  range(4).forEach(i => {
    const a = (i / 4) * PI * 2, at = r => [0, sin(a) * r, cos(a) * r], rot = [PI / 2 - a, 0, 0];
    ring.can([0.085, 0.06, 0.84], MIST, at(1.53), { rot, sides: 20, gloss: 0.65 }).can([0.13, 0.11, 0.12], INK, at(1.17), { rot, sides: 24 }).box([0.34, 0.16, 0.36], INK, at(1.93), { rot, r: 0.04, bend: 2 });
    ring.can([0.1, 0.1, 0.05], MADDER, at(1.42), { rot, sides: 20, gloss: 0.7 });
  });

  // The radar dish, on its own so it can turn.
  dish.turned([[[0.02, -0.05], [0.12, -0.035], [0.22, 0.01], [0.3, 0.075], [0.335, 0.125], [0.322, 0.14], [0.21, 0.06], [0.11, 0.015], [0, 0]]], SALT, [0, 0, 0], { sides: 48, gloss: 0.6 });
  dish.can([0.012, 0.012, 0.2], INK, [0, 0.1, 0], { sides: 10 }).ball([0.034], MADDER, [0, 0.21, 0], { gloss: 0.8 }).can([0.05, 0.06, 0.07], INK, [0, -0.07, 0], { sides: 20 });

  // The tail, straight up here and bent by its joints later: striped sections, thickest two thirds of the way along.
  const stripes = 11, girth = s => 0.115 + 0.165 * sin(PI * Math.min(1, 0.12 + s * 0.8)) ** 1.1;
  range(stripes).forEach(i => {
    const a = i / stripes, b = (i + 1) / stripes, gap = 0.008, L = TAIL.length;
    const from = a * L + gap, to = b * L - gap, steps = range(4).map(k => [from + ((to - from) * k) / 3, girth(a + ((b - a) * k) / 3)]);
    const profile = i < stripes - 1 ? [[from, 0], ...steps, [to, 0]] : [[from, 0], [from, girth(a)], [from + 0.1, girth(a) * 0.93], [from + 0.19, girth(a) * 0.68], [from + 0.235, girth(a) * 0.36], [from + 0.25, 0]];
    tail.raw(new THREE.LatheGeometry(soft(profile, 0.045, 0.11).map(([y, r]) => new THREE.Vector2(Math.max(r, 0), y)), 36), i % 2 || i === stripes - 1 ? 0x3a3557 : 0xb9b6cc, 0.5, 0);
  });

  return { hull: hull.geometry(), ring: ring.geometry(), dish: dish.geometry(), tail: tail.geometry() };
}

// One lit window of the ring, and where all of them go: rows along both of its sides, with gaps for the spokes.
export function buildWindows() {
  const part = new Part(-1).box([0.03, 0.082, 0.19], 0xffffff, [0, 0, 0], { r: 0.012, lit: 1 }), places = [];
  range(36).forEach(i => {
    if (i % 9 === 0) return;
    const a = (i / 36) * PI * 2;
    for (const x of [-0.209, 0.209]) places.push({ at: [x, sin(a) * 2.055, cos(a) * 2.055], turn: PI / 2 - a, color: i % 7 === 3 ? 0x9fc4ee : 0xffd9a0 });
  });
  return { geometry: part.geometry(), places };
}

// Things worth beaming up. Each is about a quarter of a unit across.
export function buildScrap() {
  const piece = make => { const part = new Part(-1); make(part); return part.geometry(); };
  const hole = (r, n = 20) => range(n).map(i => [cos((i / n) * PI * 2) * r, sin((i / n) * PI * 2) * r]);
  return [
    piece(p => p.plate([hole(0.13, 6), 0.09, [hole(0.066)]], BRASS, [0, 0, 0], { bevel: 0.016, gloss: 0.85 })),
    piece(p => p.plate([outline.star(9, 0.17, 0.125), 0.06, [hole(0.055)]], PERI, [0, 0, 0], { bevel: 0.014, gloss: 0.8 })),
    piece(p => p.can([0.075, 0.075, 0.2], MADDER, [0, 0, 0], { gloss: 0.8, sides: 24 }).can([0.07, 0.066, 0.024], MIST, [0, 0.108, 0], { gloss: 0.9, sides: 24 }).can([0.066, 0.07, 0.024], MIST, [0, -0.108, 0], { gloss: 0.9, sides: 24 }).can([0.077, 0.077, 0.05], SALT, [0, 0, 0], { r: 0.004, gloss: 0.8, sides: 24 })),
    piece(p => p.can([0.042, 0.042, 0.2], MIST, [0, -0.03, 0], { gloss: 0.85, sides: 18 }).plate([hole(0.09, 6), 0.06], MIST, [0, 0.09, 0], { rot: [PI / 2, 0, 0], bevel: 0.014, gloss: 0.85 })),
    piece(p => p.cord([[[-0.13, -0.08, 0], [-0.02, -0.08, 0], [0.06, -0.02, 0], [0.07, 0.12, 0]], 0.044], ROSE, [0, 0, 0], { steps: 16, gloss: 0.7 }).can([0.062, 0.062, 0.05], INK, [0.07, 0.12, 0], { sides: 18 }).can([0.062, 0.062, 0.05], INK, [-0.13, -0.08, 0], { rot: [0, 0, PI / 2], sides: 18 })),
  ];
}

// An escort shuttle, nose along +z so lookAt() steers it.
export function buildShuttle() {
  const part = new Part(-1), rot = [PI / 2, 0, 0];
  part.turned([[[0, -0.52], [0.13, -0.52], [0.16, -0.48], [0.215, -0.24], [0.225, 0], [0.2, 0.24], [0.16, 0.38]]], SALT, [0, 0, 0], { rot, gloss: 0.7, sides: 40 });
  part.turned([[[0.164, 0.37], [0.115, 0.5], [0.06, 0.6], [0.02, 0.645], [0, 0.65]]], MADDER, [0, 0, 0], { rot, gloss: 0.75, sides: 40 });
  part.hoop([0.224, 0.018], INK, [0, 0, 0.02], { sides: 48, gloss: 0.6 }).hoop([0.205, 0.015], INK, [0, 0, -0.3], { sides: 48, gloss: 0.6 });
  part.can([0.092, 0.092, 0.05], INK, [0, 0.2, 0.17], { rot: [0.16, 0, 0], sides: 28, gloss: 0.6 }).can([0.066, 0.066, 0.05], 0xffd9a0, [0, 0.212, 0.172], { rot: [0.16, 0, 0], sides: 26, lit: 1 });
  range(3).forEach(i => part.raw(solids.plate([[[0.16, -0.06], [0.4, -0.4], [0.42, -0.62], [0.13, -0.46]], 0.045], { bevel: 0.014 }).rotateX(PI / 2).rotateZ((i / 3) * PI * 2 + PI / 2), MADDER, 0.7));
  part.can([0.13, 0.09, 0.1], 0x5b6090, [0, 0, -0.56], { rot, sides: 28, gloss: 0.75 }).can([0.08, 0.08, 0.02], 0xffe9c8, [0, 0, -0.612], { rot, sides: 24, lit: 1 });
  return part.geometry();
}
