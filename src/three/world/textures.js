import * as THREE from 'three';
import { compileScene, keepDrawn } from '../stage.js';

// Fine detail drawn once by the graphics card at start-up, so it is sharp up close without a download. The shaders
// that draw it are long, so they compile in the background with all the others: wait for `ready` before using one.
const TILE_GLSL = /* glsl */`
  uvec2 stir(uvec2 v) { v = v * 1664525u + 1013904223u; v.x += v.y * 1664525u; v.y += v.x * 1664525u; v ^= v >> 16u; v.x += v.y * 1664525u; v.y += v.x * 1664525u; v ^= v >> 16u; return v; }
  vec2 rand2(vec2 cell, float period, uint seed) { uvec2 q = uvec2(ivec2(mod(cell, period))) + seed * uvec2(131u, 977u); return vec2(stir(q)) / 4294967295.0; }
  // Gradient noise that repeats every \`period\` cells, -1 to 1.
  float tile(vec2 p, float period, uint seed) {
    vec2 i = floor(p), f = p - i, u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    #define CORNER(o) dot(normalize(rand2(i + o, period, seed) * 2.0 - 1.0001), f - o)
    return mix(mix(CORNER(vec2(0, 0)), CORNER(vec2(1, 0)), u.x), mix(CORNER(vec2(0, 1)), CORNER(vec2(1, 1)), u.x), u.y) * 1.5;
  }
  float fbm(vec2 p, float period, int octaves, uint seed) { float sum = 0.0, size = 0.5; for (int i = 0; i < octaves; i++) { sum += tile(p, period, seed + uint(i)) * size; p *= 2.0; period *= 2.0; size *= 0.5; } return sum; }
  // Distance to the nearest scattered point, and to the edge between it and the next one.
  vec2 cells(vec2 p, float period, uint seed) {
    vec2 i = floor(p), f = p - i, best = vec2(0.0); float near = 9.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(x, y), r = o + rand2(i + o, period, seed) - f; float d = dot(r, r); if (d < near) { near = d; best = r; } }
    float edge = 9.0;
    for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 o = vec2(x, y), r = o + rand2(i + o, period, seed) - f; if (dot(r - best, r - best) > 1e-5) edge = min(edge, dot(0.5 * (r + best), normalize(r - best))); }
    return vec2(sqrt(near), edge);
  }
`;

export function bakeTexture(renderer, size, body, { anisotropy = 4, uniforms = {} } = {}) {
  const target = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy });
  const scene = new THREE.Scene(), camera = new THREE.Camera(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `varying vec2 vUv;\n${TILE_GLSL}\n${body}\nvoid main() { gl_FragColor = draw(vUv); }`, depthTest: false, depthWrite: false,
  }));
  quad.frustumCulled = false;
  scene.add(quad);
  const into = (place, run) => { renderer.setRenderTarget(place); const result = run(); renderer.setRenderTarget(null); return result; };
  // A shader is compiled for where it draws to, so that has to be set for both.
  target.ready = into(target, () => compileScene(renderer, scene, camera)).then(() => keepDrawn(renderer, () => {
    into(target, () => renderer.render(scene, camera));
    quad.geometry.dispose();
    quad.material.dispose();
  }));
  return target;
}

// Cloud detail, every channel tileable: r billows, g wisps, b broad patches, a fine grain.
export const bakeClouds = (renderer, size) => bakeTexture(renderer, size, /* glsl */`
  vec4 draw(vec2 uv) {
    vec2 bend = vec2(fbm(uv * 5.0, 5.0, 4, 11u), fbm(uv * 5.0, 5.0, 4, 23u));
    vec2 p = uv + bend * 0.055;
    float billow = 0.0, size = 0.52, cellsAt = 6.0;
    for (int i = 0; i < 5; i++) { billow += (1.0 - cells(p * cellsAt, cellsAt, 40u + uint(i)).x) * size; cellsAt *= 2.0; size *= 0.5; }
    float broad = fbm(uv * 4.0 + bend * 0.5, 4.0, 6, 3u), wisp = 1.0 - abs(fbm((uv + bend * 0.11) * 7.0, 7.0, 6, 71u)) * 2.2;
    return vec4(clamp(billow * 0.92, 0.0, 1.0), clamp(wisp, 0.0, 1.0), broad * 0.62 + 0.5, fbm(uv * 48.0, 48.0, 4, 90u) * 0.6 + 0.5);
  }`);

// Salt up close: a tight pack of crystals, each with its own flat facet. rg the way it leans, b how pale it is,
// a a number of its own, for glints.
export const bakeCrystals = (renderer, size) => bakeTexture(renderer, size, /* glsl */`
  vec4 crystal(vec2 p, float period, uint seed) {
    vec2 i = floor(p), f = p - i, best = vec2(0.0), id = vec2(0.0); float near = 9.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(x, y), r = o + rand2(i + o, period, seed) - f; float d = max(abs(r.x + r.y * 0.4), abs(r.y - r.x * 0.4)); if (d < near) { near = d; best = r; id = rand2(i + o, period, seed + 7u); } }
    return vec4(id * 2.0 - 1.0, near, fract(id.x * 7.0 + id.y * 3.0));
  }
  vec4 draw(vec2 uv) {
    vec2 bend = vec2(fbm(uv * 9.0, 9.0, 3, 5u), fbm(uv * 9.0, 9.0, 3, 15u)) * 0.012;
    vec4 big = crystal((uv + bend) * 34.0, 34.0, 1u), mid = crystal((uv - bend) * 78.0, 78.0, 2u), fine = crystal(uv * 170.0, 170.0, 3u);
    float drifts = fbm(uv * 6.0, 6.0, 5, 30u), damp = ease01(drifts * 1.6 + 0.5);
    vec2 lean = big.xy * 0.34 * (1.0 - damp * 0.6) + mid.xy * 0.42 + fine.xy * 0.30;
    float pale = 0.52 + drifts * 0.42 + (0.45 - big.z) * 0.22 + (0.45 - mid.z) * 0.20 + (0.4 - fine.z) * 0.12;
    return vec4(lean * 0.5 + 0.5, clamp(pale, 0.0, 1.0), mid.w);
  }`.replace('vec4 crystal', 'float ease01(float x) { x = clamp(x, 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }\n  vec4 crystal'), { anisotropy: 8 });

// The polygons of the crust from above, for the ground too far away to need real ones: rg slope, b height of the
// rim (0 in the crack), a a random per polygon. `points` is the list that the real polygons are cut from.
export function bakeCrust(renderer, size, { points, columns, rows, period }) {
  const list = new THREE.DataTexture(Float32Array.from(points.flatMap(([x, z, chance]) => [x, z, chance, 0])), columns, rows, THREE.RGBAFormat, THREE.FloatType);
  list.needsUpdate = true;
  const target = bakeTexture(renderer, size, /* glsl */`
    uniform sampler2D uPoints;
    vec3 around(vec2 uv) {
      const float P = ${period.toFixed(1)}, K = 6.2831853 / P;
      vec2 q = uv * P;
      q = q + vec2(0.075 * sin(K * 13.0 * q.y + 1.3) + 0.045 * sin(K * 23.0 * q.x + K * 9.0 * q.y), 0.075 * sin(K * 11.0 * q.x + 0.4) + 0.045 * sin(K * 21.0 * q.y - K * 8.0 * q.x + 2.0));
      ivec2 cell = ivec2(floor(q / vec2(P / ${columns.toFixed(1)}, P / ${rows.toFixed(1)}))), n = ivec2(${columns}, ${rows});
      float f1 = 1e9, f2 = 1e9, id = 0.0; vec2 a = vec2(0.0), b = vec2(0.0);
      for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
        vec4 s = texelFetch(uPoints, ivec2((cell.x + x + n.x * 2) % n.x, (cell.y + y + n.y * 2) % n.y), 0);
        vec2 d = s.xy - q; d -= round(d / P) * P; float l = dot(d, d);
        if (l < f1) { f2 = f1; b = a; f1 = l; a = d; id = s.z; } else if (l < f2) { f2 = l; b = d; }
      }
      float edge = (f2 - f1) / (2.0 * length(b - a));
      return vec3(edge < 0.055 ? edge / 0.055 : max(0.0, 1.0 - (edge - 0.055) / 0.24), id, edge);
    }
    vec4 draw(vec2 uv) {
      const float e = 1.0 / ${size.toFixed(1)};
      vec3 here = around(uv);
      return vec4(clamp((around(uv + vec2(e, 0.0)).x - around(uv - vec2(e, 0.0)).x) * ${(size / 460).toFixed(3)}, -1.0, 1.0) * 0.5 + 0.5, clamp((around(uv + vec2(0.0, e)).x - around(uv - vec2(0.0, e)).x) * ${(size / 460).toFixed(3)}, -1.0, 1.0) * 0.5 + 0.5, here.x, here.y);
    }`, { anisotropy: 12, uniforms: { uPoints: { value: list } } });
  return target;
}
