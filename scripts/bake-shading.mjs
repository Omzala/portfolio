// Works out how much sky each vertex of the painted models can see, and writes src/assets/shading.bin (the
// project miniatures) and src/assets/ship.bin (the mothership).
//   npm i --no-save three-mesh-bvh && node scripts/bake-shading.mjs
// Run it again after changing anything in src/three/world/miniatures or src/three/ship.js. `miniatures` or `ship`
// does only that file, and `miniatures <id>` only that model, keeping the rest as they are. Each file starts with one
// vertex count per model; the site ignores shading whose count no longer matches its model.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { MINIATURES, buildMiniature } from '../src/three/world/miniatures/index.js';
import { readBandit } from '../src/three/world/bandit.js';
import { BRIDGE, buildShip } from '../src/three/ship.js';

const RAYS = 56, ray = new THREE.Ray(), n = new THREE.Vector3();
const rays = Array.from({ length: RAYS }, (_, s) => { const a = s * 2.39996, b = 1 - (2 * (s + 0.5)) / RAYS, flat = Math.sqrt(1 - b * b); return new THREE.Vector3(Math.cos(a) * flat, b, Math.sin(a) * flat); });

// One byte per vertex for every part in `parts`, each a { geometry, pivot }. `around` only casts shade.
function shade(parts, reach, around = []) {
  const position = [], index = [];
  for (const { geometry, pivot } of [...parts, ...around]) {
    const base = position.length / 3, p = geometry.attributes.position;
    for (let i = 0; i < p.count; i++) position.push(p.getX(i) + pivot[0], p.getY(i) + pivot[1], p.getZ(i) + pivot[2]);
    for (let i = 0; i < geometry.index.count; i++) index.push(geometry.index.getX(i) + base);
  }
  const whole = new THREE.BufferGeometry();
  whole.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  whole.setIndex(index);
  const bvh = new MeshBVH(whole);
  return parts.map(({ geometry, pivot }) => {
    const p = geometry.attributes.position, normals = geometry.attributes.normal, open = new Uint8Array(p.count);
    for (let i = 0; i < p.count; i++) {
      n.fromBufferAttribute(normals, i);
      ray.origin.set(p.getX(i) + pivot[0], p.getY(i) + pivot[1], p.getZ(i) + pivot[2]).addScaledVector(n, 0.004);
      let hidden = 0;
      for (const way of rays) {
        ray.direction.copy(way).add(n).normalize();
        const hit = bvh.raycastFirst(ray, THREE.DoubleSide);
        if (hit && hit.distance < reach) hidden += 1 - (hit.distance / reach) ** 0.55;
      }
      open[i] = Math.round(Math.min(1, Math.max(0, 1 - hidden / RAYS)) * 255);
    }
    return open;
  });
}
function save(file, names, models, started) {
  const counts = models.map(arrays => arrays.reduce((sum, array) => sum + array.length, 0));
  const bytes = Buffer.concat([Buffer.from(Uint32Array.from(counts).buffer), ...models.flat().map(array => Buffer.from(array.buffer))]);
  writeFileSync(new URL(`../src/assets/${file}`, import.meta.url), bytes);
  console.log(`${file}:`, names.map((name, i) => `${name} ${counts[i]}`).join(', '), `= ${(bytes.length / 1024).toFixed(0)} KB in ${((Date.now() - started) / 1000).toFixed(1)}s`);
}

const [, , only, wanted] = process.argv;
if (wanted && !MINIATURES.includes(wanted)) throw new Error(`No miniature called ${wanted}. There is: ${MINIATURES.join(', ')}`);
if (only !== 'ship') {
  const started = Date.now(), url = new URL('../src/assets/shading.bin', import.meta.url), before = wanted && existsSync(url) ? readFileSync(url) : null;
  const counts = before ? new Uint32Array(before.buffer.slice(before.byteOffset, before.byteOffset + MINIATURES.length * 4)) : [];
  // The shading already in the file for one model, if it is still for that model.
  const kept = (id, parts) => {
    const i = MINIATURES.indexOf(id), from = MINIATURES.length * 4 + counts.slice(0, i).reduce((sum, count) => sum + count, 0);
    return id !== wanted && counts[i] === parts.reduce((sum, { geometry }) => sum + geometry.attributes.position.count, 0) ? [new Uint8Array(before.subarray(from, from + counts[i]))] : null;
  };
  save('shading.bin', MINIATURES, MINIATURES.map(id => { const parts = buildMiniature(id, 0xffffff); return (before && kept(id, parts)) || shade(parts, 0.75); }), started);
}
if (only !== 'miniatures') {
  const started = Date.now(), ship = buildShip(), at = [0, 0, 0];
  // The helmet that makes the bridge shades the hull around it. The parts that move are shaded on their own.
  const file = readFileSync(new URL('../src/assets/bandit.bin', import.meta.url));
  const { helmet } = readBandit(file.buffer.slice(file.byteOffset, file.byteOffset + file.length));
  helmet.translate(0, -BRIDGE.middle, 0).rotateY(Math.PI / 2).scale(BRIDGE.size, BRIDGE.size, BRIDGE.size).translate(BRIDGE.x, BRIDGE.y, 0);
  save('ship.bin', Object.keys(ship), Object.entries(ship).map(([name, geometry]) => shade([{ geometry, pivot: at }], name === 'hull' ? 0.9 : 0.6, name === 'hull' ? [{ geometry: helmet, pivot: at }] : [])), started);
}
