import { useEffect, useRef } from 'react';
import { FadeUp } from '../components/ui.jsx';
import { useTurn } from '../lib/turn.js';
import { live } from '../three/world/live.js';

// Out of the clouds at sunrise: Vadodara as a small island, to look at for one screen before the contact form. The
// 3D world draws it (see three/world/arrival.js); this section holds the scroll it needs, and one line about the kites.
export default function Arrival() {
  const section = useRef(null);
  useEffect(() => {
    live.arrival.measure = () => { live.arrival.top = section.current.getBoundingClientRect().top; };
    return () => { Object.assign(live.arrival, { measure: null, top: Infinity }); };
  }, []);
  const turn = useTurn(live.arrival, 'drag', 0.009);
  return <section id="arrival" className="arrival" ref={section} aria-label="Vadodara in January">
    <div className="arrival-grab" data-cursor="Turn" aria-hidden="true" {...turn} />
    <FadeUp as="p" className="arrival-line">Every January the whole city goes up to its roofs to fly kites.</FadeUp>
  </section>;
}
