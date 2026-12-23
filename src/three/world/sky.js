import * as THREE from 'three';
import { EARTH_GLSL } from './earth.js';
import { seeded } from './noise.js';

// The sky as one function of direction. The dome draws it and the salt reflects it, so the two always
// agree. Colours are authored as they should appear on screen and skip tone mapping.
export const SKY_GLSL = /* glsl */`
  uniform vec3 uHorizon;
  uniform vec3 uBand;
  uniform vec3 uUpper;
  uniform vec3 uZenith;
  uniform vec3 uStops;
  uniform vec3 uGlowDir;
  uniform vec3 uGlow;
  uniform float uGlowSize;
  uniform float uSun;
  uniform sampler2D uMoonMap;
  uniform vec4 uMoon;
  uniform vec3 uMoonTint;
  uniform float uMoonLight;
  uniform sampler2D uNoiseMap;
  uniform float uCirrus;
  uniform float uSkyTime;

  vec3 skyBase(vec3 d) {
    float e = max(d.y, 0.0);
    vec3 c = mix(uHorizon, uBand, smoothstep(0.0, uStops.x, e));
    c = mix(c, uUpper, smoothstep(uStops.x * 0.55, uStops.y, e));
    c = mix(c, uZenith, smoothstep(uStops.y * 0.5, uStops.z, e));
    float toward = max(dot(d, uGlowDir), 0.0);
    c += uGlow * (pow(toward, 420.0 / uGlowSize) * 0.55 + pow(toward, 60.0 / uGlowSize) * 0.3 + pow(toward, 9.0 / uGlowSize) * 0.15);
    // The Sun itself: a small white disc in a warm bloom.
    if (uSun > 0.0) c += uSun * (vec3(1.0, 0.86, 0.66) * pow(toward, 900.0) * 0.55 + vec3(1.0, 0.97, 0.9) * smoothstep(0.99972, 0.99982, toward));
    return c;
  }

  // Thin, high cloud drawn out into streaks.
  vec3 skyClouds(vec3 d, vec3 c) {
    vec2 p = d.xz / (d.y + 0.12);
    float n = texture2D(uNoiseMap, p * vec2(0.018, 0.075) + vec2(uSkyTime * 0.0006, 0.31)).r * 0.65
            + texture2D(uNoiseMap, p * vec2(0.06, 0.21) + vec2(uSkyTime * 0.0011, 0.07)).g * 0.35;
    float veil = smoothstep(0.5, 0.78, n) * smoothstep(0.015, 0.09, d.y) * smoothstep(0.75, 0.2, d.y);
    return mix(c, mix(uBand, vec3(1.0), 0.35), veil * uCirrus);
  }

  // The Moon adds its light to the sky in front of it, so its seas take on the colour of the dusk.
  vec3 skyMoon(vec3 d, vec3 c) {
    vec3 side = normalize(cross(uMoon.xyz, vec3(0.0, 1.0, 0.0)));
    vec3 up = cross(side, uMoon.xyz);
    vec2 p = vec2(dot(d, side), dot(d, up)) / max(uMoon.w, 0.0001);
    float r = length(p);
    float edge = max(fwidth(r), 0.002);
    float disc = smoothstep(1.0 + edge, 1.0 - edge, r) * step(0.0, dot(d, uMoon.xyz));
    float haze = smoothstep(-0.01, 0.12, d.y);
    float face = texture2D(uMoonMap, p * 0.4965 + 0.5).r;
    return c + disc * uMoonTint * uMoonLight * (0.12 + face * face * 0.95) * mix(0.35, 1.0, haze);
  }
`;

const DOME_VERTEX = /* glsl */`
  varying vec3 vDirection;
  void main() {
    vDirection = position;
    vec4 clip = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0);
    gl_Position = clip.xyww;
  }
`;
const DOME_FRAGMENT = /* glsl */`
  varying vec3 vDirection;
  ${SKY_GLSL}
  ${EARTH_GLSL}
  float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    vec3 d = normalize(vDirection);
    vec3 c = skyBase(d);
    if (uCirrus > 0.0) c = skyClouds(d, c);
    if (uMoonLight > 0.0) c = skyMoon(d, c);
    if (uAir > 0.0) c = withEarth(d, c);
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
    gl_FragColor.rgb += (grain(gl_FragCoord.xy) - 0.5) / 160.0;
  }
`;

const STAR_VERTEX = /* glsl */`
  attribute float size;
  attribute float phase;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uStars;
  varying vec3 vColor;
  varying float vLight;
  void main() {
    vColor = color;
    // Faint stars come out last, like they do at nightfall.
    float seen = smoothstep(1.0 - size * 0.32, 1.25 - size * 0.32, uStars + 0.25);
    vLight = seen * (0.5 + 0.5 * size) * 1.35 * (0.82 + 0.18 * sin(uTime * (0.6 + phase * 1.7) + phase * 40.0));
    vec4 clip = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0);
    gl_Position = clip.xyww;
    gl_PointSize = (1.9 + size * 3.2) * uPixelRatio;
  }
`;
const STAR_FRAGMENT = /* glsl */`
  varying vec3 vColor;
  varying float vLight;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    gl_FragColor = vec4(vColor, smoothstep(1.0, 0.15, d) * vLight);
  }
`;

export function createSky({ moonMap, noiseMap, starCount = 2200 }) {
  const uniforms = {
    uHorizon: { value: new THREE.Color() }, uBand: { value: new THREE.Color() }, uUpper: { value: new THREE.Color() }, uZenith: { value: new THREE.Color() },
    uStops: { value: new THREE.Vector3(0.12, 0.26, 0.5) },
    uGlowDir: { value: new THREE.Vector3(0, 0.1, -1).normalize() }, uGlow: { value: new THREE.Color(0) }, uGlowSize: { value: 1 }, uSun: { value: 0 },
    uMoonMap: { value: moonMap }, uMoon: { value: new THREE.Vector4(0, 0.2, -1, 0.1) }, uMoonTint: { value: new THREE.Color(0xffffff) }, uMoonLight: { value: 1 },
    uNoiseMap: { value: noiseMap }, uCirrus: { value: 0.3 }, uSkyTime: { value: 0 },
  };
  const group = new THREE.Group();
  const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 5), new THREE.ShaderMaterial({
    uniforms, vertexShader: DOME_VERTEX, fragmentShader: DOME_FRAGMENT, side: THREE.BackSide, depthWrite: false, depthTest: false,
  }));
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  group.add(dome);

  const random = seeded(5);
  const positions = new Float32Array(starCount * 3), colors = new Float32Array(starCount * 3), sizes = new Float32Array(starCount), phases = new Float32Array(starCount);
  const tints = [0xffffff, 0xffffff, 0xdfe8ff, 0xffeedd, 0xc9d8ff].map(hex => new THREE.Color(hex));
  for (let i = 0; i < starCount; i++) {
    const y = random() * 2 - 1, turn = random() * Math.PI * 2, flat = Math.sqrt(1 - y * y);
    positions.set([Math.cos(turn) * flat, y, Math.sin(turn) * flat], i * 3);
    sizes[i] = Math.pow(random(), 4);
    phases[i] = random();
    const tint = tints[(random() * tints.length) | 0], level = 0.5 + sizes[i] * 0.5;
    colors.set([tint.r * level, tint.g * level, tint.b * level], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('phase', new THREE.BufferAttribute(phases, 1));
  const starUniforms = { uTime: uniforms.uSkyTime, uPixelRatio: { value: 1 }, uStars: { value: 0 } };
  const stars = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms: starUniforms, vertexShader: STAR_VERTEX, fragmentShader: STAR_FRAGMENT, vertexColors: true, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
  }));
  stars.renderOrder = -9;
  stars.frustumCulled = false;
  group.add(stars);

  return { group, dome, stars, uniforms, starUniforms };
}
