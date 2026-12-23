import * as THREE from 'three';
import { seeded } from './noise.js';
import { vinyl } from './bandit.js';
import { live } from './live.js';
import { MINIATURES, buildMiniature } from './miniatures/index.js';

const { clamp, lerp } = THREE.MathUtils;

// The project miniatures in orbit. They share the world's canvas but have their own camera and lights, and
// are drawn over the Earth. One stands on stage at a time; scrolling carries it off and brings in the next.
export function createShowcase({ environment, shading, tones, shadows }) {
  const scene = new THREE.Scene();
  scene.environment = environment;
  scene.environmentIntensity = 0.85;
  const camera = new THREE.PerspectiveCamera(26, 1, 0.5, 60);
  scene.add(new THREE.HemisphereLight(0xb9c7f8, 0x9484aa, 1.35));
  const key = new THREE.DirectionalLight(0xfff0e2, 2.5), back = new THREE.DirectionalLight(0x93a8ff, 2.6), warm = new THREE.DirectionalLight(0xf2a78f, 1.1);
  key.castShadow = shadows;
  key.shadow.mapSize.setScalar(1024);
  Object.assign(key.shadow.camera, { left: -2.3, right: 2.3, top: 2.3, bottom: -2.3, near: 1, far: 16 });
  Object.assign(key.shadow, { bias: -0.0008, normalBias: 0.02, radius: 5 });
  scene.add(key, key.target, back, warm);
  const rim = { value: new THREE.Color(0x9fb4ee).multiplyScalar(0.34) };

  // Crumbs of the crust drifting around whatever is on stage.
  const random = seeded(17), crumbs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.05, 0), new THREE.MeshStandardMaterial({ color: 0xe4e3ee, roughness: 0.8, flatShading: true }), 16);
  const drift = Array.from({ length: 16 }, () => ({ a: random() * Math.PI * 2, r: 1.75 + random() * 0.8, y: -0.75 + random() * 1.3, s: 0.35 + random() * 0.9, v: 0.05 + random() * 0.08 }));
  const place = new THREE.Matrix4(), turn = new THREE.Quaternion(), size = new THREE.Vector3(), at = new THREE.Vector3(), axis = new THREE.Vector3(0.3, 1, 0.2).normalize();
  crumbs.frustumCulled = false;
  scene.add(crumbs);

  // Baked shading: a vertex count per miniature, then one byte per vertex.
  const counts = shading ? new Uint32Array(shading.slice(0, MINIATURES.length * 4)) : [];
  const shades = shading ? new Uint8Array(shading, MINIATURES.length * 4) : null;
  const models = new Map();
  const build = id => {
    if (models.has(id)) return models.get(id);
    const index = MINIATURES.indexOf(id), tone = tones[id];
    if (index < 0) return null;
    const parts = buildMiniature(id, tone), total = parts.reduce((sum, part) => sum + part.geometry.attributes.position.count, 0);
    let offset = 0;
    for (let i = 0; i < index; i++) offset += counts[i] ?? 0;
    const group = new THREE.Group(), materials = [-1, 0, 1, 2].map(() => vinyl(rim));
    parts.forEach(part => {
      const count = part.geometry.attributes.position.count, finish = part.geometry.attributes.aFinish;
      if (shades && counts[index] === total) for (let i = 0; i < count; i++) finish.setY(i, shades[offset + i] / 255);
      offset += count;
      const mesh = new THREE.Mesh(part.geometry, materials[part.feature + 1]);
      mesh.castShadow = mesh.receiveShadow = shadows;
      part.group = new THREE.Group();
      part.group.position.set(...part.pivot);
      part.group.userData.y = part.pivot[1];
      part.group.add(mesh);
      group.add(part.group);
    });
    group.visible = false;
    scene.add(group);
    const model = { group, parts, materials, focus: [0, 0, 0], glow: new THREE.Color(tone).multiplyScalar(0.2) };
    models.set(id, model);
    return model;
  };

  const state = { spin: 0, velocity: 0, width: 1, height: 1, tall: false };
  const resize = (width, height, tall) => {
    Object.assign(state, { width, height, tall });
    const aspect = width / height;
    // Each chunk of ground is about 3.1 units across; give it a set share of the width, but never let it outgrow the height.
    const share = tall ? 0.8 : aspect < 1.25 ? 0.5 : 0.43;
    const seen = Math.max(3.1 / share / aspect, tall ? 7.6 : 4.5);
    camera.aspect = aspect;
    camera.far = 80;
    camera.position.set(0, 0, seen / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    camera.updateProjectionMatrix();
    state.seen = seen;
  };

  // Eases p so every project holds the stage for a while before handing over.
  const settle = p => { const whole = Math.floor(p), t = clamp((p - whole - 0.26) / 0.48, 0, 1); return whole + t * t * (3 - 2 * t); };

  const update = (dt, t, pointer) => {
    live.work.measure?.();
    const { ids, progress, top, feature } = live.work;
    const offstage = clamp(top / state.height, -1.2, 1.2);
    if (!ids.length || Math.abs(offstage) >= 1.15) return false;
    // The stage scrolls in and out with the page, so the camera's centre follows it.
    const centreX = state.tall ? 0 : 0.4, centreY = state.tall ? 0.37 : 0.02;
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] = -centreX;
    camera.projectionMatrix.elements[9] = -(centreY - offstage * 2);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();

    state.velocity = live.work.drag ? live.work.drag / Math.max(dt, 0.008) : state.velocity * Math.exp(-2.6 * dt);
    state.spin += live.work.drag || state.velocity * dt;
    if (!live.work.drag && Math.abs(state.velocity) < 0.4) state.spin += (0 - state.spin) * (1 - Math.exp(-0.9 * dt));
    live.work.drag = 0;

    const p = settle(progress);
    let shown = false;
    models.forEach((model, id) => { if (!ids.includes(id)) model.group.visible = false; });
    ids.forEach((id, i) => {
      const o = i - p, near = Math.abs(o) < 1;
      if (Math.abs(o) > 1.6 && !models.has(id)) return;
      const model = build(id);
      model.group.visible = near;
      if (!near) return;
      shown = true;
      const away = Math.min(Math.abs(o), 1), swing = Math.sin(o * Math.PI * 0.5);
      model.group.position.set(swing * (state.tall ? 0.7 : 1.5), -0.42 - o * state.seen * 0.92 + Math.sin(t * 0.8 + i) * 0.045, -away * 1.6);
      model.group.rotation.set(0.3 - swing * 0.35 + pointer.y * -0.07, -0.46 + o * 1.9 + pointer.x * 0.24 + state.spin, Math.sin(t * 0.55 + i) * 0.018 + swing * 0.12);
      model.group.scale.setScalar(1 - away * 0.22);
      const active = Math.abs(o) < 0.5 ? feature : -1;
      model.focus.forEach((value, f) => {
        model.focus[f] = value + ((active === f ? 1 : 0) - value) * (dt ? 1 - Math.exp(-7 * dt) : 1);
        const paint = model.materials[f + 1].paint;
        paint.uFade.value = active >= 0 ? lerp(paint.uFade.value, active === f ? 0 : 1, dt ? 1 - Math.exp(-7 * dt) : 1) : lerp(paint.uFade.value, 0, dt ? 1 - Math.exp(-7 * dt) : 1);
        paint.uGlow.value.copy(model.glow).multiplyScalar(model.focus[f]);
      });
      model.parts.forEach(part => {
        const focus = part.feature < 0 ? 0 : model.focus[part.feature];
        part.group.position.y = part.pivot[1];
        part.move?.(part.group, t + i * 3, focus);
        part.group.position.y += focus * 0.09;
      });
      if (Math.abs(o) <= 0.5) {
        at.copy(model.group.position);
        key.target.position.copy(at);
        key.position.set(at.x - 3, at.y + 5.4, at.z + 5);
        back.position.set(at.x + 4, at.y + 3, at.z - 5);
        warm.position.set(at.x + 2, at.y - 4, at.z + 1);
        drift.forEach((crumb, k) => {
          const a = crumb.a + t * crumb.v + state.spin * 0.4;
          place.compose(size.set(at.x + Math.cos(a) * crumb.r, at.y + crumb.y + Math.sin(t * 0.7 + k) * 0.06, at.z + Math.sin(a) * crumb.r * 0.8), turn.setFromAxisAngle(axis, t * 0.4 + k), new THREE.Vector3().setScalar(crumb.s * (1 - away)));
          crumbs.setMatrixAt(k, place);
        });
        crumbs.instanceMatrix.needsUpdate = true;
      }
    });
    return shown;
  };

  return {
    scene, camera, resize, update, build,
    remaining: () => MINIATURES.filter(id => !models.has(id)),
    dispose() { models.forEach(model => { model.parts.forEach(part => part.geometry.dispose()); model.materials.forEach(material => material.dispose()); }); crumbs.geometry.dispose(); crumbs.material.dispose(); },
  };
}
