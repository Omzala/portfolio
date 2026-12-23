import { useRef, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import { useJourney, writeDigits } from './ui.jsx';
import { heightAt, placeAt, readHeight } from '../lib/journey.js';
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
    needle.current.style.transform = `scaleX(${chapter / 6})`;
    setPlace(placeAt(chapter));
    setDawn(chapter > 4.62);
    // It steps aside for anything you use that reaches into its corner: the arcade and the contact form, and
    // on a phone the projects.
    const { innerWidth, innerHeight } = window;
    const busy = [...document.querySelectorAll('.arcade-grid, .contact-form')].some(element => {
      const rect = element.getBoundingClientRect();
      return rect.right > innerWidth - 240 && rect.top < innerHeight - 20 && rect.bottom > innerHeight - 105;
    }) || ((innerWidth < 900 || innerHeight < 520) && chapter > 1.9 && chapter < 3.05);
    setShown(chapter > 0.03 && chapter < 5.8 && !busy);
  });
  return <button type="button" className={`altimeter${shown ? ' on' : ''}${dawn ? ' dawn' : ''}`} tabIndex={shown ? 0 : -1} aria-label="Back to top" onClick={() => scrollToId('home')}>
    <span className="altimeter-read" aria-hidden="true"><b ref={number} /> <small ref={unit} /></span>
    <span className="altimeter-place" aria-hidden="true">{place}</span>
    <ArrowUp className="altimeter-up" size={18} aria-hidden="true" />
    <i className="altimeter-bar" aria-hidden="true"><i ref={needle} /></i>
  </button>;
}
