import { useEffect, useRef, useState } from 'react';
import { FadeUp, RevealText, writeDigits } from '../components/ui.jsx';
import { introDone, introSkipped } from '../lib/intro.js';
import { onceOnScreen } from '../lib/onscreen.js';
import { useTurn } from '../lib/turn.js';

// Bandit's mothership cruises through a wide band below the arcade, with Bandit at the controls: it glides
// across as the page scrolls past, escorted by two shuttles, beaming scrap up into its hangar.
export default function Mothership() {
  const stage = useRef(null);
  const speed = useRef(null);
  const scrap = useRef(null);
  const [failed, setFailed] = useState(false);
  const helm = useRef({ drag: 0 }).current;
  const turn = useTurn(helm, 'drag', 0.008);

  // Like the arcade, the scene boots behind the intro curtain, or near the viewport without it.
  useEffect(() => {
    const element = stage.current;
    let cancelled = false;
    let ship = null;
    const boot = async () => {
      try {
        const { createMothership } = await import('../three/mothership.js');
        if (cancelled) return;
        ship = await createMothership(element, { helm, onSpeed: text => writeDigits(speed.current, text), onScrap: text => writeDigits(scrap.current, text) });
        if (!ship) { setFailed(true); return; }
        if (cancelled) { ship.dispose(); return; }
        if (import.meta.env.DEV) window.__ship = ship;
        await ship.ready;
      } catch { setFailed(true); }
      finally { introDone('mothership'); }
    };
    let unwatch = () => {};
    if (introSkipped()) unwatch = onceOnScreen(element, boot, '600px');
    else boot();
    return () => { cancelled = true; unwatch(); ship?.dispose(); };
  }, [helm]);

  return <section id="mothership" className="bay" aria-label="Bandit's mothership, the Trash Panda">
    <div className="bay-stage" ref={stage} aria-hidden="true" />
    {!failed && <div className="bay-grab" data-cursor="Turn" aria-hidden="true" {...turn} />}
    <div className="bay-inner shell">
      <div className="bay-copy">
        <RevealText>Home base, the Trash Panda</RevealText>
        <FadeUp as="p" className="lede">Bandit’s mothership. Every bit of scrap you grab in the arcade gets beamed up into its hangar.</FadeUp>
      </div>
      <FadeUp as="dl" className="bay-telemetry">
        {!failed && <div><dt>Velocity</dt><dd ref={speed} /></div>}
        {!failed && <div><dt>Scrap hauled</dt><dd ref={scrap} /></div>}
        <div><dt>Status</dt><dd>{failed ? 'Out of range' : 'Cruising'}</dd></div>
      </FadeUp>
    </div>
  </section>;
}
