import * as THREE from 'three';
import { compileScene, createStage } from './stage.js';
import { outline, solids } from './world/miniatures/kit.js';

const COLORS = { salt: 0xf3f1f5, peri: 0x8fa3e6, rose: 0xefb3a4, madder: 0xc8382b, ink: 0x2f3b78 };
const INKS = { salt: '#141b3d', peri: '#141b3d', rose: '#141b3d', madder: '#ffffff', ink: '#f6f4f7' };
const DEPTH = 30;

// Draws the toolbelt's tiles as solid blocks. The physics stays two-dimensional and in pixels; this scene
// uses the same pixels, so a block always sits exactly where its body is, and leans into its own movement.
export function createToolbelt(host, tiles) {
  const stage = createStage(host, { reflections: true, lights: false });
  if (!stage) return null;
  const { renderer, scene, dispose } = stage;
  // The same tone curve as the world behind it, so the colours match.
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  scene.environmentIntensity = 0.4;
  const key = new THREE.DirectionalLight(0xfff0e2, 1.7), rim = new THREE.DirectionalLight(0x93a8ff, 1.6);
  key.position.set(-0.6, 1.2, 1.1);
  rim.position.set(0.8, -0.6, 0.35);
  scene.add(new THREE.HemisphereLight(0xdfe5ff, 0x6a6496, 0.75), key, rim);
  const camera = new THREE.PerspectiveCamera(24, 1, 10, 6000);
  const font = getComputedStyle(document.documentElement).getPropertyValue('--text').trim() || 'sans-serif';

  const meshes = tiles.map(({ label, tone, w, h, size }, i) => {
    const geometry = solids.plate([outline.round(w, h, 13), DEPTH], { bevel: 3.5, curve: 7 });
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: COLORS[tone], roughness: 0.42 }));
    // The label is printed on the front face.
    const scale = 3, canvas = Object.assign(document.createElement('canvas'), { width: Math.ceil(w * scale), height: Math.ceil(h * scale) }), ink = canvas.getContext('2d');
    ink.scale(scale, scale);
    ink.font = `semi-expanded 640 ${size}px ${font}`;
    ink.textAlign = 'center';
    ink.textBaseline = 'alphabetic';
    ink.fillStyle = INKS[tone];
    ink.fillText(label, w / 2, h / 2 + size * 0.3);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const print = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }));
    print.position.z = DEPTH / 2 + 0.3;
    mesh.add(print);
    mesh.userData = { leanX: 0, leanY: 0, phase: i * 1.7 };
    scene.add(mesh);
    return mesh;
  });

  let width = 1, height = 1;
  const resize = () => {
    width = host.clientWidth || 1; height = host.clientHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.position.set(0, 0, height / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    camera.updateProjectionMatrix();
  };
  resize();
  // Out of sight until they have somewhere to be. The first picture, which sends every label to the graphics card,
  // is drawn now rather than in the middle of a scroll.
  meshes.forEach(mesh => mesh.position.set(0, 0, -DEPTH / 2));
  const ready = compileScene(renderer, scene, camera).then(() => { renderer.render(scene, camera); renderer.clear(); });

  return {
    ready,
    resize,
    // `bodies` are the physics bodies, in the same order as `tiles`.
    draw(bodies, dt, t, floating) {
      const ease = 1 - Math.exp(-6 * dt);
      meshes.forEach((mesh, i) => {
        const body = bodies[i], own = mesh.userData;
        const leanX = THREE.MathUtils.clamp(body.velocity.y * 0.035, -0.5, 0.5) + (floating ? Math.sin(t * 0.7 + own.phase) * 0.34 : 0);
        const leanY = THREE.MathUtils.clamp(body.velocity.x * 0.035, -0.5, 0.5) + (floating ? Math.cos(t * 0.55 + own.phase) * 0.42 : 0);
        own.leanX += (leanX - own.leanX) * ease;
        own.leanY += (leanY - own.leanY) * ease;
        mesh.position.set(body.position.x - width / 2, height / 2 - body.position.y, -DEPTH / 2);
        mesh.rotation.set(own.leanX, own.leanY, -body.angle, 'ZXY');
      });
      renderer.render(scene, camera);
    },
    dispose,
  };
}
