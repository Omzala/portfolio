import * as THREE from 'three';
import { seeded } from './noise.js';

// The Earth from orbit, drawn by the sky shader itself: each pixel's ray is tested against a sphere, so the
// limb is perfectly smooth and the air glows by how low the ray dips. Only the region around India is
// mapped. Coastlines: Natural Earth. City lights: GeoNames (CC BY 4.0), one point of light per town.
export const REGION = { west: 42, south: -6, width: 70, height: 56 };
export const EARTH_RADIUS = 100;
const RAD = Math.PI / 180;

export const EARTH_GLSL = /* glsl */`
  uniform vec4 uPlanet;
  uniform mat3 uPlanetTurn;
  uniform sampler2D uCoast;
  uniform sampler2D uGlobe;
  uniform float uDay;
  uniform float uAir;
  uniform vec3 uAirNear;
  uniform vec3 uAirFar;
  uniform vec3 uTwilight;
  uniform vec3 uSunSide;
  uniform vec3 uSea;
  uniform vec3 uLand;
  uniform vec3 uCloud;
  vec3 withEarth(vec3 d, vec3 c) {
    float range = length(uPlanet.xyz);
    float along = dot(d, uPlanet.xyz);
    float limb = asin(min(uPlanet.w / range, 1.0));
    // How far this pixel is above (+) or below (-) the edge of the Earth, as an angle.
    float over = acos(clamp(along / range, -1.0, 1.0)) - limb;
    float size = limb / 1.35;
    float dusk = pow(clamp(dot(normalize(vec3(d.x, 0.0, d.z)), uSunSide) * 0.5 + 0.5, 0.0, 1.0), 16.0);
    vec3 near = mix(uAirNear, uTwilight, dusk), far = mix(uAirFar, uTwilight * 0.8, dusk * 0.75);
    float above = max(over, 0.0) / size;
    vec3 air = c + (near * exp(-above / 0.007) * mix(0.8, 0.3, uDay) + far * (exp(-above / 0.032) * 0.62 + exp(-above / 0.14) * 0.09)) * uAir;
    if (over >= 0.0) return air;
    float miss = sqrt(max(range * range - along * along, 0.0));
    float t = along - sqrt(max(uPlanet.w * uPlanet.w - miss * miss, 0.0));
    vec3 n = normalize(d * t - uPlanet.xyz);
    vec3 e = uPlanetTurn * n;
    vec2 geo = vec2(atan(e.x, e.z), asin(clamp(e.y, -1.0, 1.0)));
    vec2 uv = (geo - vec2(${(REGION.west * RAD).toFixed(5)}, ${(REGION.south * RAD).toFixed(5)})) / vec2(${(REGION.width * RAD).toFixed(5)}, ${(REGION.height * RAD).toFixed(5)});
    float mapped = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
    // Coastlines are sharp around India and simpler everywhere else.
    float land = mix(smoothstep(0.4, 0.6, textureLod(uGlobe, vec2(geo.x / 6.2831853 + 0.5, geo.y / 3.1415927 + 0.5), 0.0).r), smoothstep(0.44, 0.56, textureLod(uCoast, uv, 0.0).r), mapped);
    // Detail and cloud patterns coarsen with distance, so the globe never shimmers.
    float level = clamp(log2(range / 108.0) * 1.5, 0.0, 5.0), broad = exp2(-level * 0.62);
    vec4 grain = textureLod(uNoiseMap, geo * 2.6, level);
    vec4 fine = textureLod(uNoiseMap, geo * 9.0, level + 1.0);
    vec3 night = mix(uSea, uLand * (0.62 + grain.g * 0.5 + fine.r * 0.35), land);
    // Moonlight laid across the sea.
    night += uAirFar * pow(max(dot(reflect(d, n), uMoon.xyz), 0.0), 14.0) * (1.0 - land) * 0.4 * (1.0 - uDay);
    vec2 q = geo * vec2(2.3, 3.1) * broad + vec2(uSkyTime * 0.0009, 0.0);
    float swirl = textureLod(uNoiseMap, q * 0.7, 0.0).r;
    float cover = textureLod(uNoiseMap, q * 1.7 + swirl * 0.35, level * 0.4).g * 0.62 + textureLod(uNoiseMap, q * 5.3 + swirl * 0.5, level * 0.7).a * 0.38;
    cover = smoothstep(0.52, 0.74, cover);
    vec3 ground = mix(night, uCloud, cover * 0.42);
    // From far away the Sun lights one side of it.
    float sun = smoothstep(-0.12, 0.75, dot(n, normalize(vec3(0.75, 0.45, 0.5))));
    vec3 day = mix(mix(vec3(0.075, 0.14, 0.44), vec3(0.62, 0.36, 0.30) * (0.75 + grain.g * 0.6), land), vec3(0.95, 0.93, 0.96), cover * 0.85);
    ground = mix(ground, day * sun + ground * 0.35, uDay);
    float depth = -over / size;
    ground += far * exp(-depth / 0.055) * 0.34 * uAir;
    return mix(ground, air, exp(-depth / 0.0075) * uAir);
  }
`;

const LIGHT_VERTEX = /* glsl */`
  attribute float strength;
  attribute float phase;
  uniform vec4 uPlanet;
  uniform mat3 uPlanetTurn;
  uniform float uSkyTime;
  uniform float uPixelRatio;
  uniform float uLights;
  varying float vLight;
  varying float vWarm;
  void main() {
    vec3 n = position * uPlanetTurn;
    vec3 p = uPlanet.xyz + n * uPlanet.w;
    float range = length(p);
    float facing = dot(n, -p / range);
    // Fade towards the limb, where there is more and more air in the way.
    vLight = uLights * smoothstep(0.02, 0.2, facing) * (0.75 + strength * 1.1) * (0.9 + 0.1 * sin(uSkyTime * (1.0 + phase * 2.0) + phase * 30.0));
    vWarm = phase;
    gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(p, 1.0);
    gl_PointSize = (2.1 + strength * strength * 19.0) * uPixelRatio * clamp(20.0 / range, 0.55, 2.2);
  }
`;
const LIGHT_FRAGMENT = /* glsl */`
  varying float vLight;
  varying float vWarm;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float glow = pow(max(1.0 - d, 0.0), 2.4);
    vec3 tint = mix(vec3(1.0, 0.34, 0.09), vec3(1.0, 0.56, 0.24), vWarm);
    gl_FragColor = vec4(mix(tint, vec3(1.0, 0.86, 0.62), glow * glow), glow * vLight);
    #include <colorspace_fragment>
  }
`;

const direction = (lon, lat) => [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)];

export function createEarth(sky, { coast, globe, cities, dense = true }) {
  Object.assign(sky.uniforms, {
    uPlanet: { value: new THREE.Vector4(0, -500, 0, EARTH_RADIUS) }, uPlanetTurn: { value: new THREE.Matrix3() }, uCoast: { value: coast }, uGlobe: { value: globe }, uDay: { value: 0 }, uAir: { value: 0 },
    uAirNear: { value: new THREE.Color(0xb9cbff) }, uAirFar: { value: new THREE.Color(0x3f5cc4) }, uTwilight: { value: new THREE.Color(0xf2a78f) }, uSunSide: { value: new THREE.Vector3(0.86, 0, -0.5).normalize() },
    uSea: { value: new THREE.Color(0x0b1238) }, uLand: { value: new THREE.Color(0x1f2a5e) }, uCloud: { value: new THREE.Color(0x5d6cae) },
  });

  // Real towns first, then their outskirts, then the lit roads that join the bigger ones.
  const view = new DataView(cities), towns = [];
  for (let i = 0; i < view.byteLength / 5; i++) towns.push([REGION.west + (view.getUint16(i * 5, true) / 65535) * REGION.width, REGION.south + (view.getUint16(i * 5 + 2, true) / 65535) * REGION.height, view.getUint8(i * 5 + 4) / 255]);
  const random = seeded(77), points = [];
  const add = (lon, lat, strength) => points.push([lon, lat, strength]);
  towns.forEach(([lon, lat, size]) => {
    add(lon, lat, size);
    const spread = Math.round((dense ? 26 : 9) * size * size * size + (dense ? 1.6 : 0.5) * random());
    for (let i = 0; i < spread; i++) { const a = random() * Math.PI * 2, r = -Math.log(1 - random() * 0.96) * (0.05 + size * 0.17); add(lon + (Math.cos(a) * r) / Math.cos(lat * RAD), lat + Math.sin(a) * r, 0.03 + random() * 0.14 * size); }
  });
  const hubs = towns.filter(town => town[2] > 0.42).slice(0, dense ? 900 : 420);
  hubs.forEach(([lon, lat], i) => {
    const near = [];
    for (let j = 0; j < i; j++) { const d = Math.hypot((hubs[j][0] - lon) * Math.cos(lat * RAD), hubs[j][1] - lat); if (d < 3.2) near.push([d, hubs[j]]); }
    near.sort((a, b) => a[0] - b[0]).slice(0, 2).forEach(([d, to]) => {
      const steps = Math.round(d / 0.11), sway = (random() - 0.5) * 0.16 * d;
      for (let s = 1; s < steps; s++) { const t = s / steps, bow = Math.sin(t * Math.PI) * sway; add(lon + (to[0] - lon) * t + bow, lat + (to[1] - lat) * t - bow, 0.015 + random() * 0.05); }
    });
  });
  const positions = new Float32Array(points.length * 3), strengths = new Float32Array(points.length), phases = new Float32Array(points.length);
  points.forEach(([lon, lat, strength], i) => { positions.set(direction(lon * RAD, lat * RAD), i * 3); strengths[i] = strength; phases[i] = random(); });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('strength', new THREE.BufferAttribute(strengths, 1));
  geometry.setAttribute('phase', new THREE.BufferAttribute(phases, 1));
  const uniforms = { uPlanet: sky.uniforms.uPlanet, uPlanetTurn: sky.uniforms.uPlanetTurn, uSkyTime: sky.uniforms.uSkyTime, uPixelRatio: sky.starUniforms.uPixelRatio, uLights: { value: 1 } };
  const lights = new THREE.Points(geometry, new THREE.ShaderMaterial({ uniforms, vertexShader: LIGHT_VERTEX, fragmentShader: LIGHT_FRAGMENT, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
  lights.frustumCulled = false;
  lights.renderOrder = -8;

  // Puts a place (degrees) at the point of the globe nearest the camera. `facing` is the world direction from
  // the globe to the camera, and `ahead` the world direction that `heading` (clockwise from north) points in.
  const up = new THREE.Vector3(), north = new THREE.Vector3(), east = new THREE.Vector3(), course = new THREE.Vector3(), side = new THREE.Vector3(), across = new THREE.Vector3();
  const place = (lon, lat, heading, facing, ahead) => {
    lon *= RAD; lat *= RAD; heading *= RAD;
    up.fromArray(direction(lon, lat));
    north.set(-Math.sin(lat) * Math.sin(lon), Math.cos(lat), -Math.sin(lat) * Math.cos(lon));
    east.set(Math.cos(lon), 0, -Math.sin(lon));
    course.copy(north).multiplyScalar(Math.cos(heading)).addScaledVector(east, Math.sin(heading));
    side.copy(east).multiplyScalar(Math.cos(heading)).addScaledVector(north, -Math.sin(heading));
    ahead.addScaledVector(facing, -ahead.dot(facing)).normalize();
    across.crossVectors(ahead, facing);
    const row = axis => [side[axis] * across.x + up[axis] * facing.x + course[axis] * ahead.x, side[axis] * across.y + up[axis] * facing.y + course[axis] * ahead.y, side[axis] * across.z + up[axis] * facing.z + course[axis] * ahead.z];
    sky.uniforms.uPlanetTurn.value.set(...row('x'), ...row('y'), ...row('z'));
  };
  return { lights, uniforms, place, count: points.length };
}
