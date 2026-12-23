import * as THREE from 'three';
import { compileScene, drawnInSoftware, keepDrawn, prefersReducedMotion } from '../stage.js';
import { ambientHeld, dropToLightestScale, onRenderScale, renderScale, runWhileVisible } from '../../lib/ticker.js';
import { createBandit, readBandit } from './bandit.js';
import { createClouds } from './clouds.js';
import { EARTH_RADIUS, createEarth } from './earth.js';
import { createName, createNameMaterial } from './name.js';
import { createNoiseTexture } from './noise.js';
import { blendMood, createMood, skies } from './palette.js';
import { live } from './live.js';
import { RIPPLES, createSalt } from './salt.js';
import { createShowcase } from './showcase.js';
import { SKY_GLSL, createSky } from './sky.js';
import moonUrl from '../../assets/moon.webp';
import coastUrl from '../../assets/coast.webp';
import globeUrl from '../../assets/globe.webp';
import citiesUrl from '../../assets/cities.bin?url';
import banditUrl from '../../assets/bandit.bin?url';
import shadingUrl from '../../assets/shading.bin?url';
import { projects } from '../../data.js';
import { chapterAt } from '../../lib/journey.js';

const { clamp, degToRad: rad, lerp } = THREE.MathUtils;
const smooth = (from, to, x) => { const t = clamp((x - from) / (to - from), 0, 1); return t * t * (3 - 2 * t); };
const outCubic = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
// Reads a keyframed value: `keys` is [at, value, at, value, ...], eased between neighbours.
const track = (keys, at) => {
  if (at <= keys[0]) return keys[1];
  for (let i = 2; i < keys.length; i += 2) if (at <= keys[i]) return lerp(keys[i - 1], keys[i + 1], smooth(keys[i - 2], keys[i], at));
  return keys[keys.length - 1];
};

/* ───────── The journey, in chapters ─────────
   See src/lib/journey.js for what each number means. Everything below is keyed to it. */
const SWAP_UP = 0.66;     // the desert is swapped for the Earth inside the cloud
const SWAP_DOWN = 4.6;    // and back again on the way down
const MOODS = [[0, 'dusk'], [0.42, 'dusk'], [0.72, 'high'], [1.02, 'space'], [4.36, 'space'], [4.66, 'dawn'], [6, 'dawn']];
const CAMERA_Y = [0, 1.5, 0.08, 1.7, 0.3, 8.5, 0.5, 23, 0.68, 40];
const CAMERA_PITCH = [0, 0, 0.12, -0.02, 0.33, -0.4, 0.5, -0.34, 0.66, 0.02];
const LANDING_Y = [4.58, 44, 4.85, 21, 5.15, 11, 5.55, 5.2, 6, 1.5];
const LANDING_PITCH = [4.58, -0.2, 4.85, -0.3, 5.15, -0.05, 6, 0];
const ALTITUDE = [0.66, 0.7, 1, 1.25, 1.9, 2.2, 2.2, 5.4, 3, 7.4, 3.2, 170, 3.35, 700, 3.6, 950, 4.2, 760, 4.55, 5];
// Where the Earth's edge sits on screen: 0 is the top, 1 the bottom.
const LIMB = [0.66, 0.9, 0.95, 0.8, 1.5, 0.83, 2, 0.8, 2.3, 0.76, 3, 0.74, 3.14, 1.35];

// What the camera looks down on, in degrees.
const TRACK_LON = [0.7, 70.5, 1.4, 72.6, 2, 73.4, 3, 81.5, 3.7, 78, 4.4, 72];
const TRACK_LAT = [0.7, 21.6, 1.4, 22.4, 2, 22.6, 3, 25.6, 3.7, 20, 4.4, 22];
const TRACK_HEADING = [0.7, 30, 2, 36, 3, 62, 4.4, 40];

// A dropped download on a shaky connection should not cost the visitor the whole world, so each gets three tries.
const persist = async load => {
  for (let attempt = 1; ; attempt++) {
    try { return await load(); } catch (error) {
      if (attempt === 3) throw error;
      await new Promise(resolve => setTimeout(resolve, attempt * 500));
    }
  }
};
const loadBuffer = url => persist(async () => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.arrayBuffer();
});
const loadMap = async url => {
  const map = await persist(() => new THREE.TextureLoader().loadAsync(url));
  map.colorSpace = THREE.NoColorSpace;
  return map;
};

// One canvas behind the whole page. `onBandit` hears where Bandit is on screen (centre, height in px, and
// whether Bandit is standing on the salt), so the speech bubble and the button can follow. `onLost` hears when
// the browser has taken the graphics card away for good.
export async function createWorld(host, { onBandit, onLost } = {}) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); } catch { return null; }
  const reduced = prefersReducedMotion();
  // `?quality=high` shows the full picture even without a GPU, for screenshots.
  const forced = new URLSearchParams(window.location.search).get('quality') === 'high';
  const software = !forced && drawnInSoftware(renderer);
  if (software) dropToLightestScale();
  const small = !forced && (Math.min(window.innerWidth, window.innerHeight) < 700 || window.matchMedia('(pointer: coarse)').matches);
  const rich = !software && !small;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = !software;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.autoClear = false;
  renderer.debug.checkShaderErrors = import.meta.env.DEV;
  host.appendChild(renderer.domElement);

  const [moonMap, coast, globe, cities, banditFile, shading] = await Promise.all([loadMap(moonUrl), loadMap(coastUrl), loadMap(globeUrl), loadBuffer(citiesUrl), loadBuffer(banditUrl), loadBuffer(shadingUrl).catch(() => null)]);
  globe.wrapS = THREE.RepeatWrapping;
  const noiseMap = createNoiseTexture();

  /* ───────── Cast ───────── */
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 1600);
  camera.rotation.order = 'YXZ';
  const sky = createSky({ moonMap, noiseMap, starCount: small ? 1300 : 2400 });
  const earth = createEarth(sky, { coast, globe, cities, dense: rich });
  sky.group.add(earth.lights);
  scene.add(sky.group);

  const desert = new THREE.Group();
  const salt = createSalt(sky, { detail: small || software ? 0.5 : 1 });
  const nameMaterial = createNameMaterial(sky.uniforms);
  const name = createName(nameMaterial);
  desert.add(salt.group, name.group);
  const clouds = createClouds(noiseMap, small ? 16 : 26);
  desert.add(clouds.mesh);
  scene.add(desert);

  const bandit = createBandit(readBandit(banditFile), { shadows: !software });
  scene.add(bandit.root);

  const hemisphere = new THREE.HemisphereLight(), key = new THREE.DirectionalLight(), back = new THREE.DirectionalLight();
  key.position.set(-6, 9, 16);
  back.castShadow = !software;
  back.shadow.mapSize.setScalar(small ? 1024 : 2048);
  Object.assign(back.shadow.camera, { left: -17, right: 17, top: 15, bottom: -11, near: 5, far: 95 });
  Object.assign(back.shadow, { radius: 4, bias: -0.0006, normalBias: 0.03 });
  scene.add(hemisphere, key, back);

  // White-out for the moments inside a cloud.
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color() }, uAlpha: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform vec3 uColor; uniform float uAlpha; void main() { gl_FragColor = vec4(uColor, uAlpha);\n#include <colorspace_fragment>\n}',
  }));
  veil.frustumCulled = false;
  veil.renderOrder = 50;
  scene.add(veil);

  // Soft reflections come from the sky itself: one small environment per mood.
  const environments = {};
  keepDrawn(renderer, () => {
    const uniforms = { ...sky.uniforms, uFloor: { value: new THREE.Color() } };
    const room = new THREE.Scene();
    const shell = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), new THREE.ShaderMaterial({
      uniforms, side: THREE.BackSide, vertexShader: 'varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vWay; uniform vec3 uFloor; ${SKY_GLSL} void main() { vec3 d = normalize(vWay); gl_FragColor = vec4(mix(uFloor, skyBase(d), smoothstep(-0.12, 0.02, d.y)), 1.0); }`,
    }));
    room.add(shell);
    const generator = new THREE.PMREMGenerator(renderer);
    for (const mood of ['dusk', 'space', 'dawn']) {
      const look = skies[mood];
      paintSky(look);
      uniforms.uFloor.value.copy(look.ground);
      environments[mood] = generator.fromScene(room, 0.02, 0.1, 100, { size: 64 }).texture;
    }
    generator.dispose();
    shell.geometry.dispose();
    shell.material.dispose();
  });

  function paintSky(mood) {
    const u = sky.uniforms;
    u.uHorizon.value.copy(mood.horizon); u.uBand.value.copy(mood.band); u.uUpper.value.copy(mood.upper); u.uZenith.value.copy(mood.zenith);
    u.uStops.value.copy(mood.stops); u.uGlow.value.copy(mood.glow); u.uGlowSize.value = mood.glowSize; u.uCirrus.value = mood.cirrus;
    u.uMoonTint.value.copy(mood.moon); u.uMoonLight.value = mood.moonLight;
  }

  const showcase = createShowcase({ shading, tones: Object.fromEntries(projects.map(project => [project.id, project.color])), shadows: !software });

  /* ───────── Mirror: a second, low look at whatever stands on the salt ───────── */
  const mirror = rich ? new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 2 }) : null;
  const mirrorCamera = new THREE.PerspectiveCamera();
  const toTexture = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  const up = new THREE.Vector3(0, 1, 0), surface = new THREE.Plane(), cut = new THREE.Vector4(), corner = new THREE.Vector4();
  if (mirror) salt.uniforms.uMirror.value = mirror.texture;
  const drawMirror = () => {
    mirrorCamera.position.set(camera.position.x, -camera.position.y, camera.position.z);
    mirrorCamera.rotation.set(-camera.rotation.x, camera.rotation.y, 0, 'YXZ');
    mirrorCamera.updateMatrixWorld();
    mirrorCamera.projectionMatrix.copy(camera.projectionMatrix);
    mirrorCamera.projectionMatrix.elements[9] *= -1;
    mirrorCamera.projectionMatrixInverse.copy(mirrorCamera.projectionMatrix).invert();
    salt.uniforms.uMirrorMatrix.value.copy(toTexture).multiply(mirrorCamera.projectionMatrix).multiply(mirrorCamera.matrixWorldInverse);
    // Tilt the near plane onto the ground, so nothing still buried in it shows up in the reflection.
    surface.set(up, 0).applyMatrix4(mirrorCamera.matrixWorldInverse);
    cut.set(surface.normal.x, surface.normal.y, surface.normal.z, surface.constant);
    const p = mirrorCamera.projectionMatrix.elements;
    corner.set((Math.sign(cut.x) + p[8]) / p[0], (Math.sign(cut.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]);
    cut.multiplyScalar(2 / cut.dot(corner));
    p[2] = cut.x; p[6] = cut.y; p[10] = cut.z + 1; p[14] = cut.w;
    const hidden = [sky.group, salt.group, clouds.mesh, veil];
    const shown = hidden.map(object => object.visible);
    hidden.forEach(object => { object.visible = false; });
    renderer.setRenderTarget(mirror);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, mirrorCamera);
    renderer.setRenderTarget(null);
    hidden.forEach((object, i) => { object.visible = shown[i]; });
  };

  /* ───────── Framing ───────── */
  // Shots are framed for the top `framed` pixels, the part a phone's address bar never covers (see .world in styles.css).
  const uncovered = host.appendChild(document.createElement('i'));
  let width = 1, height = 1, framed = 1, fitted = '', tall = false, distance = 28, shift = 0.17, home = name.layout({});
  const resize = () => {
    if (!host.clientWidth || !host.clientHeight) return;
    width = host.clientWidth; height = host.clientHeight; framed = uncovered.clientHeight;
    // Sharp, but never more than about three million pixels, whatever the screen.
    const ratio = Math.min(window.devicePixelRatio, small ? 1.6 : 1.75, Math.max(0.9, Math.sqrt(3.2e6 / (width * height)))) * renderScale();
    // Resizing a canvas wipes it, so an address bar coming and going must not count as a change of size.
    const size = [width, height, framed, ratio].join();
    if (size === fitted) return;
    fitted = size;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    sky.starUniforms.uPixelRatio.value = ratio;
    mirror?.setSize(Math.round(width * ratio * 0.5), Math.round(height * ratio * 0.5));
    camera.aspect = width / framed;
    const stacked = camera.aspect < 0.86;
    if (stacked !== tall) { tall = stacked; home = name.layout({ stacked }); }
    camera.fov = tall ? 44 : 36;
    // Wide screens keep the name at a comfortable share of the width; it never outgrows the view.
    const share = tall ? 0.9 : camera.aspect > 2 ? 0.72 : 0.84;
    distance = home.width / share / (2 * Math.tan(rad(camera.fov / 2)) * camera.aspect);
    shift = tall ? 0.02 : 0.17;
    camera.setViewOffset(width, framed, 0, 0, width, height);
    showcase.resize(width, height, framed);
  };
  const unfollow = onRenderScale(resize);
  window.addEventListener('resize', resize);
  resize();

  /* ───────── Pointer: the salt swells beneath it and quick moves leave rings ───────── */
  const pointer = { x: 0, y: 0, active: 0 }, ground = new THREE.Vector3(), lastRing = new THREE.Vector2(99, 99), swell = salt.uniforms.uPointer.value;
  let nextRing = 0;
  const ring = (x, z, strength) => { salt.uniforms.uRipples.value[nextRing].set(x, z, 0, strength); nextRing = (nextRing + 1) % RIPPLES; };
  const onGround = (nx, ny) => {
    ground.set(nx, ny, 0.5).unproject(camera).sub(camera.position);
    if (ground.y > -0.004) return false;
    ground.multiplyScalar(-camera.position.y / ground.y).add(camera.position);
    return Math.abs(ground.x) < 40 && ground.z > -26 && ground.z < 46;
  };
  const onPointer = event => {
    pointer.x = (event.clientX / width) * 2 - 1;
    pointer.y = 1 - (event.clientY / height) * 2;
    pointer.active = event.pointerType === 'touch' ? 0.6 : 1;
  };
  window.addEventListener('pointermove', onPointer, { passive: true });

  /* ───────── Arrival: the letters rise out of the salt and Bandit drops in ───────── */
  const ARRIVED = 60;          // seconds after which nobody is still arriving
  let arrival = -1;            // seconds since the curtain opened; -1 while it is closed
  let landed = false;
  const arrive = instant => {
    if (arrival >= 0) return;
    arrival = instant ? ARRIVED : 0;
    landed = Boolean(instant);
    name.letters.forEach(mesh => { mesh.userData.risen = instant ? 1 : 0; });
  };
  if (reduced) arrive(true);

  /* ───────── One frame, a step at a time. `j` is the chapter throughout. ───────── */
  const mood = createMood(), look = { x: 0, y: 0 }, lean = new THREE.Vector2();
  const spot = new THREE.Vector3(), aim = new THREE.Vector3(), screen = new THREE.Vector3(), facingEarth = new THREE.Vector3(), courseAhead = new THREE.Vector3();
  const state = { chapter: 0, held: null };
  const halfHeight = () => Math.tan(rad(camera.fov / 2));
  let clock = 0, waveAt = 2.4;
  let rising = true, landing = false, grounded = true;

  function setMood(j) {
    let m = 1;
    while (m < MOODS.length - 1 && j > MOODS[m][0]) m++;
    blendMood(mood, skies[MOODS[m - 1][1]], skies[MOODS[m][1]], smooth(MOODS[m - 1][0], MOODS[m][0], j));
    paintSky(mood);
    sky.starUniforms.uStars.value = mood.stars;
    scene.environment = environments[rising ? 'dusk' : landing ? 'dawn' : 'space'];
    scene.environmentIntensity = 0.62;
    showcase.scene.environment = environments.space;
    hemisphere.color.copy(mood.sky); hemisphere.groundColor.copy(mood.ground); hemisphere.intensity = mood.fill;
    key.color.copy(mood.key); key.intensity = mood.keyLight;
    back.color.copy(mood.back); back.intensity = mood.backLight;
    bandit.rim.value.copy(mood.rim).multiplyScalar(0.34);
    salt.brine.material.uniforms.uDeep.value.copy(mood.brine);
    salt.uniforms.uWet.value = mood.wet;
    nameMaterial.slab.uFootShade.value.copy(mood.foot);
    nameMaterial.slab.uThrough.value.copy(mood.back).multiplyScalar(landing ? 0.42 : 0.15);
  }

  // The Moon on the way up, the Sun on the way down. Whichever it is also lights the scene from behind.
  function setSkyLight(j) {
    const u = sky.uniforms;
    u.uSkyTime.value = clock;
    u.uSun.value = landing ? 1 : 0;
    if (landing) {
      u.uGlowDir.value.set(tall ? 0.11 : 0.245, 0.062, -1).normalize();
      back.position.set(tall ? 4.4 : 9.8, 7.4, -38);
      return;
    }
    const risen = arrival < 0 ? 0 : outCubic(arrival / 3.4);
    const height = rising ? lerp(0.035, tall ? 0.235 : 0.155, risen) + j * 0.12 : track(tall ? [0.8, 0.5, 1, 0.9] : [1, 0.08, 1.9, 0.62, 3, 0.62, 3.8, 0.12], j);
    // Late in the trip the Moon hangs well to the right, clear of the mothership's headline however wide the screen is.
    const side = rising ? (tall ? 0.085 : 0.155) : track([1, 0.1, 3, -0.1, 3.8, 0.3 * Math.max(1, camera.aspect / 1.6)], j);
    aim.set(side, height, -1).normalize();
    u.uMoon.value.set(aim.x, aim.y, aim.z, rising ? (tall ? 0.105 : 0.118) : track([1, 0.042, 3, 0.042, 3.7, 0.075], j));
    u.uGlowDir.value.copy(aim);
    if (rising) back.position.set(side * 40, 11, -38);
    else back.position.set(14, 10, -20);
  }

  function setCamera(j, dt) {
    const ease = dt ? 1 - Math.exp(-2.2 * dt) : 1;
    if (!reduced) { lean.x += (pointer.x - lean.x) * ease; lean.y += (pointer.y - lean.y) * ease; }
    let pitch = 0, lens = 0;
    if (grounded) {
      const lift = tall ? 1.35 : 1;
      if (rising) {
        const settling = arrival < 0 ? 1 : 1 - outCubic(arrival / 3);
        camera.position.set(lean.x * 0.9, track(CAMERA_Y, j) * lift + settling * 2.6 + lean.y * 0.18, distance + smooth(0, 0.4, j) * 5 + settling * 3);
        pitch = track(CAMERA_PITCH, j);
        lens = shift * (1 - smooth(0.04, 0.34, j));
      } else {
        camera.position.set(lean.x * 0.9, track(LANDING_Y, j) * lift + lean.y * 0.18, distance + smooth(6, 4.8, j) * 5);
        pitch = track(LANDING_PITCH, j);
        lens = lerp(0.5, tall ? 0.06 : 0.12, smooth(5.1, 6, j)) * smooth(4.8, 5.2, j);
      }
    } else {
      // In orbit the camera stays put and the Earth moves beneath it.
      const altitude = track(ALTITUDE, j), tan = halfHeight(), dip = Math.acos(EARTH_RADIUS / (EARTH_RADIUS + altitude));
      // It drops out of sight as the camera leaves, then rises again as a small, distant globe.
      const away = smooth(3.24, 3.6, j) * (1 - smooth(4.2, 4.5, j));
      camera.position.set(0, 0, 0);
      pitch = lerp(-Math.min(dip, 0.9) - Math.atan((1 - 2 * (track(LIMB, j) + lean.y * 0.012)) * tan), 0, away);
      const [globeX, globeY] = tall ? [0.45, -0.3] : framed < 520 ? [0.94, 0.1] : [-0.66, -0.2];
      aim.set(0, -1, 0).lerp(spot.set(globeX * tan * camera.aspect, globeY * tan, -1), away).normalize();
      facingEarth.copy(aim).negate();
      aim.multiplyScalar(EARTH_RADIUS + altitude);
      sky.uniforms.uPlanet.value.set(aim.x, aim.y, aim.z, EARTH_RADIUS);
      sky.uniforms.uDay.value = away;
      // The ground track: in over the Gulf of Khambhat, across Gujarat, then up the bright Ganges plain. The
      // point below the camera trails the point it looks at, further the higher it flies.
      const heading = track(TRACK_HEADING, j), lat = track(TRACK_LAT, j), trail = THREE.MathUtils.radToDeg(Math.min(dip, 0.6)) * 0.62;
      earth.place(track(TRACK_LON, j) - (trail * Math.sin(rad(heading))) / Math.cos(rad(lat)), lat - trail * Math.cos(rad(heading)), heading * (1 - away), facingEarth, courseAhead.set(0, away, away - 1));
    }
    camera.rotation.set(pitch + lean.y * 0.006, -lean.x * (grounded ? 0.018 : 0.009), 0);
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[9] += lens * (framed / height);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
    sky.uniforms.uAir.value = grounded ? 0 : smooth(SWAP_UP, 0.8, j) * (1 - smooth(4.4, 4.58, j) * 0.4);
    earth.lights.visible = !grounded;
    earth.uniforms.uLights.value = smooth(0.8, 1.1, j) * lerp(1, 0.55, smooth(3.1, 3.6, j));
    desert.visible = grounded;
  }

  // The cloud bank, and the white-out while the camera is inside it.
  function setClouds(j) {
    const white = j < 1 ? track([0.5, 0, 0.63, 1, 0.69, 1, 0.84, 0], j) : track([4.3, 0, 4.56, 1, 4.64, 1, 4.86, 0], j);
    veil.visible = white > 0.002;
    veil.material.uniforms.uAlpha.value = white;
    veil.material.uniforms.uColor.value.copy(j > 4 ? skies.dawn.horizon : skies.high.horizon).lerp(skies.dusk.moon, 0.35);
    clouds.mesh.visible = grounded && camera.position.y > 5;
    clouds.uniforms.uTime.value = clock;
    clouds.uniforms.uLit.value.copy(mood.moon).lerp(mood.band, 0.25);
    clouds.uniforms.uShade.value.copy(mood.upper);
  }

  function setDesert(j, dt) {
    // The crust: pointer, rings, and breaking up beneath the launch
    const touching = !reduced && pointer.active > 0 && camera.position.y < 7 && arrival > 1.6 && onGround(pointer.x, pointer.y);
    if (touching) {
      const ease = 1 - Math.exp(-9 * dt);
      swell.x += (ground.x - swell.x) * ease; swell.y += (ground.z - swell.y) * ease;
      if (Math.hypot(swell.x - lastRing.x, swell.y - lastRing.y) > 4.2) { lastRing.set(swell.x, swell.y); ring(swell.x, swell.y, 0.3); }
    }
    swell.z += ((touching ? 1 : 0) - swell.z) * (1 - Math.exp(-5 * dt));
    salt.uniforms.uRipples.value.forEach(r => { r.z += dt; });
    salt.uniforms.uBreak.value = rising ? smooth(0.05, 0.5, j) : 0;
    salt.uniforms.uPad.value.set(home.spot.x, home.spot.z);
    // The name rises letter by letter, each with its own ring
    name.letters.forEach((mesh, i) => {
      const t = arrival < 0 ? 0 : clamp((arrival - 0.35 - i * 0.11) / 1.5, 0, 1), left = 1 - outCubic(t);
      if (t > 0.12 && mesh.userData.risen <= 0.12) ring(mesh.position.x, mesh.position.z, 0.55);
      mesh.userData.risen = t;
      mesh.position.y = mesh.userData.rest - left * (mesh.userData.rest + 3.9);
      mesh.rotation.z = left * (i % 2 ? 0.05 : -0.05);
    });
    salt.uniforms.uMirrorOn.value = mirror ? smooth(18, 9, camera.position.y) : 0;
  }

  // Bandit stands in the name, flies up beside the camera, and at the end comes back down into the name. On
  // tall screens there is only a ledge there, so Bandit hovers over it instead.
  function setBandit(j, dt) {
    const tan = halfHeight(), hover = tall ? 1 : 0, size = tall ? 1.3 : 1.2;
    let fly = hover, thrust = 0, wave = 0, facing = 0, scale = size, visible = true;
    spot.copy(home.spot);
    if (j < 2) {
      const drop = arrival < 0 ? 1 : 1 - outCubic((arrival - 0.9) / 1.7), climb = smooth(0.03, 0.42, j);
      if (!landed && arrival > 2.35) { landed = true; if (!tall) ring(home.spot.x, home.spot.z, 0.9); }
      spot.y += drop * 13;
      fly = Math.max(hover, climb, smooth(0.02, 0.25, drop));
      thrust = Math.max(hover * 0.35, smooth(0.005, 0.05, j) * (1 - smooth(0.95, 1.3, j) * 0.55), smooth(0.01, 0.15, drop));
      if (climb > 0) {
        const leave = tall ? smooth(0.62, 0.95, j) : smooth(1.12, 1.5, j), reach = tall ? 13 : 10.5;
        aim.set((tall ? 0.42 : 0.52) * tan * camera.aspect * reach, (lerp(tall ? 0.28 : 0.06, 2.6, leave) - Math.sin(clock * 0.6) * 0.02) * tan * reach, -reach).applyMatrix4(camera.matrixWorld);
        aim.y -= 1.35;
        spot.lerp(aim, climb);
        facing = -0.42 * climb;
        scale = lerp(size, tall ? size : 1, climb);
        visible = leave < 0.98;
      }
      const now = arrival < ARRIVED ? arrival : clock;
      if (now > waveAt + 2) waveAt = now + 5 + Math.random() * 4;
      wave = now > waveAt && j < 0.1 ? 1 : 0;
    } else {
      visible = landing && j > 5.42;
      const above = 1 - smooth(5.42, 5.87, j);
      spot.y += above * 13; spot.x += Math.sin(j * 9) * above * 1.2;
      fly = Math.max(hover, 1 - smooth(5.8, 5.88, j));
      thrust = tall ? 0.3 : (1 - smooth(5.82, 5.9, j)) * 0.8;
      wave = j > 5.9 ? 1 : 0;
    }
    bandit.root.visible = visible;
    if (!visible) { onBandit?.(0, 0, 0, false); return; }
    bandit.root.position.copy(spot);
    bandit.root.rotation.y = facing;
    bandit.root.scale.setScalar(scale);
    // Bandit looks at the pointer, measured from where Bandit is on screen.
    screen.copy(spot).setY(spot.y + 1.9).project(camera);
    const watching = !reduced && pointer.active;
    look.x = watching ? clamp((pointer.x - screen.x) * 1.3, -1, 1) : 0;
    look.y = watching ? clamp((screen.y - pointer.y) * 1.3, -1, 1) : 0;
    bandit.update(dt, clock, { look, fly, thrust, wave });
    onBandit?.((screen.x * 0.5 + 0.5) * width, (0.5 - screen.y * 0.5) * height, ((2.8 * scale) / (2 * tan * Math.max(1, camera.position.distanceTo(spot)))) * framed, j < 0.1 && landed);
  }

  const frame = dt => {
    clock += dt;
    if (arrival >= 0 && arrival < ARRIVED) arrival += dt;
    // Lenis has already smoothed the page; this only rounds off the steps of a mouse wheel without it. A jump
    // across the page is followed at once.
    const target = state.held ?? chapterAt(), gap = target - state.chapter;
    state.chapter = !dt || Math.abs(gap) > 1.2 ? target : state.chapter + gap * (1 - Math.exp(-14 * dt));
    const j = (live.chapter = state.chapter);
    rising = j < SWAP_UP; landing = j > SWAP_DOWN; grounded = rising || landing;
    setMood(j);
    setSkyLight(j);
    setCamera(j, dt);
    setClouds(j);
    if (grounded) setDesert(j, dt);
    setBandit(j, dt);

    if (mirror && grounded && salt.uniforms.uMirrorOn.value > 0.01) drawMirror();
    renderer.clear();
    renderer.render(scene, camera);
    if (!grounded && showcase.update(dt, clock, lean)) {
      renderer.clearDepth();
      renderer.render(showcase.scene, showcase.camera);
    } else if (j < 1 && arrival > 5 && !reduced) {
      // While the hero has the screen, model the projects one at a time so none of them holds up a scroll.
      const [next] = showcase.remaining();
      if (next) showcase.build(next);
    }
  };

  /* ───────── Running it ───────── */
  const canvas = renderer.domElement;
  let banked = 0, drawn = '', stop = () => {};
  // Shaders compile in parallel first, both halves of the journey included, so scrolling never stalls.
  [desert, bandit.root, earth.lights, clouds.mesh, veil].forEach(object => { object.visible = true; });
  scene.environment = environments.dusk;
  showcase.scene.environment = environments.space;
  showcase.build(projects[0].id).group.visible = true;
  await Promise.all([compileScene(renderer, scene, camera), compileScene(renderer, showcase.scene, showcase.camera)]);
  // A graphics driver that turns one of them down would leave a black page, so that counts as having no WebGL.
  const gl = renderer.getContext();
  if (renderer.info.programs.some(({ program }) => !gl.getProgramParameter(program, gl.LINK_STATUS))) { dispose(); return null; }
  frame(0);
  if (reduced) {
    // Nothing moves by itself; the picture changes only when the page scrolls.
    const redraw = () => frame(0);
    window.addEventListener('scroll', redraw, { passive: true });
    window.addEventListener('resize', redraw);
    canvas.addEventListener('webglcontextrestored', redraw);
    stop = () => { window.removeEventListener('scroll', redraw); window.removeEventListener('resize', redraw); };
  } else {
    stop = runWhileVisible(host, dt => {
      banked += dt;
      // A resized canvas is empty, so it always gets a new frame.
      const size = `${canvas.width}x${canvas.height}`, resized = size !== drawn;
      // During a flight in the arcade nobody is looking at the world, so it rests.
      if (!resized && ambientHeld()) { banked = 0; return; }
      // Far from the ground little moves by itself, so half the frames look the same as all of them.
      const { chapter } = state, busy = live.work.drag || Math.abs(pointer.x - lean.x) + Math.abs(pointer.y - lean.y) > 0.04 || Math.abs(chapterAt() - chapter) > 0.0005;
      if (!resized && !busy && chapter > 1.6 && chapter < 4.2 && banked < 0.031) return;
      const step = Math.min(banked, 0.05);
      banked = 0;
      drawn = size;
      frame(step);
    }, { alwaysOn: true });
  }
  // A graphics card taken away mostly comes straight back (see keepDrawn). Four seconds without it on a page
  // somebody is looking at means it won't.
  canvas.addEventListener('webglcontextlost', () => {
    let waited = 0;
    const waiting = setInterval(() => {
      if (!gl.isContextLost() || !canvas.isConnected) clearInterval(waiting);
      else if (!document.hidden && ++waited === 4) { clearInterval(waiting); onLost?.(); }
    }, 1000);
  });

  return {
    renderer, camera, bandit, sky, showcase, state, live,
    arrive,
    poke() { bandit.trick(); if (!tall && state.chapter < 0.1) setTimeout(() => ring(home.spot.x, home.spot.z, 0.7), 1000); },
    // Holds the journey at one chapter (screenshots and tests) or lets go of it again.
    hold(chapter, time) { state.held = chapter; if (time !== undefined) clock = time; if (chapter !== null) { state.chapter = chapter; frame(0); } },
    draw: frame,
    dispose,
  };

  function dispose() {
    stop();
    unfollow();
    window.removeEventListener('resize', resize);
    window.removeEventListener('pointermove', onPointer);
    scene.traverse(object => { object.geometry?.dispose(); [object.material].flat().forEach(material => material?.dispose?.()); });
    Object.values(environments).forEach(texture => texture.dispose());
    [moonMap, coast, globe, noiseMap].forEach(texture => texture.dispose());
    showcase.dispose(); salt.dispose(); name.dispose(); bandit.dispose(); mirror?.dispose();
    renderer.dispose();
    canvas.remove();
    uncovered.remove();
  }
}
