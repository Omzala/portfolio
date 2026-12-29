import React, { useEffect, useRef } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';
import { chapterAt } from '../lib/journey.js';

export const finePointer = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;
export const ease = [0.22, 1, 0.36, 1];

// Pulls its child toward the cursor, then springs back.
export function Magnetic({ children, strength = 0.25, className = '' }) {
  const ref = useRef(null);
  const x = useSpring(useMotionValue(0), { stiffness: 220, damping: 18, mass: 0.4 });
  const y = useSpring(useMotionValue(0), { stiffness: 220, damping: 18, mass: 0.4 });
  const reduce = useReducedMotion();
  const move = event => {
    if (reduce || !finePointer()) return;
    const rect = ref.current.getBoundingClientRect();
    x.set((event.clientX - rect.left - rect.width / 2) * strength);
    y.set((event.clientY - rect.top - rect.height / 2) * strength);
  };
  const leave = () => { x.set(0); y.set(0); };
  return <motion.span ref={ref} className={`magnetic ${className}`} style={{ x, y }} onPointerMove={move} onPointerLeave={leave}>{children}</motion.span>;
}

// Words swing up off the ground, hinged at their feet, as the heading enters the viewport.
export function RevealText({ as = 'h2', children, className = '', delay = 0 }) {
  const Tag = motion[as];
  const words = String(children).split(/\s+/);
  return <Tag className={`reveal-text ${className}`} initial="hidden" whileInView="shown" viewport={{ once: true, margin: '0px 0px -12% 0px' }} transition={{ staggerChildren: 0.055, delayChildren: delay }}>
    {words.map((word, i) => <React.Fragment key={i}>{i > 0 && ' '}<span className="word-mask"><motion.span className="word" variants={{ hidden: { y: '46%', rotateX: -88, opacity: 0 }, shown: { y: '0%', rotateX: 0, opacity: 1, transition: { duration: 1.1, ease, opacity: { duration: 0.3 } } } }}>{word}</motion.span></span></React.Fragment>)}
  </Tag>;
}

export function FadeUp({ children, delay = 0, className = '', as = 'div', ...props }) {
  const Tag = motion[as];
  return <Tag className={className} initial={{ opacity: 0, y: 28 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '0px 0px -8% 0px' }} transition={{ duration: 0.9, ease, delay }} {...props}>{children}</Tag>;
}

// Numbers that change: every digit is as wide as the next, so nothing around them shifts.
export const Digits = ({ children }) => <span className="digits">{children}</span>;
export function writeDigits(element, text) { if (element && element.textContent !== text) element.textContent = text; }

// Calls back with the chapter of the journey whenever the page scrolls or changes size, once per frame at most.
export function useJourney(callback) {
  const latest = useRef(callback);
  latest.current = callback;
  useEffect(() => {
    let raf = 0;
    const read = () => { raf = 0; latest.current(chapterAt()); };
    const queue = () => { raf ||= requestAnimationFrame(read); };
    read();
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('scroll', queue); window.removeEventListener('resize', queue); };
  }, []);
}

// The pin that lands on Vadodara, and marks the address on the contact page.
export const Pin = ({ className = '', size = 44 }) => <svg className={className} width={size} height={size * 58 / 44} viewBox="0 0 44 58" aria-hidden="true"><path d="M22 57C22 57 42 35.5 42 21.5A20 20 0 0 0 2 21.5C2 35.5 22 57 22 57Z" fill="currentColor" /><circle cx="22" cy="21.5" r="8" fill="#fff" /></svg>;

export function Github({ size = 24 }) { return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 19c-4.3 1.3-4.3-2.2-6-2.7m12 5v-3.4c.1-1-.3-1.8-.8-2.2 2.8-.3 5.8-1.4 5.8-6.2 0-1.4-.5-2.5-1.3-3.4.1-.3.6-1.6-.1-3.4 0 0-1.1-.4-3.6 1.3a12 12 0 0 0-6 0C6.5 2.3 5.4 2.7 5.4 2.7c-.7 1.8-.2 3.1-.1 3.4C4.5 7 4 8.1 4 9.5c0 4.8 3 5.9 5.8 6.2-.5.4-.9 1.3-.8 2.2v3.4" /></svg>; }
export function Linkedin({ size = 24 }) { return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4" /><path d="M7 10v7M11 17v-7m0 3a3 3 0 0 1 6 0v4" /><circle cx="7" cy="7" r=".5" fill="currentColor" /></svg>; }
