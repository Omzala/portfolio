import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, RotateCcw, SendHorizontal } from 'lucide-react';
import { Helmet } from './RaccoonArt.jsx';
import { resume } from '../data.js';
import { live } from '../three/world/live.js';

const suggestions = ['Tell me about yourself', 'What have you built?', 'Tell me about your experience'];
const welcome = "Hey, I'm Om's AI avatar. Ask me about my experience, skills, or projects — I'll answer using my resume and portfolio.";

export default function Terminal() {
  const screen = useRef(null);
  const input = useRef(null);
  const conversation = useRef([]);
  const activeRequest = useRef(null);
  const [messages, setMessages] = useState([]);
  const [value, setValue] = useState('');
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState(null);

  useEffect(() => () => activeRequest.current?.abort(), []);
  // Bandit looks over the top of the card: the 3D world asks where that is, and what is going on in it.
  const card = useRef(null);
  useEffect(() => {
    live.perch.measure = () => {
      const { right, top, width } = card.current.getBoundingClientRect(), narrow = window.innerWidth < 900, size = narrow ? 232 : 300;
      Object.assign(live.perch, { x: right - Math.min(width * 0.26, narrow ? 92 : 128), y: top, size });
    };
    return () => { Object.assign(live.perch, { measure: null, size: 0, mood: 'idle' }); };
  }, []);
  const [greeting, setGreeting] = useState(false);
  const replies = messages.filter(({ role }) => role === 'model').length;
  useEffect(() => {
    if (!replies) return undefined;
    setGreeting(true);
    const timer = setTimeout(() => setGreeting(false), 2200);
    return () => clearTimeout(timer);
  }, [replies]);
  const mood = pending ? 'thinking' : greeting ? 'hello' : value ? 'typing' : 'idle';
  useEffect(() => { live.perch.mood = mood; }, [mood]);
  // Only scroll the transcript; incoming replies must never move the page.
  useEffect(() => {
    if (screen.current) screen.current.scrollTop = screen.current.scrollHeight;
  }, [messages, pending, failure]);

  async function ask(question, retry = false) {
    const text = question.trim();
    if (!text || text.length > 1500 || activeRequest.current) return;
    const controller = new AbortController();
    activeRequest.current = controller;
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, 30000);
    setPending(true);
    setFailure(null);
    if (!retry) {
      setValue('');
      setMessages(current => [...current, { role: 'user', text }].slice(-25));
    }
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, history: conversation.current }),
        signal: controller.signal,
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || typeof data?.reply !== 'string' || !data.reply.trim()) {
        throw new Error(data?.error || 'The chat is unavailable right now. Please try again.');
      }
      if (controller.signal.aborted) return;
      conversation.current = [...conversation.current, { role: 'user', text }, { role: 'model', text: data.reply }].slice(-12);
      setMessages(current => [...current, { role: 'model', text: data.reply }].slice(-26));
    } catch (error) {
      if (controller.signal.aborted && !timedOut) return;
      setFailure({ question: text, message: timedOut ? 'That reply took too long. Please try again.' : error instanceof TypeError ? 'Could not connect. Check your connection and try again.' : error.message });
    } finally {
      clearTimeout(timer);
      if (activeRequest.current === controller) {
        activeRequest.current = null;
        setPending(false);
      }
    }
  }

  function clear() {
    activeRequest.current?.abort();
    activeRequest.current = null;
    conversation.current = [];
    setMessages([]);
    setValue('');
    setFailure(null);
    setPending(false);
    input.current?.focus({ preventScroll: true });
  }

  return <div className="panel terminal" ref={card}>
    <div className="terminal-bar">
      <Helmet size={38} />
      <h3>Ask my AI avatar</h3>
      <button type="button" className="chat-reset" onClick={clear} aria-label="Start a new chat" title="Start a new chat"><RotateCcw size={17} /></button>
    </div>
    <div className="terminal-screen" ref={screen} role="log" aria-live="polite" aria-relevant="additions text" aria-label="Chat with Om" tabIndex={0}>
      <div className="chat-message chat-model"><span className="chat-author">Om’s avatar</span><p>{welcome}</p></div>
      {messages.map((message, index) => <div key={index} className={`chat-message chat-${message.role}`}>
        <span className="chat-author">{message.role === 'user' ? 'You' : 'Om’s avatar'}</span>
        <p>{message.text}</p>
      </div>)}
      {pending && <div className="chat-thinking" role="status"><span className="dots" aria-hidden="true"><i /><i /><i /></span> Thinking…</div>}
    </div>
    {failure && <div className="chat-error"><p role="alert">{failure.message}</p><button type="button" className="btn btn-line btn-small" onClick={() => ask(failure.question, true)}>Retry</button></div>}
    {!messages.length && <div className="chat-suggestions" aria-label="Suggested questions">
      {suggestions.map(question => <button type="button" key={question} onClick={() => ask(question)} disabled={pending}>{question}</button>)}
    </div>}
    <form className="terminal-input" onSubmit={event => { event.preventDefault(); ask(value); }}>
      <input ref={input} value={value} onChange={event => setValue(event.target.value)} aria-label="Ask Om a question" placeholder="Ask me anything about my work…" maxLength={1500} autoComplete="off" enterKeyHint="send" readOnly={pending} />
      <button type="submit" className="chat-send" aria-label="Send message" disabled={pending || !value.trim()}><SendHorizontal size={18} /></button>
    </form>
    <div className="chat-foot"><span>AI answers, powered by Gemini</span><a href={resume} download>My resume <ArrowUpRight size={13} aria-hidden="true" /></a></div>
  </div>;
}
