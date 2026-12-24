// Sculpts Bandit, the raccoon astronaut, and writes src/assets/bandit.bin.
//   npm i --no-save meshoptimizer three-mesh-bvh && node scripts/bake-bandit.mjs
// The result is committed, so this only needs to run again when the character changes.
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { box, cut, discX, egg, hex, join, mix, paint, ringY, rod, sculpt, smooth } from './sculpt.mjs';

const RED = hex(0xc8382b), WHITE = hex(0xf5f3f0), INDIGO = hex(0x262f66), FUR = hex(0x918da8), MASK = hex(0x25223c), LIGHT = hex(0xf1eff5), BLACK = hex(0x131119);
const { abs, hypot, sin, max, min, atan2, asin, exp } = Math;
const blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t));

function torso(x, y, z) {
  const fold = 0.006 * sin(y * 52) * smooth(0.46, 0.54, y) * (1 - smooth(0.7, 0.8, y));
  const suit = join(paint(egg(x, y, z, 0, 0.86, 0, 0.45, 0.44, 0.375), RED, 0.25), paint(egg(x, y, z, 0, 0.55, 0, 0.43, 0.27, 0.365), RED, 0.25), 0.16);
  suit.d += fold;
  const f = join(suit, paint(max(suit.d - 0.018, abs(y - 0.6) - 0.034), INDIGO, 0.4), 0.006);
  return join(f, paint(ringY(x, y, z, 0, 1.17, 0, 0.385, 0.075), WHITE, 0.7), 0.02);
}

function leg(x, y, z) {
  const fold = 0.006 * sin(y * 64) * smooth(0.2, 0.26, y) * (1 - smooth(0.36, 0.42, y));
  let f = paint(rod(x, y, z, [0.2, 0.47, 0], [0.215, 0.2, 0.01], 0.185, 0.16) + fold, RED, 0.25);
  let boot = join(paint(egg(x, y, z, 0.225, 0.12, 0.05, 0.16, 0.125, 0.22), WHITE, 0.55), paint(box(x, y, z, 0.225, 0.055, 0.055, 0.16, 0.055, 0.22, 0.05), WHITE, 0.55), 0.07);
  if (y < 0.05) boot = { ...boot, c: blend(INDIGO, WHITE, smooth(0.036, 0.046, y)) };
  f = join(f, boot, 0.02);
  return join(f, paint(ringY(x, y, z, 0.216, 0.225, 0.012, 0.142, 0.042), INDIGO, 0.4), 0.008);
}

function upperArm(x, y, z) {
  return paint(rod(x, y, z, [0, 0, 0], [0, -0.3, 0], 0.148, 0.13) + 0.004 * sin(y * 70) * (1 - smooth(-0.26, -0.2, y)), RED, 0.25);
}

function foreArm(x, y, z) {
  let f = paint(rod(x, y, z, [0, 0, 0], [0, -0.2, 0], 0.136, 0.12) + 0.004 * sin(y * 70) * smooth(-0.1, -0.04, y), RED, 0.25);
  const grooves = [-0.05, 0.005, 0.06].reduce((sum, at) => sum + exp(-(((x - at) / 0.011) ** 2)), 0) * 0.012 * (1 - smooth(-0.42, -0.36, y));
  let glove = paint(egg(x, y, z, 0.004, -0.36, 0.012, 0.128, 0.142, 0.108) + grooves, WHITE, 0.4);
  glove = join(glove, paint(rod(x, y, z, [-0.075, -0.315, 0.05], [-0.13, -0.385, 0.105], 0.052, 0.046), WHITE, 0.4), 0.035);
  f = join(f, glove, 0.01);
  return join(f, paint(ringY(x, y, z, 0, -0.235, 0, 0.108, 0.044), INDIGO, 0.4), 0.008);
}

function pack(x, y, z) {
  let f = paint(box(x, y, z, 0, 0.02, 0.02, 0.3, 0.32, 0.13, 0.09), WHITE, 0.6);
  f = join(f, paint(box(x, y, z, 0, 0.13, -0.115, 0.07, 0.1, 0.03, 0.02), INDIGO, 0.6), 0.01);
  for (const side of [-1, 1]) {
    const tank = rod(x, y, z, [side * 0.225, -0.2, -0.13], [side * 0.225, 0.2, -0.13], 0.122);
    const c = y > 0.235 ? RED : abs(abs(y) - 0.12) < 0.02 ? INDIGO : WHITE;
    f = join(f, paint(tank - (abs(abs(y) - 0.12) < 0.02 ? 0.006 : 0), c, 0.7), 0.012);
    f = join(f, paint(ringY(x, y, z, side * 0.225, -0.31, -0.13, 0.078, 0.032), INDIGO, 0.6), 0.006);
  }
  return f;
}

const C = 0.64, R = 0.76;
function helmet(x, y, z) {
  y -= C;
  const r = hypot(x, y, z) || 1e-6;
  const u = atan2(x, z) * R, v = asin(max(-1, min(1, y / r))) * R + 0.015;
  const qx = abs(u) - 0.6 + 0.36, qy = abs(v) - 0.45 + 0.36;
  const opening = z < -0.1 ? 1 : hypot(max(qx, 0), max(qy, 0)) + min(max(qx, qy), 0) - 0.36;
  let f = paint(abs(r - R + 0.0225) - 0.0225, abs(x) < 0.075 && y > 0 && opening > 0.02 ? RED : WHITE, 0.8);
  for (const side of [-1, 1]) {
    f = join(f, paint(rod(x, y, z, [side * 0.42, 0.5, -0.04], [side * 0.585, 0.79, -0.06], 0.235, 0.125), WHITE, 0.8), 0.11);
    const inner = rod(x, y, z, [side * 0.445, 0.575, 0.15], [side * 0.578, 0.79, 0.07], 0.105, 0.05);
    // Hollowed out where the ear stands clear of the helmet; over the thin shell itself it is only painted.
    if (inner < 0.02) f = { d: f.d + 0.03 * smooth(0.02, -0.04, inner) * smooth(R + 0.01, R + 0.07, r), c: blend(f.c, INDIGO, smooth(0.006, -0.006, inner)), g: 0.3 };
  }
  for (const side of [-1, 1]) {
    f = join(f, paint(discX(x, y, z, side * 0.765, -0.03, -0.02, 0.2, 0.06, 0.035), hypot(y + 0.03, z + 0.02) < 0.1 ? WHITE : RED, 0.7), 0.01);
  }
  f.d = max(f.d, R - 0.045 - r);
  if (r < R - 0.03) f.c = WHITE;
  f = cut(f, opening, 0.02);
  if (z > -0.1) f = join(f, paint(hypot(opening, r - R + 0.012) - 0.04, INDIGO, 0.55), 0.004);
  return f;
}

function head(x, y, z) {
  y -= C;
  const side = x < 0 ? -1 : 1, ax = abs(x);
  let f = paint(egg(x, y, z, 0, -0.02, 0, 0.5, 0.45, 0.43), FUR, 0.12);
  f = join(f, paint(egg(ax, y, z, 0.31, -0.15, 0.13, 0.23, 0.19, 0.22), FUR, 0.12), 0.12);
  f = join(f, paint(egg(x, y, z, 0, 0.15, 0.15, 0.36, 0.25, 0.28), FUR, 0.12), 0.16);
  // Painted markings: brows, mask, the streak down the nose and pale cheeks. three/world/bandit.js paints all of
  // this again per pixel; here it only has to be close.
  if (z > 0.02) {
    const wobble = 0.012 * sin(ax * 60 + y * 44) + 0.008 * sin(ax * 90 - y * 70);
    const turn = (cx, cy, a, rx, ry) => { const dx = ax - cx, dy = y - cy; return hypot((dx * Math.cos(a) + dy * Math.sin(a)) / rx, (dy * Math.cos(a) - dx * Math.sin(a)) / ry) - 1 + wobble * 4; };
    const on = (d, w = 0.09) => smooth(w, -w, d);
    f.c = blend(f.c, LIGHT, on(turn(0.36, -0.2, -0.5, 0.2, 0.16)));
    f.c = blend(f.c, LIGHT, on(turn(0.235, 0.165, -0.32, 0.2, 0.085)));
    f.c = blend(f.c, MASK, on(turn(0.215, 0.015, -0.42, 0.215, 0.13)));
    f.c = blend(f.c, MASK, on(turn(0.36, -0.07, -0.75, 0.16, 0.085)));
    f.c = blend(f.c, MASK, smooth(0.052, 0.036, ax - max(0, y - 0.05) * 0.12 + wobble * 0.5) * smooth(-0.06, 0, y) * smooth(0.42, 0.34, y));
  }
  f = join(f, paint(egg(x, y, z, 0, -0.175, 0.38, 0.185, 0.128, 0.19), LIGHT, 0.12), 0.07);
  f = join(f, paint(egg(x, y, z, 0, -0.265, 0.33, 0.125, 0.085, 0.13), LIGHT, 0.12), 0.05);
  // Shallow sockets for the eyes to sit in.
  f.d += 0.03 * exp(-(((ax - 0.2) / 0.1) ** 2) - ((y - 0.03) / 0.1) ** 2) * smooth(0.2, 0.35, z);
  return join(f, paint(egg(x, y, z, 0, -0.1, 0.565, 0.07, 0.05, 0.05), BLACK, 0.95), 0.006);
}

const TAIL = 1.3;
function tail(x, y, z) {
  const t = max(0, min(1, y / TAIL)), turn = atan2(z, x);
  const radius = 0.07 + 0.165 * sin(Math.PI * min(1, t * 0.9 + 0.06)) ** 0.75;
  const tuft = 0.008 * sin(turn * 7 + y * 15);
  const end = y < 0 ? -y : y > TAIL ? y - TAIL : 0;
  const d = (hypot(x, z, end) - radius + tuft) * 0.8;
  const edge = y + 0.02 * sin(turn * 7) + 0.014 * sin(turn * 13 + 1.7), phase = ((edge + 0.06) / 0.23) % 1;
  const dark = y > TAIL - 0.12 ? 1 : smooth(0.5, 0.56, phase) * smooth(1, 0.94, phase);
  return paint(d, blend(FUR, MASK, dark), 0.1);
}

const PARTS = {
  torso: { field: torso, box: [[-0.62, 0.2, -0.55], [0.62, 1.32, 0.56]], step: 0.022, tris: 2000, pivot: [0, 0.5, 0] },
  leg: { field: leg, box: [[-0.05, -0.06, -0.27], [0.47, 0.72, 0.36]], step: 0.022, tris: 1000, pivot: [0.205, 0.47, 0] },
  upperArm: { field: upperArm, box: [[-0.22, -0.5, -0.22], [0.22, 0.22, 0.22]], step: 0.022, tris: 520, pivot: [0, 0, 0] },
  foreArm: { field: foreArm, box: [[-0.24, -0.57, -0.2], [0.2, 0.2, 0.22]], step: 0.018, tris: 1100, pivot: [0, 0, 0] },
  pack: { field: pack, box: [[-0.42, -0.42, -0.32], [0.42, 0.42, 0.22]], step: 0.022, tris: 1300, pivot: [0, 0, 0] },
  helmet: { field: helmet, box: [[-0.92, -0.2, -0.86], [0.92, 1.68, 0.86]], step: 0.019, tris: 8600, pivot: [0, 0, 0] },
  head: { field: head, box: [[-0.62, 0.08, -0.5], [0.62, 1.16, 0.68]], step: 0.024, tris: 3600, pivot: [0, 0, 0] },
  tail: { field: tail, box: [[-0.32, -0.16, -0.32], [0.32, 1.58, 0.32]], step: 0.024, tris: 1900, pivot: [0, 0, 0] },
};
// Where each part sits at rest, for working out which nooks the light can't reach.
export const REST = { torso: [0, 0.5, 0], leg: [0.205, 0.47, 0], upperArm: [0.47, 1.0, 0], foreArm: [0.6, 0.72, 0], pack: [0, 0.86, -0.46], helmet: [0, 1.17, 0], head: [0, 1.17, 0], tail: [0, 0.5, -0.36] };

const started = Date.now();
const meshes = Object.fromEntries(await Promise.all(Object.entries(PARTS).map(async ([name, part]) => {
  const mesh = await sculpt(part.field, part.box, part.step, part.tris);
  for (let i = 0; i < mesh.position.length; i++) mesh.position[i] -= part.pivot[i % 3];
  return [name, mesh];
})));

/* ───────── Ambient occlusion against the assembled figure ───────── */
const solid = names => {
  const position = [], index = [];
  for (const name of names) for (const side of ['leg', 'upperArm', 'foreArm'].includes(name) ? [1, -1] : [1]) {
    const { position: p, index: t } = meshes[name], at = REST[name], base = position.length / 3;
    const lean = name === 'upperArm' || name === 'foreArm' ? 0.42 : 0;
    for (let i = 0; i < p.length; i += 3) {
      const x = p[i] * Math.cos(lean) - p[i + 1] * Math.sin(lean), y = p[i] * Math.sin(lean) + p[i + 1] * Math.cos(lean);
      position.push(side * (x + at[0]), y + at[1], p[i + 2] + at[2]);
    }
    for (let i = 0; i < t.length; i += 3) index.push(...(side > 0 ? [t[i], t[i + 1], t[i + 2]] : [t[i], t[i + 2], t[i + 1]]).map(v => v + base));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  return new MeshBVH(geometry);
};
const everything = Object.keys(PARTS).filter(name => name !== 'tail');
const RAYS = 96, REACH = 0.55, ray = new THREE.Ray(), n = new THREE.Vector3(), d = new THREE.Vector3();
for (const [name, mesh] of Object.entries(meshes)) {
  // The visor lets light in, so the face is not shaded by its own helmet; the tail moves too much to be shaded by the body.
  const bvh = name === 'tail' ? null : solid(name === 'head' ? ['head'] : everything);
  const count = mesh.position.length / 3, ao = (mesh.ao = new Float32Array(count).fill(1));
  if (!bvh) continue;
  const lean = name === 'upperArm' || name === 'foreArm' ? 0.42 : 0, turn = new THREE.Matrix4().makeRotationZ(lean);
  for (let i = 0; i < count; i++) {
    n.fromArray(mesh.normal, i * 3).transformDirection(turn);
    ray.origin.fromArray(mesh.position, i * 3).applyMatrix4(turn).add(d.fromArray(REST[name])).addScaledVector(n, 0.006);
    let hidden = 0;
    for (let s = 0; s < RAYS; s++) {
      const a = s * 2.39996, b = 1 - (2 * (s + 0.5)) / RAYS, flat = Math.sqrt(1 - b * b);
      ray.direction.set(Math.cos(a) * flat, b, Math.sin(a) * flat).add(n).normalize();
      const hit = bvh.raycastFirst(ray, THREE.DoubleSide);
      if (hit && hit.distance < REACH) hidden += 1 - (hit.distance / REACH) ** 0.6;
    }
    ao[i] = 1 - hidden / RAYS;
  }
  // Two passes over the neighbours take the noise out of the shading.
  for (let pass = 0; pass < 2; pass++) {
    const sum = Float32Array.from(ao, v => v * 2), weight = new Float32Array(count).fill(2);
    for (let i = 0; i < mesh.index.length; i += 3) for (let a = 0; a < 3; a++) { const p = mesh.index[i + a], q = mesh.index[i + ((a + 1) % 3)]; sum[p] += ao[q]; sum[q] += ao[p]; weight[p]++; weight[q]++; }
    for (let i = 0; i < count; i++) ao[i] = sum[i] / weight[i];
  }
}

/* ───────── Pack: 16-bit positions, octahedral normals, 8-bit paint ───────── */
const chunks = [], header = {};
let offset = 0;
const push = array => { const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength); const padded = Buffer.alloc(Math.ceil(bytes.length / 4) * 4); bytes.copy(padded); chunks.push(padded); const at = offset; offset += padded.length; return at; };
let triangles = 0, vertices = 0;
for (const [name, mesh] of Object.entries(meshes)) {
  const count = mesh.position.length / 3, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  mesh.position.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); });
  const size = hi.map((v, i) => v - lo[i]);
  const position = Uint16Array.from(mesh.position, (v, i) => Math.round(((v - lo[i % 3]) / size[i % 3]) * 65535));
  const normal = new Int8Array(count * 2), color = new Uint8Array(count * 4);
  const extra = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    const [x, y, z] = mesh.normal.subarray(i * 3, i * 3 + 3), l = abs(x) + abs(y) + abs(z);
    let u = x / l, v = y / l;
    if (z < 0) [u, v] = [(1 - abs(v)) * (u < 0 ? -1 : 1), (1 - abs(u)) * (v < 0 ? -1 : 1)];
    normal.set([Math.round(u * 127), Math.round(v * 127)], i * 2);
    color.set([...mesh.color.subarray(i * 3, i * 3 + 3)].map(value => Math.round(min(1, max(0, value)) * 255)).concat(Math.round(mesh.gloss[i] * 255)), i * 4);
    extra[i] = Math.round(mesh.ao[i] * 255);
  }
  header[name] = { count, lo: lo.map(v => +v.toFixed(5)), size: size.map(v => +v.toFixed(5)), position: push(position), normal: push(normal), color: push(color), ao: push(extra), triangles: mesh.index.length / 3, index: push(Uint16Array.from(mesh.index)) };
  triangles += mesh.index.length / 3; vertices += count;
}
const json = Buffer.from(JSON.stringify(header));
const lead = Buffer.alloc(4 + Math.ceil(json.length / 4) * 4, 32);
lead.writeUInt32LE(lead.length - 4, 0);
json.copy(lead, 4);
const file = Buffer.concat([lead, ...chunks]);
writeFileSync(new URL('../src/assets/bandit.bin', import.meta.url), file);
console.log(Object.entries(meshes).map(([name, mesh]) => `${name} ${mesh.index.length / 3}`).join(', '));
console.log(`${triangles} triangles, ${vertices} vertices, ${(file.length / 1024).toFixed(0)} KB, ${((Date.now() - started) / 1000).toFixed(1)}s`);
