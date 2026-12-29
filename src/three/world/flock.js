import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { seeded } from './noise.js';

// Flamingos. The Rann of Kutch is where India's nest, so at dusk a flock of them crosses the Moon. One bird is
// modelled, flying along x; the graphics card flaps the wings and draws the rest of the flock from it.
const ROSE = 0xf4b9ae, PALE = 0xfbe2da, CORAL = 0xe8705e, NIGHT = 0x2a2140;
const { lerp } = THREE.MathUtils;
const SPAN = 1.45, JOINT = 0.42;     // how far a wing reaches, and the share of it that is the inner arm

function bird() {
  const pieces = [], color = new THREE.Color();
  // `aWing` is where a point sits on a wing: along it, signed by side, and across it. Zero everywhere else.
  const add = (geometry, hex, wing) => {
    const count = geometry.attributes.position.count, paint = new Float32Array(count * 3);
    color.set(hex);
    for (let i = 0; i < count; i++) color.toArray(paint, i * 3);
    geometry.setAttribute('color', new THREE.BufferAttribute(paint, 3));
    geometry.setAttribute('aWing', new THREE.BufferAttribute(wing ?? new Float32Array(count * 2), 2));
    geometry.deleteAttribute('uv');
    pieces.push(geometry);
  };
  const cord = (points, radius, steps, sides) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0))), steps, radius, sides);
  add(new THREE.SphereGeometry(1, 14, 10).scale(0.43, 0.165, 0.155), ROSE);
  // In flight the neck and the legs are held out straight, each with a slight droop.
  add(cord([[0.3, 0.04], [0.62, 0.1], [0.95, 0.06], [1.2, -0.01]], 0.042, 12, 7), ROSE);
  add(new THREE.SphereGeometry(1, 10, 8).scale(0.09, 0.062, 0.052).translate(1.24, -0.012, 0), PALE);
  add(cord([[1.29, -0.02], [1.37, -0.045], [1.41, -0.1]], 0.026, 5, 6), NIGHT);
  for (const side of [-0.035, 0.035]) add(cord([[-0.34, -0.03], [-0.8, -0.05], [-1.22, -0.085]], 0.015, 6, 5).translate(0, 0, side), CORAL);
  for (const side of [1, -1]) {
    const LONG = 12, WIDE = 4, position = [], normal = [], wing = [], index = [];
    for (let i = 0; i <= LONG; i++) for (let k = 0; k <= WIDE; k++) {
      const u = i / LONG, v = k / WIDE, front = 0.2 + 0.06 * Math.sin(u * 2.7) - 0.34 * u ** 2.4, chord = 0.47 * (1 - 0.82 * u ** 3.2);
      position.push(front - chord * v, 0.05 * Math.sin(Math.PI * v) * (1 - u * 0.6), 0);
      normal.push(0, 1, 0);
      wing.push(side * Math.max(u, 0.0001), v);
      if (i < LONG && k < WIDE) { const a = i * (WIDE + 1) + k, b = a + WIDE + 1; index.push(...(side > 0 ? [a, a + 1, b, b, a + 1, b + 1] : [a, b, a + 1, b, b + 1, a + 1])); }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    geometry.setIndex(index);
    add(geometry, CORAL, new Float32Array(wing));
  }
  const whole = mergeGeometries(pieces);
  pieces.forEach(piece => piece.dispose());
  return whole;
}

export function createFlock(count = 13) {
  const random = seeded(23), geometry = bird(), own = { uBeat: { value: 0 }, uAir: { value: new THREE.Color() }, uFar: { value: 0.24 } };
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, own);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', /* glsl */`#include <common>
        attribute vec2 aWing; attribute vec2 aRhythm; uniform float uBeat; varying vec2 vWing;
        // How far the inner arm and the hand of the wing are raised. The hand trails the arm, which bends each stroke.
        vec2 raised() { float beat = uBeat * aRhythm.y + aRhythm.x; float arm = 0.16 + 0.62 * sin(beat); return vec2(arm, arm * 0.35 + 0.62 * sin(beat - 1.15)); }`)
      .replace('#include <beginnormal_vertex>', /* glsl */`
        vec2 lifted = raised(); float along = abs(aWing.x) * ${SPAN.toFixed(2)}, way = sign(aWing.x), inner = min(along, ${(SPAN * JOINT).toFixed(3)}), outer = along - inner;
        float lean = outer > 0.0 ? lifted.y : lifted.x;
        vec3 objectNormal = way == 0.0 ? vec3(normal) : vec3(0.0, cos(lean), -way * sin(lean));`)
      .replace('#include <begin_vertex>', /* glsl */`
        vec3 transformed = vec3(position);
        if (way != 0.0) { transformed.y += sin(lifted.x) * inner + sin(lifted.y) * outer; transformed.z = way * (0.06 + cos(lifted.x) * inner + cos(lifted.y) * outer); }
        transformed.y -= (lifted.x - 0.16) * 0.13;
        vWing = aWing;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vWing; uniform vec3 uAir; uniform float uFar;')
      // Coral along the front of the wing, and flight feathers dark enough to cut out against the Moon.
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        float reach = abs(vWing.x);
        if (reach > 0.0) { float feather = max(smoothstep(0.50, 0.58, vWing.y), smoothstep(0.70, 0.78, reach)); diffuseColor.rgb = mix(diffuseColor.rgb, ${`vec3(${new THREE.Color(NIGHT).toArray().map(v => v.toFixed(4)).join(', ')})`}, feather); }`)
      .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, uAir, uFar);\n#include <opaque_fragment>');
  };
  const mesh = new THREE.InstancedMesh(geometry, material, count), spot = new THREE.Object3D(), rhythm = new Float32Array(count * 2);
  // A loose V: every bird flies a little behind and to one side of the one ahead.
  for (let i = 0; i < count; i++) {
    const rank = Math.ceil(i / 2), side = i % 2 ? 1 : -1;
    spot.position.set(-rank * 1.7 + (random() - 0.5) * 0.7, (random() - 0.5) * 0.7, side * rank * 1.75 + (random() - 0.5) * 0.7);
    spot.scale.setScalar(0.86 + random() * 0.28);
    spot.updateMatrix();
    mesh.setMatrixAt(i, spot.matrix);
    rhythm.set([-rank * 0.7 + random() * 0.9, 0.94 + random() * 0.12], i * 2);
  }
  geometry.setAttribute('aRhythm', new THREE.InstancedBufferAttribute(rhythm, 2));
  mesh.frustumCulled = false;
  const group = new THREE.Group();
  group.add(mesh);

  // Flies the flock straight across the view, past the Moon, then again the other way after a pause. `moon` is the
  // direction the Moon is in, `half` how far the view reaches to each side per unit of distance, and `eye` the camera.
  const FAR = 82, PAUSE = 8;
  const update = (t, { moon, half, eye, still }) => {
    const wide = FAR * half * 1.12 + 11, pace = half < 0.35 ? 3.7 : 4.8, long = (wide * 2) / pace, x = (moon.x / -moon.z) * FAR, share = (x + wide) / (wide * 2);
    // The first crossing is timed to reach the Moon a few seconds after the curtain opens.
    const run = t + share * long - 5.5, turn = Math.floor(run / (long + PAUSE)), at = still ? share : (run - turn * (long + PAUSE)) / long, back = !still && turn % 2 !== 0;
    group.visible = at < 1;
    const across = back ? 1 - at : at;
    group.position.set(eye.x + lerp(-wide, wide, across), eye.y + (moon.y / -moon.z) * FAR + (across - share) * (back ? -5 : 5) + Math.sin(t * 0.5) * 0.4, eye.z - FAR);
    // Rolled towards the viewer, so the V and the colour under the wings show.
    group.rotation.set(-0.36, back ? Math.PI + 0.3 : -0.3, 0, 'YXZ');
    if (back) group.rotation.x = 0.36;
    own.uBeat.value = still ? 0.9 : t * 5.6;
  };
  return { group, uniforms: own, update, dispose() { geometry.dispose(); material.dispose(); mesh.dispose(); } };
}
