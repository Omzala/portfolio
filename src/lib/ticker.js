// One frame loop for every 3D scene on the page. A scene only runs while it is on screen, and the loop
// watches how long frames really take so the ambient scenes can trade sharpness for smoothness.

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
  const observer = alwaysOn ? null : new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }, { rootMargin: '-1px' });
  observer?.observe(target);
  document.addEventListener('visibilitychange', sync);
  sync();
  return () => {
    if (tasks.has(task)) remove(task);
    observer?.disconnect();
    document.removeEventListener('visibilitychange', sync);
  };
}

/* ───────── Render quality ───────── */

// Shares of the full render resolution. Everyone starts at 1; it only drops when frames keep running late.
const SCALES = [1, 0.8, 0.62, 0.5];
const SLOW = 1000 / 48;   // an average frame longer than this is visibly choppy
const WINDOW = 60;        // frames per measurement
const listeners = new Set();
let level = 0;
let frames = 0;
let total = 0;
let settle = 1500;        // ms to ignore, so page load and scene changes are not mistaken for a slow GPU
let before = 0;           // the average before the last drop, while that drop is on trial
let undo = false;         // the trial was cut short, so take the drop back on the next frame

export const renderScale = () => SCALES[level];
export function onRenderScale(listener) { listeners.add(listener); return () => listeners.delete(listener); }

function setLevel(next) {
  level = next;
  listeners.forEach(listener => listener(SCALES[level]));
}
// A scene came or went, so frames from before and after can't be compared.
function restart() { undo ||= before > 0; frames = total = before = 0; settle = Math.max(settle, 600); }

// For machines drawing WebGL on the CPU (hardware acceleration switched off): skip straight to the lightest setting.
export function dropToLightestScale() { if (level < SCALES.length - 1) setLevel(SCALES.length - 1); }

function govern(gap) {
  if (undo) { undo = false; setLevel(level - 1); }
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
    // A drop that did not help means resolution is not what is slow (or the browser caps the frame rate
    // to save power), so give the sharpness back and leave it alone for a while.
    const helped = average < before * 0.92;
    before = 0;
    if (!helped) { setLevel(level - 1); settle = 20000; return; }
  }
  if (average > SLOW && level < SCALES.length - 1) {
    before = average;
    setLevel(level + 1);
    settle = 300;
  }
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
