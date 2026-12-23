import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Bandit, the raccoon astronaut. The body parts are sculpted offline (scripts/bake-bandit.mjs) and arrive
// as one small binary; this file puts them on a skeleton and brings them to life.
export function readBandit(buffer) {
  const length = new DataView(buffer).getUint32(0, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, length)));
  const start = 4 + length;
  const channel = Float32Array.from({ length: 256 }, (_, i) => new THREE.Color().setRGB(i / 255, 0, 0, THREE.SRGBColorSpace).r);
  return Object.fromEntries(Object.entries(header).map(([name, part]) => {
    const { count, lo, size } = part;
    const packed = new Uint16Array(buffer, start + part.position, count * 3), folded = new Int8Array(buffer, start + part.normal, count * 2);
    const paint = new Uint8Array(buffer, start + part.color, count * 4), shade = new Uint8Array(buffer, start + part.ao, count);
    const position = new Float32Array(count * 3), normal = new Float32Array(count * 3), color = new Float32Array(count * 3), finish = new Float32Array(count * 3);
    const n = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      for (let a = 0; a < 3; a++) { position[i * 3 + a] = lo[a] + (packed[i * 3 + a] / 65535) * size[a]; color[i * 3 + a] = channel[paint[i * 4 + a]]; }
      let x = folded[i * 2] / 127, y = folded[i * 2 + 1] / 127;
      const z = 1 - Math.abs(x) - Math.abs(y);
      if (z < 0) [x, y] = [(1 - Math.abs(y)) * Math.sign(x || 1), (1 - Math.abs(x)) * Math.sign(y || 1)];
      n.set(x, y, z).normalize().toArray(normal, i * 3);
      finish.set([paint[i * 4 + 3] / 255, shade[i] / 255, MARKED.indexOf(name) + 1], i * 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
    geometry.setAttribute('aFinish', new THREE.BufferAttribute(finish, 3));
    geometry.setIndex(new THREE.BufferAttribute(new Uint16Array(buffer.slice(start + part.index, start + part.index + part.triangles * 6)), 1));
    return [name, geometry];
  }));
}

// Straight-edged markings are drawn per pixel, so they stay crisp however close the camera gets.
const MARKED = ['torso', 'helmet', 'upperArm', 'pack'];
const linear = hex => `vec3(${new THREE.Color(hex).toArray().map(v => v.toFixed(4)).join(', ')})`;
const MARKINGS_GLSL = /* glsl */`
  const vec3 RED = ${linear(0xc8382b)}; const vec3 WHITE = ${linear(0xf0eeec)}; const vec3 INDIGO = ${linear(0x262f66)};
  float fill(float d) { float w = max(fwidth(d), 0.0008); return smoothstep(w, -w, d); }
  float rodAt(vec3 p, vec3 a, vec3 b, float ra, float rb) { vec3 ab = b - a; float t = clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0); return length(p - a - ab * t) - mix(ra, rb, t); }
  vec3 markings(vec3 c, vec3 p, float part) {
    if (part < 0.5) return c;
    if (part < 1.5) {
      p.y += 0.5;
      if (p.y > 1.085) return c;
      return mix(mix(RED, WHITE, fill(abs(abs(p.x) - 0.245) - 0.038)), INDIGO, max(fill(abs(p.y - 0.6) - 0.034), 0.0));
    }
    if (part < 2.5) {
      vec3 q = vec3(abs(p.x), p.y - 0.64, p.z);
      if (c.r < 0.16 && q.y < 0.5) return c;
      float hub = length(q.yz + vec2(0.03, 0.02));
      if (q.x > 0.7 && hub < 0.21 && length(q) > 0.735) return mix(RED, WHITE, fill(hub - 0.1));
      if (q.y > 0.46 && q.x > 0.26) return mix(WHITE, INDIGO, fill(rodAt(q, vec3(0.445, 0.575, 0.15), vec3(0.578, 0.79, 0.07), 0.105, 0.05)));
      return q.y > -0.1 ? mix(WHITE, RED, fill(max(q.x - 0.075, -q.y))) : c;
    }
    if (part < 3.5) return mix(RED, WHITE, fill(abs(p.y + 0.12) - 0.026));
    float tank = length(vec2(abs(p.x) - 0.225, p.z + 0.13));
    if (tank > 0.135 || p.y < -0.27) return c;
    return mix(mix(WHITE, INDIGO, fill(abs(abs(p.y) - 0.12) - 0.02)), RED, fill(0.235 - p.y));
  }
`;

// Painted vinyl: the paint carries its own gloss and baked shading, plus a rim that picks up the sky.
// Miniatures use the same paint without the markings: there the third finish value makes paint glow, and
// `uFade` dims a prop while another one is being pointed out.
export function vinyl(rim, { marked = false, ...options } = {}) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, ...options });
  const own = { uFade: { value: 0 }, uGlow: { value: new THREE.Color(0) } };
  material.paint = own;
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, own);
    shader.uniforms.uRim = rim;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aFinish;\nvarying vec3 vFinish;\nvarying vec3 vPart;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFinish = aFinish;\nvPart = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vFinish;\nvarying vec3 vPart;\nuniform vec3 uRim;\nuniform float uFade;\nuniform vec3 uGlow;\n${marked ? MARKINGS_GLSL : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${marked ? 'diffuseColor.rgb = markings(diffuseColor.rgb, vPart, vFinish.z);' : ''}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.95, 0.2, vFinish.x);')
      .replace('#include <aomap_fragment>', /* glsl */`
        reflectedLight.indirectDiffuse *= vFinish.y;
        reflectedLight.indirectSpecular *= vFinish.y;
        reflectedLight.directDiffuse *= mix(0.45, 1.0, vFinish.y);
        reflectedLight.directSpecular *= vFinish.y;`)
      .replace('#include <opaque_fragment>', /* glsl */`
        float edge = 1.0 - max(dot(normalize(vViewPosition), normal), 0.0);
        outgoingLight += uRim * edge * edge * edge * vFinish.y;
        ${marked ? '' : 'outgoingLight = mix(outgoingLight, diffuseColor.rgb * 1.08, vFinish.z);\n        outgoingLight = outgoingLight * (1.0 - uFade * 0.62) + uGlow * (0.25 + edge * 0.75);'}
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `vinyl-${marked}`;
  return material;
}

const FLAME_VERTEX = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const FLAME_FRAGMENT = /* glsl */`
  varying vec2 vUv;
  uniform float uTime;
  uniform float uThrust;
  uniform vec3 uCore;
  uniform vec3 uEdge;
  void main() {
    float along = 1.0 - vUv.y;
    float flicker = 0.75 + 0.25 * sin(uTime * 42.0 + vUv.y * 21.0) * sin(uTime * 27.0 + vUv.x * 12.0);
    float body = pow(1.0 - along, 1.15) * flicker;
    gl_FragColor = vec4(mix(uEdge, uCore, pow(1.0 - along, 1.9)), min(body * 1.4, 1.0) * smoothstep(0.0, 0.35, uThrust));
    #include <colorspace_fragment>
  }
`;

const lerp = THREE.MathUtils.lerp;
const TAIL_BONES = 7;

export function createBandit(geometries, { shadows = true } = {}) {
  const rim = { value: new THREE.Color(0x8fa9e4).multiplyScalar(0.35) };
  const skin = vinyl(rim, { marked: true });
  const root = new THREE.Group();
  const part = (name, parent, x = 0, y = 0, z = 0, mirror = false) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    const mesh = new THREE.Mesh(geometries[name], skin);
    if (mirror) mesh.scale.x = -1;
    mesh.castShadow = mesh.receiveShadow = shadows;
    pivot.add(mesh);
    parent.add(pivot);
    return pivot;
  };

  // `figure` takes the tricks (spins, flips) about the belly; `root` is where Bandit stands.
  const figure = new THREE.Group();
  figure.position.y = 1.1;
  root.add(figure);
  const hips = new THREE.Group();
  hips.position.y = -0.6;
  figure.add(hips);
  const torso = part('torso', hips);
  const legs = [1, -1].map(side => part('leg', hips, side * 0.205, -0.03, 0, side < 0));
  const arms = [1, -1].map(side => {
    const shoulder = part('upperArm', torso, side * 0.44, 0.49, 0, side < 0);
    const elbow = part('foreArm', shoulder, 0, -0.31, 0, side < 0);
    return { shoulder, elbow, side };
  });
  const pack = part('pack', torso, 0, 0.36, -0.46);
  const neck = new THREE.Group();
  neck.position.y = 0.67;
  torso.add(neck);
  part('helmet', neck);
  const face = part('head', neck);

  // Eyes: a pale rim so they read against the mask, a warm iris, and a catchlight.
  const plain = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.25, metalness: 0, ...extra });
  const ballGeometry = new THREE.SphereGeometry(1, 28, 20);
  const eyeWhite = plain(0xf6f2ec), iris = plain(0x8a4f22, { roughness: 0.15, emissive: 0x3a1c08, emissiveIntensity: 0.5 }), pupil = plain(0x0d0b12, { roughness: 0.08 }), spark = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const orb = (parent, material, x, y, z, sx, sy, sz) => { const mesh = new THREE.Mesh(ballGeometry, material); mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz); parent.add(mesh); return mesh; };
  const lidGeometry = new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), lidMaterial = plain(0x2b2744, { roughness: 0.8, side: THREE.DoubleSide });
  const eyes = [1, -1].map(side => {
    const eye = new THREE.Group();
    eye.position.set(side * 0.2, 0.67, 0.385);
    eye.rotation.y = side * 0.2;
    orb(eye, eyeWhite, 0, 0, 0, 0.096, 0.102, 0.07);
    const gaze = new THREE.Group();
    orb(gaze, iris, 0, 0, 0.038, 0.08, 0.086, 0.044);
    orb(gaze, pupil, 0, 0, 0.055, 0.058, 0.063, 0.036);
    orb(gaze, spark, 0.026, 0.032, 0.084, 0.019, 0.019, 0.01);
    orb(gaze, spark, -0.02, -0.024, 0.086, 0.007, 0.007, 0.006);
    eye.add(gaze);
    // A soft upper lid that rests a little low and rolls down to blink.
    const lids = new THREE.Group();
    lids.scale.set(0.106, 0.112, 0.092);
    const lid = new THREE.Mesh(lidGeometry, lidMaterial);
    lids.add(lid);
    eye.add(lids);
    face.add(eye);
    return { gaze, lid };
  });
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.0085, 8, 24, Math.PI * 0.82), plain(0x2a2436, { roughness: 0.5 }));
  smile.position.set(0.004, 0.47, 0.569);
  smile.rotation.set(0.22, 0, Math.PI + 0.24);
  face.add(smile);

  // The visor: clear glass that catches the sky, with one soft window of light on it.
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.1, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 2.2 });
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.738, 40, 28, 0, Math.PI, 0.7, 1.75), glass);
  visor.position.y = 0.64;
  visor.renderOrder = 2;
  neck.add(visor);
  const shine = new THREE.Mesh(new THREE.SphereGeometry(0.746, 24, 14, 1.9, 0.62, 1.05, 0.62), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vUv; void main() {
      vec2 q = vUv * 2.0 - 1.0;
      float bend = q.x * 0.35 + q.y;
      float window = smoothstep(1.0, 0.55, abs(q.x)) * smoothstep(1.0, 0.6, abs(bend)) * smoothstep(-0.95, 0.9, q.y);
      gl_FragColor = vec4(vec3(1.0), window * 0.42);
    }`,
  }));
  shine.position.y = 0.64;
  shine.renderOrder = 3;
  neck.add(shine);

  // Chest unit with its lamps, the belt buckle, nozzles and flames.
  const shellWhite = plain(0xe9e7e6, { roughness: 0.35 }), navy = plain(0x20285a, { roughness: 0.2 });
  const block = (parent, material, size, radius, x, y, z) => { const mesh = new THREE.Mesh(new RoundedBoxGeometry(...size, 4, radius), material); mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = shadows; parent.add(mesh); return mesh; };
  block(torso, shellWhite, [0.33, 0.21, 0.13], 0.04, 0, 0.41, 0.375).rotation.x = -0.06;
  block(torso, navy, [0.21, 0.072, 0.02], 0.009, 0, 0.44, 0.438).rotation.x = -0.06;
  block(torso, shellWhite, [0.12, 0.085, 0.05], 0.018, 0, 0.1, 0.392);
  const lamps = [0xe9b3a6, 0xffffff, 0xc8382b].map((color, i) => orb(torso, new THREE.MeshBasicMaterial({ color, toneMapped: false }), -0.065 + i * 0.065, 0.362, 0.441, 0.016, 0.016, 0.012));
  const nozzleGeometry = new THREE.LatheGeometry([[0.045, 0.02], [0.062, -0.02], [0.088, -0.09], [0.094, -0.13], [0.082, -0.13], [0.05, -0.03]].map(([x, y]) => new THREE.Vector2(x, y)), 28);
  const metal = plain(0x6d7192, { roughness: 0.32, metalness: 0.85 });
  const flameUniforms = { uTime: { value: 0 }, uThrust: { value: 0 }, uCore: { value: new THREE.Color(0xfff0cf) }, uEdge: { value: new THREE.Color(0xf0563a) } };
  const flameMaterial = new THREE.ShaderMaterial({ uniforms: flameUniforms, vertexShader: FLAME_VERTEX, fragmentShader: FLAME_FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const flames = [1, -1].map(side => {
    const nozzle = new THREE.Mesh(nozzleGeometry, metal);
    nozzle.position.set(side * 0.225, -0.33, -0.13);
    pack.add(nozzle);
    const flame = new THREE.Group();
    flame.position.set(side * 0.225, -0.44, -0.13);
    [[0.1, 1.15], [0.055, 0.7]].forEach(([radius, length]) => flame.add(new THREE.Mesh(new THREE.ConeGeometry(radius, length, 20, 1, true).rotateX(Math.PI).translate(0, -length / 2, 0), flameMaterial)));
    flame.children.forEach(cone => { const uv = cone.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); });
    pack.add(flame);
    return flame;
  });

  // The tail bends along a chain of bones.
  const tailGeometry = geometries.tail;
  const heights = tailGeometry.attributes.position, skinIndex = new Uint16Array(heights.count * 4), skinWeight = new Float32Array(heights.count * 4), segment = 1.3 / TAIL_BONES;
  for (let i = 0; i < heights.count; i++) {
    const at = THREE.MathUtils.clamp(heights.getY(i) / segment - 0.5, 0, TAIL_BONES - 1.001), bone = Math.floor(at);
    skinIndex.set([bone, bone + 1, 0, 0], i * 4);
    skinWeight.set([1 - (at - bone), at - bone, 0, 0], i * 4);
  }
  tailGeometry.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4));
  tailGeometry.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4));
  const bones = Array.from({ length: TAIL_BONES }, (_, i) => { const bone = new THREE.Bone(); bone.position.y = i ? segment : 0; return bone; });
  bones.forEach((bone, i) => { if (i) bones[i - 1].add(bone); });
  const tailMesh = new THREE.SkinnedMesh(tailGeometry, skin);
  tailMesh.castShadow = shadows;
  tailMesh.frustumCulled = false;
  tailMesh.add(bones[0]);
  tailMesh.bind(new THREE.Skeleton(bones));
  const tail = new THREE.Group();
  tail.position.set(0.1, 0.02, -0.3);
  tail.rotation.set(-1.5, 0, -0.5);
  tail.add(tailMesh);
  torso.add(tail);

  const state = { lookX: 0, lookY: 0, fly: 0, thrust: 0, wave: 0, blinkAt: 1.8, trick: 1, trickKind: 0 };
  // `look` is where to face (-1..1), `fly` 0 standing to 1 airborne, `thrust` the jetpack, `wave` 0..1.
  const update = (dt, t, { look, fly = 0, thrust = 0, wave = 0 }) => {
    const ease = rate => 1 - Math.exp(-rate * dt);
    state.lookX += (look.x - state.lookX) * ease(5);
    state.lookY += (look.y - state.lookY) * ease(5);
    state.fly = fly; state.thrust = thrust;
    state.wave += (wave - state.wave) * (dt ? ease(7) : 1);
    if (state.trick < 1) state.trick = Math.min(1, state.trick + dt / 1.15);
    const spin = state.trick < 1 ? 1 - Math.pow(1 - state.trick, 3) : 0, hop = state.trick < 1 ? Math.sin(Math.PI * state.trick) : 0;
    const breath = Math.sin(t * 1.9);

    figure.position.y = 1.1 + breath * 0.008 * (1 - fly) + hop * 1.15 + Math.sin(t * 1.3) * 0.09 * fly;
    figure.rotation.set((state.trickKind === 1 ? -spin * Math.PI * 2 : 0) + fly * 0.12 + state.lookY * 0.06 * fly, state.lookX * lerp(0.28, 0.5, fly) + (state.trickKind === 0 ? spin * Math.PI * 2 : 0), Math.sin(t * 0.9) * 0.05 * fly - state.lookX * 0.1 * fly);
    torso.scale.set(1 - breath * 0.004, 1 + breath * 0.007, 1);
    neck.rotation.set(state.lookY * 0.24 - fly * 0.08, state.lookX * 0.5, -state.lookX * 0.08 + Math.sin(t * 0.7) * 0.025);
    eyes.forEach(({ gaze }) => gaze.position.set(state.lookX * 0.022, -state.lookY * 0.02, 0));
    if (t > state.blinkAt + 0.14) state.blinkAt = t + 2.2 + Math.random() * 3;
    const shut = t > state.blinkAt ? 1.25 : -0.62 + Math.max(0, state.lookY) * 0.15;
    eyes.forEach(({ lid }) => { lid.rotation.x += (shut - lid.rotation.x) * (dt ? ease(34) : 1); });

    arms.forEach(({ shoulder, elbow, side }) => {
      const raise = side > 0 ? state.wave : 0;
      const idle = 0.3 + breath * 0.025, drift = 0.75 + Math.sin(t * 1.3 + side) * 0.14;
      shoulder.rotation.set(lerp(0.05, 0.25 + Math.sin(t * 1.1 + side) * 0.1, fly) * (1 - raise), 0, side * lerp(lerp(idle, drift, fly) + hop * 0.9, 2.3, raise));
      elbow.rotation.set(lerp(-0.25, -0.5, fly) * (1 - raise), 0, side * lerp(lerp(-0.12, 0.2, fly), 0.45 + Math.sin(t * 9) * 0.38, raise));
    });
    legs.forEach((leg, i) => { const side = i ? -1 : 1; leg.rotation.set(fly * (0.32 + Math.sin(t * 1.6 + i * 1.7) * 0.16) + hop * 0.3, 0, side * (0.03 + fly * 0.1)); });
    bones.forEach((bone, i) => { bone.rotation.set(lerp(0.2, 0.06, fly) + Math.sin(t * 1.7 - i * 0.6) * 0.03, 0, Math.sin(t * lerp(1.4, 2.4, fly) - i * 0.55) * 0.1 - 0.06); });

    const power = Math.max(thrust, hop);
    flameUniforms.uTime.value = t;
    flameUniforms.uThrust.value = power;
    flames.forEach((flame, i) => { flame.visible = power > 0.01; flame.scale.set(0.8 + power * 0.5, 0.35 + power * (1 + Math.sin(t * 33 + i * 2) * 0.1), 0.8 + power * 0.5); });
    lamps.forEach((lamp, i) => { lamp.material.opacity = 1; lamp.visible = (t * 1.4 + i * 0.33) % 1 > 0.16; });
  };
  const trick = () => { if (state.trick >= 1) { state.trick = 0; state.trickKind = state.trickKind ? 0 : 1; } };
  const dispose = () => { [skin, eyeWhite, iris, pupil, spark, lidMaterial, glass, shellWhite, navy, metal, flameMaterial, shine.material, smile.material].forEach(material => material.dispose()); };
  return { root, figure, neck, pack, rim, glass, update, trick, dispose, busy: () => state.trick < 1 };
}
