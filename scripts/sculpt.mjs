// Turns signed distance functions into compact meshes. Used offline by bake-bandit.mjs.
import { MeshoptSimplifier } from 'meshoptimizer';

/* ───────── Shapes: each returns the distance from (x, y, z) to its surface ───────── */
const { hypot, max, min, abs, sqrt } = Math;
export const clamp = (v, a, b) => max(a, min(b, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const ball = (x, y, z, cx, cy, cz, r) => hypot(x - cx, y - cy, z - cz) - r;
export const egg = (x, y, z, cx, cy, cz, rx, ry, rz) => {
  const px = x - cx, py = y - cy, pz = z - cz;
  const k0 = hypot(px / rx, py / ry, pz / rz), k1 = hypot(px / (rx * rx), py / (ry * ry), pz / (rz * rz));
  return k1 < 1e-6 ? -min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
};
export const box = (x, y, z, cx, cy, cz, hx, hy, hz, r) => {
  const qx = abs(x - cx) - hx + r, qy = abs(y - cy) - hy + r, qz = abs(z - cz) - hz + r;
  return hypot(max(qx, 0), max(qy, 0), max(qz, 0)) + min(max(qx, qy, qz), 0) - r;
};
// A rod whose radius changes from ra to rb along its length.
export const rod = (x, y, z, a, b, ra, rb = ra) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const t = clamp(((x - a[0]) * bx + (y - a[1]) * by + (z - a[2]) * bz) / (bx * bx + by * by + bz * bz), 0, 1);
  return hypot(x - a[0] - bx * t, y - a[1] - by * t, z - a[2] - bz * t) - mix(ra, rb, t);
};
export const ringY = (x, y, z, cx, cy, cz, R, r) => hypot(hypot(x - cx, z - cz) - R, y - cy) - r;
export const ringX = (x, y, z, cx, cy, cz, R, r) => hypot(hypot(y - cy, z - cz) - R, x - cx) - r;
export const discX = (x, y, z, cx, cy, cz, R, h, r) => {
  const a = hypot(y - cy, z - cz) - R + r, b = abs(x - cx) - h + r;
  return hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0) - r;
};

/* ───────── Fields: distance plus a painted colour, blended together where shapes melt ───────── */
export const hex = value => [(value >> 16) & 255, (value >> 8) & 255, value & 255].map(v => v / 255);
export const paint = (d, color, gloss = 0.3) => ({ d, c: color, g: gloss });
export const join = (a, b, k = 0) => {
  if (!k) return a.d < b.d ? a : b;
  const h = clamp(0.5 + (0.5 * (b.d - a.d)) / k, 0, 1);
  // Colours change over faster than the shape does, so paint edges stay crisp.
  const t = smooth(0.35, 0.65, h);
  return { d: mix(b.d, a.d, h) - k * h * (1 - h), c: a.c.map((v, i) => mix(b.c[i], v, t)), g: mix(b.g, a.g, t) };
};
export const cut = (a, d, k = 0.01) => { const h = clamp(0.5 - (0.5 * (a.d + d)) / k, 0, 1); return { ...a, d: mix(a.d, -d, h) + k * h * (1 - h) }; };

/* ───────── Surface nets: one vertex per crossed cell, then pulled exactly onto the surface ───────── */
export async function sculpt(field, bounds, step, target) {
  const [lo, hi] = bounds;
  const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / step) + 1);
  const [nx, ny, nz] = n, at = (i, j, k) => i + nx * (j + ny * k);
  const grid = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) grid[at(i, j, k)] = field(lo[0] + i * step, lo[1] + j * step, lo[2] + k * step).d;
  const vertex = new Int32Array(nx * ny * nz).fill(-1), positions = [];
  const corners = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edges = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const v = corners.map(([a, b, c]) => grid[at(i + a, j + b, k + c)]);
    const inside = v.reduce((sum, d) => sum + (d < 0), 0);
    if (!inside || inside === 8) continue;
    let sx = 0, sy = 0, sz = 0, count = 0;
    for (const [a, b] of edges) {
      if (v[a] < 0 === v[b] < 0) continue;
      const t = v[a] / (v[a] - v[b]);
      sx += mix(corners[a][0], corners[b][0], t); sy += mix(corners[a][1], corners[b][1], t); sz += mix(corners[a][2], corners[b][2], t); count++;
    }
    vertex[at(i, j, k)] = positions.length / 3;
    positions.push(lo[0] + (i + sx / count) * step, lo[1] + (j + sy / count) * step, lo[2] + (k + sz / count) * step);
  }
  const index = [];
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) index.push(a, c, b, b, c, d); else index.push(a, b, c, b, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const here = grid[at(i, j, k)] < 0;
    if (here !== grid[at(i + 1, j, k)] < 0) quad(vertex[at(i, j - 1, k - 1)], vertex[at(i, j, k - 1)], vertex[at(i, j - 1, k)], vertex[at(i, j, k)], !here);
    if (here !== grid[at(i, j + 1, k)] < 0) quad(vertex[at(i - 1, j, k - 1)], vertex[at(i, j, k - 1)], vertex[at(i - 1, j, k)], vertex[at(i, j, k)], here);
    if (here !== grid[at(i, j, k + 1)] < 0) quad(vertex[at(i - 1, j - 1, k)], vertex[at(i, j - 1, k)], vertex[at(i - 1, j, k)], vertex[at(i, j, k)], !here);
  }
  let count = positions.length / 3;
  let P = new Float32Array(positions);
  const N = new Float32Array(count * 3), C = new Float32Array(count * 3), G = new Float32Array(count);
  const e = 0.0015;
  const gradient = (x, y, z) => { const g = [field(x + e, y, z).d - field(x - e, y, z).d, field(x, y + e, z).d - field(x, y - e, z).d, field(x, y, z + e).d - field(x, y, z - e).d]; const l = hypot(...g) || 1; return g.map(v => v / l); };
  for (let i = 0; i < count; i++) {
    let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], g = null, f = null;
    for (let s = 0; s < 3; s++) { f = field(x, y, z); g = gradient(x, y, z); const move = clamp(f.d, -step, step); x -= g[0] * move; y -= g[1] * move; z -= g[2] * move; }
    f = field(x, y, z); g = gradient(x, y, z);
    P.set([x, y, z], i * 3); N.set(g, i * 3); C.set(f.c, i * 3); G[i] = f.g;
  }
  // Drop triangles where neither shape nor paint needs them.
  await MeshoptSimplifier.ready;
  const attributes = new Float32Array(count * 7);
  for (let i = 0; i < count; i++) attributes.set([N[i * 3], N[i * 3 + 1], N[i * 3 + 2], C[i * 3], C[i * 3 + 1], C[i * 3 + 2], G[i]], i * 7);
  const [simple] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(index), P, 3, attributes, 7, [0.5, 0.5, 0.5, 1.1, 1.1, 1.1, 0.4], null, target * 3, 0.03, ['LockBorder']);
  const remap = new Map(), keep = [];
  const out = Array.from(simple, v => { if (!remap.has(v)) { remap.set(v, keep.length); keep.push(v); } return remap.get(v); });
  const pickOut = (source, size) => { const result = new Float32Array(keep.length * size); keep.forEach((v, i) => result.set(source.subarray(v * size, v * size + size), i * size)); return result; };
  return { position: pickOut(P, 3), normal: pickOut(N, 3), color: pickOut(C, 3), gloss: pickOut(G, 1), index: Uint32Array.from(out) };
}
