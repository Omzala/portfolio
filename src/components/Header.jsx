import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, MessageCircle, X } from 'lucide-react';
import { Magnetic, ease, useJourney } from './ui.jsx';
import { Helmet } from './RaccoonArt.jsx';
import { email, github, linkedin, whatsapp } from '../data.js';
import { chapterAt, heightAt, placeAt, readHeight } from '../lib/journey.js';

export const sections = [['Home', 'home'], ['About', 'about'], ['Work', 'work'], ['Arcade', 'arcade'], ['Contact', 'contact']];
// Where on the trip each of them is, just as the altimeter will read on getting there.
const stops = () => sections.map(([label, id]) => {
  const chapter = id === 'home' ? 0 : chapterAt(document.getElementById(id).getBoundingClientRect().top + window.scrollY);
  return { label, id, height: readHeight(heightAt(chapter)).join(' '), place: placeAt(chapter) };
});

export function useIST() {
  const [time, setTime] = useState('');
  useEffect(() => {
    const format = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' });
    const update = () => setTime(format.format(new Date()));
    update();
    const interval = setInterval(update, 15000);
    return () => clearInterval(interval);
  }, []);
  return time;
}

export default function Header({ ready }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState('home');
  const [scrolled, setScrolled] = useState(false);
  const [dawn, setDawn] = useState(false);
  const [away, setAway] = useState(false);
  const before = useRef(0);
  // The page ends in daylight, so the header trades its night colours for ink on white on the way down.
  useJourney(chapter => {
    setDawn(chapter > 4.97);
    // On a phone held sideways it would hide a fifth of the page, so there it leaves on the way down and comes
    // back as soon as you scroll up.
    const y = window.scrollY, moved = y - before.current;
    if (Math.abs(moved) > 6) { before.current = y; setAway(moved > 0 && y > 80); }
    setScrolled(window.scrollY > window.innerHeight * 0.5);
    // The section you are in is the last one whose top has passed the middle of the screen. The way home has no link of its own.
    setActive([...sections.slice(0, -1).map(([, id]) => id), 'origin', 'contact'].findLast(id => document.getElementById(id)?.getBoundingClientRect().top <= window.innerHeight * 0.45) ?? 'home');
  });

  useEffect(() => {
    if (!open) return;
    const close = event => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', close);
    document.documentElement.classList.add('menu-open');
    return () => { document.removeEventListener('keydown', close); document.documentElement.classList.remove('menu-open'); };
  }, [open]);

  return <motion.header className={`site-header${scrolled ? ' scrolled' : ''}${dawn ? ' dawn' : ''}${away ? ' away' : ''}`} initial={{ y: -90, opacity: 0 }} animate={ready ? { y: 0, opacity: 1 } : {}} transition={{ duration: 1, ease, delay: 1.1 }}>
    <a className="logo" href="#home" aria-label="Om Zala, back to top"><Helmet size={34} /><span className="logo-text">Om Zala</span></a>
    <nav className="nav-desktop" aria-label="Main navigation">
      {sections.map(([label, id]) => <a key={id} href={`#${id}`} className={active === id ? 'active' : ''} aria-current={active === id ? 'true' : undefined}>
        {label}
        {active === id && <motion.i className="nav-mark" layoutId="nav-mark" transition={{ type: 'spring', stiffness: 380, damping: 32 }} />}
      </a>)}
    </nav>
    <div className="header-end">
      <Magnetic className="nav-cta"><a className="btn btn-small btn-salt" href="#contact">Let's talk</a></Magnetic>
      <button type="button" className="icon-btn menu-btn" aria-expanded={open} aria-controls="mobile-menu" aria-label={open ? 'Close navigation' : 'Open navigation'} onClick={() => setOpen(value => !value)}>{open ? <X size={22} /> : <Menu size={22} />}</button>
    </div>
    {createPortal(<AnimatePresence>
      {open && <motion.div id="mobile-menu" className="mobile-menu" initial={{ clipPath: 'inset(0% 0% 100% 0%)' }} animate={{ clipPath: 'inset(0% 0% 0% 0%)' }} exit={{ clipPath: 'inset(0% 0% 100% 0%)' }} transition={{ duration: 0.6, ease }}>
        <nav aria-label="Mobile navigation">
          {stops().map(({ label, id, height, place }, i) => <motion.a key={id} href={`#${id}`} className={active === id ? 'active' : ''} aria-current={active === id ? 'true' : undefined} onClick={() => setOpen(false)} initial={{ rotateX: -96, opacity: 0 }} animate={{ rotateX: 0, opacity: 1 }} transition={{ delay: 0.16 + i * 0.075, type: 'spring', stiffness: 190, damping: 15, mass: 0.8, opacity: { delay: 0.16 + i * 0.075, duration: 0.12 } }}>
            <span>{active === id && <Helmet size={30} />}{label}</span>
            <span className="stop" aria-hidden="true"><b>{height}</b>{place}</span>
          </motion.a>)}
        </nav>
        <div className="mobile-menu-foot">
          <a className="btn btn-madder btn-wide" href={whatsapp} target="_blank" rel="noopener noreferrer"><MessageCircle size={19} aria-hidden="true" /> Chat on WhatsApp</a>
          <span><a href={`mailto:${email}`}>{email}</a><a href={github} target="_blank" rel="noreferrer">GitHub</a><a href={linkedin} target="_blank" rel="noreferrer">LinkedIn</a></span>
        </div>
      </motion.div>}
    </AnimatePresence>, document.body)}
  </motion.header>;
}
