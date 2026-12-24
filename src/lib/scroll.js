import { cancelFrame, frame } from 'framer-motion';
import Lenis from 'lenis';

let lenis = null;
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ───────── One feel, whatever is doing the scrolling ─────────
   Browsers and mice disagree wildly on how far one notch of a wheel goes, and a free-spinning wheel can throw a
   page ten screens at once. Here a notch is about the same everywhere, and the page never gets more than LEAD of a
   screen ahead of what is on show, so no scene rushes past. Phones keep their own scrolling. */
const NOTCH = 110;
const LEAD = 0.55;
const PACE = 0.55;      // seconds a glide takes for each screen it crosses
const FAR = 2.2;        // screens: anything further is a cut instead of a glide

function even(data) {
  const { event } = data;
  if (event.type !== 'wheel') return true;
  // Firefox counts in lines, and Lenis gives three of them half the distance other browsers do.
  const step = data.deltaY * (event.deltaMode === 1 ? 2 : 1), way = Math.sign(step);
  const room = Math.max(0, window.innerHeight * LEAD - way * (lenis.targetScroll - lenis.animatedScroll));
  data.deltaY = way * Math.min(Math.abs(step), NOTCH, room);
  return true;
}

// Inertia scrolling for the whole page. Returns a cleanup function.
export function startSmoothScroll() {
  if (reduced()) return () => {};
  // Let the chat scroll internally, then pass scrolling back to the page at either edge.
  // `lerp` follows the wheel closely and keeps its speed between ticks; a fixed duration would restart its easing on each one.
  lenis = new Lenis({ lerp: 0.1, smoothWheel: true, allowNestedScroll: true, virtualScroll: even });
  // Steps with Framer Motion's own loop, so the page and everything animated against it move in the same frame.
  const step = ({ timestamp }) => lenis?.raf(timestamp);
  frame.update(step, true);
  return () => { cancelFrame(step); lenis?.destroy(); lenis = null; };
}

// Jumps straight to a page offset.
export function scrollToY(y) {
  if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
  else window.scrollTo({ top: y, behavior: 'instant' });
}

// Travels to a page offset at an even, unhurried pace.
export function glideToY(y) {
  const screens = Math.abs(y - window.scrollY) / window.innerHeight;
  if (lenis) lenis.scrollTo(y, { duration: Math.min(2.6, 0.55 + screens * PACE), force: true });
  else window.scrollTo({ top: y, behavior: reduced() ? 'instant' : 'smooth' });
}

// Goes to a section and moves keyboard focus there, like a native in-page link would. A long way off, the page
// fades out and comes back in at the other end rather than racing through everything in between.
let veil = null;
export function scrollToId(id) {
  const target = document.getElementById(id);
  if (!target) return;
  const offset = () => target.getBoundingClientRect().top + window.scrollY - (parseFloat(getComputedStyle(target).scrollMarginTop) || 0);
  if (Math.abs(offset() - window.scrollY) < window.innerHeight * FAR || reduced()) glideToY(offset());
  else {
    veil?.remove();
    const own = veil = document.body.appendChild(document.createElement('div'));
    own.className = `cut${id === 'home' || id === 'contact' ? ' cut-day' : ''}`;
    own.animate({ opacity: [0, 1] }, { duration: 240, easing: 'ease-in', fill: 'forwards' }).finished.then(() => {
      if (veil !== own) return undefined;
      scrollToY(offset());
      // Two frames for the page and the 3D world to arrive before anyone sees them.
      return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        .then(() => own.animate({ opacity: [1, 0] }, { duration: 560, easing: 'ease-out', fill: 'forwards' }).finished)
        .then(() => own.remove());
    }).catch(() => own.remove());
  }
  if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
  target.focus({ preventScroll: true });
  history.replaceState(null, '', `${location.pathname}${location.search}${id === 'home' ? '' : `#${id}`}`);
}
