import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { dropToLightestScale, onRenderScale, renderScale } from '../lib/ticker.js';

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// True when WebGL is being drawn by the CPU, which happens when hardware acceleration is off or blocked.
export function drawnInSoftware(renderer) {
  const gl = renderer.getContext();
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return /swiftshader|llvmpipe|software|basic render/i.test(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
}

// Browsers can take the graphics card away from a page, as phones do to one left in the background, and hand it
// back later. three.js then uploads everything again except the pictures the card drew itself, so `draw` runs
// once now and once more after each return.
export function keepDrawn(renderer, draw) {
  draw();
  renderer.domElement.addEventListener('webglcontextrestored', draw);
}

// Creates a transparent renderer lit for deep space: a soft indigo fill, a warm key and a periwinkle rim.
// Returns null when WebGL is unavailable so callers can show their fallback.
// `adaptive` stages follow the page's render scale (see ticker.js); the arcade looks after its own.
export function createStage(host, { maxPixelRatio = 1.75, antialias = true, reflections = false, lights = true, adaptive = true } = {}) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias, alpha: true, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  const applyScale = () => renderer.setPixelRatio(Math.min(window.devicePixelRatio, maxPixelRatio) * (adaptive ? renderScale() : 1));
  if (adaptive && drawnInSoftware(renderer)) dropToLightestScale();
  applyScale();
  const unfollow = adaptive ? onRenderScale(applyScale) : () => {};
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  let environment = null;
  if (reflections) {
    keepDrawn(renderer, () => {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const room = new RoomEnvironment();
      // Only soft reflections are needed, so a small cube map looks the same and builds far faster.
      environment = pmrem.fromScene(room, 0.04, 0.1, 100, { size: 64 });
      scene.environment = environment.texture;
      room.dispose?.();
      pmrem.dispose();
    });
    scene.environmentIntensity = 0.45;
  }
  if (lights) {
    scene.add(new THREE.HemisphereLight(0xb4c3f6, 0x3a3566, 1.3));
    const key = new THREE.DirectionalLight(0xfff0e2, 2.4);
    key.position.set(5, 6, 7);
    const rim = new THREE.DirectionalLight(0x93a8ff, 2.8);
    rim.position.set(-6, 2, -4);
    const warm = new THREE.PointLight(0xf2a78f, 14, 14, 1.6);
    warm.position.set(2.5, -2, 3);
    scene.add(key, rim, warm);
  }

  const dispose = () => {
    unfollow();
    scene.traverse(object => {
      object.geometry?.dispose();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach(material => { material?.map?.dispose(); material?.dispose(); });
    });
    environment?.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };
  return { renderer, scene, dispose };
}

// Starts every shader in `scene` compiling and resolves once they are all linked. With
// KHR_parallel_shader_compile the driver does this off the main thread, so the first frame no longer
// freezes the page. Hidden objects count too, so warm up things that only appear later by adding them
// invisibly. Safe to abandon: a disposed renderer or material simply drops out of the wait.
export function compileScene(renderer, scene, camera) {
  let pending;
  try { pending = renderer.compile(scene, camera); } catch { return Promise.resolve(); }
  const started = performance.now();
  return new Promise(resolve => {
    const check = () => {
      pending.forEach(material => {
        const program = renderer.properties.get(material).currentProgram;
        if (!program || program.isReady()) pending.delete(material);
      });
      if (!pending.size || performance.now() - started > 5000) resolve();
      else setTimeout(check, 16);
    };
    check();
  });
}

// A soft round sprite texture, used for stars, glows and sparks.
export function glowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)', size = 64) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, inner);
  gradient.addColorStop(0.35, inner.replace(/[\d.]+\)$/, '0.45)'));
  gradient.addColorStop(1, outer);
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
