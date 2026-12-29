import { useEffect, useRef } from 'react';
import { introDone } from '../lib/intro.js';

// Mounts the 3D world behind the page. `arrived` opens the scene once the curtain lifts, `onReady` hands the
// world over to the hero, and `onFail` lets the page switch to its flat version, now or later.
export default function World({ arrived, instant, onReady, onFail, onBandit, onLetter }) {
  const host = useRef(null);
  const world = useRef(null);
  const wants = useRef(false);
  wants.current = arrived;
  const track = useRef(onBandit);
  track.current = onBandit;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { createWorld } = await import('./world/world.js');
        const made = await createWorld(host.current, { onBandit: (...at) => track.current?.(...at), onLetter, onLost: onFail });
        if (cancelled) { made?.dispose(); return; }
        if (!made) { onFail(); return; }
        world.current = made;
        if (import.meta.env.DEV) window.__world = made;
        onReady(made);
        if (wants.current) made.arrive(instant);
      } catch (error) {
        if (import.meta.env.DEV) console.error(error);
        if (!cancelled) onFail();
      } finally { introDone('world'); }
    })();
    return () => { cancelled = true; world.current?.dispose(); world.current = null; };
  }, [instant, onReady, onFail, onLetter]);

  useEffect(() => { if (arrived) world.current?.arrive(instant); }, [arrived, instant]);

  return <div className="world" ref={host} aria-hidden="true" />;
}
