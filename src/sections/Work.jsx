import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { ArrowDown, ArrowUp, ArrowUpRight, CalendarDays, GraduationCap, ListChecks, Lock, MapPin, Plane, Rocket, Sofa, TrendingUp, Wallet } from 'lucide-react';
import { FadeUp, Github, Magnetic, RevealText } from '../components/ui.jsx';
import { filters, github, projects } from '../data.js';
import { glideToY, scrollToY } from '../lib/scroll.js';
import { useTurn } from '../lib/turn.js';
import { live } from '../three/world/live.js';

const icons = { sofa: Sofa, map: MapPin, plane: Plane, rocket: Rocket, tasks: ListChecks, trend: TrendingUp, cap: GraduationCap, wallet: Wallet, calendar: CalendarDays };
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
// How much of a screen each project gets to itself, and the pause before the first and after the last.
const STEP = 0.8;
const REST = 0.3;

// One project in the index. Only the one opening, the one closing and the one whose features are being pointed out
// are drawn again as the page scrolls.
const Project = memo(function Project({ item, i, on, feature, go, point, hover }) {
  return <li className={on ? 'project on' : 'project'} style={{ '--tone': item.color }}>
    <h3><button type="button" aria-expanded={on} aria-controls={`project-${item.id}`} onClick={() => go(i)}>{item.name}</button></h3>
    <div className="project-more" id={`project-${item.id}`} role="region" aria-label={item.name} aria-hidden={!on}>
      <div className="project-body">
        <p className="project-type">{item.type}</p>
        <p className="project-about">{item.description}</p>
        <ul className="features" onPointerEnter={() => hover(true)} onPointerLeave={() => hover(false)}>
          {item.features.map((text, f) => <li key={text} className={feature === f ? 'lit' : ''} onPointerEnter={() => point(f)} onClick={() => point(f)}>{text}</li>)}
        </ul>
        <p className="project-facts"><b>{item.role}</b>{item.tags.map(tag => <span key={tag}>{tag}</span>)}</p>
        {item.url
          ? <Magnetic><a className="btn btn-salt" href={item.url} target="_blank" rel="noreferrer" tabIndex={on ? 0 : -1}>{item.url.includes('github.com') ? 'Explore the code' : 'Visit the site'} <ArrowUpRight size={18} aria-hidden="true" /></a></Magnetic>
          : <p className="private-note"><Lock size={15} aria-hidden="true" /> Business application, so there’s no public demo</p>}
      </div>
    </div>
  </li>;
});

// Nine projects in orbit. First they all circle under the heading, to spin or to pick from. Then the stage pins to the
// screen while scrolling moves through the list: the 3D world brings each project's miniature round, and its story
// opens in the index beside it.
export default function Work({ flat }) {
  const [filter, setFilter] = useState('All');
  const [index, setIndex] = useState(0);
  const [feature, setFeature] = useState(-1);
  const wrap = useRef(null);
  const circle = useRef(null);
  const hovering = useRef(false);
  const reduce = useReducedMotion();
  const list = useMemo(() => projects.filter(project => filter === 'All' || project.filter === filter), [filter]);
  const last = list.length - 1;
  const project = list[Math.min(index, last)];

  // Scroll position → which project is on stage. The world reads the same numbers from `live`.
  useEffect(() => {
    live.work.ids = list.map(({ id }) => id);
    const measure = () => {
      const rect = wrap.current.getBoundingClientRect(), pinned = wrap.current.firstElementChild.offsetHeight;
      const share = clamp(-rect.top / Math.max(1, rect.height - pinned), 0, 1);
      const progress = clamp(share * (last + REST * 2) - REST, 0, last);
      Object.assign(live.work, { top: rect.top > 0 ? rect.top : Math.min(0, rect.bottom - pinned), progress: reduce ? Math.round(progress) : progress });
      const spot = circle.current?.getBoundingClientRect(), upright = window.innerWidth < window.innerHeight;
      live.work.ring = spot ? { x: spot.left + spot.width / 2, y: spot.top + spot.height * (upright ? 0.5 : 0.46), wide: Math.min(spot.width * 0.97, spot.height * (upright ? 1.35 : 2)) } : null;
      setIndex(Math.round(progress));
    };
    measure();
    live.work.measure = measure;
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    return () => { live.work.measure = null; window.removeEventListener('scroll', measure); window.removeEventListener('resize', measure); };
  }, [list, last, reduce]);

  // How much of the stage is free for the miniature when the story sits below it, as on phones.
  useEffect(() => {
    const place = () => {
      const [pin, side, bar] = ['.work-pin', '.work-side', '.filters'].map(name => wrap.current.querySelector(name).getBoundingClientRect());
      live.work.band = side.width > pin.width * 0.7 ? [bar.height ? bar.bottom - pin.top : 72, side.top - pin.top] : null;
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, []);

  const yFor = useCallback(i => {
    const rect = wrap.current.getBoundingClientRect(), pinned = wrap.current.firstElementChild.offsetHeight;
    return window.scrollY + rect.top + ((i + (i ? REST : 0)) / (last + REST * 2 || 1)) * (rect.height - pinned);
  }, [last]);
  const go = useCallback(i => glideToY(yFor(clamp(i, 0, last))), [yFor, last]);
  const choose = item => { setFilter(item); setFeature(-1); requestAnimationFrame(() => scrollToY(yFor(0))); };

  // Pointing at a feature lights up the prop that stands for it. Each project also runs through its three once.
  const point = useCallback(value => { setFeature(value); live.work.feature = value; }, []);
  const hover = useCallback(on => { hovering.current = on; if (!on) point(-1); }, [point]);
  // Cleared as the new project is committed, so it can never undo a hover that comes right after.
  useLayoutEffect(() => { point(-1); }, [project.id, point]);
  useEffect(() => {
    if (reduce) return undefined;
    const timers = [0, 1, 2, -1].map((value, step) => setTimeout(() => {
      const { top, bottom } = wrap.current.getBoundingClientRect();
      if (!hovering.current && top < 80 && bottom > window.innerHeight * 0.8) point(value);
    }, 1100 + step * 1500));
    return () => timers.forEach(clearTimeout);
  }, [project.id, reduce, point]);

  const turn = useTurn(live.work, 'drag', 0.009);
  const swirl = useTurn(live.work, 'swirl', 0.006, event => { const i = live.work.pick?.(event.clientX, event.clientY) ?? -1; if (i >= 0) go(i); });
  const aim = over => event => { live.work.aiming = over && event.pointerType === 'mouse'; };
  const Icon = icons[project.icon];
  return <section id="work" className="work">
    <div className="work-head shell">
      <RevealText>Things I’ve launched</RevealText>
      <FadeUp as="p" className="lede">Nine projects, now in orbit. {flat ? 'Scroll to fly past them, or pick one from the list.' : 'Give them a spin, pick one, or scroll to fly past them all.'}</FadeUp>
      {!flat && <div className="work-ring" ref={circle} data-cursor="Pick" aria-hidden="true" {...swirl} onPointerEnter={aim(true)} onPointerLeave={aim(false)} />}
    </div>

    <div id="work-stage" className="work-stage" ref={wrap} style={{ '--steps': last + REST * 2, '--step': STEP }}>
      <div className="work-pin" style={{ '--tone': project.color }}>
        <div className="work-grab" data-cursor={flat ? undefined : 'Turn'} aria-hidden="true" {...turn}>
          {flat && <span className="work-flat"><Icon size={96} strokeWidth={1.1} /></span>}
        </div>
        <span className="work-ticks" aria-hidden="true">{list.map((item, i) => <i key={item.id} className={i === index ? 'on' : ''} />)}</span>
        <div className="work-side">
          <div className="filters" role="group" aria-label="Filter projects">
            {filters.map(item => <button type="button" key={item} className={filter === item ? 'filter active' : 'filter'} aria-pressed={filter === item} onClick={() => choose(item)}>{item} <small>{projects.filter(entry => item === 'All' || entry.filter === item).length}</small></button>)}
          </div>
          <ol className="projects">
            {list.map((item, i) => <Project key={item.id} item={item} i={i} on={item === project} feature={item === project ? feature : -1} go={go} point={point} hover={hover} />)}
          </ol>
          <div className="work-nav">
            <button type="button" className="icon-btn" onClick={() => go(index - 1)} disabled={index <= 0} aria-label="Previous project"><ArrowUp size={19} /></button>
            <button type="button" className="icon-btn" onClick={() => go(index + 1)} disabled={index >= last} aria-label="Next project"><ArrowDown size={19} /></button>
            <span className="work-count">{Math.min(index, last) + 1} of {list.length}</span>
            <a className="text-link" href={github} target="_blank" rel="noreferrer"><Github size={18} /> More on GitHub</a>
          </div>
        </div>
      </div>
    </div>
  </section>;
}
