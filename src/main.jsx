import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import '@fontsource/rozha-one/latin-400.css';
import '@fontsource/hind-vadodara/latin-400.css';
import '@fontsource/hind-vadodara/latin-500.css';
import '@fontsource/hind-vadodara/latin-600.css';
import Altimeter from './components/Altimeter.jsx';
import Cursor from './components/Cursor.jsx';
import Header from './components/Header.jsx';
import Preloader from './components/Preloader.jsx';
import Hero from './sections/Hero.jsx';
import About from './sections/About.jsx';
import Work from './sections/Work.jsx';
import Arcade from './sections/Arcade.jsx';
import Mothership from './sections/Mothership.jsx';
import { Contact, Footer } from './sections/Contact.jsx';
import World from './three/World.jsx';
import { introSkipped } from './lib/intro.js';
import { scrollToId, startSmoothScroll } from './lib/scroll.js';
import './styles.css';

const instant = introSkipped();

function App() {
  const [loading, setLoading] = useState(!instant);
  const [world, setWorld] = useState(null);
  // `flat` is the page without WebGL: the same trip, painted in CSS.
  const [flat, setFlat] = useState(false);
  const follow = useRef(null);
  const done = useCallback(() => setLoading(false), []);
  const fail = useCallback(() => setFlat(true), []);
  const onBandit = useCallback((...at) => follow.current?.(...at), []);

  useEffect(() => startSmoothScroll(), []);
  useEffect(() => { document.documentElement.classList.toggle('flat', flat); }, [flat]);
  // In-page links glide through Lenis and move focus to the section they name.
  useEffect(() => {
    const onClick = event => {
      const link = event.target.closest?.('a[href^="#"]');
      if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey) return;
      const id = link.getAttribute('href').slice(1);
      if (!id || !document.getElementById(id)) return;
      event.preventDefault();
      scrollToId(id);
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  return <MotionConfig reducedMotion="user">
    <a className="skip-link" href="#main">Skip to content</a>
    <AnimatePresence>{loading && <Preloader key="preloader" onDone={done} />}</AnimatePresence>
    {!flat && <World arrived={!loading} instant={instant} onReady={setWorld} onFail={fail} onBandit={onBandit} />}
    <Cursor />
    <Header ready={!loading} />
    <main id="main">
      <Hero ready={!loading} world={world} flat={flat} follow={follow} />
      {/* Empty stretches of scroll that belong to the camera: up through the clouds, and back down at the end. */}
      <div id="climb" aria-hidden="true" />
      <About />
      <Work flat={flat} />
      <Arcade />
      <Mothership />
      <div id="reentry" aria-hidden="true" />
      <Contact onSent={() => world?.poke()} />
    </main>
    <Footer flat={flat} />
    <Altimeter />
  </MotionConfig>;
}

createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);
