import * as THREE from 'three';
import { SKY_GLSL } from './sky.js';
import { seeded } from './noise.js';

// The white desert: a crust of salt that has dried into polygons with raised rims. Near the camera every
// polygon is its own piece of geometry, so the crust can swell under the pointer, carry ripples and break
// away at lift-off, all in the vertex shader. Further out the same pattern repeats as a texture.
const PERIOD = 24;
const COLUMNS = 20;
const ROWS = 24;
const FRONT = -2; // where the fine patch starts, just behind the name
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
    return { polygon, chance };
  });
}

// Bends straight edges a little. It depends only on position, so neighbours stay in step.
const bend = (x, z) => {
  const k = (Math.PI * 2) / PERIOD;
  return [x + 0.075 * Math.sin(k * 13 * z + 1.3) + 0.045 * Math.sin(k * 23 * x + k * 9 * z), z + 0.075 * Math.sin(k * 11 * x + 0.4) + 0.045 * Math.sin(k * 21 * z - k * 8 * x + 2.0)];
};

// [distance in from the edge, height]: a wall down into the crack, the raised rim, then a shallow dish.
const PROFILE = [[0.028, -0.34], [0.028, 0.018], [0.07, 0.066], [0.15, 0.03], [0.3, 0.004]];
const PROFILE_FAR = [[0.028, -0.2], [0.07, 0.066], [0.26, 0.006]];

function tileGeometry(list, profile, split) {
  const position = [], normal = [], cell = [], index = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  for (const { polygon, chance } of list) {
    const outline = [];
    polygon.forEach((p, i) => {
      const q = polygon[(i + 1) % polygon.length];
      for (let s = 0; s < split; s++) outline.push(bend(p[0] + ((q[0] - p[0]) * s) / split, p[1] + ((q[1] - p[1]) * s) / split));
    });
    const n = outline.length;
    const cx = outline.reduce((sum, p) => sum + p[0], 0) / n, cz = outline.reduce((sum, p) => sum + p[1], 0) / n;
    const reach = outline.reduce((sum, p) => sum + Math.hypot(p[0] - cx, p[1] - cz), 0) / n;
    const base = position.length / 3;
    profile.forEach(([inset, height], ring) => outline.forEach(([x, z]) => {
      const scale = 1 - inset / reach;
      position.push(cx + (x - cx) * scale, height, cz + (z - cz) * scale);
      // Slope of the profile, pointing outwards from the centre.
      const [i0, h0] = profile[Math.max(ring - (ring === 1 ? 0 : 1), 0)], [i1, h1] = profile[Math.min(ring + 1, profile.length - 1)];
      const run = Math.max(i1 - i0, 0.0001), slope = ring === 0 ? 8 : (h1 - h0) / run;
      const length = Math.hypot(x - cx, z - cz) || 1;
      a.set((x - cx) / length, 0, (z - cz) / length).multiplyScalar(slope).add(b.set(0, 1, 0)).normalize();
      normal.push(a.x, a.y, a.z);
      cell.push(cx, cz, chance);
    }));
    const centre = position.length / 3;
    position.push(cx, -0.012, cz);
    normal.push(0, 1, 0);
    cell.push(cx, cz, chance);
    for (let ring = 0; ring < profile.length - 1; ring++) for (let i = 0; i < n; i++) {
      const p = base + ring * n + i, q = base + ring * n + ((i + 1) % n);
      index.push(p, p + n, q, q, p + n, q + n);
    }
    const last = base + (profile.length - 1) * n;
    for (let i = 0; i < n; i++) index.push(last + i, centre, last + ((i + 1) % n));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('aCell', new THREE.Float32BufferAttribute(cell, 3));
  geometry.setIndex(index);
  return geometry;
}

// The same polygons as a tileable normal map: rg slope, b distance to the nearest crack, a a random per cell.
function crustTexture(points, size) {
  const data = new Uint8Array(size * size * 4);
  const height = new Float32Array(size * size), chance = new Float32Array(size * size);
  const cellX = PERIOD / COLUMNS, cellZ = PERIOD / ROWS;
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const [x, z] = bend(((i + 0.5) / size) * PERIOD, ((j + 0.5) / size) * PERIOD);
    const row = Math.floor(z / cellZ), column = Math.floor(x / cellX);
    let f1 = 1e9, f2 = 1e9, x1 = 0, z1 = 0, x2 = 0, z2 = 0, id = 0;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const r = (row + dr + ROWS) % ROWS, c = (column + dc + COLUMNS) % COLUMNS, p = points[r * COLUMNS + c];
      let dx = p[0] - x, dz = p[1] - z;
      dx -= Math.round(dx / PERIOD) * PERIOD; dz -= Math.round(dz / PERIOD) * PERIOD;
      const d = dx * dx + dz * dz;
      if (d < f1) { f2 = f1; x2 = x1; z2 = z1; f1 = d; x1 = dx; z1 = dz; id = p[2]; } else if (d < f2) { f2 = d; x2 = dx; z2 = dz; }
    }
    const edge = (f2 - f1) / (2 * Math.hypot(x2 - x1, z2 - z1));
    height[j * size + i] = edge < 0.06 ? edge / 0.06 : Math.max(0, 1 - (edge - 0.06) / 0.2);
    chance[j * size + i] = id;
  }
  const h = (i, j) => height[((j + size) % size) * size + ((i + size) % size)];
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const at = (j * size + i) * 4;
    data[at] = 127.5 + THREE.MathUtils.clamp((h(i + 1, j) - h(i - 1, j)) * 1.1, -1, 1) * 127;
    data[at + 1] = 127.5 + THREE.MathUtils.clamp((h(i, j + 1) - h(i, j - 1)) * 1.1, -1, 1) * 127;
    data[at + 2] = height[j * size + i] * 255;
    data[at + 3] = chance[j * size + i] * 255;
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

const MOTION_GLSL = /* glsl */`
  attribute vec3 aCell;
  uniform vec4 uPointer;
  uniform vec4 uRipples[${RIPPLES}];
  uniform float uSwell;
  uniform float uBreak;
  uniform vec2 uPad;
  varying float vChance;
  float chance2(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
  mat3 spin(vec3 axis, float angle) {
    float s = sin(angle), c = cos(angle); vec3 t = axis * (1.0 - c);
    return mat3(t.x * axis.x + c, t.x * axis.y + s * axis.z, t.x * axis.z - s * axis.y,
                t.y * axis.x - s * axis.z, t.y * axis.y + c, t.y * axis.z + s * axis.x,
                t.z * axis.x + s * axis.y, t.z * axis.y - s * axis.x, t.z * axis.z + c);
  }
`;

const SURFACE_PARS = /* glsl */`
  varying vec3 vSaltWorld;
  varying vec3 vSaltNormal;
  varying float vRim;
`;

export function createSalt(sky, { detail = 1 } = {}) {
  const points = seeds();
  const list = cells(points);
  const crust = crustTexture(points, 512);
  const uniforms = {
    ...sky.uniforms,
    uPointer: { value: new THREE.Vector4(0, 0, 0, 0) },
    uRipples: { value: Array.from({ length: RIPPLES }, () => new THREE.Vector4(0, 0, 9, 0)) },
    uSwell: { value: 0 }, uBreak: { value: 0 }, uPad: { value: new THREE.Vector2() },
    uCrust: { value: crust },
    uMirror: { value: null }, uMirrorMatrix: { value: new THREE.Matrix4() }, uMirrorOn: { value: 0 },
    uWet: { value: 0.8 }, uHaze: { value: 0.012 }, uSparkle: { value: 0.5 },
    uFoot: { value: null }, uFootBox: { value: new THREE.Vector4(0, 0, 1, 1) }, uFootOn: { value: 0 },
  };

  const surface = (material, { tiles }) => {
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${SURFACE_PARS}\n${tiles ? MOTION_GLSL : ''}`)
        .replace('#include <beginnormal_vertex>', /* glsl */`
          vec3 objectNormal = normal;
          ${tiles ? /* glsl */`
          vec2 saltCell = aCell.xy + instanceMatrix[3].xz;
          float saltChance = fract(aCell.z + chance2(floor(saltCell * 0.5)) * 0.37);
          vChance = saltChance;
          float rise = (saltChance - 0.5) * 0.05;
          vec2 slope = (vec2(chance2(saltCell), chance2(saltCell.yx + 7.0)) - 0.5) * 0.06;
          // The crust swells towards the pointer...
          vec2 away = saltCell - uPointer.xy;
          float swell = exp(-dot(away, away) * 0.2) * uPointer.z;
          rise += swell * 0.34;
          slope -= away * 0.4 * swell * 0.34;
          // ...and carries rings outwards from taps, landings and quick movements.
          for (int i = 0; i < ${RIPPLES}; i++) {
            vec4 ring = uRipples[i];
            if (ring.w <= 0.0) continue;
            vec2 from = saltCell - ring.xy;
            float d = max(length(from), 0.001);
            float x = d - ring.z * 9.0;
            float strength = ring.w * exp(-x * x * 0.22) * exp(-ring.z * 1.15);
            rise += strength * cos(x * 1.5) * 0.42;
            slope += (from / d) * -sin(x * 1.5) * strength * 0.42;
          }
          objectNormal = normalize(objectNormal - vec3(slope.x, 0.0, slope.y) * max(objectNormal.y, 0.0));
          // At lift-off the crust around the pad breaks up and is drawn into the air.
          float padDistance = length(saltCell - uPad);
          float loose = clamp((uBreak * 1.55 - padDistance * 0.075 - fract(saltChance * 5.7) * 0.7) * 1.4, 0.0, 1.0);
          mat3 tumble = mat3(1.0);
          if (loose > 0.0) {
            tumble = spin(normalize(vec3(saltChance - 0.5, 0.4, chance2(saltCell) - 0.5)), loose * loose * (2.0 + saltChance * 7.0));
            objectNormal = tumble * objectNormal;
          }` : ''}
        `)
        .replace('#include <begin_vertex>', /* glsl */`
          vec3 transformed = position;
          ${tiles ? /* glsl */`
          vec2 offset = position.xz - aCell.xy;
          transformed.y += rise + dot(offset, slope);
          if (loose > 0.0) {
            vec3 local = tumble * vec3(offset.x, transformed.y, offset.y) * (1.0 - loose * 0.55);
            transformed = vec3(aCell.x + local.x, local.y + loose * loose * (9.0 + saltChance * 16.0), aCell.y + local.z);
          }` : ''}
        `)
        .replace('#include <project_vertex>', /* glsl */`
          #include <project_vertex>
          vec4 saltWorld = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            saltWorld = instanceMatrix * saltWorld;
          #endif
          vSaltWorld = (modelMatrix * saltWorld).xyz;
          vSaltNormal = objectNormal;
          vRim = ${tiles ? 'smoothstep(0.0, 0.06, position.y)' : '0.0'};
        `);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', /* glsl */`
          #include <common>
          ${SURFACE_PARS}
          ${tiles ? 'varying float vChance;' : ''}
          ${SKY_GLSL}
          uniform sampler2D uCrust;
          uniform sampler2D uMirror;
          uniform mat4 uMirrorMatrix;
          uniform float uMirrorOn;
          uniform float uWet;
          uniform float uHaze;
          uniform float uSparkle;
          uniform sampler2D uFoot;
          uniform vec4 uFootBox;
          uniform float uFootOn;
          vec3 saltNormal;
          float saltShade;
          float saltDry;
          vec4 saltSeen;
          vec4 saltHaze;
        `)
        .replace('#include <normal_fragment_begin>', /* glsl */`
          #include <normal_fragment_begin>
          {
            float far = length(vSaltWorld - cameraPosition);
            vec3 n = normalize(vSaltNormal);
            ${tiles ? /* glsl */`
            // Salt crystals, only where they are big enough on screen to read.
            float close = smoothstep(24.0, 5.0, far);
            vec3 coarse = texture2D(uNoiseMap, vSaltWorld.xz * 0.9).rgb - 0.5;
            vec3 fine = texture2D(uNoiseMap, vSaltWorld.zx * 3.1).rgb - 0.5;
            n = normalize(n + vec3(coarse.b * 0.22 + fine.b * 0.5, 0.0, coarse.g * 0.22 + fine.g * 0.4) * close);
            saltDry = clamp(vRim + coarse.b * 0.5 * close, 0.0, 1.0);
            saltShade = mix(0.82, 1.12, saltDry) * (1.0 + (fine.b * 0.5 + coarse.b * 0.25) * close) * (0.93 + vChance * 0.14);
            ` : /* glsl */`
            vec4 crust = texture2D(uCrust, vSaltWorld.xz / ${PERIOD.toFixed(1)});
            vec2 lean = (crust.rg - 0.5) * 2.0;
            n = normalize(vec3(-lean.x * 0.8 + (crust.a - 0.5) * 0.05, 1.0, -lean.y * 0.8 + (fract(crust.a * 7.0) - 0.5) * 0.05));
            saltDry = smoothstep(0.1, 0.9, crust.b);
            saltShade = mix(0.82, 1.12, saltDry) * (0.93 + crust.a * 0.14);
            `}
            saltNormal = n;
            normal = normalize((viewMatrix * vec4(n, 0.0)).xyz);
          }
        `)
        .replace('#include <color_fragment>', /* glsl */`
          #include <color_fragment>
        `)
        .replace('#include <opaque_fragment>', /* glsl */`
          {
            vec3 view = normalize(cameraPosition - vSaltWorld);
            float far = length(vSaltWorld - cameraPosition);
            outgoingLight *= saltShade;
            if (uFootOn > 0.0) {
              vec2 foot = (vSaltWorld.xz - uFootBox.xy) / uFootBox.zw + 0.5;
              if (all(greaterThan(foot, vec2(0.0))) && all(lessThan(foot, vec2(1.0)))) outgoingLight *= 1.0 - texture2D(uFoot, foot).a * uFootOn;
            }
            // Brine lies in a thin film over the crust, so at a low angle it mirrors the sky.
            float facing = max(dot(normalize(saltNormal + vec3(0.0, 1.4, 0.0)), view), 0.0);
            float mirror = (0.03 + 0.97 * pow(1.0 - facing, 5.0)) * uWet * mix(1.0, 0.45, saltDry);
            vec3 bounce = reflect(-view, normalize(saltNormal + vec3(0.0, 2.2, 0.0)));
            bounce.y = abs(bounce.y);
            vec3 seen = skyBase(bounce);
            if (uMoonLight > 0.0) {
              vec3 spread = normalize(bounce - uMoon.xyz * dot(bounce, uMoon.xyz) + vec3(0.0001));
              float off = acos(clamp(dot(bounce, uMoon.xyz), -1.0, 1.0)) / uMoon.w;
              seen += uMoonTint * uMoonLight * 0.62 * smoothstep(1.5, 0.45, off);
            }
            if (uMirrorOn > 0.0) {
              vec4 m = uMirrorMatrix * vec4(vSaltWorld.x, 0.0, vSaltWorld.z, 1.0);
              vec4 image = texture2D(uMirror, m.xy / m.w + saltNormal.xz * vec2(0.03, 0.05));
              seen = mix(seen, image.rgb, image.a * uMirrorOn);
            }
            saltSeen = vec4(seen, clamp(mirror, 0.0, 1.0));
            // Far away the crust dissolves into the horizon.
            saltHaze = vec4(skyBase(vec3(-view.x, 0.0, -view.z)), 1.0 - exp(-far * uHaze));
          }
          #include <opaque_fragment>
        `)
        // The sky skips tone mapping, so its reflection and the haze are laid on afterwards.
        .replace('#include <tonemapping_fragment>', /* glsl */`
          #include <tonemapping_fragment>
          gl_FragColor.rgb = mix(mix(gl_FragColor.rgb, saltSeen.rgb, saltSeen.a), saltHaze.rgb, saltHaze.a);
        `);
    };
    material.customProgramCacheKey = () => (tiles ? 'salt-tiles' : 'salt-plain');
    return material;
  };

  const salt = new THREE.Color(0xe9ecf3);
  const tileMaterial = surface(new THREE.MeshStandardMaterial({ color: salt, roughness: 0.62, metalness: 0 }), { tiles: true });
  const plainMaterial = surface(new THREE.MeshStandardMaterial({ color: salt, roughness: 0.7, metalness: 0 }), { tiles: false });

  const group = new THREE.Group();
  const near = tileGeometry(list, PROFILE, 2), back = tileGeometry(list, PROFILE_FAR, 1);
  const patches = (geometry, spots) => {
    const mesh = new THREE.InstancedMesh(geometry, tileMaterial, spots.length);
    const matrix = new THREE.Matrix4();
    spots.forEach(([x, z], i) => mesh.setMatrixAt(i, matrix.makeTranslation(x, 0, z)));
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  };
  // Three patches across and two deep: fine ones in front, coarser ones behind the name.
  const across = detail < 1 ? [-PERIOD, 0] : [-1.5 * PERIOD, -0.5 * PERIOD, 0.5 * PERIOD];
  const left = across[0], right = across[across.length - 1] + PERIOD;
  patches(near, across.map(x => [x, FRONT]));
  patches(back, across.map(x => [x, FRONT - PERIOD]));
  // The last strip runs under the camera, for the climb.
  patches(back, across.map(x => [x, FRONT + PERIOD]));

  const REACH = 700;
  const shape = new THREE.Shape([[-REACH, -REACH], [REACH, -REACH], [REACH, REACH], [-REACH, REACH]].map(([x, z]) => new THREE.Vector2(x, z)));
  const front = FRONT + 2 * PERIOD, rear = FRONT - PERIOD;
  shape.holes.push(new THREE.Path([[left, rear], [left, front], [right, front], [right, rear]].map(([x, z]) => new THREE.Vector2(x, z))));
  const plain = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(Math.PI / 2).scale(1, -1, 1), plainMaterial);
  plain.geometry.computeVertexNormals();
  plainMaterial.side = THREE.DoubleSide;
  plain.receiveShadow = false;
  group.add(plain);

  // Still, dark brine down in the cracks.
  const brine = new THREE.Mesh(new THREE.PlaneGeometry(right - left, front - rear).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: Object.assign({ uDeep: { value: new THREE.Color() } }, uniforms),
    vertexShader: 'varying vec3 vWater; void main() { vWater = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vWater, 1.0); }',
    fragmentShader: /* glsl */`
      varying vec3 vWater;
      uniform vec3 uDeep;
      ${SKY_GLSL}
      void main() {
        vec3 view = normalize(vWater - cameraPosition);
        vec2 chop = texture2D(uNoiseMap, vWater.xz * 0.11 + uSkyTime * 0.006).rg + texture2D(uNoiseMap, vWater.zx * 0.27 - uSkyTime * 0.009).gb - 1.0;
        vec3 n = normalize(vec3(chop.x * 0.16, 1.0, chop.y * 0.16));
        vec3 bounce = reflect(view, n);
        bounce.y = abs(bounce.y);
        vec3 c = mix(uDeep, skyBase(bounce), 0.08 + 0.92 * pow(1.0 - max(dot(-view, n), 0.0), 4.0));
        gl_FragColor = vec4(c + uMoonTint * uMoonLight * pow(max(dot(bounce, uMoon.xyz), 0.0), 60.0) * 0.8, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  brine.position.set((left + right) / 2, -0.12, (front + rear) / 2);
  group.add(brine);

  return { group, uniforms, tileMaterial, plainMaterial, brine, dispose() { near.dispose(); back.dispose(); crust.dispose(); } };
}
