import * as THREE from 'three';
import { compileScene, drawnInSoftware, keepDrawn, prefersReducedMotion } from '../stage.js';
import { ambientHeld, onStrain, runWhileVisible, setDraft, setSharpness, sharpness } from '../../lib/ticker.js';
import { loadBuffer, persist } from '../../lib/load.js';
import { startTilt, tilt } from '../../lib/tilt.js';
import { createArrival } from './arrival.js';
import { createBandit, readBandit } from './bandit.js';
import { createClouds } from './clouds.js';
import { createFlock } from './flock.js';
import { HOME, createOrbit } from './orbit.js';
import { loadEarth } from './imagery.js';
import { createName, createNameMaterial } from './name.js';
import { blendMood, createMood, skies } from './palette.js';
import { live } from './live.js';
import { RIPPLES, createSalt } from './salt.js';
import { createShade } from './shade.js';
import { createShowcase } from './showcase.js';
import { SKY_GLSL, createSky } from './sky.js';
import { bakeClouds } from './textures.js';
import moonUrl from '../../assets/moon.webp';
import banditUrl from '../../assets/bandit.bin?url';
import shadingUrl from '../../assets/shading.bin?url';
import { projects } from '../../data.js';
import { LAST, altitudeAt, approachAt, chapterAt, curve } from '../../lib/journey.js';

const { clamp, degToRad: rad, lerp } = THREE.MathUtils;
const smooth = (from, to, x) => { const t = clamp((x - from) / (to - from), 0, 1); return t * t * (3 - 2 * t); };
const outCubic = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

/* ───────── The journey, in chapters ─────────
   See src/lib/journey.js for what each number means. Everything below is keyed to it, along curves that never
   stop between points, so the picture moves as evenly as the page does. */
const SWAP_UP = 0.66;     // the desert is swapped for space inside the cloud
const SWAP_DOWN = 5;      // and back again on the way down
const MOODS = [[0, 'dusk'], [0.42, 'dusk'], [0.72, 'high'], [1.02, 'space'], [4.9, 'space'], [5, 'dawn'], [LAST, 'dawn']];
const CLIMB_Y = curve([0, 1.5, 0.06, 1.75, 0.16, 3.6, 0.3, 8.8, 0.46, 18, 0.66, 38]);
const CLIMB_PITCH = curve([0, 0, 0.12, -0.06, 0.28, -0.28, 0.44, -0.4, 0.66, -0.42]);
const LANDING_Y = curve([5, 46, 5.35, 26, 6, 11, 6.5, 4.4, LAST, 1.5]);
const LANDING_PITCH = curve([5, -0.16, 5.3, -0.09, 5.6, -0.03, LAST, 0]);
const LANDING_LENS = curve([5, 0.2, 5.3, 0.5, 6, 0.5, 6.6, 0.28, LAST, 0.12]);
// In orbit at night: where the Earth's edge sits on screen (0 is the top, 1 the bottom), and the ground track.
const LIMB = curve([0.66, 0.9, 1, 0.8, 1.5, 0.83, 2, 0.8, 2.5, 0.765, 3, 0.75, 3.2, 1.32, 3.36, 1.9]);
// On a tall screen the words of About run right across, so there the edge keeps below them.
const LOWER = curve([0.8, 0, 1, 0.13, 1.7, 0.13, 2, 0]);
const TRACK_LAT = curve([0.66, 21.2, 2, 21.9, 3, 23]);
const TRACK_LON = curve([0.66, 69.6, 2, 71.8, 3, 74.8]);
const TRACK_HEADING = curve([0.66, 34, 2, 40, 3, 50]);
// The whole Earth: it rises into the frame below the mothership, turns India towards the camera and fills the screen.
const GLOBE_FROM = 3.36;
// It keeps to the right while the words are on the left, and takes the middle as the zoom begins.
const GLOBE_Y = curve([3.36, -2.6, 3.8, -1.12, 4.04, -0.04, 4.12, 0]);
const GLOBE_X = curve([3.36, 0.42, 3.8, 0.34, 4.08, 0.31, 4.26, 0]);
const GLOBE_LAT = curve([3.36, 4, 4, 13, 4.28, 20.6, 4.5, HOME.lat]);
const GLOBE_LON = curve([3.36, 36, 4, 58, 4.28, 70.6, 4.5, HOME.lon]);
const GLOBE_HEADING = curve([3.36, -16, 4.1, -10, 4.6, 0]);
const TILT = curve([4.46, 0, 4.78, 22, 5, 30]);
// The Moon hangs over the stack in About and rises out of sight before there is something to read. Once the camera has
// the whole Earth in view, it comes up from below the screen in time for the mothership.
const MOON_UP = curve([1, 0.12, 1.12, 0.17, 1.46, 0.215, 1.66, 0.45, 1.9, 0.8]);
const MOON_UP_TALL = curve([0.66, 0.2, 1, 0.18, 1.36, 0.215, 1.5, 0.45, 1.7, 0.8]);
const MOON_LATE = curve([GLOBE_FROM, 0.24, 3.62, 0.17, 3.86, 0.3, 4.05, 0.8]);

const loadMap = async url => {
  const map = await persist(() => new THREE.TextureLoader().loadAsync(url));
  map.colorSpace = THREE.NoColorSpace;
  map.anisotropy = 4;
  return map;
};

// One canvas behind the whole page. `onBandit` hears where Bandit is on screen (centre, height in px, and
// whether Bandit is standing on the salt), so the speech bubble and the button can follow. `onLetter` hears whether
// the pointer is on one of the letters. `onLost` hears when the browser has taken the graphics card away for good.
export async function createWorld(host, { onBandit, onLost, onLetter } = {}) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); } catch { return null; }
  const reduced = prefersReducedMotion();
  // `?quality=high` shows the full picture even without a GPU, for screenshots.
  const forced = new URLSearchParams(window.location.search).get('quality') === 'high';
  const software = !forced && drawnInSoftware(renderer);
  const calm = reduced || software;       // nothing here follows the pointer
  const small = !forced && (Math.min(window.innerWidth, window.innerHeight) < 700 || window.matchMedia('(pointer: coarse)').matches);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = !software;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.autoClear = false;
  renderer.debug.checkShaderErrors = import.meta.env.DEV;
  host.appendChild(renderer.domElement);

  const [moonMap, banditFile, shading] = await Promise.all([loadMap(moonUrl), loadBuffer(banditUrl), loadBuffer(shadingUrl).catch(() => null)]);
  const cloudDetail = bakeClouds(renderer, small || software ? 512 : 1024);

  /* ───────── Cast ───────── */
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 1600);
  camera.rotation.order = 'YXZ';
  const sky = createSky({ moonMap, cloudDetail: cloudDetail.texture, starCount: small ? 1500 : 2600 });
  const orbit = createOrbit({ moonMap, cloudDetail: cloudDetail.texture });
  sky.starUniforms.uHide.value = orbit.disc;
  scene.add(sky.dome, sky.stars, sky.streak, orbit.mesh);

  const desert = new THREE.Group();
  const salt = createSalt(renderer, sky, { detail: small || software ? 0.5 : 1 });
  const nameMaterial = createNameMaterial({ crystals: salt.crystals.texture, glowDir: sky.uniforms.uGlowDir });
  const name = createName(nameMaterial);
  const clouds = createClouds(cloudDetail.texture, small ? 13 : 20);
  const flock = createFlock(small ? 9 : 13);
  desert.add(salt.group, name.group, clouds.mesh, flock.group);
  scene.add(desert);

  const bandit = createBandit(readBandit(banditFile), { shadows: false });
  bandit.root.traverse(object => { if (object.isMesh && !object.material.transparent) object.layers.enable(1); });
  scene.add(bandit.root);

  const homecoming = createArrival({ shading, rim: bandit.rim, count: small ? 15 : 22, near: small ? 25 : 17 });
  desert.add(homecoming.group, homecoming.island);

  // Layer 1 holds what stands on the salt: the letters and Bandit. Only they cast shadows and show in the wet.
  const hemisphere = new THREE.HemisphereLight(), key = new THREE.DirectionalLight(), back = new THREE.DirectionalLight();
  key.position.set(-6, 9, 16);
  [hemisphere, key, back].forEach(light => light.layers.enable(1));
  scene.add(hemisphere, key, back);

  // White-out for the moments inside a cloud.
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color() }, uAlpha: { value: 0 }, uRush: { value: 0 }, uBody: { value: 0 }, uAspect: { value: 1 }, uCloudDetail: { value: cloudDetail.texture } }, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    // Two layers of billows stream past, the nearer one faster, so the white is still somewhere you are travelling through.
    fragmentShader: /* glsl */`
      varying vec2 vAt; uniform vec3 uColor; uniform float uAlpha, uRush, uBody, uAspect; uniform sampler2D uCloudDetail;
      void main() {
        vec2 at = vec2(vAt.x * uAspect, vAt.y);
        float far = texture2D(uCloudDetail, at * 0.11 + vec2(0.2, uRush)).b, near = texture2D(uCloudDetail, at * vec2(0.05, 0.035) + vec2(0.7, uRush * 1.9)).b, puff = texture2D(uCloudDetail, at * 0.24 + vec2(0.0, uRush * 1.4)).r;
        gl_FragColor = vec4(uColor * (1.0 + uBody * ((far - 0.5) * 0.42 + (near - 0.5) * 0.5 + (puff - 0.5) * 0.12)), uAlpha);
        #include <colorspace_fragment>
      }`,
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

  const showcase = createShowcase({ shading, tones: Object.fromEntries(projects.map(project => [project.id, project.color])), shadows: !software, fine: !small });
  const shade = software ? null : createShade(renderer, small ? 512 : 1024);
  if (shade) { salt.uniforms.uShade.value = shade.texture; salt.uniforms.uShadeOn.value = 1; }

  /* ───────── Mirror: a second, low look at whatever stands on the salt ───────── */
  const mirror = small || software ? null : new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 2 });
  const mirrorCamera = new THREE.PerspectiveCamera();
  mirrorCamera.layers.set(1);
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
    renderer.setRenderTarget(mirror);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, mirrorCamera);
    renderer.setRenderTarget(null);
  };

  /* ───────── Framing ───────── */
  // Shots are framed for the top `framed` pixels, the part a phone's address bar never covers (see .world in styles.css).
  const uncovered = host.appendChild(document.createElement('i'));
  let width = 1, height = 1, framed = 1, fitted = '', tall = false, distance = 28, shift = 0.17, home = name.layout({});
  let saltCut = '';
  let extras = true;            // the wet reflections: the first thing to go when a device can't keep up
  const hand = { turn: 0, speed: 0, x: 0, at: 0, moved: 0, held: false };     // how far the name has been turned round
  const resize = () => {
    if (!host.clientWidth || !host.clientHeight) return;
    width = host.clientWidth; height = host.clientHeight; framed = uncovered.clientHeight;
    const ratio = sharpness(width, height);
    // Resizing a canvas wipes it, so an address bar coming and going must not count as a change of size.
    const size = [width, height, framed, ratio].join();
    if (size === fitted) return;
    fitted = size;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    sky.starUniforms.uPixelRatio.value = ratio;
    mirror?.setSize(Math.round(width * ratio * 0.5), Math.round(height * ratio * 0.5));
    camera.aspect = sky.run.uAspect.value = width / framed;
    const stacked = camera.aspect < 0.86;
    if (stacked !== tall) { tall = stacked; home = name.layout({ stacked }); hand.turn = hand.speed = 0; }
    camera.fov = tall ? 44 : 36;
    // Wide screens keep the name at a comfortable share of the width; it never outgrows the view.
    const share = tall ? 0.9 : camera.aspect > 2 ? 0.7 : 0.82;
    distance = home.width / share / (2 * Math.tan(rad(camera.fov / 2)) * camera.aspect);
    shift = tall ? 0.02 : 0.17;
    // The real polygons are cut to the view, so they are only made again when the view changes for good.
    const spread = Math.tan(rad(camera.fov / 2)) * camera.aspect, cutFor = `${distance.toFixed(0)}/${spread.toFixed(1)}`;
    if (cutFor !== saltCut) { saltCut = cutFor; salt.fit(distance + 1, spread * 1.04); }
    homecoming.spread(distance + 5, spread);
    homecoming.uniforms.uSize.value.set(width, height);
    camera.setViewOffset(width, framed, 0, 0, width, height);
    showcase.resize(width, height, framed);
  };
  const unfollow = onStrain(level => { extras = level < 1; resize(); });
  window.addEventListener('resize', resize);
  resize();

  /* ───────── Pointer: the salt swells beneath it and quick moves leave rings ───────── */
  const pointer = { x: 0, y: 0, active: 0 }, ground = new THREE.Vector3(), lastRing = new THREE.Vector2(99, 99), swell = salt.uniforms.uPointer.value;
  let nextRing = 0;
  const ring = (x, z, strength) => { salt.uniforms.uRipples.value[nextRing].set(x, z, 0, strength); nextRing = (nextRing + 1) % RIPPLES; };
  const ringUnder = (mesh, strength) => { mesh.getWorldPosition(ground); ring(ground.x, ground.z, strength); };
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
  if (!reduced) startTilt();

  /* ───────── The name in hand: drag it round, or tap a letter to make it spin ───────── */
  // A stacked name can go right round. A wide one is as long as the view, so it only gives so far.
  const GIVE = 0.5, FULL = Math.PI * 2;
  const atName = () => state.chapter < 0.14 || state.chapter > LAST - 0.3;
  // A phone's stacked name stands at an angle and sways a little, so its depth shows before anyone touches it.
  const yaw = () => (tall ? hand.turn - 0.27 + (calm ? 0 : Math.sin(clock * 0.45) * 0.13) : GIVE * Math.tanh(hand.turn / GIVE)) + lean.x * (tall ? 0.24 : 0.12);
  const free = event => atName() && arrival > 2.6 && Boolean(event.target.closest?.('#home, #landing')) && !event.target.closest('a, button, summary, details');
  const onGrab = event => { hand.moved = 0; if (event.button || !free(event)) return; Object.assign(hand, { held: true, x: event.clientX, at: event.timeStamp, speed: 0 }); };
  const onDrag = event => {
    if (!hand.held) return;
    // The button can come up outside the window, where nobody hears it.
    if (event.pointerType === 'mouse' && !event.buttons) { onRelease(event); return; }
    const by = (event.clientX - hand.x) * (tall ? 4.2 / width : 1.7 / width), dt = Math.max(1, event.timeStamp - hand.at) / 1000;
    hand.moved += Math.abs(event.clientX - hand.x);
    hand.turn += by;
    hand.speed = lerp(hand.speed, by / dt, 0.4);
    hand.x = event.clientX; hand.at = event.timeStamp;
  };
  const onRelease = event => { if (!hand.held) return; hand.held = false; hand.speed = event.timeStamp - hand.at > 90 ? 0 : clamp(hand.speed, -13, 13); };
  const ray = new THREE.Raycaster(), local = new THREE.Ray(), inverse = new THREE.Matrix4(), aimed = new THREE.Vector2();
  ray.layers.enable(1);
  const letterAt = (x, y) => {
    ray.setFromCamera(aimed.set(x, y), camera);
    let nearest = null, best = Infinity;
    for (const mesh of name.letters) {
      const hit = local.copy(ray.ray).applyMatrix4(inverse.copy(mesh.matrixWorld).invert()).intersectBox(mesh.geometry.boundingBox, spot);
      const far = hit ? hit.applyMatrix4(mesh.matrixWorld).distanceTo(camera.position) : Infinity;
      if (far < best) { best = far; nearest = mesh; }
    }
    return nearest;
  };
  const onTap = event => {
    if (hand.moved > 8 || !free(event)) return;
    const letter = letterAt((event.clientX / width) * 2 - 1, 1 - (event.clientY / height) * 2);
    if (letter && letter.userData.hop >= 1) letter.userData.hop = 0;
  };
  const turning = () => hand.held || Math.abs(hand.speed) > 0.01 || name.letters.some(({ userData }) => userData.hop < 1);
  if (!reduced) {
    window.addEventListener('pointerdown', onGrab, { passive: true });
    window.addEventListener('pointermove', onDrag, { passive: true });
    window.addEventListener('pointerup', onRelease);
    window.addEventListener('pointercancel', onRelease);
    window.addEventListener('click', onTap);
  }

  /* ───────── Arrival: the letters rise out of the salt and Bandit drops in ───────── */
  const ARRIVED = 60;          // seconds after which nobody is still arriving
  let arrival = -1;            // seconds since the curtain opened; -1 while it is closed
  let landed = false;
  const arrive = instant => {
    if (arrival >= 0) return;
    arrival = instant ? ARRIVED : 0;
    flown = clock;
    landed = Boolean(instant);
    name.letters.forEach(mesh => { mesh.userData.risen = instant ? 1 : 0; });
  };

  /* ───────── One frame, a step at a time. `j` is the chapter throughout. ───────── */
  const mood = createMood(), look = { x: 0, y: 0 }, lean = new THREE.Vector2();
  const spot = new THREE.Vector3(), aim = new THREE.Vector3(), screen = new THREE.Vector3(), tint = new THREE.Color();
  const state = { chapter: 0, held: null, lens: 0 };     // `lens` is how far the picture is shifted down by the lens
  const halfHeight = () => Math.tan(rad(camera.fov / 2));
  let clock = 0, waveAt = 2.4, beat = 0;
  // The flock's crossings are timed from the moment the curtain opens and aimed at where the Moon comes to rest.
  const moonRisen = new THREE.Vector3(), lookout = new THREE.Vector3();
  let flown = 0;
  let rising = true, landing = false, grounded = true, climbing = true, hovered = false;

  function setMood(j) {
    let m = 1;
    while (m < MOODS.length - 1 && j > MOODS[m][0]) m++;
    blendMood(mood, skies[MOODS[m - 1][1]], skies[MOODS[m][1]], smooth(MOODS[m - 1][0], MOODS[m][0], j));
    paintSky(mood);
    scene.environment = environments[rising ? 'dusk' : landing ? 'dawn' : 'space'];
    scene.environmentIntensity = 0.62;
    showcase.scene.environment = environments.space;
    hemisphere.color.copy(mood.sky); hemisphere.groundColor.copy(mood.ground); hemisphere.intensity = mood.fill;
    key.color.copy(mood.key); key.intensity = mood.keyLight;
    back.color.copy(mood.back); back.intensity = mood.backLight;
    bandit.rim.value.copy(mood.rim).multiplyScalar(0.34);
    nameMaterial.slab.uFootShade.value.copy(mood.foot);
    nameMaterial.slab.uThrough.value.copy(mood.back).multiplyScalar(landing ? 0.42 : 0.15);
    // The same lights, boiled down to the handful of numbers the salt needs.
    const s = salt.uniforms;
    s.uDeep.value.copy(mood.brine);
    s.uWet.value = mood.wet;
    s.uSkyLight.value.copy(mood.horizon).multiplyScalar(0.27).add(tint.copy(mood.band).multiplyScalar(0.23)).add(tint.copy(mood.upper).multiplyScalar(0.28)).add(tint.copy(mood.zenith).multiplyScalar(0.14)).add(tint.copy(mood.sky).multiplyScalar(mood.fill * 0.3)).multiplyScalar(0.92);
    s.uSkyLight.value.lerp(tint.setScalar((s.uSkyLight.value.r + s.uSkyLight.value.g + s.uSkyLight.value.b) / 3), 0.38);
    s.uGroundLight.value.copy(mood.ground).multiplyScalar(0.5);
    s.uKey.value.copy(mood.key).multiplyScalar(mood.keyLight * 0.15);
    s.uKeyDir.value.copy(key.position).normalize();
    s.uBack.value.copy(mood.back).multiplyScalar(mood.backLight * (landing ? 0.62 : 1.05));
    s.uBackDir.value.copy(back.position).normalize();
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
    const height = rising ? lerp(0.035, tall ? 0.235 : 0.155, risen) + j * 0.12 : (j >= GLOBE_FROM ? MOON_LATE : tall ? MOON_UP_TALL : MOON_UP)(j);
    // Beside the About text it keeps to the far side of Bandit, away from the words. Late in the trip it hangs well to
    // the right, clear of the mothership's headline however wide the screen is.
    const side = rising ? (tall ? 0.085 : 0.155) : lerp(lerp(tall ? 0.1 : 0.28 * camera.aspect, -0.1, smooth(1, 3, j)), 0.3 * Math.max(1, camera.aspect / 1.6), smooth(3, 3.5, j));
    aim.set(side, height, -1).normalize();
    u.uMoon.value.set(aim.x, aim.y, aim.z, rising ? (tall ? 0.105 : 0.118) : lerp(0.042, 0.07, smooth(3, 3.7, j)));
    orbit.uniforms.uMoon.value.copy(u.uMoon.value);
    u.uGlowDir.value.copy(aim);
    if (rising) back.position.set(side * 40, 11, -38);
    else back.position.set(14, 10, -20);
  }

  function setCamera(j, dt) {
    const ease = dt ? 1 - Math.exp(-2.2 * dt) : 1;
    // A phone has no pointer to follow, so there the scenes lean with the phone itself.
    if (!calm) { const from = tilt.live ? tilt : pointer; lean.x += (from.x - lean.x) * ease; lean.y += (from.y - lean.y) * ease; }
    let pitch = 0, lensX = 0, lensY = 0;
    if (grounded) {
      const lift = tall ? 1.35 : 1;
      if (rising) {
        const settling = arrival < 0 ? 1 : 1 - outCubic(arrival / 3);
        camera.position.set(lean.x * 0.9, CLIMB_Y(j) * lift + settling * 2.6 + lean.y * 0.18, distance + smooth(0, 0.4, j) * 5 + settling * 3);
        pitch = CLIMB_PITCH(j);
        lensY = shift * (1 - smooth(0.04, 0.34, j));
      } else {
        camera.position.set(lean.x * 0.9, LANDING_Y(j) * lift + lean.y * 0.18, distance + smooth(LAST, 5.6, j) * 5);
        pitch = LANDING_PITCH(j);
        lensY = LANDING_LENS(j) * (tall ? lerp(1, 0.5, smooth(6.2, LAST, j)) : 1);
      }
    } else {
      camera.position.set(0, 0, 0);
      const tan = halfHeight(), u = orbit.uniforms;
      u.uTime.value = clock;
      if (j < GLOBE_FROM) {
        // Night, low over western India. The camera's own height sets how far below eye level the horizon is.
        const km = altitudeAt(j), dip = Math.acos(6371 / (6371 + km)), edge = Math.atan((1 - 2 * (LIMB(j) + (tall ? LOWER(j) : 0))) * tan);
        orbit.place(TRACK_LAT(j), TRACK_LON(j), km, TRACK_HEADING(j), THREE.MathUtils.radToDeg(dip + edge) - lean.y * 0.5);
        orbit.sun(-21, 96);
        u.uClouds.value = 0.72; u.uClear.value = 0; u.uBorder.value = 0; u.uLights.value = 1;
      } else {
        // Straight at the Earth, and down to home. Near the ground the camera backs off to the south and tilts.
        // A tall screen sees half as much to the sides, so there it is flown higher up.
        const height = approachAt(j), km = height * (tall ? 1.72 : 1), tilt = TILT(j);
        orbit.place(GLOBE_LAT(j) - (km * Math.tan(rad(tilt))) / 111.2, GLOBE_LON(j), km, GLOBE_HEADING(j), 90 - tilt);
        const nearer = smooth(4, 4.5, j);
        orbit.sun(lerp(26, 50, nearer), lerp(120, 138, nearer));
        lensX = -GLOBE_X(j) * (tall ? 0 : 1); lensY = -GLOBE_Y(j);
        u.uClouds.value = smooth(260, 1900, km); u.uClear.value = lerp(60, 1000, smooth(16000, 6000, km));
        // The outline comes and goes with the state's name, which follows the height on the readout (see Origin.jsx).
        u.uBorder.value = smooth(2900, 1500, height) * smooth(150, 420, height); u.uLights.value = 1;
      }
    }
    camera.rotation.set(pitch + lean.y * 0.006, -lean.x * (grounded ? 0.018 : 0.009), 0);
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] += lensX;
    camera.projectionMatrix.elements[9] += lensY * (framed / height);
    state.lens = lensY;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
    if (grounded) orbit.disc.w = 2;
    desert.visible = sky.dome.visible = grounded;
    orbit.mesh.visible = !grounded;
    // At GLOBE_FROM the camera takes a new aim. There is only sky in view just then, so all that could give it away is the
    // sky's shade and the stars: one deepens to a single colour and the others fade, and both come back after.
    orbit.uniforms.uDeep.value = smooth(3.04, 3.3, j) * (1 - smooth(3.42, 3.9, j));
    const stars = sky.starUniforms.uStars.value = mood.stars * (1 - smooth(3.1, 3.33, j) * (1 - smooth(3.39, 3.6, j)));
    sky.stars.visible = stars > 0.02 && !(j > 4.5 && !grounded);
    sky.shoot(calm || stars < 0.6 || !sky.stars.visible ? 0 : dt);
  }

  // The cloud bank, and the white-out while the camera is inside it.
  function setClouds(j) {
    const white = j < 1 ? smooth(0.5, 0.63, j) * (1 - smooth(0.69, 0.84, j)) : smooth(4.9, 4.985, j) * (1 - smooth(5.02, 5.2, j));
    veil.visible = white + dim > 0.002;
    veil.material.uniforms.uAlpha.value = white + dim;
    veil.material.uniforms.uBody.value = dim ? 0 : 1;
    veil.material.uniforms.uRush.value = (j < 1 ? j : 5 - j) * 1.7 + clock * 0.004;
    veil.material.uniforms.uAspect.value = camera.aspect;
    if (dim) veil.material.uniforms.uColor.value.copy(skies.space.zenith);
    else veil.material.uniforms.uColor.value.copy(j > 4 ? skies.dawn.horizon : skies.high.horizon).lerp(skies.dusk.moon, 0.35);
    clouds.mesh.visible = grounded && camera.position.y > 5 && white < 0.98;
    clouds.uniforms.uTime.value = clock;
    clouds.uniforms.uLit.value.copy(mood.moon).lerp(mood.band, 0.25);
    clouds.uniforms.uShade.value.copy(mood.upper);
  }

  function setDesert(j, dt) {
    // The crust: pointer, rings, and breaking up beneath the launch
    const touching = !calm && pointer.active > 0 && camera.position.y < 7 && arrival > 1.6 && onGround(pointer.x, pointer.y);
    if (touching) {
      const ease = 1 - Math.exp(-9 * dt);
      swell.x += (ground.x - swell.x) * ease; swell.y += (ground.z - swell.y) * ease;
      if (Math.hypot(swell.x - lastRing.x, swell.y - lastRing.y) > 4.2) { lastRing.set(swell.x, swell.y); ring(swell.x, swell.y, 0.3); }
    }
    swell.z += ((touching ? 1 : 0) - swell.z) * (1 - Math.exp(-5 * dt));
    salt.uniforms.uRipples.value.forEach(r => { r.z += dt; });
    salt.uniforms.uBreak.value = rising ? smooth(0.05, 0.5, j) : 0;
    salt.uniforms.uPad.value.set(home.spot.x, home.spot.z);
    salt.debris.visible = salt.uniforms.uBreak.value > 0;
    salt.tiles.visible = salt.brine.visible = camera.position.y < 20;
    // Let go, the name carries on turning and then swings back to face the visitor.
    if (!hand.held && dt) {
      const front = tall ? Math.round(hand.turn / FULL) * FULL : 0;
      hand.speed += ((front - hand.turn) * 7 - hand.speed * 2.3) * dt;
      hand.turn += hand.speed * dt;
      if (Math.abs(hand.speed) < 0.004 && Math.abs(front - hand.turn) < 0.002) hand.speed = hand.turn = 0;
    }
    name.group.rotation.y = yaw();
    name.group.updateMatrixWorld();
    // The name rises letter by letter, each with its own ring. Later on a letter lifts under the pointer, and hops
    // round when tapped: the ones with others standing on them step forward to do it.
    const over = !calm && pointer.active === 1 && !hand.held && atName() && arrival > 2.6 ? letterAt(pointer.x, pointer.y) : null;
    if (Boolean(over) !== hovered) { hovered = Boolean(over); onLetter?.(hovered); }
    name.letters.forEach((mesh, i) => {
      const own = mesh.userData, t = arrival < 0 ? 0 : clamp((arrival - 0.35 - i * 0.11) / 1.5, 0, 1), left = 1 - outCubic(t);
      if (t > 0.12 && own.risen <= 0.12) ringUnder(mesh, 0.55);
      own.risen = t;
      own.lift += ((over === mesh ? 1 : 0) - own.lift) * (1 - Math.exp(-7 * dt));
      if (own.hop < 1) { own.hop = Math.min(1, own.hop + dt / 1.2); if (own.hop > 0.88 && !own.down) { own.down = true; if (!tall || own.under) ringUnder(mesh, 0.6); } if (own.hop === 1) own.down = false; }
      const up = own.hop < 1 ? Math.sin(Math.PI * own.hop) : 0, round = own.hop < 1 ? smooth(0, 1, own.hop) * FULL : 0;
      mesh.position.y = own.rest - left * (own.rest + 3.9) + up * (own.under ? 0 : 1.5) + own.lift * (own.under ? 0 : 0.2);
      mesh.position.z = own.z + up * (own.under ? 1.7 : 0) + own.lift * (own.under ? 0.3 : 0);
      mesh.rotation.set(0, own.turn + round, left * (i % 2 ? 0.05 : -0.05));
    });
    // The flamingos cross while the ground is in sight.
    if (rising && j < 0.5) {
      flock.uniforms.uAir.value.copy(mood.upper).lerp(mood.band, 0.45);
      flock.update(clock - flown, { moon: moonRisen.set(tall ? 0.085 : 0.155, tall ? 0.235 : 0.155, -1), half: halfHeight() * camera.aspect, eye: lookout.set(0, tall ? 2 : 1.5, distance), still: reduced });
    } else flock.group.visible = false;
    salt.uniforms.uMirrorOn.value = mirror && extras ? smooth(18, 9, camera.position.y) : 0;
  }

  // Where Bandit flies between lift-off and the projects, as places on the screen (-1 to 1) and a distance: beside the
  // camera on the way up, next to the stack in About, then looking over the top of the chat card. Bandit glides from
  // one to the next rather than being pinned to the page, so a phone's own scrolling never makes the picture shiver.
  const mark = { x: 0, y: 0, reach: 10, waist: 1.35, facing: 0, perched: false, wave: 0, set: false };
  function findMark(dt) {
    live.perch.measure?.();
    const { top } = live.about, { x: px, y: py, size: tallness, mood: chat } = live.perch, away = top / framed;
    const perched = tallness > 0 && away < -0.4, beside = smooth(1.05, 0.15, away);
    let x, y, reach, waist = 1.35, facing;
    if (perched) {
      // Near enough to be `size` px tall, with the card's edge at the collar.
      const own = tall ? 1.25 : 1;
      reach = (2.8 * own * framed) / (2 * halfHeight() * tallness);
      x = (px / width) * 2 - 1; y = 1 - (2 * py) / framed; waist = 0.98 * own; facing = -0.16;
    } else {
      x = lerp(tall ? 0.42 : 0.52, tall ? -0.66 : 0.79, beside); y = lerp(tall ? 0.28 : 0.06, tall ? 0.52 : 0.2, beside) + Math.max(0, -away) * 2.4;
      reach = lerp(tall ? 13 : 10.5, tall ? 25 : 19, beside); facing = lerp(-0.42, tall ? 0.75 : -0.62, beside);
    }
    // Going from one end of the screen to the other happens out of sight.
    if (perched !== mark.perched && Math.abs(mark.y) > 1.1) mark.set = false;
    mark.perched = perched;
    const ease = !dt || !mark.set ? 1 : 1 - Math.exp(-(perched ? (tall ? 11 : 24) : 7) * dt);
    mark.x += (x - mark.x) * ease; mark.y += (y - mark.y) * ease; mark.reach += (reach - mark.reach) * ease; mark.waist = waist; mark.facing += (facing - mark.facing) * ease;
    mark.wave = chat === 'hello' ? 1 : 0;
    mark.set = true;
    return mark;
  }

  // Bandit stands in the name, flies up beside the camera, and at the end comes back down into the name. On
  // tall screens there is only a ledge there, so Bandit hovers over it instead.
  function setBandit(j, dt) {
    const tan = halfHeight(), hover = tall ? 1 : 0, size = tall ? 1.25 : 1.13;
    let fly = hover, thrust = 0, wave = 0, hold = 0, facing = 0, scale = size, visible = true;
    spot.copy(home.spot).applyAxisAngle(up, name.group.rotation.y);
    if (j < 2) {
      const drop = arrival < 0 ? 1 : 1 - outCubic((arrival - 0.9) / 1.7), climb = smooth(0.03, 0.42, j);
      if (!landed && arrival > 2.35) { landed = true; if (!tall) ring(spot.x, spot.z, 0.9); }
      spot.y += drop * 13;
      fly = Math.max(hover, climb, smooth(0.02, 0.25, drop));
      thrust = Math.max(hover * 0.35, smooth(0.005, 0.05, j) * (1 - smooth(0.95, 1.3, j) * 0.55), smooth(0.01, 0.15, drop));
      const now = arrival < ARRIVED ? arrival : clock;
      if (now > waveAt + 2) waveAt = now + 5 + Math.random() * 4;
      wave = now > waveAt && j < 0.1 ? 1 : 0;
      if (climb > 0) {
        const mark = findMark(dt), { reach } = mark;
        aim.set(mark.x * tan * camera.aspect * reach, (mark.y - Math.sin(clock * 0.6) * 0.02) * tan * reach, -reach).applyMatrix4(camera.matrixWorld);
        aim.y -= mark.waist;
        spot.lerp(aim, climb);
        facing = mark.facing * climb;
        scale = lerp(size, tall ? size : 1, climb);
        visible = Math.abs(mark.y) < 1.9;
        if (mark.perched) { thrust = 0; fly = 0.3; wave = mark.wave; }
      }
    } else if (landing && homecoming.island.visible) {
      // Beside the island, flying a kite.
      const s = (framed - live.arrival.top) / framed, reach = tall ? 21 : 17, left = Math.max(0, s - 1) * 2, x = tall ? -0.6 : -0.56, y = (tall ? 0.46 : 0.3) + state.lens + left - (1 - isle.shown) * 0.5;
      spot.set(x * tan * camera.aspect * reach, y * tan * reach - 1.35, -reach).applyMatrix4(camera.matrixWorld);
      fly = 1; thrust = 0.5; hold = 1; facing = 0.35; scale = tall ? size : 1;
    } else {
      visible = landing && j > 6.24;
      const above = 1 - smooth(6.24, 6.84, j);
      spot.y += above * 13; spot.x += Math.sin(j * 9) * above * 1.2;
      fly = Math.max(hover, 1 - smooth(6.76, 6.86, j));
      thrust = tall ? 0.3 : (1 - smooth(6.78, 6.88, j)) * 0.8;
      wave = j > 6.88 ? 1 : 0;
    }
    bandit.root.visible = visible;
    homecoming.uniforms.uHeld.value = hold;
    if (!visible) { onBandit?.(0, 0, 0, false); return; }
    bandit.root.position.copy(spot);
    bandit.root.rotation.y = facing + (grounded ? name.group.rotation.y * (1 - smooth(0.03, 0.42, j < 2 ? j : 0)) * 0.6 : 0);
    bandit.root.scale.setScalar(scale);
    // Bandit looks at the pointer, measured from where Bandit is on screen.
    screen.copy(spot).setY(spot.y + 1.9).project(camera);
    const watching = !calm && pointer.active;
    look.x = watching ? clamp((pointer.x - screen.x) * 1.3, -1, 1) : 0;
    look.y = watching ? clamp((screen.y - pointer.y) * 1.3, -1, 1) : 0;
    // Over the chat: down at what is being typed, and up and away while thinking about it.
    if (j > 0.7 && j < 2 && mark.perched && live.perch.mood !== 'idle') { look.x = live.perch.mood === 'thinking' ? 0.55 : -0.2; look.y = live.perch.mood === 'thinking' ? -0.7 : 0.75; }
    if (hold) { look.x = 0.45; look.y = -0.5; }
    bandit.update(dt, clock, { look, fly, thrust, wave, hold });
    if (hold) {
      const { uHand, uAloft } = homecoming.uniforms, high = tall ? 13 : 12;
      bandit.root.updateMatrixWorld();
      bandit.hand.getWorldPosition(uHand.value);
      uAloft.value.set((tall ? 0.34 : -0.2) * tan * camera.aspect * high, ((tall ? 0.72 : 0.76) + state.lens + Math.max(0, (framed - live.arrival.top) / framed - 1) * 2 - (1 - isle.shown) * 0.5) * tan * high, -high).applyMatrix4(camera.matrixWorld);
    }
    onBandit?.((screen.x * 0.5 + 0.5) * width, (0.5 - screen.y * 0.5) * height, ((2.8 * scale) / (2 * tan * Math.max(1, camera.position.distanceTo(spot)))) * framed, j < 0.1 && landed);
  }

  // Home at sunrise: the island comes up out of the last of the cloud, waits for one screen of the page and leaves with
  // it. The kites have the whole way down.
  const isle = { spin: 0, velocity: 0, x: 0, y: 0, shown: 0 };
  function setHome(j, dt) {
    homecoming.group.visible = landing;
    homecoming.uniforms.uSunDir.value.copy(sky.uniforms.uGlowDir.value);
    homecoming.uniforms.uAir.value.copy(mood.band).lerp(mood.horizon, 0.4);
    live.arrival.measure?.();
    const s = landing ? (framed - live.arrival.top) / framed : -1, tan = halfHeight();
    // On a tall screen the words of Contact run right across the sky, so there the kites pale into the haze behind them.
    homecoming.uniforms.uMist.value = tall ? 0.72 * smooth(1.05, 1.7, s) * (1 - smooth(6.15, 6.5, j)) : 0;
    isle.shown = smooth(-0.02, 0.3, s) * (s < 1.75 ? 1 : 0);
    homecoming.island.visible = isle.shown > 0;
    isle.velocity = live.arrival.drag ? live.arrival.drag / Math.max(dt, 0.008) : isle.velocity * Math.exp(-2.4 * dt);
    isle.spin += live.arrival.drag || isle.velocity * dt;
    if (!live.arrival.drag && Math.abs(isle.velocity) < 0.4) isle.spin -= isle.spin * (1 - Math.exp(-0.8 * dt));
    live.arrival.drag = 0;
    if (homecoming.island.visible) {
      // As large as fits, with room above for the kites on its roof and below for the line of text.
      const reach = Math.max(1.6 / (0.9 * tan * camera.aspect), 3.1 / (1.3 * tan)), left = Math.max(0, s - 1) * 2;
      spot.set(0, ((tall ? 0.02 : 0.09) + state.lens + left) * tan * reach - 0.75 - (1 - isle.shown) * 1.1 + Math.sin(clock * 0.7) * 0.035, -reach).applyMatrix4(camera.matrixWorld);
      homecoming.island.position.copy(spot);
      homecoming.island.quaternion.copy(camera.quaternion);
      homecoming.body.rotation.set(0.3 - lean.y * 0.06, -0.42 + Math.sin(clock * 0.3) * 0.1 + lean.x * 0.28 + isle.spin, 0, 'XYZ');
      homecoming.body.scale.setScalar(lerp(0.8, 1, isle.shown));
    }
    homecoming.update(dt, clock);
  }

  // Tells the page where places on the globe are on screen, for the labels on the way down.
  const locate = (lat, lon) => {
    const seen = orbit.locate(lat, lon, screen);
    screen.multiplyScalar(10).project(camera);
    return { x: (screen.x * 0.5 + 0.5) * width, y: (0.5 - screen.y * 0.5) * height, seen: seen && screen.z < 1 };
  };

  // Without motion the way down is two still pictures, the whole Earth and the city, with a dip to dark in between.
  let dim = 0;
  const still = j => {
    dim = reduced && j > 4 && j < 4.9 ? 1 - smooth(0.02, 0.09, Math.abs(j - 4.45)) : 0;
    return reduced && j > 4.04 && j < 4.9 ? (j < 4.45 ? 4.04 : 4.84) : j;
  };

  const frame = dt => {
    clock += dt;
    if (arrival >= 0 && arrival < ARRIVED) arrival += dt;
    // Lenis has already smoothed the page; this only rounds off the steps of a mouse wheel without it. A jump
    // across the page is followed at once.
    const target = state.held ?? chapterAt(), gap = target - state.chapter;
    state.chapter = !dt || Math.abs(gap) > 1.2 ? target : state.chapter + gap * (1 - Math.exp(-14 * dt));
    const j = still((live.chapter = state.chapter));
    rising = j < SWAP_UP; landing = j >= SWAP_DOWN; grounded = rising || landing;
    setSkyLight(j);
    setMood(j);
    setCamera(j, dt);
    setClouds(j);
    if (grounded) { setDesert(j, dt); setHome(j, dt); }
    setBandit(j, dt);
    if (j > 3.8 && j < 5.1) live.origin?.(j, approachAt(j), locate, dim);
    // Once more after the climb is over, so that nothing of it stays behind when the page jumps ahead.
    if (j < 1.1 || climbing) live.climb?.(j);
    climbing = j < 1.1;

    beat += 1;
    if (grounded) {
      if (shade && camera.position.y < 16) { salt.uniforms.uShadeOn.value = smooth(16, 11, camera.position.y); if (beat % 2 || !dt) shade.draw(scene, back.position, salt.uniforms.uShadeBox.value); }
      else salt.uniforms.uShadeOn.value = 0;
      if (salt.uniforms.uMirrorOn.value > 0.01) drawMirror();
    }
    renderer.clear();
    renderer.render(scene, camera);
    if (!grounded && showcase.update(dt, clock, lean)) {
      renderer.clearDepth();
      renderer.render(showcase.scene, showcase.camera);
    }
    if (j < 2 && arrival > 5 && beat % 6 === 0 && !reduced) {
      // On the way to the projects, model them one at a time and a few frames apart, so none of them holds up a scroll.
      const [next] = showcase.remaining();
      if (next) showcase.build(next);
    }
  };

  /* ───────── Running it ───────── */
  const canvas = renderer.domElement, gl = renderer.getContext();
  let banked = 0, quiet = 0, drawn = '', stop = () => {}, gone = false;
  // Shaders compile in parallel first, every part of the journey included, so scrolling never stalls.
  [desert, bandit.root, clouds.mesh, veil, orbit.mesh, sky.dome, sky.stars, sky.streak, salt.debris, flock.group, homecoming.group, homecoming.island].forEach(object => { object.visible = true; });
  scene.environment = environments.dusk;
  showcase.scene.environment = environments.space;
  showcase.build('stack').group.visible = true;
  await Promise.all([compileScene(renderer, scene, camera), compileScene(renderer, showcase.scene, showcase.camera), cloudDetail.ready, salt.ready]);
  // A graphics driver that turns one of them down would leave a black page, so that counts as having no WebGL.
  if (renderer.info.programs.some(({ program }) => !gl.getProgramParameter(program, gl.LINK_STATUS))) { dispose(); return null; }

  // Behind the closed curtain, time the busiest scene once at the screen's full sharpness and settle what this
  // device can draw at 60 frames a second. Nothing about the picture changes after that unless it falls behind.
  const time = () => {
    const pixel = new Uint8Array(4), t = [];
    for (let i = 0; i < 6; i++) { const from = performance.now(); frame(0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); t.push(performance.now() - from); }
    return Math.min(...t.slice(2));
  };
  if (software) setSharpness({ software: true });
  else if (!forced) { arrival = ARRIVED; frame(0); setSharpness({ small, time, ratio: () => renderer.getPixelRatio(), lighten: () => { extras = false; } }); arrival = -1; }
  else setSharpness({ full: true });
  resize();
  if (reduced) arrive(true);
  frame(0);

  // The Earth's pictures come in while the opening plays: the night side first, then the way down to Vadodara.
  const earth = loadEarth(renderer, orbit, { small: small || software, persist, isGone: () => gone, onReady: () => { if (reduced || software) frame(0); } });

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
      let sharp = false;
      if (software) {
        // Without a graphics card a frame takes far too long, so it is drawn roughly while something moves and
        // once, at full sharpness, when it stops.
        const moving = arrival < 6 || live.work.drag || bandit.busy() || turning() || showcase.busy() || homecoming.flying() || Math.abs(chapterAt() - state.chapter) > 0.0005;
        quiet = moving ? 0 : quiet + dt;
        sharp = quiet > 0.45;
        setDraft(!sharp);
      }
      const size = `${canvas.width}x${canvas.height}`, resized = size !== drawn;
      if (sharp && !resized) { banked = 0; return; }
      // During a flight in the arcade nobody is looking at the world, so it rests.
      if (!resized && ambientHeld()) { banked = 0; return; }
      // Far from the ground little moves by itself, so half the frames look the same as all of them.
      const { chapter } = state, busy = live.work.drag || Math.abs(pointer.x - lean.x) + Math.abs(pointer.y - lean.y) > 0.04 || Math.abs(chapterAt() - chapter) > 0.0005 || showcase.lively();
      if (!resized && !busy && chapter > 1.6 && chapter < 5 && banked < 0.031) return;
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
    renderer, camera, name, bandit, sky, orbit, salt, shade, showcase, homecoming, state, live, earth,
    arrive,
    // A message has gone out: a kite goes up for it from behind the form, and Bandit does a trick.
    send() {
      bandit.trick();
      homecoming.launch(new THREE.Vector3((tall ? 0.1 : 0.45) * halfHeight() * camera.aspect * 9, -1.1 * halfHeight() * 9, -9).applyMatrix4(camera.matrixWorld));
      if (reduced) { homecoming.update(9, clock); frame(0); }
    },
    poke() { bandit.trick(); if (!tall && state.chapter < 0.1) setTimeout(() => ring(home.spot.x, home.spot.z, 0.7), 1000); },
    // Holds the journey at one chapter (screenshots and tests) or lets go of it again.
    hold(chapter, time) { state.held = chapter; if (time !== undefined) clock = time; if (chapter !== null) { state.chapter = chapter; frame(0); } },
    draw: frame,
    dispose,
  };

  function dispose() {
    gone = true;
    stop();
    unfollow();
    window.removeEventListener('resize', resize);
    window.removeEventListener('pointermove', onPointer);
    window.removeEventListener('pointerdown', onGrab);
    window.removeEventListener('pointermove', onDrag);
    window.removeEventListener('pointerup', onRelease);
    window.removeEventListener('pointercancel', onRelease);
    window.removeEventListener('click', onTap);
    scene.traverse(object => { object.geometry?.dispose(); [object.material].flat().forEach(material => material?.dispose?.()); });
    Object.values(environments).forEach(texture => texture.dispose());
    [moonMap, cloudDetail].forEach(texture => texture.dispose());
    showcase.dispose(); homecoming.dispose(); flock.dispose(); salt.dispose(); name.dispose(); bandit.dispose(); orbit.dispose(); shade?.dispose(); mirror?.dispose();
    renderer.dispose();
    canvas.remove();
    uncovered.remove();
  }
}
