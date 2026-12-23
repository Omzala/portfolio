import * as THREE from 'three';

// The colours of the journey, sRGB hex. Skies run from the horizon up; `stops` say how high each band sits.
// The ink, salt and madder used by the page itself are in styles.css.
const SKIES = {
  // Moonrise over the salt: slate at the horizon, the pink "belt of Venus" above it, then periwinkle.
  dusk: {
    horizon: 0x7d90c0, band: 0xf0b8a8, upper: 0x8099cf, zenith: 0x1f3176, stops: [0.1, 0.24, 0.46], glow: 0x3c2c26, glowSize: 3, cirrus: 0.34,
    moon: 0xfff1de, moonLight: 0.66, stars: 0, key: 0xfff0e6, keyLight: 2.7, back: 0xfff1de, backLight: 2.2, sky: 0x8fa9e4, ground: 0x9a90b4, fill: 0.5, rim: 0x8fa9e4, brine: 0x3f4f86, foot: 0xa3a2c2, wet: 0.8,
  },
  // The same evening from above the weather.
  high: {
    horizon: 0x6f86c4, band: 0x6d7fbe, upper: 0x33489a, zenith: 0x101a4e, stops: [0.08, 0.3, 0.7], glow: 0x2a2030, glowSize: 3, cirrus: 0,
    moon: 0xfff6ea, moonLight: 0.7, stars: 0.35, key: 0xfff0e6, keyLight: 2.4, back: 0xdfe6ff, backLight: 1.8, sky: 0x8fa9e4, ground: 0x5a5a92, fill: 0.5, rim: 0x9fb4ee, brine: 0x3f4f86, foot: 0xa3a2c2, wet: 0.8,
  },
  space: {
    horizon: 0x141d4c, band: 0x111943, upper: 0x0c1234, zenith: 0x080c26, stops: [0.12, 0.4, 0.9], glow: 0x10122c, glowSize: 5, cirrus: 0,
    moon: 0xffffff, moonLight: 0.95, stars: 1, key: 0xfff3ea, keyLight: 2.6, back: 0xaebcff, backLight: 2.2, sky: 0x8ea2e6, ground: 0x2b2f66, fill: 0.45, rim: 0x9fb4ee, brine: 0x3f4f86, foot: 0xa3a2c2, wet: 0.8,
  },
  // Sunrise: white gold at the horizon, peach, then clear pale blue.
  dawn: {
    horizon: 0xffe9d6, band: 0xffc9b0, upper: 0xb9cdf0, zenith: 0x6f93d6, stops: [0.1, 0.27, 0.56], glow: 0x9a5a34, glowSize: 4, cirrus: 0.5,
    moon: 0xffffff, moonLight: 0, stars: 0, key: 0xc9d8ff, keyLight: 0.95, back: 0xffd2a4, backLight: 4.2, sky: 0xa9c2f2, ground: 0xe6bfb4, fill: 0.6, rim: 0xffc79a, brine: 0x8d86b4, foot: 0xa79cc4, wet: 0.78,
  },
};

const COLORS = ['horizon', 'band', 'upper', 'zenith', 'glow', 'moon', 'key', 'back', 'sky', 'ground', 'rim', 'brine', 'foot'];
const NUMBERS = ['glowSize', 'cirrus', 'moonLight', 'stars', 'keyLight', 'backLight', 'fill', 'wet'];

export const skies = Object.fromEntries(Object.entries(SKIES).map(([name, sky]) => [name, {
  ...Object.fromEntries(COLORS.map(key => [key, new THREE.Color(sky[key])])),
  ...Object.fromEntries(NUMBERS.map(key => [key, sky[key]])),
  stops: new THREE.Vector3(...sky.stops),
}]));

export const createMood = () => ({ ...Object.fromEntries(COLORS.map(key => [key, new THREE.Color()])), ...Object.fromEntries(NUMBERS.map(key => [key, 0])), stops: new THREE.Vector3() });
export function blendMood(out, a, b, t) {
  COLORS.forEach(key => out[key].lerpColors(a[key], b[key], t));
  NUMBERS.forEach(key => { out[key] = a[key] + (b[key] - a[key]) * t; });
  out.stops.lerpVectors(a.stops, b.stops, t);
  return out;
}
