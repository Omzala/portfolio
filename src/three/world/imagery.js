import * as THREE from 'three';

// The Earth's pictures (see orbit.js for where they come from). They are fetched after the page has opened, in the
// order the journey needs them, decoded off the main thread and handed to the graphics card one at a time.
const files = import.meta.glob('../../assets/earth/*.webp', { query: '?url', import: 'default', eager: true });
const url = name => files[`../../assets/earth/${name}.webp`];
// [uniform, file, which `uReady` slot it fills]
const NIGHT = [['uDayMap', 'globe'], ['uNightMap', 'night'], ['uNight0', 'n2', 5], ['uNight1', 'n1', 6], ['uCloudMap', 'clouds']];
const DAY = [['uDay4', 'l1', 4], ['uDay3', 'l2', 3], ['uBorderMap', 'gujarat'], ['uDay2', 'l3', 2], ['uDay1', 'l4', 1], ['uDay0', 'l5', 0]];

export function loadEarth(renderer, orbit, { small, persist, isGone, onReady }) {
  const loader = new THREE.ImageBitmapLoader();
  // Not turned over on the way in, which some older browsers ignore: the shader reads them from the top instead.
  loader.setOptions({ premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const { uniforms } = orbit;
  const load = async ([uniform, name, slot]) => {
    const bitmap = await persist(() => loader.loadAsync(url(small && files[`../../assets/earth/${name}-s.webp`] ? `${name}-s` : name)));
    if (isGone()) { bitmap.close(); return; }
    const texture = new THREE.Texture(bitmap);
    // Only the pictures of the ground are in colour; the rest need a quarter of the memory.
    if (!/^uDay/.test(uniform)) texture.format = THREE.RedFormat;
    texture.flipY = false;
    texture.colorSpace = THREE.NoColorSpace;
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.anisotropy = small ? 2 : 6;
    if (/Map$/.test(uniform) && uniform !== 'uBorderMap') texture.wrapS = THREE.RepeatWrapping;
    texture.needsUpdate = true;
    // Uploading here rather than at first use keeps it from holding up a frame in the middle of a scroll.
    await new Promise(resolve => (window.requestIdleCallback ?? (run => setTimeout(run, 30)))(resolve, { timeout: 400 }));
    if (isGone()) { texture.dispose(); return; }
    renderer.initTexture(texture);
    uniforms[uniform].value = texture;
    if (slot !== undefined) uniforms.uReady.value[slot] = 1;
    onReady();
  };
  // A picture that will not load leaves the coarser one beneath it showing, which is no reason to stop.
  const all = list => Promise.all(list.map(item => load(item).catch(() => {})));
  return all(NIGHT).then(() => all(DAY));
}
