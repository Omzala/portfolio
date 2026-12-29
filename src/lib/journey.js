// The page is one trip: up from the salt desert, out past the Moon, and home to Vadodara for sunrise. This maps the
// scroll position to a chapter number that the 3D world, the header and the altimeter all share.
//   0 on the ground · 0–1 the climb · 1–2 about · 2–3 the work, in orbit · 3–4 arcade and mothership
//   4–5 from the whole Earth down to Vadodara · 5–6 contact · 6–7 the landing
const byId = id => document.getElementById(id);
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
export const LAST = 7;

export function chapterAt(y = window.scrollY) {
  const about = byId('about'), stage = byId('work-stage'), origin = byId('origin'), landing = byId('landing');
  if (!about || !stage || !origin || !landing) return 0;
  // The window's own height changes as a phone's address bar comes and goes; these two don't. The pinned stage is as
  // tall as the screen with the bar showing, and the 3D world as tall as it is without.
  const vh = stage.firstElementChild.offsetHeight, full = document.querySelector('.world')?.offsetHeight ?? window.innerHeight;
  const top = element => element.getBoundingClientRect().top + window.scrollY;
  const work = top(stage), home = top(origin), end = Math.max(1, document.documentElement.scrollHeight - full);
  const knots = [0, top(about) - vh * 0.4, work, work + Math.max(1, stage.offsetHeight - vh), home, home + Math.max(1, origin.offsetHeight - vh), Math.min(top(landing) - vh * 0.9, end - 1), end];
  let i = 1;
  while (i < knots.length - 1 && y > knots[i]) i++;
  return clamp(i - 1 + (y - knots[i - 1]) / Math.max(1, knots[i] - knots[i - 1]), i - 1, i);
}

// A smooth curve through [at, value, at, value, ...]. It passes every point without stopping there, and never
// overshoots, so an even scroll gives an even picture. (Fritsch–Carlson monotone cubic.)
export function curve(keys) {
  const n = keys.length / 2, x = i => keys[i * 2], y = i => keys[i * 2 + 1], slope = [], tangent = [];
  for (let i = 0; i < n - 1; i++) slope.push((y(i + 1) - y(i)) / (x(i + 1) - x(i)));
  for (let i = 0; i < n; i++) {
    const a = slope[i - 1] ?? slope[i], b = slope[i] ?? slope[i - 1];
    tangent.push(a * b <= 0 ? 0 : (2 * a * b) / (a + b));
  }
  return at => {
    if (at <= x(0)) return y(0);
    if (at >= x(n - 1)) return y(n - 1);
    let i = 0;
    while (at > x(i + 1)) i++;
    const h = x(i + 1) - x(i), t = (at - x(i)) / h, u = 1 - t;
    return u * u * (1 + 2 * t) * y(i) + t * u * u * h * tangent[i] + t * t * (3 - 2 * t) * y(i + 1) - t * t * u * h * tangent[i + 1];
  };
}
const powers = keys => { const f = curve(keys.map((value, i) => (i % 2 ? Math.log(value) : value))); return at => Math.exp(f(at)); };

// How far above the ground the camera is in space, in km. The way down to Vadodara is one even zoom: between the
// whole Earth and the city every tenth of a screen brings it closer by the same share.
export const altitudeAt = powers([0.66, 45, 1, 98, 1.8, 112, 2, 235, 2.5, 380, 3, 470, 3.2, 520]);
export const approachAt = powers([3.4, 46000, 3.75, 30000, 4.04, 20500, 4.16, 10600, 4.3, 2805, 4.44, 742, 4.58, 196, 4.72, 52, 4.84, 25, 4.93, 21.5, 5, 11]);

// What the altimeter reads, in metres. It climbs evenly in powers of ten; past the work it is out by the Moon.
const HEIGHTS = curve([0, 0, 0.12, 1.1, 0.35, 2.85, 0.62, 3.8, 0.8, 4.5, 1, 5, 1.8, 5.05, 2, 5.38, 3, 5.67, 3.25, 7.4, 3.5, 8.585, 3.7, 8.585, 3.95, 7.6, 4.04, 7.31, 4.16, 7.03, 4.72, 4.72, 4.84, 4.4, 4.93, 4.33, 5, 4.04, 5.6, 2.8, 6.2, 1.9, 6.7, 1, 6.96, 0]);
export const heightAt = chapter => Math.max(0, Math.pow(10, HEIGHTS(chapter)) - 1);
// The chapter in which the altimeter passes a height on the way up.
export function chapterOf(metres) {
  let low = 0, high = 3.5;
  for (let i = 0; i < 30; i++) { const middle = (low + high) / 2; if (heightAt(middle) < metres) low = middle; else high = middle; }
  return low;
}
const PLACES = [[0.1, 'Rann of Kutch'], [0.6, 'Lifting off'], [0.75, 'Above the clouds'], [1.84, 'Edge of space'], [2.35, 'Low Earth orbit'], [3.1, 'Space station orbit'], [3.4, 'Satellite belt'], [3.8, 'As far as the Moon'], [4.12, 'Homeward bound'], [4.42, 'Above India'], [4.66, 'Above Gujarat'], [5.05, 'Vadodara'], [6.6, 'Coming in to land'], [9, 'Rann of Kutch']];
export const placeAt = chapter => PLACES.find(([until]) => chapter < until)[1];

export function readHeight(metres) {
  if (metres < 1000) return [String(Math.round(metres)), 'm'];
  const km = metres / 1000;
  return [km < 10 ? km.toFixed(1) : Math.round(km).toLocaleString('en'), 'km'];
}
