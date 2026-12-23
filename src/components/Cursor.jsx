import { useEffect, useRef } from 'react';

// A dot that tracks exactly and a ring that trails it; [data-cursor] elements put a label in the ring.
// Cards under the pointer catch its light: --mx/--my place their glow and rim (see "Ambient details" in the CSS).
// It runs on any device with a mouse or trackpad, touchscreen laptops included; with reduced motion the
// ring sits on the dot instead of trailing it.
export default function Cursor() {
  const dot = useRef(null);
  const ring = useRef(null);
  const label = useRef(null);
  useEffect(() => {
    if (!window.matchMedia('(any-pointer: fine)').matches) return;
    const follow = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0.2;
    document.documentElement.classList.add('has-cursor');
    let x = -100, y = -100, rx = x, ry = y, raf = 0, last = 0, scanned = 0, target = null, rescan = false;
    // Label, hover state and card light all follow whatever element is under the pointer.
    const inspect = target => {
      const labelled = target?.closest?.('[data-cursor]');
      // Set directly rather than through React, which would rewrite the class list and drop `on`.
      ring.current.classList.toggle('labelled', Boolean(labelled));
      if (labelled) label.current.textContent = labelled.getAttribute('data-cursor');
      ring.current.classList.toggle('hover', Boolean(target?.closest?.('a, button, input, textarea, label, [role="application"]')));
      const card = target?.closest?.('.card, .pcard');
      if (card) {
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${x - rect.left}px`);
        card.style.setProperty('--my', `${y - rect.top}px`);
      }
    };
    // The loop only runs while there is something to move, and stops once the ring has caught up.
    const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
    const move = event => {
      // Fingers on a touchscreen laptop don't need a cursor.
      if (event.pointerType === 'touch') { leave(); return; }
      x = event.clientX; y = event.clientY;
      dot.current.classList.add('on');
      ring.current.classList.add('on');
      target = event.target;
      wake();
    };
    // Scrolling or a click (opening a project, say) puts new content under a still pointer, so look again,
    // a few times a second at most.
    const recheck = () => { if (x >= 0) { rescan = true; wake(); } };
    const leave = () => { dot.current.classList.remove('on'); ring.current.classList.remove('on'); };
    const down = () => ring.current.classList.add('down');
    const up = () => ring.current.classList.remove('down');
    const tick = now => {
      if (target) { inspect(target); target = null; }
      else if (rescan && now - scanned > 120) { rescan = false; scanned = now; inspect(document.elementFromPoint(x, y)); }
      // The same trail at any refresh rate.
      const ease = 1 - Math.pow(1 - follow, Math.max(0, now - last) / 16.67);
      last = now;
      rx += (x - rx) * ease; ry += (y - ry) * ease;
      if (Math.abs(x - rx) + Math.abs(y - ry) < 0.1) { rx = x; ry = y; }
      dot.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      ring.current.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      raf = rescan || rx !== x || ry !== y ? requestAnimationFrame(tick) : 0;
    };
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('scroll', recheck, { passive: true });
    window.addEventListener('click', recheck);
    window.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    document.addEventListener('pointerleave', leave);
    return () => {
      cancelAnimationFrame(raf);
      document.documentElement.classList.remove('has-cursor');
      window.removeEventListener('pointermove', move);
      window.removeEventListener('scroll', recheck);
      window.removeEventListener('click', recheck);
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      document.removeEventListener('pointerleave', leave);
    };
  }, []);
  return <>
    <div className="cursor-dot" ref={dot} aria-hidden="true" />
    <div className="cursor-ring" ref={ring} aria-hidden="true"><span ref={label} /></div>
  </>;
}
