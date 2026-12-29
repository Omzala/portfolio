import * as THREE from 'three';
import { vinyl } from './bandit.js';
import { seeded } from './noise.js';
import { applyShading, buildMiniature } from './miniatures/index.js';

// Sunrise over home. Every January the whole of Gujarat goes up to its roofs to fly paper kites, so that is what is in
// the sky on the way down: Vadodara on an island in the clouds, and kites all the way to the ground.
const PAPER = [[0xc8382b, 0xf6f4f7, 0xf0b768], [0x8fa3e6, 0xf6f4f7, 0xc8382b], [0xf0b768, 0xc8382b, 0xf6f4f7], [0xf2b9aa, 0x2f3b78, 0xf6f4f7], [0xf6f4f7, 0xc8382b, 0x8fa3e6], [0x5fa58c, 0xf0b768, 0xf6f4f7]];

// Where a kite is at any moment, for the paper and for its string alike: wandering about its own patch of sky.
const FLIGHT = /* glsl */`
  attribute vec4 aHome;      // xyz, and a number of its own
  attribute vec2 aShape;     // size, pattern
  uniform float uTime, uLaunch, uHeld;
  uniform vec3 uFrom, uHand, uAloft;
  vec3 drift(float t, float own) { return vec3(sin(t * 0.52 + own * 40.0) * 1.1 + sin(t * 1.27 + own * 71.0) * 0.38, sin(t * 0.71 + own * 53.0) * 0.8 + sin(t * 1.63 + own * 19.0) * 0.22, cos(t * 0.43 + own * 29.0) * 0.7); }
  vec3 kiteAt(float t) {
    vec3 at = aHome.xyz + drift(t, aHome.w) * aShape.x;
    // The first one belongs to whoever writes: it climbs from behind the form, swinging from side to side, to join the rest.
    if (aHome.w == 0.0) { float s = uLaunch * uLaunch * (3.0 - 2.0 * uLaunch); at = mix(uFrom, at, s) + vec3(sin(uLaunch * 11.0) * (1.0 - uLaunch) * 1.4, 0.0, 0.0); }
    // The second is on the string Bandit is holding.
    if (aHome.w == 1.0) at = uAloft + drift(t, 0.37) * 0.13;
    return at;
  }
  bool absent() { return (aHome.w == 0.0 && uLaunch <= 0.0) || (aHome.w == 1.0 && uHeld <= 0.0); }
`;
const PAPER_VERTEX = /* glsl */`
  attribute vec3 aOne, aTwo, aThree;
  varying vec2 vAt; varying vec3 vNormal, vEye, vOne, vTwo, vThree; varying float vKind;
  ${FLIGHT}
  void main() {
    vec3 here = kiteAt(uTime), pace = (kiteAt(uTime + 0.08) - here) / 0.08;
    // It banks into its own movement, and leans back on the wind.
    float roll = clamp(-pace.x * 0.42, -0.9, 0.9) + sin(uTime * 2.1 + aHome.w * 60.0) * 0.06, pitch = -0.32 + clamp(pace.y * 0.12, -0.3, 0.3);
    vec3 p = position * vec3(0.92, 1.0, 1.0) * aShape.x, n = normalize(vec3(position.x * 0.5, 0.0, 1.0));
    float c = cos(roll), s = sin(roll), cp = cos(pitch), sp = sin(pitch);
    p = vec3(p.x, p.y * cp - p.z * sp, p.y * sp + p.z * cp); p = vec3(p.x * c - p.y * s, p.x * s + p.y * c, p.z);
    n = vec3(n.x, n.y * cp - n.z * sp, n.y * sp + n.z * cp); n = vec3(n.x * c - n.y * s, n.x * s + n.y * c, n.z);
    vec4 at = viewMatrix * vec4(here + p, 1.0);
    vAt = position.xy; vNormal = n; vEye = here + p - cameraPosition; vKind = aShape.y; vOne = aOne; vTwo = aTwo; vThree = aThree;
    gl_Position = absent() ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * at;
  }
`;
const PAPER_FRAGMENT = /* glsl */`
  varying vec2 vAt; varying vec3 vNormal, vEye, vOne, vTwo, vThree; varying float vKind;
  uniform vec3 uSunDir, uAir; uniform float uHaze, uMist;
  float cut(float d) { return clamp(0.5 - d / max(fwidth(d), 0.0005), 0.0, 1.0); }
  void main() {
    vec2 p = vAt; float round_ = length(p - vec2(0.0, 0.12)), fin = step(p.y, -1.001);
    // The usual patterns, pasted together out of three papers: halves, a band, quarters, a moon, a chevron.
    float halves = cut(p.x), band = cut(abs(p.y) - 0.2), quarters = cut(p.x * p.y * 2.0), moon = cut(round_ - 0.36), chevron = cut(abs(p.y - abs(p.x) * 0.55 + 0.05) - 0.15);
    vec3 c = vKind < 0.5 ? mix(mix(vOne, vTwo, halves), vThree, cut(round_ - 0.2)) : vKind < 1.5 ? mix(vOne, vTwo, band) : vKind < 2.5 ? mix(vOne, vTwo, quarters) : vKind < 3.5 ? mix(vOne, vTwo, moon) : mix(vOne, vTwo, chevron);
    c = mix(c, vTwo, fin);
    // Two bamboo spars: one straight down the middle, one bent across.
    float spar = max(cut(abs(p.x) - 0.014), cut(abs(p.y - 0.46 * (1.0 - p.x * p.x * 1.15)) - 0.014)) * (1.0 - fin);
    vec3 view = normalize(vEye), n = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0);
    // Paper lets light through, so a kite near the Sun glows.
    float behind = pow(max(dot(view, uSunDir), 0.0), 7.0), lit = 0.60 + 0.30 * max(dot(n, normalize(vec3(-0.4, 0.7, 0.6))), 0.0);
    c *= lit + behind * 0.75; c += vec3(1.0, 0.82, 0.55) * behind * 0.12;
    c = mix(c, vec3(0.30, 0.16, 0.10), spar * 0.6);
    gl_FragColor = vec4(mix(c, uAir, max(1.0 - exp(-length(vEye) * uHaze), uMist)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
const STRING_VERTEX = /* glsl */`
  varying float vAlong;
  uniform vec2 uSize;
  ${FLIGHT}
  vec4 onString(vec3 top, vec3 foot, float s) { vec3 at = mix(top, foot, s); at.y -= sin(s * 3.14159) * min(1.6, distance(top, foot) * 0.09); return projectionMatrix * viewMatrix * vec4(at, 1.0); }
  void main() {
    vec3 top = kiteAt(uTime), foot = vec3(aHome.x + (fract(aHome.w * 17.0) - 0.5) * 13.0, aHome.y - 17.0, aHome.z + 9.0);
    if (aHome.w == 0.0) foot = mix(uFrom + vec3(0.0, -6.0, 0.0), foot, uLaunch);
    if (aHome.w == 1.0) foot = uHand;
    float s = position.x; vec4 a = onString(top, foot, s), b = onString(top, foot, s + 0.02);
    vec2 along = (b.xy / b.w - a.xy / a.w) * uSize, aside = normalize(vec2(-along.y, along.x) + 1e-5) / uSize;
    a.xy += aside * position.y * 1.1 * a.w;
    vAlong = aHome.w == 1.0 ? 0.0 : s;
    gl_Position = absent() ? vec4(2.0, 2.0, 2.0, 1.0) : a;
  }
`;

// The paper: a diamond, bowed across its width, with a small fin below.
function sail() {
  const N = 6, position = [], index = [], at = (u, v) => { const x = (u - v) / 2, y = (u + v) / 2; position.push(x, y, -0.24 * x * x); };
  for (let i = 0; i <= N; i++) for (let k = 0; k <= N; k++) at((i / N) * 2 - 1, (k / N) * 2 - 1);
  for (let i = 0; i < N; i++) for (let k = 0; k < N; k++) { const a = i * (N + 1) + k, b = a + N + 1; index.push(a, b, a + 1, b, b + 1, a + 1); }
  const base = position.length / 3;
  position.push(0, -0.92, 0.01, -0.2, -1.26, 0.02, 0.2, -1.26, 0.02);
  index.push(base, base + 1, base + 2);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  return geometry;
}
function line(steps) {
  const position = [], index = [];
  for (let i = 0; i <= steps; i++) { position.push(i / steps, -1, 0, i / steps, 1, 0); if (i < steps) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  return geometry;
}

// `near` is how close to the camera the kites in the sky may come: further off on phones, where words run right across.
export function createArrival({ shading, rim, count = 20, near = 17 }) {
  const random = seeded(77), group = new THREE.Group(), homes = new Float32Array(count * 4), shapes = new Float32Array(count * 2), papers = [0, 1, 2].map(() => new Float32Array(count * 3)), tint = new THREE.Color();
  // Spread out from the clouds down to just above the salt, evenly, so there are always a few about.
  const spots = Array.from({ length: count }, (_, i) => ({ across: ((i * 0.618) % 1) * 2 - 1, y: 5.5 + ((i + 0.5) / count) * 37 + (random() - 0.5) * 2, far: near + random() * 30 }));
  // The visitor's own comes to rest where it can still be seen from the ground.
  Object.assign(spots[0], { across: -0.1, y: 8.4, far: 30 });
  const HELD = 0.3;     // the size of Bandit's, which is close by
  spots.forEach((_, i) => {
    shapes.set([i === 1 ? HELD : i ? 0.85 + random() * 0.55 : 1.25, i % 5], i * 2);
    PAPER[i % PAPER.length].forEach((hex, k) => tint.set(hex).toArray(papers[k], i * 3));
  });
  const own = { uTime: { value: 0 }, uLaunch: { value: 0 }, uHeld: { value: 0 }, uFrom: { value: new THREE.Vector3() }, uHand: { value: new THREE.Vector3() }, uAloft: { value: new THREE.Vector3() }, uSize: { value: new THREE.Vector2(1, 1) }, uSunDir: { value: new THREE.Vector3(0, 0, -1) }, uAir: { value: new THREE.Color() }, uHaze: { value: 0.0045 }, uMist: { value: 0 } };
  const attributes = { aHome: new THREE.InstancedBufferAttribute(homes, 4), aShape: new THREE.InstancedBufferAttribute(shapes, 2) };
  const add = (geometry, material, order) => {
    for (const [name, attribute] of Object.entries(attributes)) geometry.setAttribute(name, attribute);
    geometry.instanceCount = count;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    group.add(mesh);
    return mesh;
  };
  const paper = sail();
  ['aOne', 'aTwo', 'aThree'].forEach((name, k) => paper.setAttribute(name, new THREE.InstancedBufferAttribute(papers[k], 3)));
  add(paper, new THREE.ShaderMaterial({ uniforms: own, vertexShader: PAPER_VERTEX, fragmentShader: PAPER_FRAGMENT, side: THREE.DoubleSide }), 0);
  add(line(18), new THREE.ShaderMaterial({ uniforms: own, vertexShader: STRING_VERTEX, fragmentShader: 'varying float vAlong; uniform float uMist; void main() { gl_FragColor = vec4(0.20, 0.16, 0.34, 0.5 * (1.0 - uMist) * (1.0 - smoothstep(0.25, 1.0, vAlong)));\n#include <colorspace_fragment>\n}', transparent: true, depthWrite: false, side: THREE.DoubleSide }), 14);

  // Places every kite inside what the camera will see on its way down, however wide the screen is.
  const spread = (eye, half) => {
    spots.forEach(({ across, y, far }, i) => homes.set([across * far * half * 0.98, y, eye - far, i > 1 ? 0.03 + ((i * 0.377) % 0.94) : i], i * 4));
    attributes.aHome.needsUpdate = true;
  };

  /* ───────── The island ───────── */
  const parts = buildMiniature('home', 0xffffff);
  applyShading('home', parts, shading);
  const island = new THREE.Group(), body = new THREE.Group(), paint = vinyl(rim);
  parts.forEach(part => {
    part.group = new THREE.Group();
    part.group.position.set(...part.pivot);
    part.group.userData.y = part.pivot[1];
    part.group.add(new THREE.Mesh(part.geometry, paint));
    body.add(part.group);
  });
  island.add(body);

  let launched = -1;
  return {
    group, island, body, uniforms: own, spread,
    // Sends the visitor's own kite up from `from`.
    launch(from) { own.uFrom.value.copy(from); launched = 0; },
    flying: () => launched >= 0 && launched < 1,
    update(dt, t) {
      own.uTime.value = t;
      if (launched >= 0) { launched = Math.min(1, launched + dt / 5.5); own.uLaunch.value = Math.max(0.001, launched); }
      if (island.visible) parts.forEach(part => { part.group.position.y = part.pivot[1]; part.move?.(part.group, t, 0); });
    },
    dispose() { group.children.forEach(mesh => { mesh.geometry.dispose(); mesh.material.dispose(); }); parts.forEach(part => part.geometry.dispose()); paint.dispose(); },
  };
}
