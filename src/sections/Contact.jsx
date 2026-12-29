import { useRef, useState } from 'react';
import { ArrowDownToLine, ArrowUp, ArrowUpRight, Check, Copy, MessageCircle, SendHorizontal } from 'lucide-react';
import { FadeUp, Github, Linkedin, Magnetic, Pin, RevealText } from '../components/ui.jsx';
import RaccoonArt from '../components/RaccoonArt.jsx';
import { useIST } from '../components/Header.jsx';
import { email, github, linkedin, phone, resume, whatsapp } from '../data.js';

export function Contact({ flat, onSent }) {
  const [copied, setCopied] = useState('');
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const submitting = useRef(false);
  const sending = status === 'sending';
  const copyEmail = async () => {
    try { await navigator.clipboard.writeText(email); setCopied('Email copied to clipboard.'); }
    catch { setCopied('Please select and copy the email address.'); }
    setTimeout(() => setCopied(''), 2600);
  };
  const submit = async event => {
    event.preventDefault();
    if (submitting.current) return;
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    submitting.current = true;
    setStatus('sending');
    setError('');
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        signal: AbortSignal.timeout(60000),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || result?.ok !== true) throw new Error(result?.error || 'Your message could not be sent. Please try again or use WhatsApp.');
      form.reset();
      setStatus('sent');
      onSent?.();
    } catch (failure) {
      setStatus('error');
      setError(failure.name === 'TimeoutError' || failure.name === 'AbortError'
        ? 'Sending took too long to confirm. Please check with me on WhatsApp before resending.'
        : failure instanceof TypeError ? 'Could not connect. Your message is still here; please try again or use WhatsApp.' : failure.message);
    } finally {
      submitting.current = false;
    }
  };
  return <section id="contact" className="contact shell">
    <div className="contact-copy">
      <FadeUp as="p" className="contact-place"><Pin size={19} /> Om Zala, Vadodara, Gujarat</FadeUp>
      <RevealText>Let’s build something out of this world.</RevealText>
      <FadeUp as="p" className="lede">Tell me about your project, team or idea. I usually reply within a day.</FadeUp>
      <FadeUp className="email-row">
        <a href={`mailto:${email}`}>{email}</a>
        <button type="button" className="icon-btn" onClick={copyEmail} aria-label="Copy email address">{copied.startsWith('Email') ? <Check size={18} /> : <Copy size={18} />}</button>
      </FadeUp>
      <span className="copy-status" role="status">{copied}</span>
      <FadeUp className="whatsapp-contact">
        <Magnetic><a className="btn btn-line" href={whatsapp} target="_blank" rel="noopener noreferrer">
          <MessageCircle size={19} aria-hidden="true" /> Chat on WhatsApp
        </a></Magnetic>
        <span>{phone}</span>
      </FadeUp>
      <FadeUp as="ul" className="links" aria-label="Find me online">
        <li><a className="text-link" href={github} target="_blank" rel="noreferrer"><Github size={20} /> GitHub <ArrowUpRight size={15} aria-hidden="true" /></a></li>
        <li><a className="text-link" href={linkedin} target="_blank" rel="noreferrer"><Linkedin size={20} /> LinkedIn <ArrowUpRight size={15} aria-hidden="true" /></a></li>
        <li><a className="text-link" href={resume} download><ArrowDownToLine size={19} aria-hidden="true" /> Résumé, PDF</a></li>
      </FadeUp>
    </div>
    <FadeUp as="form" className="contact-form" onSubmit={submit} aria-busy={sending} aria-describedby="contact-status" delay={0.1}>
      <div className="field-pair">
        <label className="field"><span>Your name</span><input name="name" required maxLength={100} disabled={sending} autoComplete="name" placeholder="Ada Lovelace" /></label>
        <label className="field"><span>Your email</span><input name="from" type="email" required maxLength={254} disabled={sending} autoComplete="email" placeholder="ada@example.com" /></label>
      </div>
      <label className="field"><span>Message</span><textarea name="message" required maxLength={5000} disabled={sending} rows={6} placeholder="What are you building?" /></label>
      <label className="contact-honeypot" aria-hidden="true">Leave this empty<input name="website" tabIndex={-1} autoComplete="off" /></label>
      <button type="submit" className="btn btn-madder" disabled={sending}>{sending ? 'Sending…' : 'Send transmission'} <SendHorizontal size={18} aria-hidden="true" /></button>
      <small id="contact-status" className={`form-note${status === 'error' ? ' form-error' : status === 'sent' ? ' form-success' : ''}`} role={status === 'error' ? 'alert' : 'status'}>
        {status === 'error' ? error : status === 'sent' ? `Message sent! ${flat ? 'Thanks for reaching out.' : 'Your kite is up: look for it at the end of the page.'} I’ll get back to you soon.` : sending ? 'Sending your message…' : 'Goes straight to my inbox. I’ll reply to your email.'}
      </small>
    </FadeUp>
  </section>;
}

// The page ends where it began: the same desert at sunrise, with room to watch Bandit land.
export function Footer({ flat }) {
  const time = useIST();
  return <footer id="landing" className="footer">
    {flat && <div className="footer-flat" aria-hidden="true"><RaccoonArt /><span>Om Zala</span></div>}
    <div className="footer-row shell">
      <span>© {new Date().getFullYear()} Om Zala</span>
      <span className="footer-time">{time} in Vadodara</span>
      <details className="credits">
        <summary>Picture credits</summary>
        <p>Satellite pictures of Gujarat: © ESA WorldCover project, contains modified Copernicus Sentinel data (2021). The whole Earth: Solar System Scope. City lights: Earth Observation Group, Payne Institute, Colorado School of Mines. The Moon: NASA/GSFC/Arizona State University. State border: Natural Earth.</p>
      </details>
      <a className="text-link" href="#home">Fly it again <ArrowUp size={16} aria-hidden="true" /></a>
    </div>
  </footer>;
}
