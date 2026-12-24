import * as THREE from 'three';
import { seeded } from './noise.js';

// A bank of clouds to climb through: camera-facing cards, each cut from the same billowing texture. The light
// side is worked out from the difference between two readings, which gives the puffs their round edges.
const VERTEX = /* glsl */`
  attribute vec4 aSpot;
  attribute vec2 aShape;
  varying vec2 vUv;
  varying float vSeed;
  varying float vNear;
  void main() {
    vUv = uv;
    vSeed = aShape.y;
    vec4 centre = viewMatrix * vec4(aSpot.xyz, 1.0);
    vNear = smoothstep(2.0, 10.0, -centre.z);
    // A card this close would only be a grey film over the whole screen, so it is not drawn at all.
    if (vNear <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    centre.xy += position.xy * vec2(aSpot.w, aSpot.w * aShape.x);
    gl_Position = projectionMatrix * centre;
  }
`;
const FRAGMENT = /* glsl */`
  varying vec2 vUv;
  varying float vSeed;
  varying float vNear;
  uniform sampler2D uCloudDetail;
  uniform float uTime;
  uniform vec3 uLit;
  uniform vec3 uShade;
  void main() {
    vec2 p = vUv * 2.0 - 1.0, at = vUv * vec2(0.42, 0.24) + vec2(vSeed * 3.7, vSeed * 1.3 + uTime * 0.0008);
    // One reading for the shape and one three times finer for the puffs, each again a little towards the light.
    vec4 here = texture2D(uCloudDetail, at), fine = texture2D(uCloudDetail, at * 3.1 + 0.2);
    float lift = texture2D(uCloudDetail, at + vec2(0.010, 0.020)).r, finer = texture2D(uCloudDetail, at * 3.1 + vec2(0.215, 0.23)).r;
    float body = 1.0 - length(p * vec2(1.0, 1.2 - 0.25 * p.y));
    float alpha = smoothstep(0.16, 0.40, body + (here.b - 0.5) * 0.9 + (here.r - 0.55) * 0.8 + (fine.r - 0.55) * 0.42);
    float light = clamp(0.58 + p.y * 0.36 + (here.r - lift) * 2.2 + (fine.r - finer) * 1.5 + (fine.r - 0.5) * 0.25, 0.0, 1.0);
    gl_FragColor = vec4(mix(uShade, uLit, light), alpha * vNear);
    #include <colorspace_fragment>
  }
`;

export function createClouds(cloudDetail, count = 22) {
  const random = seeded(91);
  const geometry = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2, 2));
  const spots = new Float32Array(count * 4), shapes = new Float32Array(count * 2);
  const list = Array.from({ length: count }, () => [(random() - 0.5) * 78, 27 + random() * 19, 20 - random() * 74, 9 + random() * 11]).sort((a, b) => a[2] - b[2]);
  list.forEach((spot, i) => { spots.set(spot, i * 4); shapes.set([0.42 + random() * 0.22, random()], i * 2); });
  geometry.instanceCount = count;
  geometry.setAttribute('aSpot', new THREE.InstancedBufferAttribute(spots, 4));
  geometry.setAttribute('aShape', new THREE.InstancedBufferAttribute(shapes, 2));
  const uniforms = { uCloudDetail: { value: cloudDetail }, uTime: { value: 0 }, uLit: { value: new THREE.Color(0xf4e6e8) }, uShade: { value: new THREE.Color(0x8b97cc) } };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 15;
  return { mesh, uniforms };
}
