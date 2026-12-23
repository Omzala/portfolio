// The opening covers the page while the heavy start-up work happens: web fonts, WebGL set-up and shader
// compiles. Each 3D scene reports in with introDone(), so none of that work competes with the reveal.
const JOBS = ['world', 'mothership', 'arcade'];
const FONTS = ['1em "Rozha One"', '1em "Hind Vadodara"', '600 1em "Hind Vadodara"'];

const listeners = new Set();
const finished = new Set();
const jobs = new Map([...JOBS, 'fonts'].map(name => {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return [name, { promise, resolve }];
}));

export const introSkipped = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches || /[?&]nointro\b/.test(location.search);

// Marks a start-up job as finished. Calling it again does nothing.
export function introDone(name) {
  if (!jobs.has(name) || finished.has(name)) return;
  finished.add(name);
  jobs.get(name).resolve();
  listeners.forEach(listener => listener(finished.size / jobs.size));
}
// Hears the share of jobs finished, 0 to 1.
export function onIntroProgress(listener) { listeners.add(listener); return () => listeners.delete(listener); }

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

// Resolves once everything is ready. The desert gets the longest grace, because the reveal is of the desert;
// the scenes further down the page are only waited for briefly.
export function introReady({ world = 9000, rest = 2600 } = {}) {
  Promise.all(FONTS.map(font => document.fonts.load(font))).catch(() => {}).then(() => introDone('fonts'));
  const others = Promise.all(['mothership', 'arcade', 'fonts'].map(name => jobs.get(name).promise));
  return Promise.all([Promise.race([jobs.get('world').promise, wait(world)]), Promise.race([others, wait(rest)])]);
}
