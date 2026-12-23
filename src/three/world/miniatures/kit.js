import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { seeded } from '../noise.js';

// A small modelling kit for the project miniatures: rounded, painted solids that merge into a few meshes.
// It runs in the browser and in Node (scripts/bake-shading.mjs), and must give the same vertices in both.
export const SALT = 0xf1eff3, MIST = 0xd3d3e4, INK = 0x262f66, NIGHT = 0x171e48, MADDER = 0xc8382b, ROSE = 0xebb3a4, PERI = 0x8fa3db, LEAF = 0x5d8f6d, BRASS = 0xd8a35c;

const V = (x, y) => new THREE.Vector2(x, y);
const PI = Math.PI;

// A box with rounded edges. `cut` splits its faces, so shading baked per vertex has somewhere to land.
function roundedBox(w, h, d, r, bend, cut) {
  const position = [], normal = [], index = [], half = [w / 2 - r, h / 2 - r, d / 2 - r];
  const axis = size => {
    const steps = [];
    for (let i = 0; i <= bend; i++) steps.push([-size, -Math.tan((PI / 4) * (1 - i / bend))]);
    for (let i = 1; i < cut; i++) steps.push([-size + (2 * size * i) / cut, 0]);
    for (let i = bend; i >= 0; i--) steps.push([size, Math.tan((PI / 4) * (1 - i / bend))]);
    return steps;
  };
  const n = new THREE.Vector3();
  for (const [a, b, c, sign] of [[0, 1, 2, 1], [1, 0, 2, -1], [1, 2, 0, 1], [2, 1, 0, -1], [2, 0, 1, 1], [0, 2, 1, -1]]) {
    const us = axis(half[a]), vs = axis(half[b]), base = position.length / 3;
    for (const [v, tv] of vs) for (const [u, tu] of us) {
      n.setComponent(a, tu); n.setComponent(b, tv); n.setComponent(c, sign); n.normalize();
      const p = [0, 0, 0]; p[a] = u + n.getComponent(a) * r; p[b] = v + n.getComponent(b) * r; p[c] = sign * half[c] + n.getComponent(c) * r;
      position.push(...p); normal.push(n.x, n.y, n.z);
    }
    const row = us.length;
    for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < row - 1; i++) { const q = base + j * row + i; index.push(q, q + 1, q + row, q + 1, q + row + 1, q + row); }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setIndex(index);
  return geometry;
}

// A flat outline with thickness and bevelled edges, centred on its own depth. Holes are further outlines.
// Curved edges are shaded smoothly and corners stay sharp.
function bevelledPlate(source, depth, holes, bevel, curve) {
  const shape = source instanceof THREE.Shape ? source : new THREE.Shape(source.map(([x, y]) => V(x, y)));
  holes.forEach(hole => shape.holes.push(hole instanceof THREE.Path ? hole : new THREE.Path(hole.map(([x, y]) => V(x, y)))));
  const cut = shape.extractPoints(curve), tidy = points => points.filter((p, i) => { const q = points[(i + 1) % points.length]; return Math.abs(p.x - q.x) + Math.abs(p.y - q.y) > 1e-5; });
  const contours = [tidy(cut.shape), ...cut.holes.map(tidy)];
  contours.forEach((points, i) => { if (THREE.ShapeUtils.isClockWise(points) === (i === 0)) points.reverse(); });
  const position = [], normal = [], index = [], front = depth / 2, inset = [];
  for (const points of contours) {
    const n = points.length, edge = points.map((p, i) => { const q = points[(i + 1) % n], l = Math.hypot(q.x - p.x, q.y - p.y); return V((q.y - p.y) / l, (p.x - q.x) / l); });
    const ring = [];
    points.forEach((p, i) => {
      const before = edge[(i + n - 1) % n], after = edge[i], along = before.x * after.x + before.y * after.y, miter = 1 / Math.max(0.35, 1 + along);
      const pull = V((before.x + after.x) * miter * bevel, (before.y + after.y) * miter * bevel);
      inset.push(V(p.x - pull.x, p.y - pull.y));
      const mean = V(before.x + after.x, before.y + after.y).normalize();
      ring.push(...(along > 0.8 ? [{ p, pull, a: mean, b: null }] : [{ p, pull, a: before, b: 1 }, { p, pull, a: after, b: 2 }]));
    });
    const base = position.length / 3, count = ring.length;
    for (const [z, share, lift] of [[-front, 1, -1], [-front + bevel, 0, -0.35], [front - bevel, 0, 0.35], [front, 1, 1]]) for (const { p, pull, a } of ring) {
      position.push(p.x - pull.x * share, p.y - pull.y * share, z);
      const l = Math.hypot(1, lift); normal.push(a.x / l, a.y / l, lift / l);
    }
    for (let i = 0; i < count; i++) {
      if (ring[i].b === 1) continue; // the seam at a sharp corner has no width
      const next = (i + 1) % count;
      for (let r = 0; r < 3; r++) { const q = base + r * count; index.push(q + i, q + next, q + count + i, q + next, q + count + next, q + count + i); }
    }
  }
  const starts = []; let from = 0;
  const flat = contours.map(points => { const part = inset.slice(from, from + points.length); starts.push(from); from += points.length; return part; });
  const triangles = THREE.ShapeUtils.triangulateShape(flat[0], flat.slice(1));
  for (const side of [1, -1]) {
    const base = position.length / 3;
    inset.forEach(p => { position.push(p.x, p.y, side * front); normal.push(0, 0, side); });
    triangles.forEach(([a, b, c]) => index.push(...(side > 0 ? [base + a, base + b, base + c] : [base + a, base + c, base + b])));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setIndex(index);
  return geometry;
}

export const solids = {
  box: ([w, h, d], { r = 0.03, bend = 1, cut = 1 } = {}) => roundedBox(w, h, d, Math.min(r, w / 2.02, h / 2.02, d / 2.02), bend, cut),
  // A turned solid with softened edges.
  can: ([bottom, top, h], { r = 0.025, sides = 28 } = {}) => {
    const e = Math.min(r, h / 2.1, Math.max(top, 0.001), Math.max(bottom, 0.001)), points = [V(0, -h / 2)];
    for (let i = 0; i <= 2; i++) { const a = (i / 2) * (PI / 2); points.push(V(bottom - e + Math.sin(a) * e, -h / 2 + e - Math.cos(a) * e)); }
    for (let i = 0; i <= 2; i++) { const a = (i / 2) * (PI / 2); points.push(V(top - e + Math.cos(a) * e, h / 2 - e + Math.sin(a) * e)); }
    points.push(V(0, h / 2));
    return new THREE.LatheGeometry(points, sides);
  },
  ball: ([radius], { detail = 18 } = {}) => new THREE.SphereGeometry(radius, detail, Math.round(detail * 0.66)),
  pill: ([radius, length]) => new THREE.CapsuleGeometry(radius, length, 4, 14),
  hoop: ([radius, tube, arc = PI * 2], { sides = 32 } = {}) => new THREE.TorusGeometry(radius, tube, 8, sides, arc),
  cone: ([radius, h], { sides = 24 } = {}) => new THREE.LatheGeometry([V(0, -h / 2), V(radius * 0.9, -h / 2), V(radius, -h / 2 + radius * 0.12), V(radius * 0.08, h / 2 - radius * 0.06), V(0, h / 2)], sides),
  turned: ([points], { sides = 30 } = {}) => new THREE.LatheGeometry(points.map(([x, y]) => V(x, y)), sides),
  plate: ([shape, depth, holes = []], { bevel = 0.018, curve = 10 } = {}) => bevelledPlate(shape, depth, holes, bevel, curve),
  cord: ([points, radius], { steps = 24 } = {}) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), steps, radius, 6),
};

// Outlines used in more than one miniature.
export const outline = {
  round: (w, h, r) => { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; },
  star: (points, outer, inner) => Array.from({ length: points * 2 }, (_, i) => { const a = (i * PI) / points + PI / 2, r = i % 2 ? inner : outer; return [Math.cos(a) * r, Math.sin(a) * r]; }),
  // The four-pointed spark that stands for AI.
  spark: size => { const s = new THREE.Shape(), k = size * 0.16; s.moveTo(0, size); s.quadraticCurveTo(k, k, size, 0); s.quadraticCurveTo(k, -k, 0, -size); s.quadraticCurveTo(-k, -k, -size, 0); s.quadraticCurveTo(-k, k, 0, size); return s; },
  leaf: (w, h) => { const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(w, h * 0.25, w * 0.8, h * 0.8, 0, h); s.bezierCurveTo(-w * 0.8, h * 0.8, -w, h * 0.25, 0, 0); return s; },
  arc: (inner, outer, from, to) => { const s = new THREE.Shape(); s.absarc(0, 0, outer, from, to, false); s.absarc(0, 0, inner, to, from, true); return s; },
};

const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), euler = new THREE.Euler(), scale = new THREE.Vector3(), spot = new THREE.Vector3(), tint = new THREE.Color();

// One mesh in a miniature. `feature` ties it to a line in the project's feature list (0–2), or -1 for the setting.
export class Part {
  constructor(feature, pivot = [0, 0, 0], move = null) { Object.assign(this, { feature, pivot, move, pieces: [] }); }

  add(kind, size, color, at = [0, 0, 0], { rot = [0, 0, 0], size: grow = 1, gloss = 0.35, lit = 0, ...options } = {}) {
    const geometry = solids[kind](size, options);
    if (!geometry.index) geometry.setIndex(Array.from({ length: geometry.attributes.position.count }, (_, i) => i));
    geometry.applyMatrix4(matrix.compose(spot.set(...at), turn.setFromEuler(euler.set(...rot)), Array.isArray(grow) ? scale.set(...grow) : scale.setScalar(grow)));
    return this.raw(geometry, color, gloss, lit);
  }

  // `lit` paint glows by itself: windows, screens and lamps.
  raw(geometry, color, gloss = 0.35, lit = 0) {
    const count = geometry.attributes.position.count;
    if (!geometry.index) geometry.setIndex(Array.from({ length: count }, (_, i) => i));
    const paint = new Float32Array(count * 3), finish = new Float32Array(count * 3);
    tint.set(color);
    for (let i = 0; i < count; i++) { if (!geometry.userData.painted) tint.toArray(paint, i * 3); finish.set([gloss, 1, lit], i * 3); }
    if (!geometry.userData.painted) geometry.setAttribute('color', new THREE.BufferAttribute(paint, 3));
    geometry.setAttribute('aFinish', new THREE.BufferAttribute(finish, 3));
    for (const name of Object.keys(geometry.attributes)) if (!['position', 'normal', 'color', 'aFinish'].includes(name)) geometry.deleteAttribute(name);
    this.pieces.push(geometry);
    return this;
  }

  // Repeats a step for each item in a list, for rows of buttons, books or windows.
  each(list, step) { list.forEach((item, i) => step(this, item, i)); return this; }

  geometry() { const merged = mergeGeometries(this.pieces); this.pieces.forEach(piece => piece.dispose()); return merged; }
}
for (const kind of Object.keys(solids)) Part.prototype[kind] = function piece(size, color, at, options) { return this.add(kind, size, color, at, options); };

// The chunk of desert each miniature stands on: a salt polygon with a raised rim, broken off underneath.
export function plinth(seed) {
  const random = seeded(seed), corners = 7, SIDES = 64, edges = [];
  for (let i = 0; i < corners; i++) edges.push([((i + (random() - 0.5) * 0.45) / corners) * PI * 2, 1.4 + random() * 0.17]);
  const reach = a => { let sum = 0; for (const [at, d] of edges) { const c = Math.cos(a - at); if (c > 0.05) sum += (c / d) ** 14; } return sum ** (-1 / 14); };
  const position = [], normal = [], paint = [], index = [], color = new THREE.Color();
  const put = (x, y, z, nx, ny, nz, hex) => { position.push(x, y, z); normal.push(nx, ny, nz); color.set(hex).toArray(paint, paint.length); };
  // The top: smooth rings from the middle out over the rim. [share of the radius, height, outward lean of the surface]
  const rings = [[0.001, 0, 0], [0.22, 0, 0], [0.42, 0, 0], [0.58, 0, 0], [0.72, 0, 0], [0.83, 0.001, -0.05], [0.91, 0.014, -0.45], [0.952, 0.052, -0.35], [0.985, 0.05, 0.6], [1, 0.012, 2.4], [1, -0.1, 9]];
  rings.forEach(([share, y, slope], k) => { for (let i = 0; i < SIDES; i++) {
    const a = (i / SIDES) * PI * 2, r = reach(a) * share, l = Math.hypot(1, slope);
    put(Math.cos(a) * r, y, -Math.sin(a) * r, (Math.cos(a) * slope) / l, 1 / l, (-Math.sin(a) * slope) / l, k < 6 ? 0xe4e3ee : k < 10 ? 0xf6f5f8 : 0xdcdbe9);
    if (k) { const p = (k - 1) * SIDES + i, q = (k - 1) * SIDES + ((i + 1) % SIDES); index.push(p, p + SIDES, q, q, p + SIDES, q + SIDES); }
  } });
  // Underneath: rough facets where the crust snapped, getting darker as they go down.
  const FACETS = 22, under = [[0.995, -0.08, 0xc6c6de], [0.96, -0.17, 0xb4b5d3], [0.84, -0.3, 0xa3a5cb], [0.6, -0.44, 0x9496c2], [0.28, -0.54, 0x888bbb], [0.001, -0.57, 0x888bbb]];
  const chip = under.map((_, k) => Array.from({ length: FACETS }, () => (k && k < 5 ? random() - 0.5 : 0)));
  const at = (k, i) => { const j = i % FACETS, a = (j / FACETS) * PI * 2, c = chip[k][j], r = reach(a) * under[k][0] * (1 + c * 0.16); return new THREE.Vector3(Math.cos(a) * r, under[k][1] + c * 0.11, -Math.sin(a) * r); };
  const facet = (a, b, c, hex) => { const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize(); for (const v of [a, b, c]) { index.push(position.length / 3); put(v.x, v.y, v.z, n.x, n.y, n.z, hex); } };
  for (let k = 0; k < under.length - 1; k++) for (let i = 0; i < FACETS; i++) { facet(at(k, i), at(k + 1, i), at(k, i + 1), under[k][2]); if (k < 4) facet(at(k, i + 1), at(k + 1, i), at(k + 1, i + 1), under[k][2]); }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(paint, 3));
  geometry.setIndex(index);
  geometry.userData.painted = true;
  return geometry;
}
