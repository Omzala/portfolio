import * as THREE from 'three';
import { seeded } from './noise.js';

// A bank of soft clouds to climb through: camera-facing cards whose edges are eaten away by noise.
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
    vNear = smoothstep(1.5, 9.0, -centre.z);
    centre.xy += position.xy * vec2(aSpot.w, aSpot.w * aShape.x);
    gl_Position = projectionMatrix * centre;
  }
`;
const FRAGMENT = /* glsl */`
  varying vec2 vUv;
  varying float vSeed;
  varying float vNear;
  uniform sampler2D uNoiseMap;
  uniform float uTime;
  uniform vec3 uLit;
  uniform vec3 uShade;
  uniform float uOpacity;
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    vec2 at = vUv * vec2(0.34, 0.22) + vSeed;
    float broad = texture2D(uNoiseMap, at + uTime * 0.0012).r;
    float fine = texture2D(uNoiseMap, at * 3.1 + broad * 0.25).g;
    float body = 1.0 - length(p * vec2(1.0, 1.15 - 0.25 * p.y));
    float alpha = smoothstep(0.12, 0.62, body + (broad - 0.5) * 0.95 + (fine - 0.5) * 0.42);
    float light = clamp(0.5 + p.y * 0.42 + (fine - 0.5) * 0.7, 0.0, 1.0);
    gl_FragColor = vec4(mix(uShade, uLit, light), alpha * vNear * uOpacity);
    #include <colorspace_fragment>
  }
`;

export function createClouds(noiseMap, count = 26) {
  const random = seeded(91);
  const geometry = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2, 2));
  const spots = new Float32Array(count * 4), shapes = new Float32Array(count * 2);
  const list = Array.from({ length: count }, () => [(random() - 0.5) * 78, 27 + random() * 19, 22 - random() * 74, 9 + random() * 11]).sort((a, b) => a[2] - b[2]);
  list.forEach((spot, i) => { spots.set(spot, i * 4); shapes.set([0.42 + random() * 0.22, random()], i * 2); });
  geometry.instanceCount = count;
  geometry.setAttribute('aSpot', new THREE.InstancedBufferAttribute(spots, 4));
  geometry.setAttribute('aShape', new THREE.InstancedBufferAttribute(shapes, 2));
  const uniforms = { uNoiseMap: { value: noiseMap }, uTime: { value: 0 }, uLit: { value: new THREE.Color(0xf4e6e8) }, uShade: { value: new THREE.Color(0x8b97cc) }, uOpacity: { value: 1 } };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return { mesh, uniforms };
}
