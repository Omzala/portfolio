import { useCallback, useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { ArrowDownToLine } from 'lucide-react';
import { FadeUp, Magnetic, RevealText } from '../components/ui.jsx';
import Patch from '../components/Patch.jsx';
import Terminal from '../components/Terminal.jsx';
import Toolbelt from '../components/Toolbelt.jsx';
import { experience, layers, resume } from '../data.js';
import { glideToY } from '../lib/scroll.js';
import { useSway } from '../lib/sway.js';
import { useTurn } from '../lib/turn.js';
import { live } from '../three/world/live.js';

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
// How much of a screen each layer gets to itself, and the pause before the first and after the last, in layers.
const STEP = 0.55;
const BEFORE = 0.35;
const AFTER = 0.55;

function LocalTime() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const timer = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(timer); }, []);
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now).map(({ type, value }) => [type, value]));
  const hour = Number(parts.hour);
  const mood = hour < 6 ? 'probably asleep' : hour < 10 ? 'on my first coffee' : hour < 19 ? 'shipping code' : 'building something late';
  return <p className="local-time"><b>{parts.hour}<i className="colon">:</i>{parts.minute}</b><span>in Vadodara right now. I’m {mood}.</span></p>;
}

// The heading, taken literally: a stage pins to the screen while scrolling drops the layers of a product onto one
// another in 3D, and the words beside it say what each one is.
function Stack({ flat }) {
  const [layer, setLayer] = useState(-1);
  const wrap = useRef(null);
  const reduce = useReducedMotion();
  const steps = layers.length + BEFORE + AFTER;

  useEffect(() => {
    const measure = () => {
      const rect = wrap.current.getBoundingClientRect(), pinned = wrap.current.firstElementChild.offsetHeight;
      const exact = clamp(clamp(-rect.top / Math.max(1, rect.height - pinned), 0, 1) * steps - BEFORE, 0, layers.length);
      const progress = reduce ? Math.round(exact) : exact, now = progress < 0.12 ? -1 : Math.min(layers.length, Math.ceil(progress - 0.12)) - 1;
      Object.assign(live.about, { top: rect.top > 0 ? rect.top : Math.min(0, rect.bottom - pinned), progress, layer: now });
      setLayer(now);
    };
    // How much of the stage is free for the model when the words sit below it, as on phones.
    const place = () => {
      const [pin, side] = ['.about-pin', '.about-side'].map(name => wrap.current.querySelector(name).getBoundingClientRect());
      live.about.band = side.width > pin.width * 0.7 ? [68, side.top - pin.top - 6] : null;
      measure();
    };
    place();
    live.about.measure = measure;
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', place);
    return () => { Object.assign(live.about, { measure: null, top: Infinity }); window.removeEventListener('scroll', measure); window.removeEventListener('resize', place); };
  }, [reduce, steps]);

  const go = useCallback(i => {
    const rect = wrap.current.getBoundingClientRect(), pinned = wrap.current.firstElementChild.offsetHeight;
    glideToY(window.scrollY + rect.top + ((i + 1 + BEFORE) / steps) * (rect.height - pinned));
  }, [steps]);
  const turn = useTurn(live.about, 'drag', 0.009);

  return <div id="about-stage" className="about-stage" ref={wrap} style={{ '--steps': steps, '--step': STEP }}>
    <div className="about-pin">
      <div className="about-grab" data-cursor={flat ? undefined : 'Turn'} aria-hidden="true" {...turn}>
        {flat && <span className="flat-stack">{layers.map(({ name, color }, i) => <i key={name} className={i <= layer ? 'in' : ''} style={{ '--tone': color, '--i': i }} />)}</span>}
      </div>
      <div className={layer < 0 ? 'about-side opening' : 'about-side'}>
        <div className="about-intro">
          <RevealText>From the first schema to the last pixel</RevealText>
          <FadeUp as="p" className="lede">I’m Om. I take web products from end to end, one layer on top of the next.</FadeUp>
        </div>
        <ol className="layers">
          {layers.map(({ name, color, text, tools }, i) => <li key={name} className={i === layer ? 'layer on' : i < layer ? 'layer in' : 'layer'} style={{ '--tone': color }}>
            <button type="button" aria-current={i === layer ? 'step' : undefined} onClick={() => go(i)} onFocus={event => { if (event.target.matches(':focus-visible')) go(i); }}><i className="slab" aria-hidden="true" />{name}</button>
            <div className="layer-more"><div>
              <p>{text}</p>
              <p className="layer-tools">{tools.map(tool => <span key={tool}>{tool}</span>)}</p>
            </div></div>
          </li>)}
        </ol>
      </div>
    </div>
  </div>;
}

function Mission({ item: { patch, motto, role, place, from, to, note }, i }) {
  const sway = useSway({ nod: 9, turn: 7, far: 1100 });
  return <FadeUp as="li" className="mission" delay={i * 0.08}>
    <div className="mission-card" ref={sway}>
      <Patch kind={patch} motto={motto} />
      <div>
        <span className="log-when">{from ? `${from} – ${to}` : to}</span>
        <strong>{role}</strong>
        <span className="log-where">{place}</span>
      </div>
      {note && <p>{note}</p>}
    </div>
  </FadeUp>;
}

export default function About({ flat }) {
  return <section id="about" className="about">
    <Stack flat={flat} />

    <FadeUp className="about-now shell">
      <div className="console">
        <LocalTime />
        <p className="status"><i className="live-dot" /> Open to full stack and MERN roles</p>
        <div className="actions">
          <Magnetic><a className="btn btn-salt" href="#contact">Hire me</a></Magnetic>
          <Magnetic><a className="btn btn-line" href={resume} download>Résumé <ArrowDownToLine size={17} aria-hidden="true" /></a></Magnetic>
        </div>
      </div>
    </FadeUp>

    <div className="about-more shell">
      <div className="log">
        <FadeUp as="h3">Where I’ve been</FadeUp>
        <ol>{experience.map((item, i) => <Mission key={item.role} item={item} i={i} />)}</ol>
      </div>
      <FadeUp className="chat-spot" delay={0.1}><Terminal /></FadeUp>
    </div>

    <Toolbelt />
  </section>;
}
