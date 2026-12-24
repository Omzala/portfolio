import { useEffect, useRef } from 'react';
import { Pin } from '../components/ui.jsx';
import { live } from '../three/world/live.js';
import city from '../assets/earth/l5-s.webp';

// The way home: the whole Earth, then India, then Gujarat, then the city itself, in one steady zoom. The 3D world
// flies it (see world.js); this section holds the scroll it needs and the words that go with it.
const smooth = (from, to, x) => { const t = Math.min(1, Math.max(0, (x - from) / (to - from))); return t * t * (3 - 2 * t); };
// [name, latitude, longitude, kind, shown from this height in km down to this one]
const PLACES = [
  ['India', 22.6, 79.6, 'land', 11000, 2300],
  ['Arabian Sea', 17.4, 65.8, 'sea', 9000, 1500],
  ['Bay of Bengal', 14.6, 88.6, 'sea', 9000, 2600],
  ['Gujarat', 22.55, 71.15, 'land', 2100, 420],
  ['Mumbai', 19.076, 72.8777, 'city', 1500, 420],
  ['Ahmedabad', 23.0225, 72.5714, 'city', 900, 105],
  ['Surat', 21.1702, 72.8311, 'city', 760, 130],
  ['Rajkot', 22.3039, 70.8022, 'city', 800, 240],
  ['Airport', 22.3362, 73.2263, 'spot', 44, 0],
  ['Laxmi Vilas Palace', 22.2937, 73.191, 'spot', 44, 0],
  ['Sayaji Baug', 22.3128, 73.1905, 'spot', 44, 0],
];
const HOME = [22.3072, 73.1812];

export default function Origin({ flat }) {
  const stage = useRef(null);
  const labels = useRef([]);
  const intro = useRef(null);
  const pin = useRef(null);
  const card = useRef(null);

  useEffect(() => {
    if (flat) return undefined;
    const widths = [];
    // Called by the world on every frame of the way down. Only transforms and opacity change, so nothing is laid out again.
    live.origin = (chapter, km, locate, dim) => {
      stage.current.style.opacity = 1 - dim;
      const opening = smooth(3.92, 4.02, chapter) * (1 - smooth(4.09, 4.2, chapter));
      intro.current.style.opacity = opening;
      intro.current.style.transform = `translate3d(0, ${(1 - smooth(3.92, 4.02, chapter)) * 24 - smooth(4.09, 4.2, chapter) * 30}px, 0)`;
      PLACES.forEach(([, lat, lon, kind, from, to], i) => {
        const node = labels.current[i], at = locate(lat, lon);
        let shown = at.seen ? smooth(from, from * 0.72, km) * (to ? smooth(to * 0.8, to * 1.25, km) : 1 - smooth(4.93, 4.965, chapter)) : 0;
        if (shown > 0.01) {
          const width = widths[i] ??= node.firstChild.offsetWidth, dotted = kind === 'city' || kind === 'spot';
          // A name that would run off the right edge goes on the other side of its dot, and nothing is ever cut off by
          // an edge: it fades out just before it gets there.
          node.toggleAttribute('data-flip', dotted && at.x + width + 22 > window.innerWidth);
          shown *= smooth(0, 22, Math.min(at.x, window.innerWidth - at.x) - (dotted ? 6 : width / 2)) * smooth(0, 22, window.innerHeight - at.y - 14);
        }
        node.style.opacity = shown;
        node.style.visibility = shown > 0.01 ? 'visible' : 'hidden';
        if (shown > 0.01) node.style.transform = `translate3d(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px, 0)`;
      });
      const home = locate(...HOME), drop = smooth(620, 210, km), gone = smooth(4.93, 4.97, chapter), full = smooth(4.7, 4.8, chapter) * (1 - gone);
      pin.current.style.opacity = drop * (1 - gone);
      pin.current.style.visibility = drop > 0.01 && gone < 0.99 ? 'visible' : 'hidden';
      pin.current.style.transform = `translate3d(${home.x.toFixed(1)}px, ${home.y.toFixed(1)}px, 0)`;
      pin.current.style.setProperty('--drop', drop.toFixed(3));
      card.current.style.opacity = full;
      card.current.style.transform = `translate3d(0, ${((1 - full) * 26).toFixed(1)}px, 0)`;
    };
    return () => { live.origin = null; };
  }, [flat]);

  return <section id="origin" className="origin" aria-labelledby="origin-title">
    <div className="origin-pin" ref={stage}>
      {flat && <img className="origin-flat" src={city} alt="" loading="lazy" />}
      <div className="origin-map" aria-hidden="true">
        {PLACES.map(([name, , , kind], i) => <span key={name} className={`place place-${kind}`} ref={node => { labels.current[i] = node; }}><i>{name}</i></span>)}
        <span className="pin" ref={pin}><i className="pin-ring" /><i className="pin-ring" /><Pin className="pin-mark" /></span>
      </div>
      <p className="origin-intro" ref={intro}>And this is home.</p>
      <div className="origin-card" ref={card}>
        <h2 id="origin-title">Vadodara, Gujarat</h2>
        <p>I’m Om Zala, and this is where I’m from.</p>
        <span className="origin-coordinates">22.3072° N, 73.1812° E</span>
      </div>
    </div>
  </section>;
}
