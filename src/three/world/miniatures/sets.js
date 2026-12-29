import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { BRASS, INK, LEAF, MADDER, PERI, ROSE, SALT, outline } from './kit.js';

// Two models that are not projects: the stack beside the About text, and Vadodara, which floats in the clouds at
// sunrise. They are built and baked like the project miniatures (see index.js).
const { sin, cos, PI, max } = Math;
const range = (n, from = 0, step = 1) => Array.from({ length: n }, (_, i) => from + i * step);

/* ───────── The stack ───────── */
// Four layers that plug into one another, one `feature` each: the schema, the APIs, the interface and the AI on top.
// `rise` is how far each layer stands above the last, and the pins that join them are as tall as the gap.
export const STACK = { layers: 4, rise: 0.76, half: 1.06, thick: 0.14 };

// A slab with rounded corners, built in rings so the shading baked into it has somewhere to land.
function slab(half, thick, color, edge) {
  const SIDES = 72, position = [], normal = [], paint = [], index = [], tint = new THREE.Color();
  const reach = a => half / (Math.abs(cos(a)) ** 7 + Math.abs(sin(a)) ** 7) ** (1 / 7);
  // [share of the way out, height, how far the surface leans out, whether it is the side]
  const rings = [[0.001, 1, 0], [0.24, 1, 0], [0.44, 1, 0], [0.62, 1, 0], [0.78, 1, 0], [0.9, 1, 0], [0.965, 1, 0.12], [0.99, 0.86, 1.2], [1, 0.66, 8, 1], [1, 0.34, 8, 1], [0.99, 0.12, -1.2, 1], [0.965, 0, -0.12, 1], [0.7, 0, 0, 1], [0.35, 0, 0, 1], [0.001, 0, 0, 1]];
  rings.forEach(([share, up, lean, side], k) => { for (let i = 0; i < SIDES; i++) {
    const a = (i / SIDES) * PI * 2, r = reach(a) * share, flip = k > 9 ? -1 : 1, l = Math.hypot(1, lean), way = k > 9 ? -1 : 1;
    position.push(cos(a) * r, up * thick, -sin(a) * r);
    normal.push((cos(a) * lean * way) / l, flip / l, (-sin(a) * lean * way) / l);
    tint.set(side ? edge : color).toArray(paint, paint.length);
    if (k) { const p = (k - 1) * SIDES + i, q = (k - 1) * SIDES + ((i + 1) % SIDES); index.push(p, p + SIDES, q, q, p + SIDES, q + SIDES); }
  } });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(paint, 3));
  geometry.setIndex(index);
  geometry.userData.painted = true;
  return geometry;
}
// A curly brace, drawn as one closed outline.
function brace(h, w, t) {
  const s = new THREE.Shape(), y = h / 2;
  s.moveTo(w, y); s.bezierCurveTo(-w * 0.1, y, w * 0.35, t * 1.1, -w * 0.55, 0); s.bezierCurveTo(w * 0.35, -t * 1.1, -w * 0.1, -y, w, -y);
  s.lineTo(w, -y + t); s.bezierCurveTo(w * 0.55, -y + t, w * 0.95, -t * 0.9, w * 0.22, 0); s.bezierCurveTo(w * 0.95, t * 0.9, w * 0.55, y - t, w, y - t); s.closePath();
  return s;
}
// A spark with points in every direction, so it is a spark from every side. It starts from an octahedron, whose edges
// already run where the spark's ridges will be.
function star(size) {
  const geometry = new THREE.OctahedronGeometry(1, 11), at = geometry.attributes.position, p = 0.6, v = new THREE.Vector3();
  for (let i = 0; i < at.count; i++) { v.fromBufferAttribute(at, i).normalize(); const r = (Math.abs(v.x) ** p + Math.abs(v.y) ** p + Math.abs(v.z) ** p) ** (-1 / p); at.setXYZ(i, v.x * r * size, v.y * r * size * 1.2, v.z * r * size); }
  geometry.deleteAttribute('uv');
  geometry.deleteAttribute('normal');
  const whole = mergeVertices(geometry, 1e-5);
  whole.computeVertexNormals();
  return whole;
}
const level = i => i * STACK.rise, top = STACK.thick, gap = STACK.rise - STACK.thick;
const pins = part => { for (const x of [-0.84, 0.84]) for (const z of [-0.84, 0.84]) part.can([0.045, 0.045, gap - 0.02], BRASS, [x, top + (gap - 0.02) / 2, z], { sides: 14, gloss: 0.85, r: 0.014 }).can([0.085, 0.085, 0.03], BRASS, [x, top + 0.015, z], { sides: 18, gloss: 0.8, r: 0.01 }); };

function stack(part) {
  /* The schema: databases, a leaf for MongoDB, and documents filed in a row. */
  const data = part(0, [0, level(0), 0]);
  data.raw(slab(STACK.half, STACK.thick, 0xc8443a, 0x9c2a22), MADDER, 0.4);
  pins(data);
  const store = (x, z, n, r) => range(n).forEach(i => { data.can([r, r, 0.13], i % 2 ? PERI : INK, [x, top + 0.07 + i * 0.146, z], { r: 0.024, gloss: 0.6 }); range(2).forEach(k => data.ball([0.014], k ? 0x9ff0c4 : 0xffd9a0, [x - 0.03 + k * 0.05, top + 0.07 + i * 0.146, z + r - 0.004], { detail: 8, lit: 1 })); });
  store(-0.5, -0.36, 3, 0.25); store(0.06, -0.52, 2, 0.2); store(-0.72, 0.3, 1, 0.17);
  data.can([0.13, 0.15, 0.04], SALT, [0.56, top + 0.02, -0.34], { sides: 24 });
  data.plate([outline.leaf(0.19, 0.48), 0.06], LEAF, [0.56, top + 0.03, -0.34], { bevel: 0.022, gloss: 0.55, rot: [0, 0.5, 0] }).box([0.012, 0.4, 0.075], 0xd8ecd9, [0.56, top + 0.24, -0.34], { r: 0.005, rot: [0, 0.5, 0] });
  range(4).forEach(i => {
    const x = -0.2 + i * 0.2, z = 0.42, rot = [-0.22, -0.32, 0];
    data.box([0.36, 0.34, 0.022], i % 2 ? 0xf3dcd4 : SALT, [x, top + 0.175, z], { rot, r: 0.012 });
    range(3).forEach(k => { const e = new THREE.Vector3(-0.05 + k * 0.012, 0.09 - k * 0.075, 0.018).applyEuler(new THREE.Euler(...rot)); data.box([k ? 0.16 : 0.2, 0.024, 0.008], [MADDER, PERI, 0x8b95c2][k], [x + e.x, top + 0.175 + e.y, z + e.z], { rot, r: 0.004 }); });
  });

  /* The APIs: a server between two braces, with requests running round it. */
  const api = part(1, [0, level(1), 0]);
  api.raw(slab(STACK.half, STACK.thick, 0xefb9aa, 0xcf8d7f), ROSE, 0.4);
  pins(api);
  api.plate([brace(0.52, 0.12, 0.075), 0.1], INK, [-0.52, top + 0.27, 0.12], { bevel: 0.02, curve: 9, gloss: 0.5 }).plate([brace(0.52, 0.12, 0.075), 0.1], INK, [0.52, top + 0.27, 0.12], { bevel: 0.02, curve: 9, gloss: 0.5, rot: [0, PI, 0] });
  range(3).forEach(i => {
    api.box([0.6, 0.135, 0.42], i === 1 ? 0xe2e0ec : SALT, [0, top + 0.075 + i * 0.15, -0.06], { r: 0.024, bend: 2, gloss: 0.5 }).box([0.24, 0.022, 0.01], 0x8b95c2, [0.12, top + 0.075 + i * 0.15, 0.153], { r: 0.004 });
    range(3).forEach(k => api.ball([0.017], [0x9ff0c4, 0xffd9a0, 0x9fc4ee][(i + k) % 3], [-0.22 + k * 0.06, top + 0.075 + i * 0.15, 0.15], { detail: 8, lit: 1 }));
  });
  api.hoop([0.86, 0.02], SALT, [0, top + 0.016, 0], { rot: [PI / 2, 0, 0], sides: 56, gloss: 0.6 });
  range(3).forEach(i => part(1, [0, level(1) + top + 0.06, 0], (group, t, focus) => { group.rotation.y = -t * (0.7 + focus * 0.5) + (i / 3) * PI * 2; })
    .pill([0.034, 0.1], [0xffd9a0, 0x9ff0c4, 0xffb3a3][i], [0.86, 0, 0], { rot: [PI / 2, 0, 0], lit: 1 }));

  /* The interface: a page, the same page on a phone, React's atom, and a pointer trying it out. */
  const ui = part(2, [0, level(2), 0]);
  ui.raw(slab(STACK.half, STACK.thick, 0xf4f2f6, 0xb9b9d4), SALT, 0.4);
  const back = [-0.14, 0.1, 0], on = (x, y, w, h, color, lift = 0.034, lit = 0) => { const e = new THREE.Vector3(x, y, lift).applyEuler(new THREE.Euler(...back)); ui.box([w, h, 0.014], color, [0.12 + e.x, top + 0.4 + e.y, -0.4 + e.z], { rot: back, r: 0.006, lit }); };
  ui.box([1.18, 0.76, 0.05], INK, [0.12, top + 0.4, -0.4], { rot: back, r: 0.03, bend: 2 });
  on(0, -0.03, 1.09, 0.62, 0xf6f4f7, 0.022);
  range(3).forEach(i => on(-0.5 + i * 0.055, 0.33, 0.032, 0.032, [MADDER, BRASS, LEAF][i], 0.026));
  on(-0.24, 0.12, 0.5, 0.075, INK); on(-0.31, 0.02, 0.36, 0.035, 0x8b95c2); on(-0.37, -0.07, 0.24, 0.075, MADDER);
  on(0.29, 0.07, 0.42, 0.3, PERI); on(0.29, 0.07, 0.2, 0.14, 0xffe3b8, 0.045, 0.6);
  range(3).forEach(i => on(-0.36 + i * 0.36, -0.23, 0.31, 0.13, [ROSE, 0xcfe0d2, 0xdfe3f2][i]));
  const tip = [-0.42, -0.3, 0], small = (x, y, w, h, color) => { const e = new THREE.Vector3(x, y, 0.022).applyEuler(new THREE.Euler(...tip)); ui.box([w, h, 0.012], color, [0.68 + e.x, top + 0.24 + e.y, 0.34 + e.z], { rot: tip, r: 0.006 }); };
  ui.box([0.29, 0.5, 0.036], INK, [0.68, top + 0.24, 0.34], { rot: tip, r: 0.034, bend: 2 });
  small(0, 0, 0.25, 0.44, 0xf6f4f7); small(0, 0.14, 0.2, 0.05, INK); small(0, 0.02, 0.2, 0.13, PERI); small(-0.04, -0.1, 0.12, 0.045, MADDER); small(0, -0.17, 0.2, 0.025, 0x8b95c2);
  const atom = part(2, [-0.56, level(2) + top + 0.36, 0.32], (group, t, focus) => { group.rotation.set(0.25 + sin(t * 0.5) * 0.12, t * (0.55 + focus * 0.7), 0.12); });
  range(3).forEach(i => atom.hoop([0.27, 0.019], 0x7f97e6, [0, 0, 0], { rot: [0, 0, 0], sides: 40, gloss: 0.7, size: [1, 0.4, 1] }).pieces.at(-1).applyMatrix4(new THREE.Matrix4().makeRotationZ((i * PI) / 3)));
  atom.ball([0.062], MADDER, [0, 0, 0], { gloss: 0.7, detail: 16 });
  part(2, [0.12, level(2) + top + 0.24, 0.02], (group, t, focus) => { group.position.x = -0.16 + sin(t * 0.9) * 0.1; group.position.z = 0.02 + cos(t * 0.7) * 0.03; group.scale.setScalar(1 - max(0, sin(t * 1.8) - 0.9) * 1.6 + focus * 0.12); })
    .plate([[[0, 0], [0, -0.3], [0.075, -0.235], [0.125, -0.34], [0.178, -0.315], [0.13, -0.212], [0.225, -0.2]], 0.04], MADDER, [0, 0, 0], { bevel: 0.012, gloss: 0.6, rot: [-0.14, 0.1, 0] });

  /* The AI: a spark, wired into the layer below. */
  part(3, [0, level(3), 0]).cord([[[0.03, 0.06, 0], [-0.1, -0.16, 0.26], [-0.52, -0.3, 0.72], [-0.5, level(-1) + top + 0.02, 0.74]], 0.02], MADDER).cord([[[0, 0.06, 0], [0.22, -0.1, 0.24], [0.3, -0.36, 0.62], [0.28, level(-1) + top + 0.02, 0.66]], 0.02], BRASS)
    .can([0.05, 0.06, 0.03], INK, [-0.5, level(-1) + top + 0.015, 0.74], { sides: 14, r: 0.008 }).can([0.05, 0.06, 0.03], INK, [0.28, level(-1) + top + 0.015, 0.66], { sides: 14, r: 0.008 }).ball([0.06], SALT, [0, 0.04, 0], { detail: 14, gloss: 0.7 });
  const spark = part(3, [0, level(3) + 0.36, 0], (group, t, focus) => { group.rotation.y = t * 0.8; group.position.y = level(3) + 0.36 + sin(t * 1.6) * 0.03; group.scale.setScalar(1 + focus * 0.1 + sin(t * 3.1) * 0.012); });
  spark.raw(star(0.4), 0xf5bd6c, 0.8, 0.3);
  part(3, [0, level(3) + 0.4, 0], (group, t) => { group.rotation.y = -t * 1.1; }).raw(star(0.13).translate(0.52, 0.18, 0), ROSE, 0.7, 0.2).raw(star(0.09).translate(-0.44, -0.08, 0.2), SALT, 0.7, 0.2);
}

/* ───────── Vadodara ───────── */
// Laxmi Vilas Palace, a banyan (the tree the city is named after), an auto-rickshaw, and kites going up from the
// roof, as they do all over the city every January.
const STONE = 0xe5c497, TRIM = 0xf6e9cf, SHADE = 0x9a6b4b, LAWN = 0x86ab72;

function home(part) {
  const site = part(-1), palace = part(0, [0, 0, 0]);
  site.can([1.12, 1.12, 0.02], LAWN, [0, 0.012, 0.12], { size: [1.1, 1, 0.95], r: 0.008, sides: 56, gloss: 0.1 });
  site.box([0.34, 0.012, 0.92], 0xf0dfc0, [0.02, 0.026, 0.52], { r: 0.004, cut: 5 }).can([0.2, 0.2, 0.05], TRIM, [0.02, 0.045, 0.5], { r: 0.014 }).can([0.16, 0.16, 0.02], 0x8fc3e6, [0.02, 0.066, 0.5], { r: 0.006, gloss: 0.95 }).can([0.02, 0.03, 0.13], TRIM, [0.02, 0.12, 0.5], { sides: 12 }).ball([0.03], TRIM, [0.02, 0.195, 0.5], { detail: 12 });
  range(6).forEach(i => { const x = (i < 3 ? -1 : 1) * 0.28, z = 0.3 + (i % 3) * 0.28; site.ball([0.055], LEAF, [x + 0.02, 0.06, z], { detail: 12, size: [1, 1.15, 1] }); });

  // One wall with a row of arches cut through it, standing in front of a darker room.
  const arcade = (w, h, n, x, y, z, { span = 0.68, foot = 0.12, wall = STONE } = {}) => {
    const bay = w / n, r = (bay * span) / 2, spring = h * 0.8 - r, holes = range(n).map(i => { const cx = -w / 2 + bay * (i + 0.5), p = new THREE.Path(); p.moveTo(cx - r, h * foot); p.lineTo(cx + r, h * foot); p.lineTo(cx + r, spring); p.absarc(cx, spring, r, 0, PI, false); p.lineTo(cx - r, h * foot); return p; });
    palace.plate([[[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]], 0.045, holes], wall, [x, y, z], { bevel: 0.006, curve: 8 });
  };
  const storey = (w, h, d, x, y, z, n) => { palace.box([w - 0.03, h, d - 0.05], SHADE, [x, y + h / 2, z - 0.02], { r: 0.01, cut: 2 }).box([0.04, h, d], STONE, [x - w / 2 + 0.02, y + h / 2, z], { r: 0.008, cut: 2 }).box([0.04, h, d], STONE, [x + w / 2 - 0.02, y + h / 2, z], { r: 0.008, cut: 2 }); arcade(w, h, n, x, y, z + d / 2); palace.box([w + 0.05, 0.035, d + 0.05], TRIM, [x, y + h + 0.012, z], { r: 0.01, cut: 4 }); };
  // Domes and little pavilions, from the same turned outline.
  const dome = (r, x, y, z, color = TRIM) => palace.turned([[[0, 1.32], [0.05, 1.26], [0.12, 1.16], [0.42, 1.0], [0.78, 0.72], [0.98, 0.38], [0.97, 0.12], [0.86, 0], [0, 0]].map(([a, b]) => [a * r, b * r]).reverse()], color, [x, y, z], { gloss: 0.5, sides: 28 }).can([r * 0.05, r * 0.07, r * 0.42], BRASS, [x, y + r * 1.48, z], { sides: 8, gloss: 0.85 }).ball([r * 0.1], BRASS, [x, y + r * 1.5, z], { detail: 10, gloss: 0.85 });
  const pavilion = (r, x, y, z) => { palace.can([r * 1.15, r * 1.15, 0.022], TRIM, [x, y + 0.011, z], { sides: 20, r: 0.006 }); range(6).forEach(i => palace.can([r * 0.12, r * 0.12, r * 1.5], STONE, [x + cos((i / 6) * PI * 2) * r * 0.82, y + 0.02 + r * 0.75, z + sin((i / 6) * PI * 2) * r * 0.82], { sides: 8, r: 0.004 })); palace.can([r * 1.18, r * 1.1, 0.022], TRIM, [x, y + 0.03 + r * 1.5, z], { sides: 20, r: 0.006 }); dome(r * 0.92, x, y + 0.04 + r * 1.5, z); };

  palace.box([2.1, 0.07, 0.74], TRIM, [0, 0.045, -0.44], { r: 0.014, cut: 8 });
  storey(1.94, 0.34, 0.5, 0, 0.08, -0.5, 11);
  storey(1.3, 0.25, 0.42, 0.02, 0.45, -0.52, 9);
  // The porch, the tower over it, and a dome to each side.
  palace.box([0.42, 0.29, 0.2], SHADE, [0.02, 0.225, -0.17], { r: 0.01 }); arcade(0.46, 0.32, 3, 0.02, 0.08, -0.06, { span: 0.72 }); palace.box([0.52, 0.035, 0.28], TRIM, [0.02, 0.415, -0.16], { r: 0.01 });
  for (const x of [-0.19, 0.23]) palace.box([0.035, 0.32, 0.22], STONE, [x, 0.24, -0.17], { r: 0.008 });
  palace.box([0.3, 0.78, 0.3], STONE, [0.3, 1.1, -0.55], { r: 0.014, cut: 4 });
  range(3).forEach(i => palace.box([0.34, 0.028, 0.34], TRIM, [0.3, 0.86 + i * 0.28, -0.55], { r: 0.008 }));
  range(2).forEach(i => range(2).forEach(k => palace.box([0.075, 0.17, 0.02], 0xffd9a0, [0.235 + k * 0.13, 1.0 + i * 0.28, -0.395], { r: 0.03, lit: 0.8 }).box([0.02, 0.17, 0.075], 0xffd9a0, [0.455, 1.0 + i * 0.28, -0.615 + k * 0.13], { r: 0.008, lit: 0.8 })));
  palace.box([0.4, 0.04, 0.4], TRIM, [0.3, 1.5, -0.55], { r: 0.01 });
  for (const x of [-0.13, 0.13]) for (const z of [-0.13, 0.13]) palace.can([0.024, 0.024, 0.26], STONE, [0.3 + x, 1.64, -0.55 + z], { sides: 10, r: 0.006 });
  palace.box([0.36, 0.035, 0.36], TRIM, [0.3, 1.785, -0.55], { r: 0.01 }); dome(0.165, 0.3, 1.8, -0.55);
  palace.can([0.22, 0.24, 0.1], STONE, [-0.62, 0.5, -0.5], { sides: 28 }); dome(0.225, -0.62, 0.55, -0.5);
  pavilion(0.1, 0.84, 0.46, -0.36); pavilion(0.1, 0.84, 0.46, -0.64); pavilion(0.085, -0.92, 0.46, -0.34); pavilion(0.085, 0.58, 0.74, -0.4);

  // The banyan: roots that reach down from its branches until they are trunks themselves.
  const tree = part(1, [-0.86, 0, 0.52]);
  [[0, 0, 0.085, 0], [0.11, 0.05, 0.045, 0.16], [-0.1, 0.06, 0.05, -0.18], [0.03, -0.1, 0.05, 0.05]].forEach(([x, z, r, lean]) => tree.can([r * 1.5, r, 0.46], 0x8a6a52, [x, 0.23, z], { rot: [0, 0, lean], sides: 10, r: 0.01, gloss: 0.15 }));
  [[0.3, 0.1], [-0.28, 0.12], [0.2, -0.2], [-0.16, -0.24], [0.05, 0.3], [-0.32, -0.08], [0.33, -0.06]].forEach(([x, z], i) => tree.can([0.012, 0.009, 0.36 + (i % 3) * 0.03], 0x9a7a5e, [x, 0.2, z], { sides: 6, r: 0.003, gloss: 0.1 }));
  [[0, 0.56, 0, 0.27], [0.24, 0.5, 0.06, 0.2], [-0.23, 0.5, 0.05, 0.21], [0.06, 0.49, 0.23, 0.18], [-0.04, 0.5, -0.22, 0.2], [0.18, 0.62, -0.1, 0.17], [-0.15, 0.63, 0.02, 0.17]].forEach(([x, y, z, r], i) => tree.ball([r], [LEAF, 0x6d9f78, 0x568769][i % 3], [x, y, z], { size: [1, 0.72, 1], detail: 16, gloss: 0.12 }));

  // The auto-rickshaw, green below and yellow above, ticking over by the gate.
  const auto = part(2, [0.72, 0.02, 0.56], (group, t) => { group.rotation.y = -0.65; group.position.y = 0.02 + Math.abs(sin(t * 11)) * 0.004; });
  auto.box([0.4, 0.13, 0.22], 0x3f8a5a, [-0.02, 0.125, 0], { r: 0.04, bend: 2, gloss: 0.6 }).box([0.12, 0.15, 0.17], 0x3f8a5a, [0.19, 0.15, 0], { r: 0.045, bend: 2, gloss: 0.6 }).box([0.33, 0.045, 0.235], 0xf2c14e, [-0.03, 0.345, 0], { r: 0.022, bend: 2, gloss: 0.6 }).box([0.03, 0.18, 0.22], 0xf2c14e, [-0.185, 0.255, 0], { r: 0.012 });
  for (const z of [-0.095, 0.095]) auto.box([0.018, 0.17, 0.018], INK, [0.105, 0.26, z], { r: 0.005 });
  auto.box([0.014, 0.12, 0.17], 0x9fc4ee, [0.135, 0.275, 0], { r: 0.005, rot: [0, 0, 0.2], gloss: 0.95 }).ball([0.024], 0xffe9b8, [0.255, 0.165, 0], { detail: 10, lit: 1 }).box([0.13, 0.08, 0.16], INK, [-0.09, 0.2, 0], { r: 0.02 });
  [[0.18, 0], [-0.12, 0.1], [-0.12, -0.1]].forEach(([x, z]) => auto.can([0.052, 0.052, 0.034], 0x20243f, [x, 0.052, z], { rot: [PI / 2, 0, 0], sides: 18, r: 0.01 }).can([0.022, 0.022, 0.038], SALT, [x, 0.052, z], { rot: [PI / 2, 0, 0], sides: 12, r: 0.004 }));

  // On the roof, with a kite each.
  const kite = [[0, 0.2], [0.17, 0], [0, -0.2], [-0.17, 0]], tail = [[-0.05, -0.19], [0.05, -0.19], [0, -0.28]];
  [[-0.36, 0.72, -0.36, MADDER, 1.0, 0.36, 0.9], [-0.02, 0.72, -0.38, PERI, 1.36, -0.24, 1.25], [0.86, 0.12, 0.1, BRASS, 1.5, 0.3, 1.05]].forEach(([x, y, z, color, long, lean, pace], i) => {
    palace.pill([0.03, 0.05], [ROSE, SALT, PERI][i], [x, y + 0.055, z], { gloss: 0.4 }).ball([0.028], 0x9a6b4b, [x, y + 0.14, z], { detail: 10 });
    part(3, [x + 0.02, y + 0.12, z + 0.02], (group, t) => { group.rotation.set(0.16 + sin(t * 0.8 * pace + i) * 0.06, 0, lean + sin(t * pace + i * 2) * 0.1); })
      .cord([[[0, 0, 0], [0.05, long * 0.4, 0.03], [0, long, 0]], 0.0045], SALT, [0, 0, 0], { steps: 14 })
      .plate([kite, 0.012], color, [0, long, 0.02], { bevel: 0.003, rot: [0.1, 0, 0.12], gloss: 0.3, lit: 0.15 }).plate([[[0, 0.2], [0.17, 0], [0, 0]], 0.014], [SALT, ROSE, MADDER][i], [0, long, 0.024], { bevel: 0.003, rot: [0.1, 0, 0.12], lit: 0.15 }).plate([tail, 0.01], [SALT, SALT, MADDER][i], [0, long, 0.02], { bevel: 0.002, rot: [0.1, 0, 0.12], lit: 0.15 });
  });
}

export const SETS = { stack, home };
// The stack hangs in space, so it has no ground to stand on.
export const BARE = new Set(['stack']);
