import * as THREE from 'three';
import { seeded } from './noise.js';
import { vinyl } from './bandit.js';
import { live } from './live.js';
import { MINIATURES, applyShading, buildMiniature } from './miniatures/index.js';
import { STACK } from './miniatures/sets.js';

const { clamp, lerp } = THREE.MathUtils;
const smooth = (from, to, x) => { const t = clamp((x - from) / (to - from), 0, 1); return t * t * (3 - 2 * t); };
const FULL = Math.PI * 2;
// How far the miniatures reach from the middle of the stage at any angle, in units: up, down and to either side.
export const REACH = { up: 1.5, down: 1.25, side: 1.78 };
// The same for the stack beside the About text, however far apart its layers are: it is drawn smaller while they are.
const STANDS = { tall: 3.75, side: 1.5 };
const LOOSE = 1.62;       // the gap between two layers that have not met yet
const LEAN = 0.4;         // how far the stack is tipped towards the viewer, in radians

// The models in orbit: the stack beside the About text, then the projects, first circling all together and then one
// at a time. They share the world's canvas but have their own camera and lights, and are drawn over the Earth.
export function createShowcase({ shading, tones, shadows, fine = true }) {
  const scene = new THREE.Scene();
  scene.environmentIntensity = 0.85;
  const camera = new THREE.PerspectiveCamera(26, 1, 0.5, 80);
  scene.add(new THREE.HemisphereLight(0xb9c7f8, 0x9484aa, 1.35));
  const key = new THREE.DirectionalLight(0xfff0e2, 2.5), back = new THREE.DirectionalLight(0x93a8ff, 2.6), warm = new THREE.DirectionalLight(0xf2a78f, 1.1);
  key.castShadow = shadows;
  key.shadow.mapSize.setScalar(fine ? 2048 : 1024);
  Object.assign(key.shadow.camera, { left: -2.3, right: 2.3, top: 2.3, bottom: -2.3, near: 1, far: 16 });
  Object.assign(key.shadow, { bias: -0.0008, normalBias: 0.02, radius: 5 });
  scene.add(key, key.target, back, warm);
  const rim = { value: new THREE.Color(0x9fb4ee).multiplyScalar(0.34) };
  const light = at => { key.target.position.copy(at); key.position.set(at.x - 3, at.y + 5.4, at.z + 5); back.position.set(at.x + 4, at.y + 3, at.z - 5); warm.position.set(at.x + 2, at.y - 4, at.z + 1); };

  // Crumbs of the crust drifting around whatever is on stage.
  const random = seeded(17), crumbs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.05, 0), new THREE.MeshStandardMaterial({ color: 0xe4e3ee, roughness: 0.8, flatShading: true }), 16);
  const drift = Array.from({ length: 16 }, () => ({ a: random() * FULL, r: 1.75 + random() * 0.8, y: -0.75 + random() * 1.3, s: 0.35 + random() * 0.9, v: 0.05 + random() * 0.08 }));
  const place = new THREE.Matrix4(), turn = new THREE.Quaternion(), crumbAt = new THREE.Vector3(), crumbSize = new THREE.Vector3(), at = new THREE.Vector3(), axis = new THREE.Vector3(0.3, 1, 0.2).normalize();
  crumbs.frustumCulled = false;
  scene.add(crumbs);
  const scatter = (t, spin, size) => {
    drift.forEach((crumb, k) => {
      const a = crumb.a + t * crumb.v + spin * 0.4;
      place.compose(crumbAt.set(at.x + Math.cos(a) * crumb.r, at.y + crumb.y + Math.sin(t * 0.7 + k) * 0.06, at.z + Math.sin(a) * crumb.r * 0.8), turn.setFromAxisAngle(axis, t * 0.4 + k), crumbSize.setScalar(crumb.s * size));
      crumbs.setMatrixAt(k, place);
    });
    crumbs.instanceMatrix.needsUpdate = true;
  };

  const models = new Map();
  const build = id => {
    if (models.has(id)) return models.get(id);
    if (!MINIATURES.includes(id)) return null;
    const parts = buildMiniature(id, tones[id] ?? 0xffffff);
    applyShading(id, parts, shading);
    const features = Math.max(3, ...parts.map(part => part.feature + 1));
    const group = new THREE.Group(), materials = Array.from({ length: features + 1 }, () => vinyl(rim));
    // The stack's layers move one by one, so each has a group of its own.
    const layers = id === 'stack' ? Array.from({ length: STACK.layers }, () => group.add(new THREE.Group()).children.at(-1)) : null;
    parts.forEach(part => {
      const mesh = new THREE.Mesh(part.geometry, materials[part.feature + 1]);
      mesh.castShadow = mesh.receiveShadow = shadows;
      part.group = new THREE.Group();
      part.group.position.set(...part.pivot);
      part.group.userData.y = part.pivot[1];
      part.group.add(mesh);
      (layers?.[part.feature] ?? group).add(part.group);
    });
    group.visible = false;
    scene.add(group);
    const model = { group, parts, materials, layers, focus: new Array(features).fill(0), glow: new THREE.Color(tones[id] ?? 0xffc98f).multiplyScalar(0.2) };
    models.set(id, model);
    return model;
  };
  // Brings a model to life for one frame: the feature being pointed out glows and lifts, and the others dim by `dim`.
  const animate = (model, active, t, ease, { dim = 1, lift = 0.09 } = {}) => {
    model.focus.forEach((value, f) => {
      model.focus[f] = lerp(value, active === f ? 1 : 0, ease);
      const { paint } = model.materials[f + 1];
      paint.uFade.value = lerp(paint.uFade.value, active >= 0 && active !== f ? dim : 0, ease);
      paint.uGlow.value.copy(model.glow).multiplyScalar(model.focus[f]);
    });
    model.parts.forEach(part => {
      const focus = part.feature < 0 ? 0 : model.focus[part.feature];
      part.group.position.y = part.pivot[1];
      part.move?.(part.group, t, focus);
      part.group.position.y += focus * lift;
    });
  };
  const hideAllBut = shown => models.forEach((model, id) => { if (!shown.includes(id)) model.group.visible = false; });

  // `seen` is how many units fit from top to bottom, and the middle of the stage sits at (centreX, centreY), where
  // -1 and 1 are the edges. The view is `framed` pixels tall; the canvas may run on below it (see world.js).
  const state = { spin: 0, velocity: 0, width: 1, height: 1, framed: 1, band: undefined, seen: 4.5, centreX: 0.4, centreY: 0.02, at: 0, last: 0, still: 1, here: 0, list: null };
  const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const fit = () => {
    const { width, framed } = state, aspect = width / framed, band = live.work.band;
    if (band) {
      // Above the project's story, as large as the gap allows.
      const unit = Math.min((band[1] - band[0] - 12) / (REACH.up + REACH.down), (width * 0.92) / (REACH.side * 2));
      const middle = (band[0] + band[1] + (REACH.up - REACH.down) * unit) / 2;
      Object.assign(state, { band, seen: framed / unit, centreX: 0, centreY: 1 - (2 * middle) / framed });
    } else {
      // Beside it. The ground is about 3.1 units across: give it a set share of the width, but never let it outgrow the height.
      Object.assign(state, { band, seen: Math.max(3.1 / (aspect < 1.25 ? 0.5 : 0.43) / aspect, 4.5), centreX: 0.4, centreY: 0.02 });
    }
  };
  // Points the camera so that `seen` units fill the height and the origin sits at (x, y) on screen.
  const frame = (seen, x, y) => {
    camera.position.set(0, 0, seen / 2 / tan);
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] = -x;
    camera.projectionMatrix.elements[9] -= y * (state.framed / state.height);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
  };
  const resize = (width, height, framed) => { Object.assign(state, { width, height, framed }); camera.setViewOffset(width, framed, 0, 0, width, height); fit(); };
  // Turning by hand: it carries on for a moment when let go, then comes back round to face the visitor.
  const swing = (own, drag, dt, home) => {
    own.velocity = drag ? drag / Math.max(dt, 0.008) : own.velocity * Math.exp(-2.6 * dt);
    own.spin += drag || own.velocity * dt;
    if (!drag && Math.abs(own.velocity) < 0.4) own.spin += (home - own.spin) * (1 - Math.exp(-0.9 * dt));
  };

  /* ───────── The stack ───────── */
  const pile = { at: null, lift: 0, spin: 0, velocity: 0, moving: false };
  const showStack = (dt, t, pointer) => {
    const { progress, layer, top, band } = live.about, { width, framed } = state, aspect = width / framed;
    const away = top / framed, planted = Boolean(band);
    // Beside the words it scrolls in and out with them. Above them, on a phone, it comes in from far off, and once it
    // is whole it lifts away, faster than the page, so the words coming up below never catch it.
    const here = planted ? smooth(0.95, 0.12, away) * (away > -0.62 ? 1 : 0) : Math.abs(away) < 1.15 ? 1 : 0;
    if (here < 0.01) { pile.at = null; return false; }
    const model = build('stack'), ease = dt ? 1 - Math.exp(-7 * dt) : 1;
    pile.at = pile.at === null || !dt ? progress : pile.at + (progress - pile.at) * (1 - Math.exp(-9 * dt));
    pile.moving = Math.abs(progress - pile.at) > 0.002;
    swing(pile, live.about.drag, dt, 0);
    live.about.drag = 0;

    // Every layer above the first drops onto the one below: a little past it, then back.
    let y = 0;
    const heights = model.layers.map((group, i) => {
      const t0 = clamp(pile.at - i, 0, 1), met = i ? 1 + 2.2 * (t0 - 1) ** 3 + 1.2 * (t0 - 1) ** 2 : smooth(0, 1, t0), apart = 1 - met;
      if (i) y += lerp(STACK.rise, LOOSE, apart);
      group.position.y = y - i * STACK.rise + (dt || t ? Math.sin(t * 0.9 + i * 1.4) * 0.035 * clamp(apart, 0, 1) : 0);
      group.rotation.y = apart * (i % 2 ? 0.85 : -0.7);
      return y;
    });
    const tall = heights.at(-1) + 0.72, size = STANDS.tall / (tall * Math.cos(LEAN) + 2.7 * Math.sin(LEAN)), leaving = Math.max(0, -away);
    pile.lift = dt ? pile.lift + (leaving - pile.lift) * (1 - Math.exp(-16 * dt)) : leaving;
    model.group.visible = true;
    hideAllBut(['stack']);
    model.group.position.set(0, (-tall / 2) * Math.cos(LEAN) * size, planted ? -(1 - smooth(0.95, 0.12, away)) * 16 : 0);
    model.group.rotation.set(LEAN + pointer.y * -0.08, -0.62 + pile.at * 0.16 + Math.sin(t * 0.35) * 0.08 + pointer.x * 0.28 + pile.spin, 0);
    model.group.scale.setScalar(size * lerp(0.55, 1, here));
    animate(model, layer, t, ease, { dim: 0.55, lift: 0 });
    at.set(0, 0, 0);
    light(at);
    key.shadow.intensity = 1;
    scatter(t, pile.spin, here);

    if (band) {
      const unit = Math.min((band[1] - band[0]) / (STANDS.tall + 0.1), (width * 0.9) / (STANDS.side * 2));
      frame(framed / unit, 0, 1 - (band[0] + band[1]) / framed + pile.lift * 2.5);
    } else {
      const share = aspect < 1.25 ? 0.46 : 0.42;
      frame(Math.max((STANDS.side * 2) / share / aspect, 4.55), aspect < 1.25 ? 0.5 : 0.36, -0.035 - clamp(away, -1.2, 1.2) * 2);
    }
    return true;
  };

  /* ───────── The projects ───────── */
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

  // Before the first project takes the stage they all circle together under the heading. `share` is 1 for the ring
  // and 0 for the stage; in between the first one comes forward and the rest drop away.
  const ring = { spin: 0, velocity: 0, pace: 1, y: null, share: 0 }, spots = [], one = { at: new THREE.Vector3(), turn: new THREE.Euler(), size: 1 }, all = { at: new THREE.Vector3(), turn: new THREE.Euler(), size: 1 };
  const showWork = (dt, t, pointer) => {
    const { ids, progress, top, feature } = live.work;
    if (live.work.band !== state.band) fit();
    const { width, framed, seen, centreX, centreY } = state, away = clamp(top / framed, -1.2, 2.5), circle = live.work.ring;
    const share = ring.share = circle && ids.length > 1 ? smooth(0.06, 0.78, away) : 0, gathered = 1 - share;
    // Beside the story, the miniature scrolls out with the page. A phone scrolls the page on a thread of its own, where
    // anything steered to match would shiver, so there the miniature keeps its place and grows or shrinks instead.
    const planted = Boolean(state.band), offstage = planted ? 0 : Math.min(away, circle ? 0 : 1.2);
    const wanted = !planted || share > 0 || Math.abs(away) < 0.045 ? 1 : 0;
    state.here = dt && planted ? state.here + (wanted - state.here) * (1 - Math.exp(-7 * dt)) : wanted;
    // The ring scrolls with the gap left for it. On a phone it follows on a slack rope, for the same reason.
    // It rises as far as the stage and waits there while it breaks up.
    const ringY = circle ? Math.min(1 - (2 * circle.y) / framed, centreY + 0.14) : 0;
    ring.y = ring.y === null || !dt || !planted ? ringY : ring.y + clamp(ringY - ring.y, -1.4, 1.4) * (1 - Math.exp(-9 * dt));
    if (!ids.length || away <= -1.15 || (circle ? ringY < -1.75 : away >= 1.15) || state.here < 0.01) { ring.y = null; live.work.drag = live.work.swirl = 0; return false; }
    frame(seen, centreX, centreY - offstage * 2);

    swing(state, live.work.drag, dt, 0);
    live.work.drag = 0;
    swing(ring, live.work.swirl, dt, ring.spin);
    ring.pace += ((live.work.aiming ? 0 : 1) - ring.pace) * (1 - Math.exp(-6 * dt));
    ring.spin += dt * 0.2 * share * ring.pace + (Math.round(ring.spin / FULL) * FULL - ring.spin) * (1 - Math.exp(-4 * gathered * dt));
    live.work.swirl = 0;

    const p = follow(dt, ids, progress), ease = dt ? 1 - Math.exp(-7 * dt) : 1, half = (seen / 2) * (width / framed);
    // The ring's size in units, and how far its middle is from the middle of the stage.
    const wide = circle ? (circle.wide / framed) * seen : 1, radius = (wide * 0.5) / 1.36, small = Math.min(0.5, (radius * 0.205 * 9) / Math.max(ids.length, 5));
    const ringX = circle ? ((circle.x / width) * 2 - 1 - centreX) * half : 0, ringLow = ((ring.y ?? 0) - centreY) * (seen / 2), tip = planted ? 0.56 : 0.34;
    let shown = false;
    hideAllBut(ids);
    spots.length = 0;
    ids.forEach((id, i) => {
      const o = i - p, near = Math.abs(o) < 0.98;     // any further and it is off the screen
      if (Math.abs(o) > 1.6 && !models.has(id) && !share) return;
      const model = build(id);
      model.group.visible = near || share > 0.01;
      if (!model.group.visible) return;
      shown = true;
      // On stage...
      const near1 = clamp(o, -1.05, 1.05), gone = Math.min(Math.abs(o), 1), swing_ = Math.sin(near1 * Math.PI * 0.5);
      one.at.set(swing_ * (state.band ? 0.7 : 1.5), -0.42 - near1 * seen * 0.92 + Math.sin(t * 0.8 + i) * 0.045, -gone * 1.6);
      one.turn.set(0.3 - swing_ * 0.35 + pointer.y * -0.07, -0.46 + near1 * 1.9 + pointer.x * 0.24 + state.spin, Math.sin(t * 0.55 + i) * 0.018 + swing_ * 0.12);
      one.size = (1 - gone * 0.22) * state.here;
      if (share > 0) {
        // ...and in the ring. They leave it in turn, the first one last.
        const mine = clamp(share * 1.45 - (i ? 0.45 * (1 - i / ids.length) : 0), 0, 1), a = (i / ids.length) * FULL + ring.spin, front = Math.cos(a);
        all.at.set(ringX + Math.sin(a) * radius + pointer.x * 0.1, ringLow - front * radius * Math.sin(tip) + Math.sin(t * 0.9 + i * 2.1) * 0.05, front * radius * Math.cos(tip));
        all.turn.set(0.32 + tip * 0.35, -0.46 + Math.sin(a) * 0.55 + Math.sin(t * 0.4 + i) * 0.12, 0);
        all.size = small * (1 + 0.14 * front) * smooth(-1.7, -0.9, ring.y ?? 0);
        const m = smooth(0, 1, mine);
        one.at.lerp(all.at, m);
        one.turn.set(lerp(one.turn.x, all.turn.x, m), lerp(one.turn.y, all.turn.y, m), lerp(one.turn.z, all.turn.z, m));
        one.size = lerp(one.size, all.size, m);
        if (share > 0.5) spots.push({ i, front, x: (((one.at.x / half) + centreX) * 0.5 + 0.5) * width, y: (0.5 - ((one.at.y / (seen / 2)) + centreY) * 0.5) * framed, reach: (one.size * 1.5 * framed) / seen });
      }
      model.group.position.copy(one.at);
      model.group.rotation.copy(one.turn);
      model.group.scale.setScalar(one.size);
      animate(model, Math.abs(o) < 0.5 && !share ? feature : -1, t + i * 3, ease);
      if (Math.abs(o) <= 0.5) {
        at.copy(model.group.position);
        light(at);
        // One shadow map only covers the project on stage, so its shadows come up as the ring breaks.
        key.shadow.intensity = 1 - smooth(0.05, 0.4, share);
        scatter(t, state.spin, (1 - gone) * state.here * gathered);
      }
    });
    return shown;
  };
  const pick = live.work.pick = (x, y) => spots.filter(spot => Math.hypot(spot.x - x, (spot.y - y) * 1.1) < Math.max(spot.reach, 34)).sort((a, b) => b.front - a.front)[0]?.i ?? -1;

  const update = (dt, t, pointer) => {
    live.about.measure?.();
    live.work.measure?.();
    return showStack(dt, t, pointer) || showWork(dt, t, pointer);
  };

  return {
    scene, camera, resize, update, build,
    // Whether something here is still on its way to where the page wants it.
    busy: () => pile.moving || Math.abs(ring.velocity) > 0.02,
    // Whether something here moves by itself in a way that shows.
    lively: () => ring.share > 0 && ring.y !== null,
    // What is left to model. Vadodara belongs to the other end of the trip (see arrival.js).
    remaining: () => MINIATURES.filter(id => id !== 'home' && !models.has(id)),
    dispose() { if (live.work.pick === pick) live.work.pick = null; models.forEach(model => { model.parts.forEach(part => part.geometry.dispose()); model.materials.forEach(material => material.dispose()); }); crumbs.geometry.dispose(); crumbs.material.dispose(); },
  };
}
