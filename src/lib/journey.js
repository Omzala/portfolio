// The page is one trip: up from the salt desert, out past the Moon and back down for sunrise. This maps the
// scroll position to a chapter number that the 3D world, the header and the altimeter all share.
//   0 on the ground · 0–1 the climb · 1–2 about · 2–3 the work, in orbit · 3–4 arcade and mothership
//   4–5 re-entry · 5–6 contact and the landing
const byId = id => document.getElementById(id);
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

export function chapterAt() {
  const about = byId('about'), stage = byId('work-stage'), reentry = byId('reentry'), contact = byId('contact');
  if (!about || !stage || !reentry || !contact) return 0;
  // The window's own height changes as a phone's address bar comes and goes; these two don't. The pinned stage is as
  // tall as the screen with the bar showing, and the 3D world as tall as it is without.
  const y = window.scrollY, vh = stage.firstElementChild.offsetHeight, full = document.querySelector('.world')?.offsetHeight ?? window.innerHeight;
  const top = element => element.getBoundingClientRect().top + y;
  const work = top(stage), end = Math.max(1, document.documentElement.scrollHeight - full);
  const knots = [0, top(about) - vh * 0.4, work, work + Math.max(1, stage.offsetHeight - vh), top(reentry) - vh * 0.7, top(contact) - vh * 0.3, end];
  let i = 1;
  while (i < knots.length - 1 && y > knots[i]) i++;
  return clamp(i - 1 + (y - knots[i - 1]) / Math.max(1, knots[i] - knots[i - 1]), i - 1, i);
}

// Height above the desert in metres, at real landmarks: clouds, airliners, the edge of space, the space
// station and the Moon. It climbs evenly in powers of ten.
const HEIGHTS = [[0, 0], [0.12, 12], [0.35, 700], [0.62, 6000], [0.8, 24000], [1, 60000], [1.75, 100000], [2, 408000], [3, 408000], [3.35, 35786000], [3.7, 384400000], [4.15, 384400000], [4.55, 100000], [4.75, 11000], [5.1, 900], [5.5, 60], [5.95, 0]];
const PLACES = [[0.1, 'Rann of Kutch'], [0.6, 'Lifting off'], [0.75, 'Above the clouds'], [1.35, 'Stratosphere'], [1.95, 'Edge of space'], [3.1, 'Space station orbit'], [3.5, 'Satellite belt'], [4.2, 'As far as the Moon'], [4.7, 'Re-entry'], [5.5, 'Coming in to land'], [7, 'Rann of Kutch']];

export function heightAt(chapter) {
  let i = 1;
  while (i < HEIGHTS.length - 1 && chapter > HEIGHTS[i][0]) i++;
  const [a, low] = HEIGHTS[i - 1], [b, high] = HEIGHTS[i];
  const t = clamp((chapter - a) / (b - a), 0, 1);
  return Math.pow(10, Math.log10(low + 1) * (1 - t) + Math.log10(high + 1) * t) - 1;
}
export const placeAt = chapter => PLACES.find(([until]) => chapter < until)[1];

export function readHeight(metres) {
  if (metres < 1000) return [String(Math.round(metres)), 'm'];
  const km = metres / 1000;
  return [km < 10 ? km.toFixed(1) : Math.round(km).toLocaleString('en'), 'km'];
}
