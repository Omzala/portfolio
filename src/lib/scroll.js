import { cancelFrame, frame } from 'framer-motion';
import Lenis from 'lenis';

let lenis = null;
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Inertia scrolling for the whole page. Returns a cleanup function.
export function startSmoothScroll() {
  if (reduced()) return () => {};
  // Let the chat scroll internally, then pass scrolling back to the page at either edge.
  // `lerp` follows the wheel closely and keeps its speed between ticks; a fixed duration would restart its easing on each one.
  lenis = new Lenis({ lerp: 0.12, smoothWheel: true, allowNestedScroll: true });
  // Steps with Framer Motion's own loop, so the page and everything animated against it move in the same frame.
  const step = ({ timestamp }) => lenis?.raf(timestamp);
  frame.update(step, true);
  return () => { cancelFrame(step); lenis?.destroy(); lenis = null; };
}

// Glides to a section and moves keyboard focus there, like a native in-page link would.
export function scrollToId(id) {
  const target = document.getElementById(id);
  if (!target) return;
  if (lenis) lenis.scrollTo(target, { duration: 1.4 });
  else target.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth' });
  if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
  target.focus({ preventScroll: true });
  history.replaceState(null, '', `${location.pathname}${location.search}${id === 'home' ? '' : `#${id}`}`);
}

// Jumps straight to a page offset.
export function scrollToY(y) {
  if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
  else window.scrollTo({ top: y, behavior: 'instant' });
}

// Travels to a page offset at an even, unhurried pace.
export function glideToY(y) {
  const distance = Math.abs(y - window.scrollY) / window.innerHeight;
  if (lenis) lenis.scrollTo(y, { duration: Math.min(2.2, 0.8 + distance * 0.35), force: true });
  else window.scrollTo({ top: y, behavior: reduced() ? 'instant' : 'smooth' });
}
