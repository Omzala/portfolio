import * as THREE from 'three';

// Small seeded random, so the desert, the stars and the clouds come out the same on every visit.
export function seeded(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A tileable noise texture with four octave mixes in its channels: r broad, g medium, b fine, a wispy.
// Shaders read a whole fbm from one or two fetches instead of computing noise per pixel.
export function createNoiseTexture(size = 256) {
  const random = seeded(23);
  const smooth = t => t * t * t * (t * (t * 6 - 15) + 10);
  const layer = cells => {
    const lattice = Float32Array.from({ length: cells * cells }, random);
    const out = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
      const fy = (y / size) * cells, iy = Math.floor(fy), ty = smooth(fy - iy);
      const row0 = (iy % cells) * cells, row1 = ((iy + 1) % cells) * cells;
      for (let x = 0; x < size; x++) {
        const fx = (x / size) * cells, ix = Math.floor(fx), tx = smooth(fx - ix);
        const x0 = ix % cells, x1 = (ix + 1) % cells;
        const top = lattice[row0 + x0] + (lattice[row0 + x1] - lattice[row0 + x0]) * tx;
        const bottom = lattice[row1 + x0] + (lattice[row1 + x1] - lattice[row1 + x0]) * tx;
        out[y * size + x] = top + (bottom - top) * ty;
      }
    }
    return out;
  };
  const octaves = [4, 8, 16, 32, 64, 128].map(layer);
  const mix = weights => i => weights.reduce((sum, weight, o) => sum + weight * octaves[o][i], 0) / weights.reduce((a, b) => a + b, 0);
  const channels = [mix([5, 3, 1.6, 0.8, 0.4, 0.2]), mix([0, 5, 3, 1.6, 0.8, 0.4]), mix([0, 0, 0, 4, 3, 2]), mix([1, 1, 2, 2, 1, 1])];
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) for (let c = 0; c < 4; c++) data[i * 4 + c] = channels[c](i) * 255;
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}
