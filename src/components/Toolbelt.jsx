import { useEffect, useRef, useState } from 'react';
import { toolbelt } from '../data.js';
import { introDone, introSkipped } from '../lib/intro.js';
import { onScreen, onceOnScreen } from '../lib/onscreen.js';
import { askTilt, onTilt, startTilt, tilt, tiltNeedsAsking } from '../lib/tilt.js';

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// The tools rest on the Kármán line, where space begins. They are solid: they drop in, you can throw them
// about, on a phone they slide whichever way it is tipped, and past this height gravity is optional.
export default function Toolbelt() {
  const box = useRef(null);
  const pills = useRef([]);
  const world = useRef(null);
  const [zeroG, setZeroG] = useState(false);
  // 'still': laid out in rows, for reduced motion or if the physics can't load · 'waiting': out of sight, ready to
  // drop in · 'live'
  const [state, setState] = useState(() => (calm() ? 'still' : 'waiting'));
  const [solid, setSolid] = useState(false);
  const live = state === 'live';
  // Whether the phone says how it is held: 'on' once it does, 'ask' when it stays silent but could be asked.
  const [tips, setTips] = useState('off');
  useEffect(() => {
    startTilt();
    const deaf = onTilt(() => setTips('on')), timer = setTimeout(() => setTips(now => (now === 'off' && tiltNeedsAsking() ? 'ask' : now)), 1200);
    return () => { deaf(); clearTimeout(timer); };
  }, []);
  const ask = () => askTilt().then(() => setTips(now => (now === 'ask' ? 'off' : now)));

  useEffect(() => {
    const element = box.current;
    if (calm()) return undefined;
    let cleanup = () => {};
    let cancelled = false;

    // The tiles are drawn as solid 3D blocks. Like the other scenes that one is made behind the intro curtain, or
    // near the viewport without it, so nothing has to be built while you scroll. Until it is ready, and without
    // WebGL, the page's own flat tiles follow the same bodies.
    let blocks = null;
    const measure = () => pills.current.map((pill, i) => ({ ...toolbelt[i], w: pill.offsetWidth, h: pill.offsetHeight, size: parseFloat(getComputedStyle(pill).fontSize) }));
    const shape = tiles => tiles.map(({ w, h }) => `${w}x${h}`).join();
    const make = async () => {
      try {
        const [{ createToolbelt }] = await Promise.all([import('../three/toolbelt.js'), document.fonts.load('640 1em "Mona Sans Variable"'), import('matter-js').catch(() => {})]);
        if (cancelled) return;
        const tiles = measure(), made = createToolbelt(element, tiles);
        if (!made) return;
        await made.ready;
        if (cancelled) { made.dispose(); return; }
        blocks?.dispose();
        blocks = Object.assign(made, { shape: shape(tiles) });
        setSolid(true);
      } catch { /* the flat tiles stay */ } finally { introDone('toolbelt'); }
    };
    const near = introSkipped() ? onceOnScreen(element, make, '700px') : (make(), () => {});

    const unwatch = onceOnScreen(element, async () => {
      let Matter;
      try { Matter = (await import('matter-js')).default; } catch { setState('still'); setSolid(false); return; }
      if (cancelled) return;
      const { Engine, Bodies, Body, Composite, Constraint } = Matter;
      const engine = Engine.create({ gravity: { x: 0, y: 1 } });
      let { width, height } = element.getBoundingClientRect();
      const wallOptions = { isStatic: true, restitution: 0.4, friction: 0.3 };
      let walls = [];
      const buildWalls = () => {
        Composite.remove(engine.world, walls);
        walls = [
          Bodies.rectangle(width / 2, height + 50, width * 2, 100, wallOptions),
          Bodies.rectangle(width / 2, -50, width * 2, 100, wallOptions),
          Bodies.rectangle(-50, height / 2, 100, height * 4, wallOptions),
          Bodies.rectangle(width + 50, height / 2, 100, height * 4, wallOptions),
        ];
        Composite.add(engine.world, walls);
      };
      buildWalls();
      const bodies = pills.current.map((pill, i) => {
        const w = pill.offsetWidth;
        const h = pill.offsetHeight;
        // Dropped in across the whole width, out of order, a few rows above one another.
        const across = ((i * 5) % pills.current.length + 0.5) / pills.current.length;
        const body = Bodies.rectangle(Math.min(Math.max(across * width, w / 2 + 4), width - w / 2 - 4), 40 + (i % 3) * 34, w, h, { chamfer: { radius: 13 }, restitution: 0.55, friction: 0.08, frictionAir: 0.012, density: 0.002 });
        Body.setAngle(body, (Math.random() - 0.5) * 0.8);
        return { body, pill, w, h };
      });
      Composite.add(engine.world, bodies.map(({ body }) => body));
      setState('live');

      // A window that changed size since then may have changed the tiles too.
      if (blocks && blocks.shape !== shape(measure())) make();

      // Dragging: a spring from the grabbed point to the pointer.
      let grab = null;
      const local = event => { const rect = element.getBoundingClientRect(); return { x: event.clientX - rect.left, y: event.clientY - rect.top }; };
      const down = event => {
        const hit = bodies.find(({ pill }) => pill === event.target.closest('.pill'));
        if (!hit) return;
        event.preventDefault();
        element.setPointerCapture(event.pointerId);
        const point = local(event);
        // pointA is a world-oriented offset from the body's centre; Matter rotates it with the body.
        const offset = { x: point.x - hit.body.position.x, y: point.y - hit.body.position.y };
        grab = Constraint.create({ bodyA: hit.body, pointA: offset, pointB: point, stiffness: 0.12, damping: 0.08, length: 0 });
        Composite.add(engine.world, grab);
        element.classList.add('grabbing');
      };
      const move = event => { if (grab) grab.pointB = local(event); };
      const up = () => { if (grab) { Composite.remove(engine.world, grab); grab = null; element.classList.remove('grabbing'); } };
      element.addEventListener('pointerdown', down);
      element.addEventListener('pointermove', move);
      element.addEventListener('pointerup', up);
      element.addEventListener('pointercancel', up);

      let raf = 0;
      let floating = false;
      let visible = true;
      let last = performance.now();
      let clock = 0;
      const tick = now => {
        const dt = Math.min(now - last, 16.667);
        last = now;
        if (floating) bodies.forEach(({ body }) => {
          if (Math.random() < 0.02) Body.applyForce(body, body.position, { x: (Math.random() - 0.5) * 0.004 * body.mass, y: (Math.random() - 0.5) * 0.004 * body.mass });
        });
        // Down is wherever it really is.
        else if (tilt.live) { engine.gravity.x = tilt.down.x * 1.2; engine.gravity.y = tilt.down.y * 1.2; }
        Engine.update(engine, dt);
        clock += dt / 1000;
        blocks?.draw(bodies.map(({ body }) => body), dt / 1000, clock, floating);
        bodies.forEach(({ body, pill, w, h }) => { pill.style.transform = `translate3d(${body.position.x - w / 2}px, ${body.position.y - h / 2}px, 0) rotate(${body.angle}rad)`; });
        raf = requestAnimationFrame(tick);
      };
      const sync = () => {
        const run = visible && !document.hidden;
        if (run && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
        if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
      };
      const unfollow = onScreen(element, seen => { visible = seen; sync(); });
      document.addEventListener('visibilitychange', sync);
      const resize = new ResizeObserver(() => {
        ({ width, height } = element.getBoundingClientRect());
        blocks?.resize();
        buildWalls();
        bodies.forEach(({ body }) => { if (body.position.x > width - 20 || body.position.y > height) Body.setPosition(body, { x: Math.min(body.position.x, width - 60), y: 40 }); });
      });
      resize.observe(element);
      sync();
      world.current = { setGravity: value => { floating = !value; engine.gravity.x = 0; engine.gravity.y = value; bodies.forEach(({ body }) => Body.setVelocity(body, { x: (Math.random() - 0.5) * 4, y: value ? 0 : -3 - Math.random() * 4 })); } };
      cleanup = () => {
        cancelAnimationFrame(raf);
        unfollow();
        resize.disconnect();
        document.removeEventListener('visibilitychange', sync);
        element.removeEventListener('pointerdown', down);
        element.removeEventListener('pointermove', move);
        element.removeEventListener('pointerup', up);
        element.removeEventListener('pointercancel', up);
        Composite.clear(engine.world, false);
        Engine.clear(engine);
        world.current = null;
      };
    }, '0px 0px -20% 0px');
    return () => { cancelled = true; near(); unwatch(); cleanup(); blocks?.dispose(); };
  }, []);

  const toggle = () => { world.current?.setGravity(zeroG ? 1 : 0); setZeroG(!zeroG); };

  return <div className={solid ? 'toolbelt solid' : 'toolbelt'}>
    <ul className="sr-only">{toolbelt.map(({ label }) => <li key={label}>{label}</li>)}</ul>
    <div className={`pill-box ${state}`} ref={box} data-cursor={live ? 'Throw' : undefined} aria-hidden="true">
      {toolbelt.map(({ label, tone }, i) => <span key={label} className={`pill pill-${tone}`} ref={node => { pills.current[i] = node; }}>{label}</span>)}
    </div>
    <div className="karman">
      <p className="shell"><span>The Kármán line, 100 km up. My tools work on both sides of it.{tips === 'on' && ' Tip your phone and they slide.'}</span>
        <button type="button" className="switch" role="switch" aria-checked={zeroG} onClick={toggle} disabled={!live}>Zero-G <i className="switch-track"><i className="switch-thumb" /></i></button>
        {tips === 'ask' && <button type="button" className="switch" role="switch" aria-checked={false} onClick={ask} disabled={!live}>Tilt <i className="switch-track"><i className="switch-thumb" /></i></button>}</p>
    </div>
  </div>;
}
