// Follows whether `element` is on screen, with the screen grown or shrunk by `rootMargin`. Returns a function
// that stops. A busy browser can report several changes in one go, oldest first; only the last is still true.
export function onScreen(element, listener, rootMargin = '0px') {
  const observer = new IntersectionObserver(entries => listener(entries.at(-1).isIntersecting), { rootMargin });
  observer.observe(element);
  return () => observer.disconnect();
}

// Calls `start` once, the first time `element` comes on screen. The function it returns calls that off.
export function onceOnScreen(element, start, rootMargin) {
  const stop = onScreen(element, seen => { if (seen) { stop(); start(); } }, rootMargin);
  return stop;
}
