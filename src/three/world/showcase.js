import * as THREE from 'three';
import { seeded } from './noise.js';
import { vinyl } from './bandit.js';
import { live } from './live.js';
import { MINIATURES, buildMiniature } from './miniatures/index.js';

const { clamp, lerp } = THREE.MathUtils;
// How far the miniatures reach from the middle of the stage at any angle, in units: up, down and to either side.
export const REACH = { up: 1.5, down: 1.25, side: 1.78 };

// The project miniatures in orbit. They share the world's canvas but have their own camera and lights, and
// are drawn over the Earth. One stands on stage at a time; scrolling carries it off and brings in the next.
export function createShowcase({ shading, tones, shadows, fine = true }) {
  const scene = new THREE.Scene();
  scene.environmentIntensity = 0.85;
  const camera = new THREE.PerspectiveCamera(26, 1, 0.5, 60);
  scene.add(new THREE.HemisphereLight(0xb9c7f8, 0x9484aa, 1.35));
  const key = new THREE.DirectionalLight(0xfff0e2, 2.5), back = new THREE.DirectionalLight(0x93a8ff, 2.6), warm = new THREE.DirectionalLight(0xf2a78f, 1.1);
  key.castShadow = shadows;
  key.shadow.mapSize.setScalar(fine ? 2048 : 1024);
  Object.assign(key.shadow.camera, { left: -2.3, right: 2.3, top: 2.3, bottom: -2.3, near: 1, far: 16 });
  Object.assign(key.shadow, { bias: -0.0008, normalBias: 0.02, radius: 5 });
  scene.add(key, key.target, back, warm);
  const rim = { value: new THREE.Color(0x9fb4ee).multiplyScalar(0.34) };

  // Crumbs of the crust drifting around whatever is on stage.
  const random = seeded(17), crumbs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.05, 0), new THREE.MeshStandardMaterial({ color: 0xe4e3ee, roughness: 0.8, flatShading: true }), 16);
  const drift = Array.from({ length: 16 }, () => ({ a: random() * Math.PI * 2, r: 1.75 + random() * 0.8, y: -0.75 + random() * 1.3, s: 0.35 + random() * 0.9, v: 0.05 + random() * 0.08 }));
  const place = new THREE.Matrix4(), turn = new THREE.Quaternion(), crumbAt = new THREE.Vector3(), crumbSize = new THREE.Vector3(), at = new THREE.Vector3(), axis = new THREE.Vector3(0.3, 1, 0.2).normalize();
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

  // `seen` is how many units fit from top to bottom, and the middle of the stage sits at (centreX, centreY), where
  // -1 and 1 are the edges. The view is `framed` pixels tall; the canvas may run on below it (see world.js).
  const state = { spin: 0, velocity: 0, width: 1, height: 1, framed: 1, band: undefined, seen: 4.5, centreX: 0.4, centreY: 0.02, at: 0, last: 0, still: 1, here: 0, list: null };
  const fit = () => {
    const { width, height, framed } = state, aspect = width / framed, band = live.work.band;
    if (band) {
      // Above the project's story, as large as the gap allows.
      const unit = Math.min((band[1] - band[0] - 12) / (REACH.up + REACH.down), (width * 0.92) / (REACH.side * 2));
      const middle = (band[0] + band[1] + (REACH.up - REACH.down) * unit) / 2;
      Object.assign(state, { band, seen: framed / unit, centreX: 0, centreY: 1 - (2 * middle) / framed });
    } else {
      // Beside it. The ground is about 3.1 units across: give it a set share of the width, but never let it outgrow the height.
      Object.assign(state, { band, seen: Math.max(3.1 / (aspect < 1.25 ? 0.5 : 0.43) / aspect, 4.5), centreX: 0.4, centreY: 0.02 });
    }
    camera.far = 80;
    camera.position.set(0, 0, state.seen / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    camera.setViewOffset(width, framed, 0, 0, width, height);
  };
  const resize = (width, height, framed) => { Object.assign(state, { width, height, framed }); fit(); };

  // While the page moves the miniatures move with it, at very nearly the same speed and a touch slower as each one
  // passes the middle. Once the page stops, the nearest one comes to rest there.
  const follow = (dt, ids, progress) => {
    state.still = Math.abs(progress - state.last) > 0.0004 ? 0 : state.still + dt;
    state.last = progress;
    const whole = Math.floor(progress), t = progress - whole, resting = !dt || state.still > 0.14;
    const target = resting ? Math.round(progress) : whole + lerp(t, t * t * (3 - 2 * t), 0.6);
    if (state.list !== ids || !dt) { state.list = ids; state.at = target; }
    state.at += (target - state.at) * (1 - Math.exp(-(resting ? 5 : 16) * dt));
    if (resting && Math.abs(target - state.at) < 0.0004) state.at = target;
    return state.at;
  };

  const update = (dt, t, pointer) => {
    live.work.measure?.();
    const { ids, progress, top, feature } = live.work;
    if (live.work.band !== state.band) fit();
    // Beside the story, the miniature scrolls in and out with the page. A phone scrolls the page on a thread of its
    // own, where anything steered to match would shiver, so there the miniature keeps its place and grows instead.
    const planted = Boolean(state.band), away = clamp(top / state.framed, -1.2, 1.2), offstage = planted ? 0 : away;
    const wanted = !planted || Math.abs(away) < 0.045 ? 1 : 0;
    state.here = dt && planted ? state.here + (wanted - state.here) * (1 - Math.exp(-7 * dt)) : wanted;
    if (!ids.length || Math.abs(away) >= 1.15 || state.here < 0.01) return false;
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] = -state.centreX;
    camera.projectionMatrix.elements[9] -= (state.centreY - offstage * 2) * (state.framed / state.height);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();

    state.velocity = live.work.drag ? live.work.drag / Math.max(dt, 0.008) : state.velocity * Math.exp(-2.6 * dt);
    state.spin += live.work.drag || state.velocity * dt;
    if (!live.work.drag && Math.abs(state.velocity) < 0.4) state.spin += (0 - state.spin) * (1 - Math.exp(-0.9 * dt));
    live.work.drag = 0;

    const p = follow(dt, ids, progress), ease = dt ? 1 - Math.exp(-7 * dt) : 1;
    let shown = false;
    models.forEach((model, id) => { if (!ids.includes(id)) model.group.visible = false; });
    ids.forEach((id, i) => {
      const o = i - p, near = Math.abs(o) < 0.98;     // any further and it is off the screen
      if (Math.abs(o) > 1.6 && !models.has(id)) return;
      const model = build(id);
      model.group.visible = near;
      if (!near) return;
      shown = true;
      const gone = Math.min(Math.abs(o), 1), swing = Math.sin(o * Math.PI * 0.5);
      model.group.position.set(swing * (state.band ? 0.7 : 1.5), -0.42 - o * state.seen * 0.92 + Math.sin(t * 0.8 + i) * 0.045, -gone * 1.6);
      model.group.rotation.set(0.3 - swing * 0.35 + pointer.y * -0.07, -0.46 + o * 1.9 + pointer.x * 0.24 + state.spin, Math.sin(t * 0.55 + i) * 0.018 + swing * 0.12);
      model.group.scale.setScalar((1 - gone * 0.22) * state.here);
      const active = Math.abs(o) < 0.5 ? feature : -1;
      model.focus.forEach((value, f) => {
        model.focus[f] = lerp(value, active === f ? 1 : 0, ease);
        const paint = model.materials[f + 1].paint;
        paint.uFade.value = lerp(paint.uFade.value, active >= 0 && active !== f ? 1 : 0, ease);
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
          place.compose(crumbAt.set(at.x + Math.cos(a) * crumb.r, at.y + crumb.y + Math.sin(t * 0.7 + k) * 0.06, at.z + Math.sin(a) * crumb.r * 0.8), turn.setFromAxisAngle(axis, t * 0.4 + k), crumbSize.setScalar(crumb.s * (1 - gone) * state.here));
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
