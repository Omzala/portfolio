import { useEffect, useRef } from 'react';
import { animate, useInView, useReducedMotion } from 'framer-motion';
import { Helmet } from './RaccoonArt.jsx';
import { useSway } from '../lib/sway.js';

// Mission patches for the flight log, one per entry (`patch` in data.js). Each is a solid badge: it spins in when it
// comes on screen, turns with the pointer or the phone, and spins again when tapped. Bandit is on the back.
const INK = '#1d2650', NIGHT = '#141b3d', SALT = '#f6f4f7', PERI = '#93a7ea', ROSE = '#f2b9aa', MADDER = '#c2352b', BRASS = '#f0b768';
const Stars = ({ at, fill = SALT }) => at.map(([x, y, r]) => <path key={`${x}-${y}`} d={`M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z`} fill={fill} />);

const SCENES = {
  // A rocket leaving a stack of three layers.
  launch: { edge: MADDER, sky: NIGHT, art: <>
    <circle cx="142" cy="62" r="17" fill={ROSE} /><circle cx="136" cy="58" r="4" fill="#e09d8d" /><circle cx="146" cy="68" r="2.6" fill="#e09d8d" />
    <Stars at={[[56, 66, 6], [66, 98, 4], [140, 104, 5], [92, 50, 3.5]]} />
    <path d="M38 142Q100 112 162 142V170H38Z" fill={PERI} />
    <path d="M100 119l34 13-34 13-34-13Z" fill={SALT} /><path d="M66 132l34 13 34-13v6l-34 13-34-13Z" fill="#c3c8e2" />
    <path d="M66 142l34 13 34-13v6l-34 13-34-13Z" fill={ROSE} /><path d="M66 152l34 13 34-13v6l-34 13-34-13Z" fill={MADDER} />
    <path d="M92 108h16l-3 21q-5 8-10 0Z" fill={BRASS} /><path d="M96 108h8l-2 12q-2 4-4 0Z" fill={SALT} />
    <path d="M84 92l-13 15 3 8 14-7ZM116 92l13 15-3 8-14-7Z" fill={MADDER} />
    <path d="M100 40c13 13 18 30 18 46 0 10-3 18-6 24H88c-3-6-6-14-6-24 0-16 5-33 18-46Z" fill={SALT} /><path d="M100 40c6 6 10.500 13 13.400 20.500H86.600C89.500 53 94 46 100 40Z" fill={MADDER} />
    <circle cx="100" cy="78" r="8.500" fill={INK} /><circle cx="100" cy="78" r="5" fill="#9fc4ee" />
  </> },
  // The audio and video lessons: a planet in headphones, with a play button for a face.
  studio: { edge: PERI, sky: INK, art: <>
    <Stars at={[[56, 60, 5], [146, 56, 6], [150, 138, 4], [52, 136, 5]]} />
    <circle cx="100" cy="106" r="37" fill={ROSE} /><path d="M65 95q36 13 70-1M64 114q38 14 72-1" stroke="#e39c8c" strokeWidth="5" fill="none" />
    <path d="M91 88v36l30-18Z" fill={SALT} stroke={SALT} strokeWidth="5" strokeLinejoin="round" />
    <path d="M55 106V98a45 45 0 0 1 90 0v8" stroke={SALT} strokeWidth="8.500" fill="none" strokeLinecap="round" />
    <rect x="46" y="94" width="19" height="34" rx="9.500" fill={MADDER} /><rect x="135" y="94" width="19" height="34" rx="9.500" fill={MADDER} />
    <path d="M82 158q18 7 36 0" stroke={BRASS} strokeWidth="4" strokeLinecap="round" fill="none" />
  </> },
  // A mortarboard over a rising moon.
  cap: { edge: BRASS, sky: '#2a3566', art: <>
    <circle cx="100" cy="122" r="44" fill={SALT} /><circle cx="83" cy="136" r="7" fill="#d5d6e8" /><circle cx="118" cy="146" r="5" fill="#d5d6e8" /><circle cx="122" cy="124" r="4" fill="#d5d6e8" />
    <Stars at={[[54, 62, 6], [148, 66, 5], [146, 100, 3.500], [54, 98, 4]]} fill={BRASS} />
    <path d="M73 88v24q27 17 54 0V88Z" fill={NIGHT} /><path d="M100 54l52 23-52 23-52-23Z" fill={NIGHT} stroke={SALT} strokeWidth="2.500" strokeLinejoin="round" />
    <path d="M100 77l38 9v26" stroke={MADDER} strokeWidth="4" fill="none" strokeLinecap="round" /><path d="M133 111h10l3 17h-16Z" fill={MADDER} /><circle cx="100" cy="77" r="4" fill={MADDER} />
  </> },
};

export default function Patch({ kind, motto }) {
  const { edge, sky, art } = SCENES[kind];
  const reduce = useReducedMotion();
  const spin = useRef({ value: 0 }).current;
  const ref = useSway({ nod: 16, turn: 44, far: 620, spin });
  const spot = useRef(null);
  const seen = useInView(spot, { once: true, margin: '0px 0px -14% 0px' });
  const turning = useRef(null);
  const whirl = (from, seconds) => { turning.current?.stop(); turning.current = animate(from, 0, { duration: seconds, ease: [0.16, 1, 0.3, 1], onUpdate: value => { spin.value = value; } }); };
  useEffect(() => { if (seen && !reduce) whirl(-540, 2); return () => turning.current?.stop(); }, [seen, reduce]);
  return <span className="patch" ref={spot} style={{ '--edge': edge }} aria-hidden="true" onClick={() => { if (!reduce) whirl(spin.value - 360, 1.5); }}>
    <span className="patch-coin" ref={ref}>
      {[0, 1, 2, 3, 4].map(layer => <i key={layer} style={{ transform: `translateZ(${layer * 2 - 5}px)` }} />)}
      <svg className="patch-face" viewBox="0 0 200 200">
        <circle cx="100" cy="100" r="99" fill={edge} />
        <circle cx="100" cy="100" r="94" fill="none" stroke="#000" strokeOpacity="0.2" strokeWidth="8" strokeDasharray="2.300 2.300" />
        <circle cx="100" cy="100" r="88" fill={SALT} />
        <defs><clipPath id={`scene-${kind}`}><circle cx="100" cy="100" r="64" /></clipPath><path id={`motto-${kind}`} d="M100 173A73 73 0 1 1 100.100 173" /></defs>
        <circle cx="100" cy="100" r="66" fill={sky} />
        <g clipPath={`url(#scene-${kind})`}>{art}</g>
        <text fill={NIGHT} fontSize="16.500" fontWeight="760" letterSpacing="1.600" textAnchor="middle" style={{ fontStretch: '108%' }}><textPath href={`#motto-${kind}`} startOffset="50%">{motto}</textPath></text>
      </svg>
      <span className="patch-face patch-back"><Helmet size={64} /></span>
    </span>
  </span>;
}
