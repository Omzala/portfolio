import { useEffect, useRef } from 'react';
import { motion, usePresence } from 'framer-motion';
import { Helmet } from './RaccoonArt.jsx';
import { introReady, onIntroProgress } from '../lib/intro.js';

// The curtain is the night before the scene is lit. A thread of light grows along the horizon as the 3D
// scenes finish loading, with Bandit riding its tip; then the dark parts above and below it.
export default function Preloader({ onDone }) {
  const [present, remove] = usePresence();
  const root = useRef(null);
  const line = useRef(null);
  const rider = useRef(null);

  useEffect(() => {
    let raf = 0, live = true, shown = 0, target = 0.12, last = performance.now(), full = false;
    const stop = onIntroProgress(share => { target = Math.max(target, 0.12 + share * 0.8); });
    introReady().then(() => { target = 1; full = true; });
    const tick = now => {
      if (!live) return;
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      // Creeps between jobs so it never looks stuck, and always runs the last stretch at a steady pace.
      if (!full) target = Math.min(0.94, target + dt * 0.02);
      shown += Math.min((target - shown) * (1 - Math.exp(-5 * dt)), dt * 1.5);
      if (full && shown > 0.995) shown = 1;
      line.current.style.transform = `scaleX(${shown})`;
      rider.current.style.transform = `translate3d(${shown * 100}vw, 0, 0)`;
      if (shown === 1) onDone();
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { live = false; stop(); cancelAnimationFrame(raf); };
  }, [onDone]);

  // Both halves move on the compositor, so the reveal is smooth while the scene behind it starts up.
  useEffect(() => {
    if (present) return undefined;
    const timing = { duration: 1150, easing: 'cubic-bezier(0.76, 0, 0.18, 1)', fill: 'forwards' };
    const [above, below] = root.current.querySelectorAll('.curtain');
    above.animate([{ transform: 'none' }, { transform: 'translateY(-101%)' }], timing);
    below.animate([{ transform: 'none' }, { transform: 'translateY(101%)' }], timing);
    root.current.querySelector('.thread').animate([{ opacity: 1 }, { opacity: 0 }], { ...timing, duration: 700 });
    const timer = setTimeout(remove, 1170);
    return () => clearTimeout(timer);
  }, [present, remove]);

  return <motion.div className="preloader" role="status" aria-label="Loading" ref={root}>
    <i className="curtain curtain-above" /><i className="curtain curtain-below" />
    <div className="thread">
      <i className="thread-line" ref={line} />
      <span className="thread-rider" ref={rider}><Helmet size={44} /></span>
      <span className="thread-label">Preparing for launch</span>
    </div>
  </motion.div>;
}
