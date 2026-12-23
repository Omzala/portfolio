import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

// Outlines of the five letters in "OM ZALA", taken from Rozha One (SIL Open Font License), 1000 units to the em.
const CAP = 560;
const GLYPHS = {
  O: [622, 'M441 281Q441 409 407 481Q372 552 312 552Q251 552 216 480Q181 408 181 279Q181 150 215 80Q248 10 311 10Q441 10 441 281ZM602 276Q602 138 521 64Q440 -10 310 -10Q180 -10 100 64Q20 137 20 275Q20 412 100 492Q180 572 313 572Q445 572 524 493Q602 413 602 276Z'],
  M: [784, 'M754 560L754 540L704 540L704 20L754 20L754 0L504 0L504 20L554 20L554 503L356 -10L333 -10L111 517L111 20L191 20L191 0L31 0L31 20L91 20L91 540L30 540L30 560L253 560L409 185L554 560Z'],
  Z: [529, 'M469 210L489 210L489 0L30 0L30 20L313 540L249 540Q156 540 118 507Q80 474 80 370L60 370L60 560L482 560L482 540L195 20L300 20Q347 20 376 27Q405 33 428 52Q469 88 469 210Z'],
  A: [643, 'M585 20L633 20L633 0L370 0L370 20L429 20L362 159L160 159L102 20L181 20L181 0L10 0L10 20L77 20L306 570L331 570ZM254 384L169 180L352 180Z'],
  L: [520, 'M490 190L510 190L510 0L40 0L40 20L90 20L90 540L40 540L40 560L300 560L300 540L240 540L240 20L340 20Q374 20 397 25Q419 30 443 46Q490 77 490 190Z'],
};

function outlines(d) {
  const paths = [];
  let path = null;
  for (const [, command, values] of d.matchAll(/([MLQZ])([^MLQZ]*)/g)) {
    const n = values.trim().split(/\s+/).map(Number);
    if (command === 'M') { path = new THREE.Path(); path.moveTo(n[0], n[1]); paths.push(path); }
    if (command === 'L') path.lineTo(n[0], n[1]);
    if (command === 'Q') path.quadraticCurveTo(n[0], n[1], n[2], n[3]);
  }
  return paths;
}

// The biggest outline is the letter; any smaller one is a hole in it.
function letterShape(d) {
  const paths = outlines(d).map(path => ({ path, area: Math.abs(THREE.ShapeUtils.area(path.getPoints(6))) })).sort((a, b) => b.area - a.area);
  const shape = new THREE.Shape();
  shape.curves = paths[0].path.curves;
  shape.currentPoint = paths[0].path.currentPoint;
  shape.holes = paths.slice(1).map(({ path }) => path);
  return shape;
}

// Cut salt: a fine crystal grain, darker towards the ground, and a glow where the light behind shines through.
export function createNameMaterial(uniforms, { cap = 3.3 } = {}) {
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0 });
  const own = { uThrough: { value: new THREE.Color(0) }, uFootShade: { value: new THREE.Color(0x8f8fb5) } };
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { uNoiseMap: uniforms.uNoiseMap, uGlowDir: uniforms.uGlowDir }, own);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSlab;\nvarying vec3 vSlabWorld;\nvarying vec3 vSlabFacing;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvSlab = position;\nvSlabWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvSlabFacing = mat3(modelMatrix) * objectNormal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */`
        #include <common>
        varying vec3 vSlab;
        varying vec3 vSlabWorld;
        varying vec3 vSlabFacing;
        uniform sampler2D uNoiseMap;
        uniform vec3 uGlowDir;
        uniform vec3 uThrough;
        uniform vec3 uFootShade;
        vec3 slabGrain;`)
      .replace('#include <normal_fragment_begin>', /* glsl */`
        #include <normal_fragment_begin>
        {
          vec3 w = abs(normalize(vSlabFacing));
          vec2 at = w.z > max(w.x, w.y) ? vSlab.xy : w.x > w.y ? vSlab.zy : vSlab.xz;
          slabGrain = texture2D(uNoiseMap, at * 0.31).rgb * 0.6 + texture2D(uNoiseMap, at * 1.3).rgb * 0.4 - 0.5;
          normal = normalize(normal + vec3(slabGrain.b, slabGrain.g, 0.0) * 0.28);
        }`)
      .replace('#include <opaque_fragment>', /* glsl */`
        float tall = clamp(vSlabWorld.y / ${cap.toFixed(2)}, 0.0, 1.0);
        outgoingLight *= mix(uFootShade, vec3(1.0), smoothstep(-0.05, 0.55, tall)) * (1.0 + slabGrain.b * 0.16);
        vec3 look = normalize(vSlabWorld - cameraPosition);
        outgoingLight += uThrough * pow(max(dot(look, uGlowDir), 0.0), 26.0) * (0.55 + 0.45 * tall);
        #include <opaque_fragment>`);
  };
  return Object.assign(material, { slab: own });
}

// "OM ZALA" as slabs of cut salt, `cap` units tall. The word space is wide enough for a raccoon to stand in.
export function createName(material, { cap = 3.3, depth = 0.95, space = 2.75, gap = 0.05 } = {}) {
  const scale = cap / CAP;
  const cache = new Map();
  const geometryFor = letter => {
    if (!cache.has(letter)) {
      const extruded = new THREE.ExtrudeGeometry(letterShape(GLYPHS[letter][1]), { depth: depth / scale, bevelEnabled: true, bevelThickness: 12, bevelSize: 9, bevelOffset: -5, bevelSegments: 4, curveSegments: 16 });
      extruded.scale(scale, scale, scale);
      const geometry = toCreasedNormals(extruded, 0.6);
      geometry.translate((-GLYPHS[letter][0] * scale) / 2, 0, -depth / 2);
      cache.set(letter, geometry);
    }
    return cache.get(letter);
  };
  const group = new THREE.Group();
  const letters = [...'OMZALA'].map(character => {
    const mesh = new THREE.Mesh(geometryFor(character), material);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData.width = GLYPHS[character][0] * scale;
    group.add(mesh);
    return mesh;
  });
  // Side by side along a shallow arc that opens towards the viewer, or on tall screens stacked: OM on top of ZALA.
  // `spot` is the place left for Bandit: the word space, or the ledge beside OM.
  const layout = ({ stacked = false, bow = 34 } = {}) => {
    const row = (list, start, y, breakAfter = 0) => {
      let x = start;
      list.forEach((mesh, i) => {
        const { width } = mesh.userData, centre = x + width / 2, turn = stacked ? 0 : centre / bow;
        mesh.position.set(stacked ? centre : Math.sin(turn) * bow, y, stacked ? 0 : bow - Math.cos(turn) * bow);
        mesh.rotation.y = -turn;
        mesh.userData.rest = y;
        x += width + gap + (breakAfter === i + 1 ? space : 0);
      });
      return x - gap;
    };
    const measure = list => list.reduce((sum, mesh) => sum + mesh.userData.width + gap, -gap);
    if (stacked) {
      const width = measure(letters.slice(2));
      row(letters.slice(2), -width / 2, 0);
      const right = row(letters.slice(0, 2), -width / 2, cap * 1.02);
      return { width, spot: new THREE.Vector3((right + width / 2) / 2, cap * 1.12, 0.3), height: cap * 2.05 };
    }
    const width = measure(letters) + space;
    row(letters, -width / 2, 0, 2);
    const m = letters[1], z = letters[2];
    return { width, spot: new THREE.Vector3((m.position.x + m.userData.width / 2 + z.position.x - z.userData.width / 2) / 2, 0, 1.1), height: cap };
  };
  return { group, letters, layout, dispose() { cache.forEach(geometry => geometry.dispose()); } };
}
