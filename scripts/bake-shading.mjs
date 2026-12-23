// Works out how much sky each vertex of the project miniatures can see, and writes src/assets/shading.bin.
//   npm i --no-save three-mesh-bvh && node scripts/bake-shading.mjs
// Run it again after changing anything in src/three/world/miniatures. The file starts with one vertex count
// per miniature; the site ignores shading whose count no longer matches its model.
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { MINIATURES, buildMiniature } from '../src/three/world/miniatures/index.js';

const RAYS = 56, REACH = 0.75, started = Date.now();
const ray = new THREE.Ray(), n = new THREE.Vector3(), counts = [], bytes = [];
const rays = Array.from({ length: RAYS }, (_, s) => { const a = s * 2.39996, b = 1 - (2 * (s + 0.5)) / RAYS, flat = Math.sqrt(1 - b * b); return new THREE.Vector3(Math.cos(a) * flat, b, Math.sin(a) * flat); });
for (const id of MINIATURES) {
  const parts = buildMiniature(id, 0xffffff), position = [], index = [];
  for (const { geometry, pivot } of parts) {
    const base = position.length / 3, p = geometry.attributes.position;
    for (let i = 0; i < p.count; i++) position.push(p.getX(i) + pivot[0], p.getY(i) + pivot[1], p.getZ(i) + pivot[2]);
    for (let i = 0; i < geometry.index.count; i++) index.push(geometry.index.getX(i) + base);
  }
  const whole = new THREE.BufferGeometry();
  whole.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  whole.setIndex(index);
  const bvh = new MeshBVH(whole);
  let count = 0;
  for (const { geometry, pivot } of parts) {
    const p = geometry.attributes.position, normals = geometry.attributes.normal, ao = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) {
      n.fromBufferAttribute(normals, i);
      ray.origin.set(p.getX(i) + pivot[0], p.getY(i) + pivot[1], p.getZ(i) + pivot[2]).addScaledVector(n, 0.004);
      let hidden = 0;
      for (const way of rays) {
        ray.direction.copy(way).add(n).normalize();
        const hit = bvh.raycastFirst(ray, THREE.DoubleSide);
        if (hit && hit.distance < REACH) hidden += 1 - (hit.distance / REACH) ** 0.55;
      }
      ao[i] = 1 - hidden / RAYS;
    }
    bytes.push(Uint8Array.from(ao, v => Math.round(Math.min(1, Math.max(0, v)) * 255)));
    count += p.count;
  }
  counts.push(count);
}
const file = Buffer.concat([Buffer.from(Uint32Array.from(counts).buffer), ...bytes.map(array => Buffer.from(array.buffer))]);
writeFileSync(new URL('../src/assets/shading.bin', import.meta.url), file);
console.log(MINIATURES.map((id, i) => `${id} ${counts[i]}`).join(', '), `= ${(file.length / 1024).toFixed(0)} KB in ${((Date.now() - started) / 1000).toFixed(1)}s`);
