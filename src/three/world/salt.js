import * as THREE from 'three';
import { SKY_GLSL } from './sky.js';
import { seeded } from './noise.js';
import { bakeCrust, bakeCrystals } from './textures.js';

// The white desert: a crust of salt that has dried into polygons with raised rims. Close to the camera every
// polygon is real geometry, so it can swell under the pointer and carry ripples; past that the same pattern is
// a texture, and the two trade places too far away to notice. The shading is written for this one surface
// instead of using three's general material, which made the ground the most expensive thing on the page.
const PERIOD = 24;
const COLUMNS = 20;
const ROWS = 24;
const NEAR = 21;                                                  // how far real polygons reach from the camera
const PAD = 10;                                                   // how far from Bandit the crust breaks up at lift-off
const EDGE = 3.4;                                                 // how far past the edge of the picture they carry on
export const RIPPLES = 6;

function seeds() {
  const random = seeded(41);
  const points = [];
  for (let row = 0; row < ROWS; row++) {
    for (let column = 0; column < COLUMNS; column++) {
      points.push([
        ((column + (row % 2) * 0.5 + 0.5 + (random() - 0.5) * 0.78) / COLUMNS) * PERIOD,
        ((row + 0.5 + (random() - 0.5) * 0.78) / ROWS) * PERIOD,
        random(),
      ]);
    }
  }
  return points;
}

// The polygon around each seed: a square cut down by the bisector to every neighbour (wrapping at the edges).
function cells(points) {
  const at = (row, column) => {
    const wrappedRow = (row + ROWS) % ROWS, wrappedColumn = (column + COLUMNS) % COLUMNS;
    const [x, z] = points[wrappedRow * COLUMNS + wrappedColumn];
    return [x + ((column - wrappedColumn) / COLUMNS) * PERIOD, z + ((row - wrappedRow) / ROWS) * PERIOD];
  };
  return points.map(([cx, cz, chance], index) => {
    const row = Math.floor(index / COLUMNS), column = index % COLUMNS;
    let polygon = [[cx - 3, cz - 3], [cx + 3, cz - 3], [cx + 3, cz + 3], [cx - 3, cz + 3]];
    for (let dr = -3; dr <= 3; dr++) for (let dc = -3; dc <= 3; dc++) {
      if (!dr && !dc) continue;
      const [nx, nz] = at(row + dr, column + dc);
      const ax = nx - cx, az = nz - cz, limit = (ax * (nx + cx) + az * (nz + cz)) / 2;
      const next = [];
      for (let i = 0; i < polygon.length; i++) {
        const a = polygon[i], b = polygon[(i + 1) % polygon.length];
        const da = a[0] * ax + a[1] * az - limit, db = b[0] * ax + b[1] * az - limit;
        if (da <= 0) next.push(a);
        if (da < 0 !== db < 0) { const t = da / (da - db); next.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
      }
      polygon = next;
    }
    // Corners closer together than a finger add triangles and nothing else.
    polygon = polygon.filter((p, i) => { const q = polygon[(i + 1) % polygon.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.06; });
    return { cx, cz, polygon, chance };
  });
}

// Bends straight edges a little. It depends only on position, so neighbours stay in step.
const bend = (x, z) => {
  const k = (Math.PI * 2) / PERIOD;
  return [x + 0.075 * Math.sin(k * 13 * z + 1.3) + 0.045 * Math.sin(k * 23 * x + k * 9 * z), z + 0.075 * Math.sin(k * 11 * x + 0.4) + 0.045 * Math.sin(k * 21 * z - k * 8 * x + 2.0)];
};

// [distance in from the edge, height]: a wall down into the crack, the raised rim, then a shallow dish.
const FINE = [[0.03, -0.3], [0.03, 0.012], [0.05, 0.05], [0.085, 0.066], [0.13, 0.047], [0.2, 0.02], [0.32, 0.003]];
const COARSE = [[0.03, -0.24], [0.045, 0.045], [0.085, 0.066], [0.18, 0.024], [0.32, 0.003]];

// Every polygon of the repeating pattern whose centre passes `inside`, as one mesh.
function crustGeometry(list, inside, lod) {
  const position = [], normal = [], cell = [], index = [], n = new THREE.Vector3();
  for (let tx = -2; tx <= 2; tx++) for (let tz = -1; tz <= 2; tz++) for (const { cx, cz, polygon, chance } of list) {
    const ox = tx * PERIOD, oz = tz * PERIOD;
    if (!inside(cx + ox, cz + oz)) continue;
    const { profile, split } = lod(cx + ox, cz + oz), outline = [];
    polygon.forEach((p, i) => {
      const q = polygon[(i + 1) % polygon.length];
      for (let s = 0; s < split; s++) outline.push(bend(p[0] + ((q[0] - p[0]) * s) / split, p[1] + ((q[1] - p[1]) * s) / split));
    });
    const count = outline.length, mx = outline.reduce((sum, p) => sum + p[0], 0) / count, mz = outline.reduce((sum, p) => sum + p[1], 0) / count;
    const reach = outline.reduce((sum, p) => sum + Math.hypot(p[0] - mx, p[1] - mz), 0) / count, base = position.length / 3;
    profile.forEach(([inset, height], ring) => outline.forEach(([x, z]) => {
      const scale = 1 - inset / reach, length = Math.hypot(x - mx, z - mz) || 1;
      position.push(mx + ox + (x - mx) * scale, height, mz + oz + (z - mz) * scale);
      const [i0, h0] = profile[Math.max(ring - 1, 0)], [i1, h1] = profile[Math.min(ring + 1, profile.length - 1)];
      const slope = ring === 0 ? 6 : THREE.MathUtils.clamp((h1 - h0) / Math.max(i1 - i0, 0.004), -2.2, 2.2);
      n.set(((x - mx) / length) * slope, 1, ((z - mz) / length) * slope).normalize();
      normal.push(n.x, n.y, n.z);
      cell.push(mx + ox, mz + oz, chance);
    }));
    const centre = position.length / 3, last = base + (profile.length - 1) * count;
    position.push(mx + ox, -0.01, mz + oz); normal.push(0, 1, 0); cell.push(mx + ox, mz + oz, chance);
    for (let ring = 0; ring < profile.length - 1; ring++) for (let i = 0; i < count; i++) {
      const p = base + ring * count + i, q = base + ring * count + ((i + 1) % count);
      index.push(p, p + count, q, q, p + count, q + count);
    }
    for (let i = 0; i < count; i++) index.push(last + i, centre, last + ((i + 1) % count));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('aCell', new THREE.Float32BufferAttribute(cell, 3));
  geometry.setIndex(index);
  return geometry;
}

const LOOSE_GLSL = /* glsl */`
  uniform float uBreak;
  uniform vec2 uPad;
  float looseness(vec2 at, float chance) { return clamp((uBreak * 1.55 - length(at - uPad) * 0.075 - fract(chance * 5.7) * 0.7) * 1.4, 0.0, 1.0); }
`;

const VERTEX = /* glsl */`
  attribute vec3 aCell;
  uniform vec4 uPointer;
  uniform vec4 uRipples[${RIPPLES}];
  varying vec3 vSpot;
  varying vec3 vLean;
  varying float vRim;
  varying float vChance;
  ${LOOSE_GLSL}
  float chance2(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
  mat3 spin(vec3 axis, float angle) {
    float s = sin(angle), c = cos(angle); vec3 t = axis * (1.0 - c);
    return mat3(t.x * axis.x + c, t.x * axis.y + s * axis.z, t.x * axis.z - s * axis.y,
                t.y * axis.x - s * axis.z, t.y * axis.y + c, t.y * axis.z + s * axis.x,
                t.z * axis.x + s * axis.y, t.z * axis.y - s * axis.x, t.z * axis.z + c);
  }
  void main() {
    vec2 middle = aCell.xy;
    float chance = fract(aCell.z + chance2(floor(middle * 0.5)) * 0.37);
    vChance = chance;
    vec3 at = position, n = normal;
    #ifdef DEBRIS
      // At lift-off the crust around the pad breaks up and is drawn into the air.
      float loose = looseness(middle, aCell.z);
      if (loose <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
      mat3 tumble = spin(normalize(vec3(chance - 0.5, 0.4, chance2(middle) - 0.5)), loose * loose * (2.0 + chance * 7.0));
      vec3 local = tumble * vec3(at.x - middle.x, at.y, at.z - middle.y) * (1.0 - loose * 0.55);
      at = vec3(middle.x + local.x, local.y + loose * loose * (9.0 + chance * 16.0), middle.y + local.z);
      n = tumble * n;
    #else
      float far = distance(vec3(middle.x, 0.0, middle.y), cameraPosition), flat_ = smoothstep(${(NEAR - 6).toFixed(1)}, ${NEAR.toFixed(1)}, far);
      if (far > ${(NEAR + 1.5).toFixed(1)}) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
      float rise = (chance - 0.5) * 0.05;
      vec2 slope = (vec2(chance2(middle), chance2(middle.yx + 7.0)) - 0.5) * 0.06;
      // The crust swells towards the pointer...
      vec2 away = middle - uPointer.xy;
      float swell = exp(-dot(away, away) * 0.2) * uPointer.z;
      rise += swell * 0.34;
      slope -= away * 0.4 * swell * 0.34;
      // ...and carries rings outwards from taps, landings and quick movements.
      for (int i = 0; i < ${RIPPLES}; i++) {
        vec4 ring = uRipples[i];
        if (ring.w <= 0.0) continue;
        vec2 from = middle - ring.xy;
        float d = max(length(from), 0.001), x = d - ring.z * 9.0, strength = ring.w * exp(-x * x * 0.22) * exp(-ring.z * 1.15);
        rise += strength * cos(x * 1.5) * 0.42;
        slope += (from / d) * -sin(x * 1.5) * strength * 0.42;
      }
      n = normalize(n - vec3(slope.x, 0.0, slope.y) * max(n.y, 0.0));
      at.y = (at.y + rise + dot(at.xz - middle, slope)) * (1.0 - flat_) + 0.004;
      n = normalize(mix(n, vec3(0.0, 1.0, 0.0), flat_ * 0.35));
    #endif
    vSpot = at;
    vLean = n;
    vRim = smoothstep(0.0, 0.06, position.y);
    gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
  }
`;
const PLAIN_VERTEX = 'varying vec3 vSpot; void main() { vSpot = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }';

const SURFACE_GLSL = /* glsl */`
  uniform sampler2D uCrystals, uCrust, uShade, uMirror;
  uniform mat4 uMirrorMatrix;
  uniform vec4 uShadeBox;
  uniform float uMirrorOn, uShadeOn, uWet, uHaze;
  uniform vec3 uSkyLight, uGroundLight, uKey, uKeyDir, uBack, uBackDir, uDeep;
  varying vec3 vSpot;
  ${SKY_GLSL}
  // Lit salt, the wet film over it and the haze in front of it. \`dry\` is 1 on the rims and 0 in the dishes.
  vec4 saltAt(vec3 n, float dry, float pale, float grit, vec3 view, float far) {
    float sun = max(dot(n, uBackDir), 0.0), dim = 0.0;
    if (uShadeOn > 0.0) {
      // The shadows were drawn from above with the height of whatever casts them, so they blur with distance from it.
      vec2 at = (vSpot.xz - uShadeBox.xy) / uShadeBox.zw + 0.5;
      if (at.x > 0.0 && at.x < 1.0 && at.y > 0.0 && at.y < 1.0) {
        vec2 rough = textureLod(uShade, at, 3.0).rg; float tall = rough.r > 0.004 ? rough.g / rough.r * 6.0 : 0.0;
        float blur = clamp(log2(1.0 + tall * 2.4), 0.0, 4.2);
        // Darkest at the foot, and all but gone where the top of a letter falls.
        dim = textureLod(uShade, at, blur).r * uShadeOn * (1.0 - 0.72 * smoothstep(0.2, 3.3, tall));
        sun *= 1.0 - dim * 0.95;
      }
    }
    vec3 light = mix(uGroundLight, uSkyLight, n.y * 0.5 + 0.5) * (1.0 - dim * vec3(0.30, 0.25, 0.14)) + uKey * max(dot(n, uKeyDir), 0.0) + uBack * sun;
    vec3 c = vec3(0.80, 0.84, 0.90) * pale * light;
    // Glints off single crystals.
    float glint = pow(max(dot(reflect(-uBackDir, n), view), 0.0), 26.0);
    c += uBack * glint * grit * sun * 3.0;
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    c = gl_FragColor.rgb;
    // Brine lies in a thin film over the crust, so at a low angle it mirrors the sky.
    float facing = max(dot(normalize(n + vec3(0.0, 1.4, 0.0)), view), 0.0), k = 1.0 - facing, film = (0.03 + 0.97 * k * k * k * k * k) * uWet * mix(1.0, 0.42, dry);
    vec3 bounce = reflect(-view, normalize(n + vec3(0.0, 2.2, 0.0)));
    bounce.y = abs(bounce.y);
    vec3 seen = skyBase(bounce);
    if (uMoonLight > 0.0) seen += uMoonTint * uMoonLight * 0.62 * (1.0 - smoothstep(0.45, 1.5, acos(clamp(dot(bounce, uMoon.xyz), -1.0, 1.0)) / uMoon.w));
    if (uMirrorOn > 0.0) {
      vec4 m = uMirrorMatrix * vec4(vSpot.x, 0.0, vSpot.z, 1.0);
      vec4 image = texture2D(uMirror, m.xy / m.w + n.xz * vec2(0.03, 0.05));
      seen = mix(seen, image.rgb, image.a * uMirrorOn);
    }
    c = mix(c, seen, clamp(film, 0.0, 1.0));
    // Far away the crust dissolves into the horizon.
    return vec4(mix(c, skyBase(-view) + bloom(-view), 1.0 - exp(-far * uHaze)), 1.0);
  }
`;
const TILE_FRAGMENT = /* glsl */`
  varying vec3 vLean;
  varying float vRim;
  varying float vChance;
  ${SURFACE_GLSL}
  void main() {
    vec3 toEye = cameraPosition - vSpot; float far = length(toEye); vec3 view = toEye / far, n = normalize(vLean);
    // The walls of the cracks are steep, so height moves the pattern along too; seen from above alone it would smear.
    vec2 at = vSpot.xz + vSpot.y * vec2(0.83, 0.61);
    vec4 fine = texture2D(uCrystals, at * 0.78), broad = texture2D(uCrystals, at.yx * 0.093 + 0.37);
    float close = 1.0 - smoothstep(7.0, 19.0, far);
    // Smooth, fine-grained salt in the dishes; loose, coarse crystals heaped along the rims.
    vec2 lean = (fine.rg - 0.5) * mix(0.16, 0.62, vRim) * close + (broad.rg - 0.5) * mix(0.10, 0.28, vRim);
    n = normalize(n + vec3(lean.x, 0.0, lean.y));
    float dry = clamp(vRim + (broad.b - 0.5) * 0.7, 0.0, 1.0);
    float pale = mix(0.86, 1.12, dry) * (1.0 + (fine.b - 0.52) * mix(0.16, 0.34, vRim) * close + (broad.b - 0.52) * 0.26) * (0.94 + vChance * 0.12);
    gl_FragColor = saltAt(n, dry, pale * smoothstep(-0.32, -0.02, vSpot.y) , step(0.9, fine.a) * close, view, far);
    #include <colorspace_fragment>
  }
`;
const PLAIN_FRAGMENT = /* glsl */`
  ${LOOSE_GLSL}
  ${SURFACE_GLSL}
  uniform vec2 uField;
  void main() {
    vec3 toEye = cameraPosition - vSpot; float far = length(toEye); vec3 view = toEye / far;
    vec4 crust = texture2D(uCrust, vSpot.xz / ${PERIOD.toFixed(1)}), broad = texture2D(uCrystals, vSpot.zx * 0.093 + 0.37);
    // Closer than this, and as far to each side as the camera can see, the real polygons take over.
    if (far < ${(NEAR - 0.5).toFixed(1)} && abs(vSpot.x) < (uField.x - vSpot.z) * uField.y + ${(EDGE - 1.6).toFixed(1)} && vSpot.z < uField.x) discard;
    vec2 lean = (crust.rg - 0.5) * 1.5 + (vec2(crust.a, fract(crust.a * 7.0)) - 0.5) * 0.06 + (broad.rg - 0.5) * 0.25;
    vec3 n = normalize(vec3(-lean.x, 1.0, -lean.y));
    float dry = clamp(smoothstep(0.1, 0.9, crust.b) + (broad.b - 0.5) * 0.5, 0.0, 1.0), crack = smoothstep(0.0, 0.35, crust.b + 0.18);
    vec4 c = saltAt(n, dry, mix(0.86, 1.12, dry) * (0.94 + crust.a * 0.12) * (1.0 + (broad.b - 0.52) * 0.26), 0.0, view, far);
    float gone = uBreak > 0.0 ? smoothstep(0.0, 0.12, looseness(vSpot.xz, crust.a)) : 0.0;
    gl_FragColor = vec4(mix(c.rgb, uDeep, gone * 0.8), 1.0);
    #include <colorspace_fragment>
  }
`;
const BRINE_FRAGMENT = /* glsl */`
  ${SURFACE_GLSL}
  void main() {
    vec3 view = normalize(cameraPosition - vSpot);
    vec2 chop = texture2D(uCrystals, vSpot.xz * 0.05 + uSkyTime * 0.004).rg - 0.5;
    vec3 n = normalize(vec3(chop.x * 0.1, 1.0, chop.y * 0.1)), bounce = reflect(-view, n);
    float k = 1.0 - max(dot(view, n), 0.0);
    gl_FragColor = vec4(mix(uDeep * 0.8, skyBase(vec3(bounce.x, abs(bounce.y), bounce.z)), 0.06 + 0.7 * k * k * k * k), 1.0);
    #include <colorspace_fragment>
  }
`;

export function createSalt(renderer, sky, { detail = 1 } = {}) {
  const points = seeds(), list = cells(points);
  const crust = bakeCrust(renderer, detail < 1 ? 1024 : 2048, { points, columns: COLUMNS, rows: ROWS, period: PERIOD });
  const crystals = bakeCrystals(renderer, detail < 1 ? 512 : 1024);
  const color = () => ({ value: new THREE.Color() });
  const uniforms = {
    ...sky.uniforms,
    uPointer: { value: new THREE.Vector4(0, 0, 0, 0) }, uRipples: { value: Array.from({ length: RIPPLES }, () => new THREE.Vector4(0, 0, 9, 0)) },
    uBreak: { value: 0 }, uPad: { value: new THREE.Vector2() }, uField: { value: new THREE.Vector2() },
    uCrystals: { value: crystals.texture }, uCrust: { value: crust.texture },
    uShade: { value: null }, uShadeBox: { value: new THREE.Vector4(1.5, 6.5, 36, 18) }, uShadeOn: { value: 0 },
    uMirror: { value: null }, uMirrorMatrix: { value: new THREE.Matrix4() }, uMirrorOn: { value: 0 },
    uWet: { value: 0.8 }, uHaze: { value: 0.012 }, uDeep: color(),
    uSkyLight: color(), uGroundLight: color(), uKey: color(), uKeyDir: { value: new THREE.Vector3(0, 1, 0) }, uBack: color(), uBackDir: { value: new THREE.Vector3(0, 1, 0) },
  };
  const material = (vertexShader, fragmentShader, defines = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, defines });
  const group = new THREE.Group();
  const add = (geometry, own, order) => { const mesh = new THREE.Mesh(geometry, own); mesh.frustumCulled = false; mesh.renderOrder = order; group.add(mesh); return mesh; };

  // Real polygons only where the camera can see them, and finest right in front of it.
  const LODS = detail < 1 ? [[9, { profile: FINE, split: 1 }], [99, { profile: COARSE, split: 1 }]] : [[8, { profile: FINE, split: 3 }], [13, { profile: FINE, split: 2 }], [99, { profile: COARSE, split: 2 }]];
  const tiles = add(new THREE.BufferGeometry(), material(VERTEX, TILE_FRAGMENT), 0);
  // `eye` is how far back the camera stands and `spread` how much wider the view gets with each unit of distance.
  const fit = (eye, spread) => {
    const front = eye + 1.5;
    uniforms.uField.value.set(front, spread);
    tiles.geometry.dispose();
    tiles.geometry = crustGeometry(list, (x, z) => z < front && z > eye - NEAR - 1.5 && Math.abs(x) < (front - z) * spread + EDGE, (x, z) => LODS.find(([within]) => eye - z < within)[1]);
  };
  const debris = add(crustGeometry(list, (x, z) => Math.hypot(x, z) < PAD + 4, () => ({ profile: COARSE, split: 1 })), material(VERTEX, TILE_FRAGMENT, { DEBRIS: '' }), 0);
  const REACH = 700;
  add(new THREE.PlaneGeometry(REACH * 2, REACH * 2).rotateX(-Math.PI / 2).translate(0, -0.015, 0), material(PLAIN_VERTEX, PLAIN_FRAGMENT), 1);
  // Still, dark brine down in the cracks.
  const brine = add(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2).translate(0, -0.13, 24), material(PLAIN_VERTEX, BRINE_FRAGMENT), 2);
  return { group, fit, uniforms, tiles, debris, brine, crystals, ready: Promise.all([crust.ready, crystals.ready]), dispose() { group.children.forEach(mesh => { mesh.geometry.dispose(); mesh.material.dispose(); }); crust.dispose(); crystals.dispose(); } };
}
