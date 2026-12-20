'use client';
import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL;

export default function Home() {
  const socketRef = useRef(null);
  const bottomRef = useRef(null);
  const [screen, setScreen] = useState('home');
  const [status, setStatus] = useState('Not connected');
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [connected, setConnected] = useState(false);
  const [activeUsers, setActiveUsers] = useState(0);
  const [moderationNotice, setModerationNotice] = useState('');
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    const socket = io(SOCKET_URL, { autoConnect: true, transports: ['websocket', 'polling'] });
    socketRef.current = socket;
    socket.on('connect', () => { setConnected(true); setStatus('Ready to connect'); });
    socket.on('active-users', (count) => setActiveUsers(Number(count) || 0));
    socket.on('disconnect', () => { setConnected(false); if (!blocked) setStatus('Connection lost'); });
    socket.on('connect_error', (err) => { setConnected(false); if (String(err.message).includes('PERMANENT_BAN')) { setBlocked(true); setScreen('blocked'); setModerationNotice('Your access has been permanently blocked after repeated safety violations.'); } else if (String(err.message).startsWith('TEMP_BAN:')) { const until = Number(String(err.message).split(':')[1]); setBlocked(true); setScreen('blocked'); setModerationNotice(`Access suspended until ${new Date(until).toLocaleString()}.`); } else setStatus('Unable to connect. Please try again.'); });
    socket.on('moderation-block', (info) => { setBlocked(true); setModerationNotice(info.message); setScreen('blocked'); setMessages([]); setDraft(''); });
    socket.on('rate-limited', (info) => setModerationNotice(info.message));
    socket.on('searching', () => { setScreen('searching'); setStatus('Finding someone...'); });
    socket.on('matched', () => { setScreen('chat'); setStatus('Stranger connected'); setMessages([]); });
    socket.on('chat-message', (m) => setMessages((prev) => [...prev, { ...m, id: `${m.sentAt}-${Math.random()}`, mine: false }]));
    socket.on('partner-left', () => { setScreen('searching'); setStatus('Stranger left. Finding someone new...'); setMessages([]); socket.emit('start-chat'); });
    socket.on('chat-ended', () => { setScreen('home'); setStatus('Chat ended'); setMessages([]); });
    return () => socket.disconnect();
  }, []);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);
  const start = () => { setMessages([]); setScreen('searching'); setStatus('Finding someone...'); socketRef.current?.emit('start-chat'); };
  const next = () => { setMessages([]); setScreen('searching'); setStatus('Finding someone new...'); socketRef.current?.emit('next-chat'); };
  const end = () => socketRef.current?.emit('end-chat');
  const send = (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || screen !== 'chat' || blocked) return;
    // Friendly client-side warning; the server independently enforces all rules.
    const email = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
    const phone = /(?:\+?\d[\d\s().-]{7,}\d)/;
    if (email.test(text) || phone.test(text)) { setModerationNotice('Personal contact details are not allowed. Remove phone numbers and email addresses before sending.'); return; }
    socketRef.current?.emit('chat-message', text);
    setMessages((prev) => [...prev, { id: `${Date.now()}-mine`, text, mine: true, sentAt: Date.now() }]);
    setDraft('');
  };

  return <main className="shell">
    <nav className="nav"><a className="brand" href="#home" onClick={(e) => {e.preventDefault(); end(); setScreen('home');}}><img className="brand-logo" src="/images/ruet-logo.webp" alt="RUET logo"/><span>RUET<span className="brand-light">Campus</span><small>ANONYMOUS CAMPUS CONNECTIONS</small></span></a><div className="nav-right"><span className={`live-dot ${connected ? '' : 'offline'}`}></span><span>{connected ? 'LIVE SERVER' : 'CONNECTING'}</span><span className="active-users-pill" title="Currently connected users"><span className="active-users-icon"></span>{activeUsers} ONLINE</span><span className="nav-pill">NO ACCOUNT NEEDED</span></div></nav>
    {screen === 'home' && <section className="hero" id="home"><div className="hero-campus"><div className="hero-image" role="img" aria-label="Main entrance of Rajshahi University of Engineering & Technology"/><div className="hero-shade"/><div className="hero-content"><div className="eyebrow"><span></span> BUILT AROUND THE RUET COMMUNITY</div><div className="campus-kicker">RAJSHAHI UNIVERSITY OF ENGINEERING & TECHNOLOGY</div><h1>Meet beyond<br/>the <em>classroom.</em></h1><p className="intro">A little space for unexpected conversations. Meet someone new, share a thought, and let the conversation find its way.</p><button className="primary" onClick={start} disabled={!connected}>Start chatting <span>↗</span></button><div className="under-button">NO SIGN-UP <b>·</b> ANONYMOUS CHAT <b>·</b> NO CHAT HISTORY</div><div className="hero-safety">A safer space: sexual harassment and sharing phone numbers or email addresses are prohibited.</div></div><div className="hero-caption"><span className="caption-dot"/> THE RUET GATE · A NEW CONNECTION STARTS HERE</div></div><div className="feature-row"><div><span className="feature-icon">◎</span><strong>Zero sign-up</strong><small>Jump straight into a chat.</small></div><div><span className="feature-icon">↔</span><strong>Random connection</strong><small>Meet someone new every time.</small></div><div><span className="feature-icon">⌁</span><strong>Your call, always</strong><small>Next or end whenever you want.</small></div></div><div className="campus-note">ONE CAMPUS. MANY STORIES. <span>✳</span> EVERY CONVERSATION STARTS WITH HELLO.</div></section>}
    {moderationNotice && <div className={`moderation-banner ${blocked ? 'danger' : ''}`} role="alert"><span>⚑</span><div>{moderationNotice}</div><button onClick={() => setModerationNotice('')} aria-label="Dismiss notice">×</button></div>}
    {screen === 'blocked' && <section className="state-card blocked-card"><div className="blocked-symbol">!</div><div className="eyebrow centered">RUETCAMPUS SAFETY ENFORCEMENT</div><h2>Access suspended</h2><p>{moderationNotice}</p><p className="policy-small">Repeated violations may result in a permanent block. If you believe this is a mistake, contact the site administrator.</p></section>}
    {screen === 'searching' && <section className="state-card"><div className="radar"><i></i><i></i><i></i><b>✳</b></div><div className="eyebrow centered">THE NEXT CONVERSATION IS OUT THERE</div><h2>Finding your stranger<span className="ellipsis">...</span></h2><p>{status}</p><button className="secondary" onClick={end}>Cancel search</button></section>}
    {screen === 'chat' && <section className="chat-wrap"><div className="chat-top"><div><span className="avatar">✳</span><span><strong>Your stranger</strong><small><i className="live-dot"></i> Connected anonymously</small></span></div><div className="chat-actions"><button className="next-btn" onClick={next}>Next stranger ↗</button><button className="end-btn" onClick={end}>End chat</button></div></div><div className="messages"><div className="system-note">You are connected. Say hello — your conversation is not saved.</div>{messages.map((m) => <div key={m.id} className={`message-row ${m.mine ? 'mine' : ''}`}><div className="bubble">{m.text}</div></div>)}<div ref={bottomRef}/></div><form className="composer" onSubmit={send}><input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Type something nice..." maxLength={1000} aria-label="Message"/><button type="submit" disabled={!draft.trim() || blocked}>Send <span>↑</span></button></form><p className="safety">No sexual harassment. No phone numbers or email addresses. Violations trigger a 24-hour suspension; repeated violations can lead to a permanent ban. Messages are checked automatically and are not stored as chat history.</p></section>}
    <footer><span>© 2026 RUETCampus</span><span>AN OPEN SPACE FOR GOOD CONVERSATIONS</span><span>BE KIND. STAY SAFE.</span></footer>
    <span className='footer-credit'>Developed by Farhan Galib, RUET ECE</span>
  </main>;
}
