import { onScreen } from './onscreen.js';

// One frame loop for every 3D scene on the page. A scene only runs while it is on screen, and the loop
// watches how long frames really take, so a struggling device can be given less to draw.

const tasks = new Set();
let raf = 0;
let last = 0;

const tick = now => {
  raf = requestAnimationFrame(tick);
  const gap = Math.max(0, now - last);
  last = now;
  // Any change of quality lands before the scenes draw, so a resized canvas is never shown empty.
  govern(gap);
  const dt = Math.min(gap / 1000, 0.05);
  tasks.forEach(task => task.run(dt));
};

function add(task) {
  tasks.add(task);
  restart();
  if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
}
function remove(task) {
  tasks.delete(task);
  restart();
  if (!tasks.size) { cancelAnimationFrame(raf); raf = 0; }
}

// Runs `frame(dt, elapsed)` only while `target` is on screen and the tab is visible.
// `selfPaced` scenes (the arcade) manage their own quality, so frames spent on them are not judged here.
export function runWhileVisible(target, frame, { alwaysOn = false, selfPaced = false } = {}) {
  let visible = alwaysOn;
  let elapsed = 0;
  const task = { selfPaced, run(dt) { elapsed += dt; frame(dt, elapsed); } };
  const sync = () => {
    const shouldRun = visible && !document.hidden;
    if (shouldRun && !tasks.has(task)) add(task);
    if (!shouldRun && tasks.has(task)) remove(task);
  };
  // Pulled in by a pixel: a scene that merely touches the edge of the screen counts as "intersecting".
  const unwatch = alwaysOn ? () => {} : onScreen(target, seen => { visible = seen; sync(); }, '-1px');
  document.addEventListener('visibilitychange', sync);
  sync();
  return () => {
    if (tasks.has(task)) remove(task);
    unwatch();
    document.removeEventListener('visibilitychange', sync);
  };
}

/* ───────── Sharpness ───────── */

// Every canvas is drawn at the screen's own resolution, or close enough that the eye can't tell. The world times
// itself once behind the loading curtain and settles how close; after that sharpness is not traded for speed.
// A device that still falls behind gives up reflections first, and at the very most drops to `softest`.
let chosen = Infinity;    // dots per CSS pixel this device can draw at 60 frames a second
let small = false;        // phones and tablets
let draft = 0;            // for machines without a graphics card: a rougher picture while something moves
let strain = 0;           // 0 all is well · 1 without extras · 2 at its softest
const listeners = new Set();

const density = () => window.devicePixelRatio || 1;
const sharpest = () => Math.min(density(), small ? 2.25 : 2);
const softest = () => Math.min(density(), small || density() >= 1.75 ? 1.5 : 1);
export function sharpness(width, height) {
  if (draft) return Math.min(density(), draft);
  const ratio = strain > 1 ? softest() : Math.min(sharpest(), Math.max(softest(), chosen));
  // Only very large screens ever meet this limit.
  return Math.min(ratio, Math.max(1, Math.sqrt(9e6 / (width * height))));
}
// `time` draws the busiest scene a few times and returns the milliseconds one frame takes.
const BUDGET = 9.5;
export function setSharpness({ software = false, full = false, small: isSmall = false, time, ratio, lighten } = {}) {
  small = isSmall;
  if (software) draft = 0.6;
  if (software || full) return;
  let took = time();
  if (took > BUDGET) { lighten(); took = time(); }
  if (took > BUDGET) chosen = ratio() * Math.sqrt(BUDGET / took);
}
// Without a graphics card: rough while things move, sharp as soon as they stop.
export function setDraft(on) { const next = on ? 0.6 : 1; if (draft && draft !== next) { draft = next; tell(); return true; } return false; }

// Calls back when the picture should be resized or made cheaper, with how hard the device is struggling (0 to 2).
export function onStrain(listener) { listeners.add(listener); return () => listeners.delete(listener); }
const tell = () => listeners.forEach(listener => listener(strain));

const SLOW = 1000 / 46;   // an average frame longer than this is visibly choppy
const WINDOW = 70;        // frames per measurement
let frames = 0;
let total = 0;
let slow = 0;             // slow windows in a row
let settle = 2500;        // ms to ignore, so page load and scene changes are not mistaken for a slow device
let before = 0;           // the average before the last change, while that change is on trial

// A scene came or went, so frames from before and after can't be compared.
function restart() { frames = total = slow = before = 0; settle = Math.max(settle, 800); }

function govern(gap) {
  if (draft) return;
  if (settle > 0) { settle -= gap; return; }
  // A long pause is a one-off (a garbage collection, a dragged window), not a trend.
  if (gap > 250) return;
  for (const task of tasks) if (task.selfPaced) return;
  frames += 1;
  total += gap;
  if (frames < WINDOW) return;
  const average = total / frames;
  frames = total = 0;
  if (before) {
    // A change that did not help means drawing is not what is slow (or the browser caps the frame rate to save
    // power), so take it back and leave things alone for a while.
    const helped = average < before * 0.92;
    before = 0;
    if (!helped) { strain -= 1; settle = 20000; tell(); return; }
  }
  slow = average > SLOW ? slow + 1 : 0;
  if (slow >= 2 && strain < 2) { before = average; slow = 0; strain += 1; settle = 300; tell(); }
}

/* ───────── Quiet moments ───────── */

// While something needs the whole GPU (a flight in the arcade), the world behind the page holds still.
const holds = new Set();
export const ambientHeld = () => holds.size > 0;
export function holdAmbient() {
  const hold = {};
  holds.add(hold);
  return () => { holds.delete(hold); };
}
