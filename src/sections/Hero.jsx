import { useLayoutEffect, useRef, useState } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { ArrowDown, ArrowUpRight, Gamepad2 } from 'lucide-react';
import { Magnetic, ease } from '../components/ui.jsx';
import RaccoonArt from '../components/RaccoonArt.jsx';
import { banditLines } from '../data.js';

// The name and Bandit live in the 3D world behind this section; the page only adds what they can't say.
// Without WebGL the same scene is drawn flat, with the name as text.
export default function Hero({ ready, world, flat, follow }) {
  const [pokes, setPokes] = useState(0);
  const button = useRef(null);
  const bubble = useRef(null);
  const poke = () => { setPokes(count => count + 1); world?.poke(); };

  // The world reports where Bandit is on screen; a real button sits over Bandit, and the bubble beside the helmet.
  // A layout effect, because it has to let go in the same step as the page turns flat: the world can draw a last
  // frame or two after that.
  useLayoutEffect(() => {
    if (flat) return undefined;
    follow.current = (x, y, size, standing) => {
      const show = standing ? 'on' : 'off';
      if (button.current.dataset.show !== show) { button.current.dataset.show = show; bubble.current.dataset.show = show; button.current.tabIndex = standing ? 0 : -1; }
      if (!standing) return;
      button.current.style.width = `${(size * 0.72).toFixed(1)}px`;
      button.current.style.height = `${size.toFixed(1)}px`;
      button.current.style.transform = `translate3d(${(x - size * 0.36).toFixed(1)}px, ${(y - size * 0.35).toFixed(1)}px, 0)`;
      // The bubble opens to the right, unless that would run off the screen.
      const left = x + size * 0.3 + bubble.current.firstChild.offsetWidth > window.innerWidth - 12;
      bubble.current.dataset.side = left ? 'left' : 'right';
      bubble.current.style.transform = `translate3d(${(x + size * (left ? -0.3 : 0.3)).toFixed(1)}px, ${(y - size * 0.42).toFixed(1)}px, 0)`;
    };
    return () => { follow.current = null; };
  }, [follow, flat]);

  // The words clear off as the climb begins, before the ground tilts up behind them.
  const { scrollY } = useScroll();
  const fade = useTransform(scrollY, value => 1 - Math.min(1, value / (window.innerHeight * 0.38)));

  const rise = delay => ({ initial: { opacity: 0, y: 24 }, animate: ready ? { opacity: 1, y: 0 } : {}, transition: { duration: 1, ease, delay } });
  return <section id="home" className={flat ? 'hero hero-flat' : 'hero'}>
    <h1 className={flat ? 'hero-name' : 'sr-only'}>Om Zala</h1>
    {flat && <div className="hero-moon" aria-hidden="true" />}
    {flat && <RaccoonArt className="hero-raccoon" />}
    {/* Keyed, so that going flat mid-visit starts these two afresh, without the places the world gave them. */}
    <button key={`poke-${flat}`} type="button" className="bandit-button" ref={button} data-show={flat ? 'flat' : 'off'} aria-label="Poke Bandit, the raccoon astronaut" data-cursor="Poke" onClick={poke} />
    <div key={`bubble-${flat}`} className="bubble-spot" ref={bubble} data-show={flat ? 'flat' : 'off'}><p className="bubble" aria-live="polite" key={pokes}>{banditLines[pokes % banditLines.length]}</p></div>
    <motion.div className="hero-foot shell" style={{ opacity: fade }}>
      <motion.div className="hero-copy" {...rise(1.5)}>
        <p className="hero-status"><i className="live-dot" aria-hidden="true" /> Open to full stack and MERN roles</p>
        <p>Full stack developer from Vadodara, India. I build delightful MERN apps with a sprinkle of AI, and sweat the tiny details.</p>
        <div className="actions">
          <Magnetic><a className="btn btn-ink" href="#work">See the work <ArrowUpRight size={18} aria-hidden="true" /></a></Magnetic>
          <Magnetic><a className="btn btn-line" href="#arcade"><Gamepad2 size={18} aria-hidden="true" /> Play the arcade</a></Magnetic>
        </div>
      </motion.div>
      <motion.a className="hero-cue" href="#about" {...rise(1.8)}>Scroll to lift off <ArrowDown size={18} aria-hidden="true" /></motion.a>
    </motion.div>
  </section>;
}
