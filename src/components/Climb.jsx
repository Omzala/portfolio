import { useEffect, useRef } from 'react';
import { chapterOf } from '../lib/journey.js';
import { live } from '../three/world/live.js';

// The way up through the clouds, measured in things you can picture. Each one is passed at the very moment the
// altimeter reads its height: it comes down from far above, crosses at eye level and drops away past the camera.
const LEVELS = [[182, '182 m', 'Statue of Unity, Gujarat'], [828, '828 m', 'Burj Khalifa'], [8849, '8,849 m', 'Mount Everest'], [41400, '41.4 km', 'The highest skydive']];
const REACH = 0.1;        // how much of the climb each one is in sight for, either side of its height
const DARK = 0.79;        // from here on the sky is dark enough for pale letters

export default function Climb({ flat }) {
  const levels = useRef([]);
  useEffect(() => {
    if (flat || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const at = LEVELS.map(([height]) => chapterOf(height));
    live.climb = chapter => levels.current.forEach((node, i) => {
      const past = (chapter - at[i]) / REACH, seen = Math.max(0, Math.min(1, (1.05 - Math.abs(past)) / 0.55));
      node.style.visibility = seen ? 'visible' : 'hidden';
      if (!seen) return;
      node.style.opacity = seen;
      node.style.transform = `perspective(900px) translate3d(0, ${(past * 46).toFixed(2)}vh, ${(past * 330 - 40).toFixed(1)}px) rotateX(${(past * -52).toFixed(2)}deg)`;
      node.toggleAttribute('data-night', chapter > DARK);
    });
    return () => { live.climb = null; };
  }, [flat]);

  return <div id="climb" aria-hidden="true">
    {!flat && LEVELS.map(([, height, name], i) => <p key={name} className="level" ref={node => { levels.current[i] = node; }}><b>{height}</b><span>{name}</span></p>)}
  </div>;
}
