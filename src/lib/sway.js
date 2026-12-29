import { useEffect, useRef } from 'react';
import { cancelFrame, frame } from 'framer-motion';
import { onScreen } from './onscreen.js';
import { tilt } from './tilt.js';

// Gives flat pieces of the page a body. Each one leans towards the pointer, or with the phone in the hand, and tips
// as it passes through the screen, like something on the rim of a large wheel. One loop for all of them: it reads
// every position first and sets every transform after, and rests while none of them is in view.
const pieces = new Set();
const pointer = { x: 0, y: 0, live: false };
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const follow = event => { if (event.pointerType !== 'touch') Object.assign(pointer, { x: event.clientX, y: event.clientY, live: true }); };

const read = () => pieces.forEach(piece => { const { left, top, width, height } = piece.element.parentElement.getBoundingClientRect(); piece.x = left + width / 2; piece.y = top + height / 2; });
const render = ({ delta }) => {
  const { innerWidth, innerHeight } = window, ease = 1 - Math.exp(-Math.min(delta, 60) / 110);
  pieces.forEach(piece => {
    const { element, nod, turn, spin } = piece, high = Math.max(-1, Math.min(1, (piece.y - innerHeight / 2) / (innerHeight / 2)));
    const sideways = tilt.live ? tilt.x : pointer.live ? (pointer.x - piece.x) / innerWidth : 0, upright = tilt.live ? -tilt.y * 0.5 : pointer.live ? (pointer.y - piece.y) / innerHeight : 0;
    const rx = -high * nod - upright * turn * 0.7, ry = sideways * turn + spin.value;
    // The first time it takes up its position at once; from then on it follows.
    piece.rx = piece.rx === undefined ? rx : piece.rx + (rx - piece.rx) * ease;
    piece.ry = piece.ry === undefined ? ry : piece.ry + (ry - piece.ry) * ease;
    const next = `perspective(${piece.far}px) rotateX(${piece.rx.toFixed(2)}deg) rotateY(${piece.ry.toFixed(2)}deg)`;
    if (next !== piece.set) { piece.set = next; element.style.transform = next; }
  });
};
function join(piece) {
  if (!pieces.size) { window.addEventListener('pointermove', follow, { passive: true }); frame.read(read, true); frame.render(render, true); }
  pieces.add(piece);
}
function leave(piece) {
  if (!pieces.delete(piece) || pieces.size) return;
  window.removeEventListener('pointermove', follow);
  cancelFrame(read); cancelFrame(render);
}

// Put the returned ref on an element that nothing else transforms. `nod` is how far it tips between the middle and
// the edge of the screen and `turn` how far it follows the pointer, both in degrees. `spin.value` is added on top.
const STILL = { value: 0 };
export function useSway({ nod = 6, turn = 10, far = 900, spin = STILL } = {}) {
  const ref = useRef(null);
  useEffect(() => {
    if (calm()) return undefined;
    const piece = { element: ref.current, nod, turn, far, spin, x: 0, y: 0 };
    const stop = onScreen(ref.current.parentElement, seen => (seen ? join(piece) : leave(piece)));
    return () => { stop(); leave(piece); };
  }, [nod, turn, far, spin]);
  return ref;
}
