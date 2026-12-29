import * as THREE from 'three';
import { compileScene, createStage, drawnInSoftware, glowTexture, prefersReducedMotion } from './stage.js';
import { runWhileVisible } from '../lib/ticker.js';
import { loadBuffer } from '../lib/load.js';
import { tilt } from '../lib/tilt.js';
import { createBandit, readBandit, vinyl } from './world/bandit.js';
import { seeded } from './world/noise.js';
import { BRIDGE, ENGINES, HANGAR, NAME, RING_X, TAIL, buildScrap, buildShip, buildShuttle, buildWindows } from './ship.js';
import banditUrl from '../assets/bandit.bin?url';
import shadingUrl from '../assets/ship.bin?url';

const { clamp, lerp } = THREE.MathUtils;
const PI = Math.PI;

const ALONG = 'varying vec2 vUv; varying vec3 vNormal, vEye; void main() { vUv = uv; vNormal = normalMatrix * normal; vec4 at = modelViewMatrix * vec4(position, 1.0); vEye = -at.xyz; gl_Position = projectionMatrix * at; }';

// Engine plumes: white-hot at the bell with a chain of shock diamonds, cooling along their length, and soft
// where they turn away from the eye.
const PLUME = /* glsl */`
  varying vec2 vUv; varying vec3 vNormal, vEye;
  uniform float uTime, uThrust; uniform vec3 uCore, uEdge;
  void main() {
    float along = vUv.y, facing = abs(dot(normalize(vNormal), normalize(vEye))), body = smoothstep(0.0, 0.95, facing);
    float flicker = 0.93 + 0.07 * sin(uTime * 41.0 + along * 23.0) * sin(uTime * 27.0 + along * 11.0);
    float diamonds = pow(0.5 + 0.5 * cos(along * 46.0 + 0.4), 5.0) * exp(-along * 5.5) * body * body;
    float core = body * body * exp(-along * 7.0);
    float alpha = body * pow(1.0 - along, 1.8) * flicker * (0.5 + 0.3 * uThrust);
    gl_FragColor = vec4(mix(uEdge, uCore, clamp(core * 1.5 + diamonds, 0.0, 1.0)) * (1.0 + core + diamonds), alpha + diamonds * 0.4 + core * 0.35);
    #include <colorspace_fragment>
  }
`;
// The hangar's beam: soft sided, fading as it goes down, with rings of light climbing it.
const BEAM = /* glsl */`
  varying vec2 vUv; varying vec3 vNormal, vEye;
  uniform float uTime; uniform vec3 uTint;
  void main() {
    float down = 1.0 - vUv.y, facing = abs(dot(normalize(vNormal), normalize(vEye)));
    float rings = pow(0.5 + 0.5 * sin(down * 34.0 + uTime * 4.2), 8.0);
    float alpha = smoothstep(0.0, 0.8, facing) * pow(1.0 - down, 1.3) * (0.17 + rings * 0.12) + (1.0 - smoothstep(0.0, 0.3, facing)) * pow(1.0 - down, 2.0) * 0.05;
    gl_FragColor = vec4(uTint, alpha);
    #include <colorspace_fragment>
  }
`;
// The inside of the bridge: dark, lit from the ceiling, with rows of instruments on the back wall.
const CABIN = /* glsl */`
  varying vec3 vAt; uniform float uTime;
  float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main() {
    vec3 c = mix(vec3(0.012, 0.016, 0.055), vec3(0.055, 0.075, 0.21), smoothstep(-0.5, 0.9, vAt.y));
    c += vec3(0.95, 0.62, 0.34) * pow(max(dot(normalize(vAt), normalize(vec3(0.0, 0.93, -0.25))), 0.0), 14.0) * 0.8;
    vec2 cell = vec2(atan(vAt.x, -vAt.z) * 13.0, vAt.y * 15.0), id = floor(cell), at = abs(fract(cell) - 0.5);
    float lamp = 1.0 - smoothstep(-0.02, 0.05, max(at.x - 0.27, at.y - 0.12)), roll = chance(id);
    float on = step(0.45, roll) * step(-3.5, id.y) * step(id.y, 3.5) * step(abs(id.x + 0.5), 10.0) * (0.55 + 0.45 * step(0.35, fract(roll * 9.0 + uTime * (0.1 + roll * 0.3))));
    c += mix(mix(vec3(0.95, 0.60, 0.28), vec3(0.32, 0.50, 0.95), step(0.7, roll)), vec3(0.75, 0.12, 0.08), step(0.93, roll)) * lamp * on * 0.75;
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }
`;
const additive = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ uniforms, vertexShader: ALONG, fragmentShader, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });

// Dust rushing past, drawn as soft strips a little over a pixel wide however sharp the screen is.
function buildStreaks(count, way) {
  const random = seeded(41), seeds = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) seeds.set([random(), (random() - 0.5) * 20, -3.6 - random() * 24, random()], i * 4);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
  geometry.instanceCount = count;
  const uniforms = { uShift: { value: 0 }, uStretch: { value: 1 }, uSize: { value: new THREE.Vector2(1, 1) }, uWay: { value: way }, uAside: { value: way.clone().cross(new THREE.Vector3(0, 1, 0)) } };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute vec4 aSeed; varying vec2 vAt; varying float vGlow;
      uniform float uShift, uStretch; uniform vec2 uSize; uniform vec3 uWay, uAside;
      void main() {
        float pace = 0.7 + 0.6 * fract(aSeed.w * 7.31), run = mod(aSeed.x * 60.0 + uShift * pace, 60.0) - 30.0;
        vec3 head = uWay * run + uAside * aSeed.z + vec3(0.0, aSeed.y, 0.0), back = head - uWay * (0.5 + 1.9 * fract(aSeed.w * 3.77)) * uStretch;
        vec4 a = projectionMatrix * viewMatrix * vec4(back, 1.0), b = projectionMatrix * viewMatrix * vec4(head, 1.0);
        vec2 line = (b.xy / b.w - a.xy / a.w) * uSize;
        vec2 aside = normalize(vec2(-line.y, line.x) + 1e-5) / uSize;
        vec4 at = mix(a, b, position.x);
        at.xy += aside * position.y * 1.5 * 2.0 * at.w;
        gl_Position = at;
        vAt = position.xy;
        float near = min(a.w, b.w);
        vGlow = (0.3 + 0.7 * fract(aSeed.w * 13.7)) * smoothstep(5.0, 11.0, near) * smoothstep(48.0, 22.0, near) * smoothstep(30.0, 24.0, abs(run));
      }`,
    fragmentShader: 'varying vec2 vAt; varying float vGlow; void main() { gl_FragColor = vec4(0.80, 0.86, 1.0, vGlow * vAt.x * vAt.x * exp(-vAt.y * vAt.y * 3.4) * 0.75);\n#include <colorspace_fragment>\n}',
  }));
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

// The ship's name along its flanks, painted from the page's own font and wrapped round the hull.
function buildName() {
  const canvas = document.createElement('canvas');
  canvas.width = 2048; canvas.height = 256;
  const context = canvas.getContext('2d'), map = new THREE.CanvasTexture(canvas);
  const paint = () => {
    context.clearRect(0, 0, 2048, 256);
    context.font = 'expanded 800 190px "Mona Sans Variable", sans-serif';
    context.textAlign = 'center'; context.textBaseline = 'middle'; context.fillStyle = '#262f66';
    const wide = context.measureText('TRASH PANDA').width, fit = Math.min(1, 1990 / wide);
    context.setTransform(fit, 0, 0, fit, 1024, 134);
    context.fillText('TRASH PANDA', 0, 0);
    context.setTransform(1, 0, 0, 1, 0, 0);
    map.needsUpdate = true;
  };
  document.fonts.load('expanded 800 190px "Mona Sans Variable"').catch(() => {}).then(paint);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const material = new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.45, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const group = new THREE.Group();
  for (const side of [-1, 1]) {
    const patch = new THREE.PlaneGeometry(NAME.long, NAME.long / 8, 8, 6), at = patch.attributes.position, normal = patch.attributes.normal;
    for (let i = 0; i < at.count; i++) {
      const angle = NAME.up + at.getY(i) / NAME.radius, y = Math.sin(angle), z = side * Math.cos(angle);
      at.setXYZ(i, NAME.x + at.getX(i) * side, y * (NAME.radius + 0.012), z * (NAME.radius + 0.012));
      normal.setXYZ(i, 0, y, z);
    }
    const mesh = new THREE.Mesh(patch, material);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

// Puts the tail on a chain of joints. Its geometry runs straight up from the first.
function buildTail(geometry, material) {
  const { length, joints } = TAIL, segment = length / joints, along = geometry.attributes.position, index = new Uint16Array(along.count * 4), weight = new Float32Array(along.count * 4);
  for (let i = 0; i < along.count; i++) {
    const at = clamp(along.getY(i) / segment - 0.5, 0, joints - 1.001), joint = Math.floor(at);
    index.set([joint, joint + 1, 0, 0], i * 4);
    weight.set([1 - (at - joint), at - joint, 0, 0], i * 4);
  }
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4));
  const bones = Array.from({ length: joints }, (_, i) => { const bone = new THREE.Bone(); bone.position.y = i ? segment : 0; return bone; });
  bones.forEach((bone, i) => { if (i) bones[i - 1].add(bone); });
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.add(bones[0]);
  mesh.bind(new THREE.Skeleton(bones));
  return { mesh, bones, tip: bones.at(-1), segment };
}

const YAW = PI + 0.8;

// A self-contained scene for the mothership band. It reads where its host sits on screen, so the ship
// glides across as the page scrolls past, and writes live telemetry into the given elements. `helm.drag` is how far
// the visitor has turned the ship by hand since the last frame, in radians.
export async function createMothership(host, { onSpeed, onScrap, helm = { drag: 0 } } = {}) {
  const stage = createStage(host, { reflections: true, lights: false });
  if (!stage) return null;
  const { renderer, scene, dispose } = stage;
  const software = drawnInSoftware(renderer) && !/quality=high/.test(window.location.search), small = Math.min(window.innerWidth, window.innerHeight) < 700;
  let files;
  try { files = await Promise.all([loadBuffer(banditUrl), loadBuffer(shadingUrl).catch(() => null)]); } catch (error) { dispose(); throw error; }
  const [banditFile, shading] = files;

  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = !software;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  scene.environmentIntensity = 0.3;
  scene.add(new THREE.HemisphereLight(0xb9c7f8, 0x6f6796, 0.95));
  const key = new THREE.DirectionalLight(0xfff0e2, 2.35), back = new THREE.DirectionalLight(0x93a8ff, 3), warm = new THREE.DirectionalLight(0xf2a78f, 0.9);
  back.position.set(5, 3, -8);
  warm.position.set(3, -4, 6);
  key.castShadow = !software;
  key.shadow.mapSize.setScalar(small ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -4.4, right: 4.4, top: 3.6, bottom: -3.6, near: 1, far: 22 });
  Object.assign(key.shadow, { bias: -0.0006, normalBias: 0.025, radius: 4 });
  scene.add(key, key.target, back, warm);

  /* ───────── The ship ───────── */
  const time = { value: 0 }, thrust = { value: 0 };
  const rim = { value: new THREE.Color(0x9fb4ee).multiplyScalar(0.3) }, paint = vinyl(rim), models = buildShip();
  // Baked shading: a vertex count per part, then one byte per vertex. It is ignored if the model has changed since.
  const names = Object.keys(models), counts = shading ? new Uint32Array(shading.slice(0, names.length * 4)) : [];
  if (shading && names.every((name, i) => counts[i] === models[name].attributes.position.count)) {
    const shades = new Uint8Array(shading, names.length * 4);
    let offset = 0;
    names.forEach((name, i) => { const finish = models[name].attributes.aFinish; for (let v = 0; v < counts[i]; v++) finish.setY(v, shades[offset + v] / 255); offset += counts[i]; });
  }
  const ship = new THREE.Group(), body = new THREE.Group(), solid = (geometry, parent, material = paint) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  scene.add(ship);
  ship.add(body);
  solid(models.hull, body);
  body.add(buildName());
  const ring = solid(models.ring, body);
  ring.position.x = RING_X;
  const { geometry: pane, places } = buildWindows(), windows = new THREE.InstancedMesh(pane, paint, places.length), spot = new THREE.Object3D(), tint = new THREE.Color();
  places.forEach(({ at, turn, color }, i) => { spot.position.set(...at); spot.rotation.x = turn; spot.updateMatrix(); windows.setMatrixAt(i, spot.matrix); windows.setColorAt(i, tint.set(color)); });
  windows.frustumCulled = false;
  ring.add(windows);
  const dish = new THREE.Group();
  dish.position.set(0.24, 1.52, 0);
  solid(models.dish, dish).rotation.z = -0.85;
  body.add(dish);
  const tail = buildTail(models.tail, paint);
  tail.mesh.castShadow = tail.mesh.receiveShadow = true;
  tail.mesh.position.set(TAIL.x, TAIL.y, 0);
  body.add(tail.mesh);

  // The bridge is Bandit's own helmet, grown to fit, with Bandit inside at the controls.
  const parts = readBandit(banditFile), marked = vinyl(rim, { marked: true });
  const bridge = new THREE.Group();
  bridge.position.set(BRIDGE.x, BRIDGE.y, 0);
  bridge.rotation.y = PI / 2;
  bridge.scale.setScalar(BRIDGE.size);
  body.add(bridge);
  solid(parts.helmet, bridge, marked).position.y = -BRIDGE.middle;
  bridge.add(new THREE.Mesh(new THREE.SphereGeometry(0.7, 40, 28), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { uTime: time }, vertexShader: 'varying vec3 vAt; void main() { vAt = position / 0.7; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: CABIN })));
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.738, 48, 32, 0, PI, 0.7, 1.75), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.07, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.3 }));
  glass.renderOrder = 6;
  bridge.add(glass);
  const pilot = createBandit(parts);
  // Only what shows above the console is drawn.
  pilot.root.traverse(object => { if (object.geometry === parts.leg || object.geometry === parts.tail) object.visible = false; });
  // Mirrored, so the arm that waves is on the side the visitor sees.
  pilot.root.scale.set(-0.7, 0.7, 0.7);
  pilot.root.position.set(BRIDGE.x + 0.36, BRIDGE.y - 0.1 - 1.81 * 0.7, 0);
  pilot.root.rotation.y = PI / 2;
  body.add(pilot.root);

  /* ───────── Light and exhaust ───────── */
  const glows = new Map(), halo = (color, size, parent, x, y, z) => {
    if (!glows.has(color)) glows.set(color, glowTexture(color, color.replace(/[\d.]+\)$/, '0)'), 128));
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glows.get(color), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    sprite.scale.setScalar(size);
    sprite.position.set(x, y, z);
    parent.add(sprite);
    return sprite;
  };
  const plumeMaterial = additive(PLUME, { uTime: time, uThrust: thrust, uCore: { value: new THREE.Color(0xfff3dc) }, uEdge: { value: new THREE.Color(0xf0664a) } });
  // Swells just past the bell and closes to a soft tip, along -x. Its v runs from the bell to the tip.
  const plumeGeometry = (() => {
    const geometry = new THREE.LatheGeometry(Array.from({ length: 33 }, (_, i) => { const t = i / 32; return new THREE.Vector2(0.38 * (1 + 0.5 * t) * (1 - t) ** 0.55 + 0.0005, t); }), 36);
    const uv = geometry.attributes.uv, at = geometry.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setY(i, at.getY(i));
    return geometry.rotateZ(PI / 2);
  })();
  const engines = ENGINES.map(([x, y, z, size]) => {
    const plume = new THREE.Mesh(plumeGeometry, plumeMaterial);
    plume.position.set(x - 0.22 * size, y, z);
    body.add(plume);
    return { plume, size, flare: halo('rgba(255,170,135,1)', 1.7 * size, body, x - 0.42 * size, y, z) };
  });
  const beamGeometry = new THREE.CylinderGeometry(0.44, 1.15, 2.3, 48, 24, true);
  const beam = new THREE.Mesh(beamGeometry, additive(BEAM, { uTime: time, uTint: { value: new THREE.Color(0xaec3ff) } }));
  beam.position.set(HANGAR.x, HANGAR.y - 1.15, 0);
  body.add(beam);
  const hangarLight = new THREE.PointLight(0xaec3ff, 7, 4, 1.7), sternLight = new THREE.PointLight(0xf5a08a, 9, 5, 1.7);
  hangarLight.position.set(HANGAR.x, HANGAR.y - 0.7, 0);
  sternLight.position.set(-4.4, 0.5, 0);
  body.add(hangarLight, sternLight);
  const beacons = [halo('rgba(240,86,58,1)', 0.7, body, -2.6, 0.56, -2.2), halo('rgba(159,208,255,1)', 0.7, body, -2.6, 0.56, 2.2), halo('rgba(255,120,90,1)', 0.5, dish, 0.16, 0.14, 0)];
  const tailLight = halo('rgba(255,194,122,1)', 0.8, tail.tip, 0, tail.segment + 0.03, 0);
  halo('rgba(255,226,180,1)', 0.95, body, 2.66, -0.91, -0.33);
  halo('rgba(255,226,180,1)', 0.95, body, 2.66, -0.91, 0.33);

  // Scrap on its way up, and two shuttles bringing more.
  const kinds = buildScrap(), glowing = vinyl({ value: new THREE.Color(0xaec3ff).multiplyScalar(0.55) });
  const scrap = Array.from({ length: 8 }, (_, i) => ({ mesh: solid(kinds[i % kinds.length], body, glowing), phase: i / 8, angle: i * 2.4 }));
  scrap.forEach(({ mesh }) => { mesh.castShadow = false; });
  const shuttleGeometry = buildShuttle();
  const fleet = [{ rx: 5.7, rz: 3.5, y: 0.5, pace: 0.34, phase: 0.4 }, { rx: 5, rz: 3.1, y: -1.15, pace: -0.43, phase: 2.7 }].map(route => {
    const group = new THREE.Group(), model = new THREE.Group(), plume = new THREE.Mesh(plumeGeometry, plumeMaterial);
    solid(shuttleGeometry, model).castShadow = false;
    plume.rotation.y = -PI / 2;
    plume.position.z = -0.58;
    model.add(plume);
    const flare = halo('rgba(255,170,135,1)', 0.6, model, 0, 0, -0.68);
    group.add(model);
    scene.add(group);
    return { ...route, group, model, plume, flare };
  });

  const way = new THREE.Vector3(-1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), YAW);
  const streaks = buildStreaks(small ? 150 : 230, way);
  scene.add(streaks.mesh);

  /* ───────── Framing ───────── */
  const camera = new THREE.PerspectiveCamera(30, 2, 0.1, 140);
  let halfWidth = 8;
  const resize = () => {
    const { width, height } = host.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    streaks.uniforms.uSize.value.set(width, height);
    // Pull back until the ship fits either way. Portrait screens frame it tighter and let its tail and trails leave the edges.
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const distance = Math.max(3.95 / tan, (camera.aspect < 1 ? 3.7 : 6) / (tan * camera.aspect));
    halfWidth = distance * tan * camera.aspect;
    camera.position.set(0, distance * 0.24, distance);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();

  const pointer = { x: 0, y: 0 }, lean = { x: 0, y: 0 };
  const onPointer = event => { pointer.x = event.clientX / window.innerWidth - 0.5; pointer.y = event.clientY / window.innerHeight - 0.5; };
  window.addEventListener('pointermove', onPointer, { passive: true });

  const reduced = prefersReducedMotion(), ahead = new THREE.Vector3(), glance = { x: 0, y: 0 };
  let progress = null, velocity = 0, hauled = 4212, nextReadout = 0, turned = 0, turning = 0;

  const frame = (dt, t) => {
    // How far the band has travelled through the viewport sets how far along its flyby the ship is.
    const rect = host.getBoundingClientRect();
    const target = reduced ? 0.5 : clamp((window.innerHeight - rect.top) / (window.innerHeight + rect.height), 0, 1);
    progress = progress === null || !dt ? target : progress + (target - progress) * Math.min(1, dt * 2.5);
    const ease = 1 - Math.exp(-2.4 * dt);
    const from = tilt.live ? { x: tilt.x * 0.5, y: -tilt.y * 0.5 } : pointer;
    lean.x += (from.x - lean.x) * ease;
    lean.y += (from.y - lean.y) * ease;
    // Turned by hand it coasts on, all the way round if pushed, then settles facing the way it is going.
    turning = helm.drag ? helm.drag / Math.max(dt, 0.008) : turning * Math.exp(-1.6 * dt);
    turned += helm.drag || turning * dt;
    if (!helm.drag && Math.abs(turning) < 0.5) turned += (Math.round(turned / (PI * 2)) * PI * 2 - turned) * (1 - Math.exp(-1.1 * dt));
    helm.drag = 0;

    const previousX = ship.position.x;
    // In from the right and out towards the left. On wide screens it passes a little right of centre,
    // clear of the copy; on portrait screens the copy sits above it, so it passes dead centre.
    const upright = camera.aspect < 1, bias = upright ? 0.06 : 0.3, reach = upright ? 0.3 : 0.44;
    const x = lerp(halfWidth * (reach + bias), -halfWidth * (reach - bias), progress) + Math.sin(t * 0.13) * 0.3;
    ship.position.set(x, 0.1 + Math.sin(t * 0.7) * 0.14, Math.sin(t * 0.11) * 0.3);
    const vx = dt ? (x - previousX) / dt : 0;
    velocity += (Math.abs(vx) - velocity) * Math.min(1, dt * 3);
    ship.rotation.set(lean.y * 0.07, YAW + Math.sin(t * 0.21) * 0.05 + lean.x * 0.3 + turned + clamp(vx * 0.02, -0.12, 0.12), 0);
    body.rotation.set(Math.sin(t * 0.5) * 0.035, 0, Math.sin(t * 0.37) * 0.02);
    key.target.position.copy(ship.position);
    key.position.set(x - 5, 8, 9);

    // Ship systems
    time.value = t;
    ring.rotation.x = t * 0.16;
    dish.rotation.y = Math.sin(t * 0.45) * 1.9 - 0.4;
    thrust.value = Math.min(velocity / 3, 1);
    engines.forEach(({ plume, size, flare }, i) => {
      const long = (1.9 + thrust.value * 1.2) * (1 + Math.sin(t * 31 + i * 1.7) * 0.025);
      plume.scale.set(long * size, size, size);
      flare.scale.setScalar(1.7 * size * (0.94 + Math.sin(t * 23 + i * 2.1) * 0.05));
    });
    tail.bones.forEach((bone, i) => { bone.rotation.set(Math.sin(t * 1.15 - i * 0.5) * 0.045 * (0.4 + i * 0.12), 0, i ? 0.13 - i * 0.052 : 0.62); });
    beacons.forEach((light, i) => { light.material.opacity = (t + i * 0.7) % 1.8 < 0.16 ? 1 : 0.12; });
    tailLight.material.opacity = 0.45 + 0.35 * Math.sin(t * 2.2);
    // Bandit steers, looks where the pointer is, and waves now and then.
    glance.x = clamp(0.35 + lean.x * 0.9, -0.8, 0.8);
    glance.y = clamp(lean.y * 0.8, -0.5, 0.5);
    pilot.update(dt, t, { look: glance, wave: reduced || t % 9 < 2.6 ? 1 : 0 });

    // Scrap rises up the tractor beam, spinning, and is counted as it reaches the hangar.
    scrap.forEach((piece, i) => {
      const before = piece.rise ?? piece.phase, rise = (piece.phase + t * 0.13) % 1, spread = 0.72 * (1 - rise) ** 1.2;
      if (dt && rise < before) hauled += 1;
      piece.rise = rise;
      piece.mesh.position.set(HANGAR.x + Math.cos(piece.angle + t * 0.7) * spread, HANGAR.y - 2.25 * (1 - rise), Math.sin(piece.angle + t * 0.7) * spread);
      piece.mesh.rotation.set(t * 1.3 + piece.angle, t * 0.9 + i, 0);
      piece.mesh.scale.setScalar(1.25 * Math.min(1, rise * 7, (1 - rise) * 7));
    });

    // Escort shuttles loop around the mothership, passing in front of it and behind it.
    fleet.forEach((shuttle, i) => {
      const orbit = a => ahead.set(Math.cos(a) * shuttle.rx, Math.sin(a * 2) * 0.4 + shuttle.y, Math.sin(a) * shuttle.rz).add(ship.position), angle = t * shuttle.pace + shuttle.phase;
      shuttle.group.position.copy(orbit(angle));
      shuttle.group.lookAt(orbit(angle + Math.sign(shuttle.pace) * 0.05));
      shuttle.model.rotation.z = -Math.sign(shuttle.pace) * 0.5;
      shuttle.plume.scale.set(0.85 + Math.sin(t * 33 + i) * 0.05, 0.26, 0.26);
    });

    // The universe slides past: the dust runs faster and longer while the ship is moving.
    streaks.uniforms.uShift.value += dt * (7 + thrust.value * 12);
    streaks.uniforms.uStretch.value = 1 + thrust.value * 1.4;

    if (t >= nextReadout) {
      nextReadout = t + 0.12;
      onSpeed?.(`${(0.42 + thrust.value * 0.36 + Math.sin(t * 0.9) * 0.005).toFixed(2)}c`);
      onScrap?.(hauled.toLocaleString('en'));
    }
    renderer.render(scene, camera);
  };

  // Shaders compile in parallel first, so neither the first frame nor the intro over it stalls.
  let stop = () => {};
  let disposed = false;
  const ready = compileScene(renderer, scene, camera).then(() => {
    if (disposed) return;
    frame(0, 0);
    if (reduced) {
      const redraw = new ResizeObserver(() => { resize(); frame(0, 0); });
      redraw.observe(host);
      renderer.domElement.addEventListener('webglcontextrestored', () => frame(0, 0));
      stop = () => redraw.disconnect();
    } else {
      stop = runWhileVisible(host, frame);
    }
  });

  return {
    ready, frame, ship, camera, renderer,
    dispose() {
      disposed = true;
      stop();
      observer.disconnect();
      window.removeEventListener('pointermove', onPointer);
      pilot.dispose();
      dispose();
    },
  };
}
