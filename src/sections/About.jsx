import { useEffect, useState } from 'react';
import { ArrowDownToLine } from 'lucide-react';
import { FadeUp, Magnetic, RevealText } from '../components/ui.jsx';
import Terminal from '../components/Terminal.jsx';
import Toolbelt from '../components/Toolbelt.jsx';
import { experience, resume } from '../data.js';

function LocalTime() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const timer = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(timer); }, []);
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now).map(({ type, value }) => [type, value]));
  const hour = Number(parts.hour);
  const mood = hour < 6 ? 'probably asleep' : hour < 10 ? 'on my first coffee' : hour < 19 ? 'shipping code' : 'building something late';
  return <p className="local-time"><b>{parts.hour}<i className="colon">:</i>{parts.minute}</b><span>in Vadodara right now. I’m {mood}.</span></p>;
}

export default function About() {
  return <section id="about" className="about">
    <div className="about-intro shell">
      <RevealText>From the first schema to the last pixel</RevealText>
      <FadeUp className="about-copy">
        <p className="lede">I’m Om. I take web products from end to end: the MongoDB schema, the REST APIs, and the polished, animated React interface on top. Where a model can save someone an afternoon, I wire one in.</p>
        <LocalTime />
        <div className="actions">
          <Magnetic><a className="btn btn-salt" href="#contact">Hire me</a></Magnetic>
          <Magnetic><a className="btn btn-line" href={resume} download>Résumé <ArrowDownToLine size={17} aria-hidden="true" /></a></Magnetic>
        </div>
        <p className="status"><i className="live-dot" /> Open to full stack and MERN roles</p>
      </FadeUp>
    </div>

    <div className="about-more shell">
      <div className="log">
        <FadeUp as="h3">Where I’ve been</FadeUp>
        <ol>
          {experience.map(({ role, place, from, to, note }, i) => <FadeUp as="li" key={role} delay={i * 0.08}>
            <span className="log-when">{from ? `${from} – ${to}` : to}</span>
            <strong>{role}</strong>
            <span className="log-where">{place}</span>
            {note && <p>{note}</p>}
          </FadeUp>)}
        </ol>
      </div>
      <FadeUp className="chat-spot" delay={0.1}><Terminal /></FadeUp>
    </div>

    <Toolbelt />
  </section>;
}
