import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

// Outlines of the five letters in "OM ZALA", taken from Mona Sans at its widest and boldest (SIL Open Font
// License), 1000 units to the em.
const CAP = 729;
const GLYPHS = {
  O: [865, 'M434 -10Q334 -10 257 17Q179 43 125 93Q71 142 43 211Q15 280 15 365Q15 450 43 519Q71 588 125 637Q179 686 257 712Q335 739 434 739Q533 739 610 712Q687 686 740 636Q794 587 822 519Q850 450 850 365Q850 280 822 211Q794 142 740 93Q686 43 609 17Q533 -10 434 -10ZM434 150Q499 150 547 173Q594 197 621 245Q647 293 647 365Q647 419 632 460Q617 500 589 527Q561 553 521 567Q482 580 434 580Q369 580 321 556Q272 533 246 485Q219 438 219 365Q219 310 234 270Q250 230 278 203Q306 176 346 163Q385 150 434 150Z'],
  M: [1009, 'M51 0L51 729L353 729L466 341L502 217L510 217L545 341L656 729L959 729L959 0L772 0L772 262L776 548L766 548L708 347L595 0L416 0L303 346L244 548L235 548L239 260L239 0Z'],
  Z: [696, 'M16 0L16 159L418 570L35 570L35 729L667 729L667 569L263 159L677 159L677 0Z'],
  A: [861, 'M-4 0L298 729L561 729L864 0L645 0L595 135L263 135L214 0ZM541 284L465 492L432 584L426 584L394 492L318 284Z'],
  L: [606, 'M51 0L51 729L252 729L252 165L599 165L599 0Z'],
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
export function createNameMaterial({ crystals, glowDir }, { cap = 3.3 } = {}) {
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.36, metalness: 0 });
  const own = { uThrough: { value: new THREE.Color(0) }, uFootShade: { value: new THREE.Color(0x8f8fb5) }, uCrystals: { value: crystals }, uGlowDir: glowDir };
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, own);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSlab;\nvarying vec3 vSlabWorld;\nvarying vec3 vSlabFacing;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvSlab = position;\nvSlabWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvSlabFacing = objectNormal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */`
        #include <common>
        varying vec3 vSlab;
        varying vec3 vSlabWorld;
        varying vec3 vSlabFacing;
        uniform sampler2D uCrystals;
        uniform vec3 uGlowDir;
        uniform vec3 uThrough;
        uniform vec3 uFootShade;
        vec4 slabGrain;`)
      .replace('#include <normal_fragment_begin>', /* glsl */`
        #include <normal_fragment_begin>
        {
          vec3 w = abs(vSlabFacing);
          vec2 at = w.z > max(w.x, w.y) ? vSlab.xy : w.x > w.y ? vSlab.zy : vSlab.xz;
          slabGrain = texture2D(uCrystals, at * 0.62);
          normal = normalize(normal + vec3(slabGrain.rg - 0.5, 0.0) * 0.16);
        }`)
      .replace('#include <opaque_fragment>', /* glsl */`
        float tall = clamp(vSlabWorld.y / ${cap.toFixed(2)}, 0.0, 1.0);
        outgoingLight *= mix(uFootShade, vec3(1.0), smoothstep(-0.05, 0.55, tall)) * (1.0 + (slabGrain.b - 0.52) * 0.10);
        vec3 look = normalize(vSlabWorld - cameraPosition);
        outgoingLight += uThrough * pow(max(dot(look, uGlowDir), 0.0), 26.0) * (0.55 + 0.45 * tall);
        #include <opaque_fragment>`);
  };
  return Object.assign(material, { slab: own });
}

// "OM ZALA" as slabs of cut salt, `cap` units tall. The word space is wide enough for a raccoon to stand in.
// `gap` follows each letter, in the same units as the outlines.
const AFTER = [22, 0, 14, 20, 34, 0];
export function createName(material, { cap = 3.1, depth = 1.0, space = 2.7 } = {}) {
  const scale = cap / CAP;
  const cache = new Map();
  const geometryFor = letter => {
    if (!cache.has(letter)) {
      const extruded = new THREE.ExtrudeGeometry(letterShape(GLYPHS[letter][1]), { depth: depth / scale, bevelEnabled: true, bevelThickness: 11, bevelSize: 9, bevelOffset: -6, bevelSegments: 4, curveSegments: 26 });
      extruded.scale(scale, scale, scale);
      const geometry = toCreasedNormals(extruded, 0.6);
      geometry.translate((-GLYPHS[letter][0] * scale) / 2, 0, -depth / 2);
      geometry.computeBoundingBox();
      cache.set(letter, geometry);
    }
    return cache.get(letter);
  };
  const group = new THREE.Group();
  const letters = [...'OMZALA'].map((character, i) => {
    const mesh = new THREE.Mesh(geometryFor(character), material);
    mesh.layers.enable(1);
    // `hop` runs from 0 to 1 while a letter spins, `lift` is how far it has risen to meet the pointer.
    mesh.userData = { width: GLYPHS[character][0] * scale, gap: AFTER[i] * scale, risen: 0, hop: 1, lift: 0, down: false };
    group.add(mesh);
    return mesh;
  });
  // Side by side along a shallow arc that opens towards the viewer, or on tall screens stacked: OM on top of ZALA.
  // `spot` is the place left for Bandit: the word space, or the ledge beside OM.
  const layout = ({ stacked = false, bow = 34 } = {}) => {
    const row = (list, start, y, breakAfter = 0) => {
      let x = start;
      list.forEach((mesh, i) => {
        const { width, gap } = mesh.userData, centre = x + width / 2, turn = stacked ? 0 : centre / bow;
        mesh.position.set(stacked ? centre : Math.sin(turn) * bow, y, stacked ? 0 : bow - Math.cos(turn) * bow);
        // Where it stands, for the world to move it about from. In a stack the bottom row has letters standing on it.
        Object.assign(mesh.userData, { rest: y, z: mesh.position.z, turn: -turn, under: stacked && y === 0 });
        x += width + gap + (breakAfter === i + 1 ? space : 0);
      });
      return x - list.at(-1).userData.gap;
    };
    const measure = list => list.reduce((sum, mesh) => sum + mesh.userData.width + mesh.userData.gap, -list.at(-1).userData.gap);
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
