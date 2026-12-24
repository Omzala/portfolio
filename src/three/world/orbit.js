import * as THREE from 'three';

// The Earth, from a few kilometres above Vadodara to far beyond the Moon. Every pixel's ray is tested against
// the planet, in kilometres measured from Vadodara (x east, y north, z up): near the ground the numbers stay
// small, so the picture holds still at any height.
//
// Pictures: Sentinel-2 composites (ESA WorldCover, contains modified Copernicus Sentinel data 2021) in five
// squares around the city, each showing about four times the ground of the last, and Solar System Scope's day and
// cloud maps for the rest of the globe. Night lights: VIIRS (Earth Observation Group, Colorado School of Mines).
// Border: Natural Earth. All of them are credited in the footer.
export const EARTH_KM = 6371;
export const HOME = { lat: 22.3072, lon: 73.1812 };
const LEVELS = [16, 52, 208, 830, 1700];     // half the width of each square, km
const NIGHT = [830, 3300], BORDER = 620;
const RAD = Math.PI / 180;

// East, north and up at a place on the globe; x points at longitude 0 and z at the north pole.
const axes = (lat, lon) => {
  const sl = Math.sin(lat * RAD), cl = Math.cos(lat * RAD), so = Math.sin(lon * RAD), co = Math.cos(lon * RAD);
  return { east: new THREE.Vector3(-so, co, 0), north: new THREE.Vector3(-sl * co, -sl * so, cl), up: new THREE.Vector3(cl * co, cl * so, sl) };
};
const home = axes(HOME.lat, HOME.lon);
const toHome = v => new THREE.Vector3(v.dot(home.east), v.dot(home.north), v.dot(home.up));

const VERTEX = /* glsl */`
  varying vec3 vRay;
  void main() {
    vRay = position;
    vec4 clip = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
    gl_Position = clip.xyww;
  }
`;
const FRAGMENT = /* glsl */`
  #define R ${EARTH_KM.toFixed(1)}
  // The pictures arrive with their top row first, so north is at 0 and not at 1.
  #define DOWN vec2(0.5, -0.5)
  varying vec3 vRay;
  uniform vec3 uSpaceLow, uSpaceHigh; uniform float uDeep;
  uniform sampler2D uMoonMap; uniform vec4 uMoon; uniform vec3 uMoonTint; uniform float uMoonLight;
  uniform vec3 uEye; uniform mat3 uTurn; uniform mat3 uGlobe; uniform vec3 uSun;
  uniform sampler2D uDay0, uDay1, uDay2, uDay3, uDay4, uNight0, uNight1, uDayMap, uNightMap, uCloudMap, uCloudDetail, uBorderMap;
  uniform float uReady[8];
  uniform float uClouds, uClear, uBorder, uLights, uTime, uAir;
  float ease(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }

  // One square of the map laid over what is already there, fading out towards its edge.
  void lay(inout vec4 sum, sampler2D map, float ready, float width, vec2 p, vec2 dx, vec2 dy) {
    if (ready <= 0.0 || sum.a > 0.995) return;
    vec2 q = p / width; float rim = max(abs(q.x), abs(q.y));
    if (rim >= 1.0) return;
    float a = (1.0 - sum.a) * ready * (1.0 - ease(0.86, 1.0, rim));
    sum += vec4(textureGrad(map, q * DOWN + 0.5, dx * DOWN / width, dy * DOWN / width).rgb, 1.0) * a;
  }

  vec3 ground(vec3 d, vec3 p, vec3 n, vec2 map, vec2 dx, vec2 dy, vec2 mx, vec2 my, vec3 air, float high) {
    float mu = dot(n, uSun), facing = max(dot(n, -d), 0.0);
    float day = ease(-0.09, 0.22, mu), glare = ease(0.0, 0.5, mu);

    vec4 sum = vec4(0.0);
    if (n.z > 0.0) {
      lay(sum, uDay0, uReady[0], ${LEVELS[0].toFixed(1)}, p.xy, dx, dy);
      lay(sum, uDay1, uReady[1], ${LEVELS[1].toFixed(1)}, p.xy, dx, dy);
      lay(sum, uDay2, uReady[2], ${LEVELS[2].toFixed(1)}, p.xy, dx, dy);
      lay(sum, uDay3, uReady[3], ${LEVELS[3].toFixed(1)}, p.xy, dx, dy);
      lay(sum, uDay4, uReady[4], ${LEVELS[4].toFixed(1)}, p.xy, dx, dy);
    }
    if (sum.a < 0.995) sum += vec4(textureGrad(uDayMap, map, mx, my).rgb, 1.0) * (1.0 - sum.a);
    vec3 land = sum.rgb;
    float water = ease(0.03, 0.12, land.b - land.r) * ease(0.55, 0.35, land.g);

    // Clouds, sharpened with fine detail, and the shadows they throw. The sky is clear within uClear km of home.
    float cloud = 0.0, shade = 0.0, px = max(length(dx), length(dy)), open = uClouds * (uClear > 0.0 ? ease(uClear * 0.55, uClear * 1.5, length(p.xy)) : 1.0);
    if (open > 0.0) {
      vec2 drift = vec2(uTime * 0.00004, 0.0), q = p.xy / 1500.0;
      float rough = textureGrad(uCloudDetail, q, dx / 1500.0, dy / 1500.0).r - 0.5, broad = textureGrad(uCloudMap, map + drift, mx, my).r;
      if (px < 5.0) rough = rough * 0.75 + (textureGrad(uCloudDetail, q * 4.7 + 0.3, dx * 4.7 / 1500.0, dy * 4.7 / 1500.0).r - 0.5) * 0.6 * ease(5.0, 2.0, px);
      cloud = ease(0.10, 0.80, broad + rough * 0.62 * ease(0.02, 0.3, broad)) * open;
      if (day > 0.0) {
        vec3 north = normalize(transpose(uGlobe) * vec3(0.0, 0.0, 1.0) - n * dot(transpose(uGlobe) * vec3(0.0, 0.0, 1.0), n)), flat_ = uSun - n * mu;
        shade = ease(0.12, 0.85, textureGrad(uCloudMap, map + drift + vec2(dot(flat_, cross(north, n)), dot(flat_, north)) * vec2(0.0011, -0.0022), mx, my).r + rough * 0.3) * open * day * 0.55;
      }
    }

    // Daylight, golden near the line between day and night.
    vec3 sunlight = mix(vec3(1.0, 0.56, 0.36), vec3(1.05, 1.02, 0.97), ease(0.02, 0.42, mu));
    vec3 lit = land * sunlight * (0.16 + 0.9 * glare) * (1.0 - shade);
    vec3 half_ = normalize(uSun - d);
    lit += water * sunlight * (pow(max(dot(n, half_), 0.0), 90.0) * 0.5 + pow(max(dot(n, half_), 0.0), 12.0) * 0.07) * day * (1.0 - cloud);

    // Night: moonlit ground, and every town in India.
    vec4 towns = vec4(0.0);
    if (uLights > 0.0 && day < 1.0) {
      if (n.z > 0.0) { lay(towns, uNight0, uReady[5], ${NIGHT[0].toFixed(1)}, p.xy, dx, dy); lay(towns, uNight1, uReady[6], ${NIGHT[1].toFixed(1)}, p.xy, dx, dy); }
      if (towns.a < 0.995) towns += vec4(textureGrad(uNightMap, map, mx, my).rrr, 1.0) * (1.0 - towns.a);
    }
    float v = towns.r;
    vec3 dark = mix(vec3(0.030, 0.045, 0.125), vec3(0.085, 0.11, 0.235), dot(land, vec3(0.4, 0.45, 0.15)) * 1.5) * (1.0 - water * 0.45);
    dark = mix(dark, vec3(0.135, 0.175, 0.35), cloud * 0.8);
    dark += (mix(vec3(1.0, 0.46, 0.16), vec3(1.0, 0.86, 0.62), v) * v * v * 1.7 + vec3(1.0, 0.95, 0.86) * ease(0.62, 1.0, v) * 0.7) * uLights * (1.0 - cloud * 0.85);

    vec3 c = mix(dark, mix(lit, vec3(1.0, 0.985, 0.975) * sunlight * (0.22 + 0.80 * glare), cloud * 0.94), day);

    // Gujarat, picked out by its border.
    if (uBorder > 0.0 && n.z > 0.0) {
      vec2 q = p.xy / ${BORDER.toFixed(1)};
      float off = max(abs(q.x), abs(q.y)) < 1.0 ? (textureGrad(uBorderMap, q * DOWN + 0.5, dx * DOWN / ${BORDER.toFixed(1)}, dy * DOWN / ${BORDER.toFixed(1)}).r - 0.5) * 48.0 : -24.0;
      float line = 1.0 - ease(px * 0.9, px * 2.0, abs(off)), halo = exp(-abs(off) / (px * 9.0));
      c = mix(c, c * vec3(0.46, 0.51, 0.66), uBorder * 0.66 * ease(px, -px, off));
      c = mix(c, vec3(1.0, 0.95, 0.90), uBorder * clamp(line + halo * 0.28, 0.0, 1.0));
    }

    // The air in between: a blue veil that thickens towards the edge of the disc.
    float deep = min(high / 260.0, 1.0);
    float haze = 1.0 - exp(-(0.022 + 0.062 / max(facing, 0.035)) * deep * uAir * (0.42 + 0.58 * day));
    return mix(c, air, haze);
  }

  void main() {
    vec3 ray = normalize(vRay), d = normalize(uTurn * ray);
    vec3 c = mix(uSpaceLow, uSpaceHigh, ease(-0.25, 0.75, mix(ray.y, 1.0, uDeep)));
    if (uMoonLight > 0.0) {
      vec3 side = normalize(cross(uMoon.xyz, vec3(0.0, 1.0, 0.0))), up = cross(side, uMoon.xyz);
      vec2 q = vec2(dot(ray, side), dot(ray, up)) / uMoon.w; float r = length(q), edge = max(fwidth(r), 0.002); vec2 qx = dFdx(q) * 0.4965, qy = dFdy(q) * 0.4965;
      if (r < 1.0 + edge && dot(ray, uMoon.xyz) > 0.0) { float face = textureGrad(uMoonMap, q * 0.4965 + 0.5, qx, qy).r; c = mix(c, uMoonTint * (0.06 + face * face * 1.25) * uMoonLight, 1.0 - ease(1.0 - edge, 1.0 + edge, r)); }
      else c += uMoonTint * uMoonLight * 0.05 * exp(-max(r - 1.0, 0.0) * 5.0) * step(0.0, dot(ray, uMoon.xyz));
    }
    // b and k solve |eye + t d - centre| = R; written this way they lose nothing to rounding near the ground.
    float b = dot(uEye, d) + R * d.z, k = dot(uEye, uEye) + 2.0 * R * uEye.z, q = b * b - k;
    float high = k / (sqrt(R * R + k) + R);                                  // the camera's own height, km
    float gap = b < 0.0 ? -q / (sqrt(max(R * R - q, 0.0)) + R) : high;       // how far the ray misses the ground by, km
    vec3 rim = normalize(uEye + vec3(0.0, 0.0, R) - d * b); float sunny = ease(-0.28, 0.25, dot(rim, uSun)), low = ease(-0.45, -0.02, dot(rim, uSun)) * ease(0.3, 0.02, dot(rim, uSun));
    vec3 air = mix(vec3(0.17, 0.26, 0.66), vec3(0.36, 0.62, 1.0), sunny); air = mix(air, vec3(1.0, 0.58, 0.42), low * 0.62);
    // Worked out for every pixel, hit or not, so neighbours can be compared to choose how much detail to read.
    vec3 p = uEye + d * (k / (sqrt(max(q, 0.0)) - b)), n = (p + vec3(0.0, 0.0, R)) / R, e = uGlobe * n;
    vec2 map = vec2(atan(e.y, e.x) / 6.2831853 + 0.5, 0.5 - asin(clamp(e.z, -1.0, 1.0)) / 3.1415927);
    vec2 dx = dFdx(p.xy), dy = dFdy(p.xy), mx = dFdx(map), my = dFdy(map);
    float g = max(gap, 0.0), px = fwidth(gap), edge = ease(-px * 1.6 - 5.0, 0.0, gap);
    vec3 glow = c + (air * exp(-g / 26.0) * 0.95 + mix(air, vec3(1.0), 0.45) * exp(-g / 9.0) * 0.45 + air * exp(-g / 150.0) * 0.16) * uAir;
    c = q > 0.0 && b < 0.0 ? mix(ground(d, p, n, map, dx, dy, mx, my, air, high), glow, edge) : glow;
    gl_FragColor = vec4(c, 1.0);
    gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 200.0;
  }
`;

export function createOrbit({ moonMap, cloudDetail }) {
  const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  blank.needsUpdate = true;
  const uniforms = {
    uSpaceLow: { value: new THREE.Color(0x0d1434).convertLinearToSRGB() }, uSpaceHigh: { value: new THREE.Color(0x05081b).convertLinearToSRGB() }, uDeep: { value: 0 },
    uMoonMap: { value: moonMap }, uMoon: { value: new THREE.Vector4(0, 0, -1, 0.05) }, uMoonTint: { value: new THREE.Color(1, 0.985, 0.96) }, uMoonLight: { value: 0.95 },
    uEye: { value: new THREE.Vector3(0, 0, 400) }, uTurn: { value: new THREE.Matrix3() }, uSun: { value: new THREE.Vector3(1, 0, 0) },
    uGlobe: { value: new THREE.Matrix3().set(home.east.x, home.north.x, home.up.x, home.east.y, home.north.y, home.up.y, home.east.z, home.north.z, home.up.z) },
    uDay0: { value: blank }, uDay1: { value: blank }, uDay2: { value: blank }, uDay3: { value: blank }, uDay4: { value: blank },
    uNight0: { value: blank }, uNight1: { value: blank }, uDayMap: { value: blank }, uNightMap: { value: blank }, uCloudMap: { value: blank }, uBorderMap: { value: blank }, uCloudDetail: { value: cloudDetail },
    uReady: { value: new Array(8).fill(0) }, uClouds: { value: 1 }, uClear: { value: 0 }, uBorder: { value: 0 }, uLights: { value: 1 }, uTime: { value: 0 }, uAir: { value: 1 },
  };
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: THREE.BackSide, depthTest: false, depthWrite: false }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -20;

  // Puts the camera `km` above a place, with `heading` (clockwise from north) ahead of it, looking `down` from the
  // horizontal: 0 is straight ahead and 90 is at the ground below. The world's own camera never tilts, so the
  // stars and the Moon keep their places on screen.
  const turn = new THREE.Matrix3(), ahead = new THREE.Vector3(), right = new THREE.Vector3(), eye = new THREE.Vector3(), look = new THREE.Vector3(), over = new THREE.Vector3();
  const disc = new THREE.Vector4(0, 0, 0, 2);       // where the planet is in the sky: direction, and the cosine of its radius
  const place = (lat, lon, km, heading, down = 0) => {
    const at = axes(lat, lon), h = heading * RAD;
    ahead.copy(at.north).multiplyScalar(Math.cos(h)).addScaledVector(at.east, Math.sin(h));
    right.copy(at.east).multiplyScalar(Math.cos(h)).addScaledVector(at.north, -Math.sin(h));
    eye.copy(at.up).multiplyScalar(EARTH_KM + km).addScaledVector(home.up, -EARTH_KM);
    uniforms.uEye.value.copy(toHome(eye));
    const cd = Math.cos(down * RAD), sd = Math.sin(down * RAD);
    look.copy(ahead).multiplyScalar(cd).addScaledVector(at.up, -sd);
    over.copy(at.up).multiplyScalar(cd).addScaledVector(ahead, sd);
    const x = toHome(right), y = toHome(over), z = toHome(look).negate();
    turn.set(x.x, y.x, z.x, x.y, y.y, z.y, x.z, y.z, z.z);
    uniforms.uTurn.value.copy(turn);
    const far = EARTH_KM + km;
    look.set(0, 0, -EARTH_KM).sub(uniforms.uEye.value).normalize().applyMatrix3(turn.transpose());
    disc.set(look.x, look.y, look.z, Math.sqrt(1 - (EARTH_KM / far) ** 2));
  };
  // Which way the Sun is, as height and compass direction in the sky over home.
  const sun = (height, bearing) => uniforms.uSun.value.set(Math.cos(height * RAD) * Math.sin(bearing * RAD), Math.cos(height * RAD) * Math.cos(bearing * RAD), Math.sin(height * RAD));

  // Where a place is, as a direction from the camera in the world's own axes. False when the globe hides it.
  const spot = new THREE.Vector3(), back = new THREE.Matrix3();
  const locate = (lat, lon, out) => {
    const { up } = axes(lat, lon);
    spot.copy(up).multiplyScalar(EARTH_KM).addScaledVector(home.up, -EARTH_KM);
    out.copy(toHome(spot)).sub(uniforms.uEye.value);
    const seen = toHome(up).dot(out) < 0;
    out.applyMatrix3(back.copy(uniforms.uTurn.value).transpose()).normalize();
    return seen;
  };
  return { mesh, uniforms, disc, place, sun, locate, dispose() { mesh.geometry.dispose(); mesh.material.dispose(); blank.dispose(); } };
}
