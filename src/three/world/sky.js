import * as THREE from 'three';
import { seeded } from './noise.js';

// The sky over the desert as one function of direction. The dome draws it and the salt reflects it, so the two
// always agree. Colours are authored as they should appear on screen and skip tone mapping.
export const SKY_GLSL = /* glsl */`
  uniform vec3 uHorizon, uBand, uUpper, uZenith, uStops, uGlowDir, uGlow, uMoonTint;
  uniform float uGlowSize, uSun, uMoonLight, uCirrus, uSkyTime;
  uniform vec4 uMoon;

  vec3 skyBase(vec3 d) {
    float e = max(d.y, 0.0);
    vec3 c = mix(uHorizon, uBand, smoothstep(0.0, uStops.x, e));
    c = mix(c, uUpper, smoothstep(uStops.x * 0.55, uStops.y, e));
    c = mix(c, uZenith, smoothstep(uStops.y * 0.5, uStops.z, e));
    float toward = max(dot(d, uGlowDir), 0.0);
    return c + uGlow * (pow(toward, 420.0 / uGlowSize) * 0.55 + pow(toward, 60.0 / uGlowSize) * 0.3 + pow(toward, 9.0 / uGlowSize) * 0.15);
  }
  // The warm bloom right around the Sun, which the haze over the far ground shares.
  vec3 bloom(vec3 d) { return uSun * vec3(1.0, 0.86, 0.66) * pow(max(dot(d, uGlowDir), 0.0), 900.0) * 0.55; }
`;

const DOME_VERTEX = /* glsl */`
  varying vec3 vRay;
  void main() {
    vRay = position;
    vec4 clip = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
    gl_Position = clip.xyww;
  }
`;
const DOME_FRAGMENT = /* glsl */`
  varying vec3 vRay;
  uniform sampler2D uMoonMap, uCloudDetail;
  ${SKY_GLSL}
  void main() {
    vec3 d = normalize(vRay), c = skyBase(d);
    // The Sun: a small white disc in a warm bloom.
    if (uSun > 0.0) c += bloom(d) + uSun * vec3(1.0, 0.97, 0.9) * smoothstep(0.99972, 0.99982, dot(d, uGlowDir));
    if (uCirrus > 0.0 && d.y > 0.0) {
      // Thin, high cloud combed out into strands.
      vec2 p = d.xz / (d.y + 0.12);
      float body = texture2D(uCloudDetail, p * vec2(0.012, 0.048) + vec2(uSkyTime * 0.0005, 0.31)).b, strand = texture2D(uCloudDetail, p * vec2(0.032, 0.21) + vec2(uSkyTime * 0.0009, 0.07)).g;
      float veil = smoothstep(0.46, 0.80, body * 0.72 + strand * 0.34) * smoothstep(0.015, 0.09, d.y) * (1.0 - smoothstep(0.2, 0.75, d.y));
      c = mix(c, mix(uBand, vec3(1.0), 0.42), veil * uCirrus);
    }
    if (uMoonLight > 0.0) {
      // The Moon adds its light to the sky in front of it, so its seas take on the colour of the dusk.
      vec3 side = normalize(cross(uMoon.xyz, vec3(0.0, 1.0, 0.0))), up = cross(side, uMoon.xyz);
      vec2 p = vec2(dot(d, side), dot(d, up)) / max(uMoon.w, 0.0001);
      float r = length(p), edge = max(fwidth(r), 0.0015); vec2 mx = dFdx(p) * 0.4965, my = dFdy(p) * 0.4965;
      if (r < 1.0 + edge && dot(d, uMoon.xyz) > 0.0) {
        float face = textureGrad(uMoonMap, p * 0.4965 + 0.5, mx, my).r;
        c += (1.0 - smoothstep(1.0 - edge, 1.0 + edge, r)) * uMoonTint * uMoonLight * (0.02 + face * face * 1.12) * mix(0.35, 1.0, smoothstep(-0.01, 0.12, d.y));
      }
    }
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
    // A touch of grain keeps the long gradients from showing as bands.
    gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 160.0;
  }
`;

const STAR_VERTEX = /* glsl */`
  attribute float size;
  attribute float phase;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uStars;
  uniform vec4 uHide;
  varying vec3 vColor;
  varying float vLight;
  void main() {
    // Not in front of the Earth.
    if (dot(position, uHide.xyz) > uHide.w) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    vColor = color;
    // Faint stars come out last, like they do at nightfall.
    float seen = smoothstep(1.0 - size * 0.32, 1.25 - size * 0.32, uStars + 0.25);
    vLight = seen * (0.42 + 0.58 * size) * 1.5 * (0.84 + 0.16 * sin(uTime * (0.6 + phase * 1.7) + phase * 40.0));
    vec4 clip = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
    gl_Position = clip.xyww;
    gl_PointSize = max((1.15 + size * 2.5) * uPixelRatio, 1.6);
  }
`;
const STAR_FRAGMENT = /* glsl */`
  varying vec3 vColor;
  varying float vLight;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    gl_FragColor = vec4(vColor, (1.0 - smoothstep(0.25, 1.0, d)) * vLight);
  }
`;

export function createSky({ moonMap, cloudDetail, starCount = 2200 }) {
  const uniforms = {
    uHorizon: { value: new THREE.Color() }, uBand: { value: new THREE.Color() }, uUpper: { value: new THREE.Color() }, uZenith: { value: new THREE.Color() },
    uStops: { value: new THREE.Vector3(0.12, 0.26, 0.5) },
    uGlowDir: { value: new THREE.Vector3(0, 0.1, -1).normalize() }, uGlow: { value: new THREE.Color(0) }, uGlowSize: { value: 1 }, uSun: { value: 0 },
    uMoon: { value: new THREE.Vector4(0, 0.2, -1, 0.1) }, uMoonTint: { value: new THREE.Color(0xffffff) }, uMoonLight: { value: 1 },
    uCirrus: { value: 0.3 }, uSkyTime: { value: 0 },
  };
  // Drawn after everything solid and only where nothing solid is, so the half of the sky behind the ground costs nothing.
  const dome = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uMoonMap: { value: moonMap }, uCloudDetail: { value: cloudDetail } }, vertexShader: DOME_VERTEX, fragmentShader: DOME_FRAGMENT, side: THREE.BackSide, depthWrite: false,
  }));
  dome.renderOrder = 10;
  dome.frustumCulled = false;

  const random = seeded(5);
  const positions = new Float32Array(starCount * 3), colors = new Float32Array(starCount * 3), sizes = new Float32Array(starCount), phases = new Float32Array(starCount);
  const tints = [0xffffff, 0xffffff, 0xdfe8ff, 0xffeedd, 0xc9d8ff].map(hex => new THREE.Color(hex));
  for (let i = 0; i < starCount; i++) {
    const y = random() * 2 - 1, turn = random() * Math.PI * 2, flat = Math.sqrt(1 - y * y);
    positions.set([Math.cos(turn) * flat, y, Math.sin(turn) * flat], i * 3);
    sizes[i] = Math.pow(random(), 5);
    phases[i] = random();
    const tint = tints[(random() * tints.length) | 0], level = 0.55 + sizes[i] * 0.45;
    colors.set([tint.r * level, tint.g * level, tint.b * level], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('phase', new THREE.BufferAttribute(phases, 1));
  const starUniforms = { uTime: uniforms.uSkyTime, uPixelRatio: { value: 1 }, uStars: { value: 0 }, uHide: { value: new THREE.Vector4(0, 0, 0, 2) } };
  const stars = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms: starUniforms, vertexShader: STAR_VERTEX, fragmentShader: STAR_FRAGMENT, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  stars.renderOrder = 11;
  stars.frustumCulled = false;
  return { dome, stars, uniforms, starUniforms };
}
