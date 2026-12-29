import { useRef, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import { useJourney, writeDigits } from './ui.jsx';
import { LAST, heightAt, placeAt, readHeight } from '../lib/journey.js';
import { scrollToId } from '../lib/scroll.js';

// How high you are: the page's progress bar and its way back to the top, in one instrument.
export default function Altimeter() {
  const number = useRef(null);
  const unit = useRef(null);
  const needle = useRef(null);
  const [place, setPlace] = useState('Rann of Kutch');
  const [shown, setShown] = useState(false);
  const [dawn, setDawn] = useState(false);
  useJourney(chapter => {
    const [value, label] = readHeight(heightAt(chapter));
    writeDigits(number.current, value);
    unit.current.textContent = label;
    needle.current.style.transform = `scaleX(${chapter / LAST})`;
    setPlace(placeAt(chapter));
    setDawn(chapter > 4.97);
    // On a phone it reads out in the header (see styles.css). Elsewhere it sits in a corner, and steps aside for
    // anything you use that reaches there: the chat, the arcade and the contact form.
    const { innerWidth, innerHeight } = window, inHeader = innerWidth <= 760 || (innerHeight <= 520 && innerWidth > innerHeight);
    const busy = !inHeader && ([...document.querySelectorAll('.terminal, .arcade-grid, .contact-form')].some(element => {
      const rect = element.getBoundingClientRect();
      return rect.right > innerWidth - 240 && rect.top < innerHeight - 20 && rect.bottom > innerHeight - 105;
    }) || (innerWidth < 900 && chapter > 1.9 && chapter < 3.05));
    setShown(chapter > 0.03 && chapter < LAST - 0.2 && !busy);
  });
  return <button type="button" className={`altimeter${shown ? ' on' : ''}${dawn ? ' dawn' : ''}`} tabIndex={shown ? 0 : -1} aria-label="Back to top" onClick={() => scrollToId('home')}>
    <span className="altimeter-read" aria-hidden="true"><b ref={number} /> <small ref={unit} /></span>
    <span className="altimeter-place" aria-hidden="true">{place}</span>
    <ArrowUp className="altimeter-up" size={18} aria-hidden="true" />
    <i className="altimeter-bar" aria-hidden="true"><i ref={needle} /></i>
  </button>;
}
