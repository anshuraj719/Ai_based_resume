/*
 * Leo.jsx - Leo, the chatbot in the bottom-right corner of the page.
 *
 * WHAT A VISITOR SEES
 *   A round launcher button. Clicking it (or choosing "Ask Leo" in the command menu, Ctrl/Cmd+K)
 *   opens a small chat window with a warm greeting and four suggested questions. Leo answers
 *   from Anshu's profile in short, polished paragraphs, with the key phrases in bold, and types
 *   each answer out as it arrives.
 *
 * HOW IT TALKS TO THE BACKEND
 *
 *   this file (in the browser)                    Python backend (backend/app/main.py)
 *   --------------------------                    ---------------------------------------
 *   POST {API_BASE}/api/chat                      checks the request, adds Leo's rules and
 *   { messages: [ {role, content}, ... ] }  -->   Anshu's profile, and asks the AI provider
 *   { reply: "..." }                        <--
 *
 *   The AI key lives ONLY on the backend. Nothing in the frontend can see it, which is why
 *   it is safe to hand this code to every visitor. This file stores nothing except one
 *   sessionStorage flag, so the small "Ask Leo" hint shows once per visit.
 *
 * YOU'D EDIT THIS FILE WHEN
 *   * you want a different greeting, different suggested questions or different error wording
 *   * you want to change the timings (hint delay, "waking up" note, typing speed)
 *   WHAT Leo says, and how he sounds, is decided in the backend, not here: write about yourself
 *   in backend/knowledge/about-me.md, and see backend/app/knowledge.py for his rules.
 *   The look of the widget lives in Leo.css.
 *
 * READING ORDER
 *   settings -> messages sent and received -> small components -> the Leo component
 *   (state, then effects, then the typing effect, then ask(), then the markup).
 */

import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { ME } from '../data.js';
import { REDUCE } from '../lib/env.js';
import './Leo.css';

// ── Settings you may want to change ─────────────────────────────────────────────

// Where the Python backend lives.
//   * While developing, leave VITE_API_URL empty. Vite then forwards /api/... and /health to
//     http://127.0.0.1:8000 for you (see vite.config.js), so there is nothing to set up.
//   * On Render, render.yaml sets VITE_API_URL to your API service's address.
// Trailing slashes are trimmed so we never build "https://example.com//api/chat".
// GOTCHA: Vite bakes this value into the built files. After you change VITE_API_URL you must
// rebuild (on Render: redeploy the site), because a restart alone does not pick it up.
const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const CHAT_URL = `${API_BASE}/api/chat`;
const HEALTH_URL = `${API_BASE}/health`;

// TRY IT: set MAX_INPUT to 100 and the box stops accepting more than 100 characters.
const MAX_INPUT = 300; // longest question the box accepts (the backend allows up to 400)
const MAX_HISTORY = 10; // how many earlier messages we send along, so Leo remembers the chat

// Render's free plan puts the backend to sleep after 15 minutes without visitors, and waking it
// takes about a minute. These two timers make that wait feel fine instead of broken.
// TRY IT: set SLOW_AFTER_MS to 1000 and the "waking up" note appears after one second.
const SLOW_AFTER_MS = 10_000; // still waiting after 10 s: show a friendly "waking up" note
const GIVE_UP_AFTER_MS = 75_000; // still nothing after 75 s: stop waiting and say so

// sessionStorage key meaning "the hint was already shown this visit".
const NUDGE_KEY = 'ar-leo-nudge';

// TRY IT: edit these four. They show until the first question has been asked.
// They are the questions a recruiter is most likely to start with, so each one should have a
// strong answer in backend/knowledge/about-me.md (see its "Example answers" section).
const SUGGESTIONS = [
  'Give me a quick introduction to Anshu',
  'What has he built at TCS?',
  'Why should we hire him?',
  'How can I contact him?',
];

// The first thing a visitor reads, so it is written to be warm and professional.
const GREETING = `Hello, and welcome! I'm Leo, Anshu's virtual assistant. I can walk you through his experience, projects, skills and certifications. What would you like to know?`;
const WAKING_NOTE = 'Leo is waking up after a quiet spell. The first answer can take about a minute.';

// How a visitor can reach Anshu when Leo cannot answer. If you empty "email" in data.js (to keep
// it off the site), the notes below simply stop mentioning it.
const REACH = ME.email ? ` You can reach Anshu directly at ${ME.email}.` : '';

// ── What a visitor sees when something goes wrong ──────────────────────────────
// The keys are the short codes the backend sends back, listed at the top of backend/app/main.py.
// Visitors never see technical details: the advice for YOU goes to the backend logs
// (Render dashboard > your API service > Logs).
const FAILURES = {
  rate_limited: 'Thank you for all your questions! I need to pause for a few minutes. Please try again shortly.',
  busy: `I'm sorry, I'm very busy at the moment. Please try again in a little while.${REACH}`,
  timeout: `I'm sorry, that took too long. Please try again.${REACH}`,
  waking: 'Leo is still waking up. Please try again in a minute.',
  not_configured: `I'm sorry, I'm not connected yet.${REACH}`,
  default: `I'm sorry, I can't answer right now.${REACH}`,
};

// Pick the right message for a failed request.
// The backend normally replies {"error": "<code>"}. If something else answered instead, there is
// no code, so we fall back to the HTTP status.
function failureNote(status, data) {
  const byCode = FAILURES[data?.error];
  if (typeof byCode === 'string') return byCode; // the backend told us exactly what happened

  // No JSON at all means a page from somewhere in between (a proxy, a loading page), and the most
  // likely reason is that the server is still starting up. Our own backend always sends JSON.
  if (!data && (status < 300 || [502, 503, 504].includes(status))) return FAILURES.waking;

  if (status === 429) return FAILURES.rate_limited;
  return FAILURES.default;
}

// ── Turning the chat into what we send ─────────────────────────────────────────

// Every bubble gets a unique id. The greeting is id 0. WHY ids? They let us find "that exact
// bubble" later (for the typing effect) even while new bubbles are being added.
let nextId = 1;

// Prepare the chat for the backend: only the real conversation, newest MAX_HISTORY messages.
//   * the greeting (id 0) is not part of the conversation, so it stays out
//   * an error bubble stays out, and so does the question that caused it, so what we send
//     always alternates: visitor, Leo, visitor, Leo ... and ends with the new question
function toApiMessages(list) {
  const out = [];
  list.forEach((m, i) => {
    if (m.id === 0 || m.error || list[i + 1]?.error) return;
    out.push({ role: m.role, content: m.content });
  });
  return out.slice(-MAX_HISTORY);
}

// ── Small components ────────────────────────────────────────────────────────────

// Links inside answers. An answer may mention Anshu's email address, LinkedIn page and GitHub
// page, and we turn exactly those three into clickable links.
// WHY only these three? An answer is text from an AI model, and we never trust it. Any other
// address stays plain text, so no answer can ever send a visitor somewhere unexpected.
// An address you leave empty in data.js is simply not linked. The check at the end of the pattern
// stops a match in the middle of a longer address.
const OWN_LINKS = new Map(
  [
    [ME.email, `mailto:${ME.email}`],
    [ME.linkedinUrl, ME.linkedinUrl],
    [ME.githubUrl, ME.githubUrl],
  ].filter(([shown]) => shown),
);
const escapeForRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const OWN_LINK_RE = OWN_LINKS.size
  ? new RegExp(`(${[...OWN_LINKS.keys()].map(escapeForRegExp).join('|')})(?![\\w/-])`, 'g')
  : null;

// Splits a piece of plain text at Anshu's own links. Just like the bold marks below, the pieces
// that are links land at odd positions in the result.
function withLinks(text) {
  if (!OWN_LINK_RE) return text;
  return text.split(OWN_LINK_RE).map((piece, i) => {
    if (i % 2 === 0) return piece;
    const href = OWN_LINKS.get(piece);
    const web = href.startsWith('https:'); // a web page opens in a new tab, an email opens the mail app
    return (
      <a key={i} href={href} target={web ? '_blank' : undefined} rel="noopener noreferrer">
        {piece}
      </a>
    );
  });
}

// Shows ONE line of an answer, turning **bold** marks into real bold text and Anshu's own
// addresses into links.
// HOW: split() with a capture keeps the text between the marks, and that text always lands at an
// odd position in the result:
//   "He built **Nexora** at TCS".split(/\*\*(.+?)\*\*/g)
//   gives ["He built ", "Nexora", " at TCS"], and only position 1 (odd) is made bold.
// Stars that are left over (a mark that never closes, for example while an answer is still being
// typed, or a single * around a word) are dropped, so a visitor never sees stray asterisks.
function Line({ text }) {
  return text.split(/\*\*(.+?)\*\*/g).map((part, i) => {
    const words = withLinks(part.replace(/\*+/g, ''));
    return i % 2 ? <strong key={i}>{words}</strong> : <Fragment key={i}>{words}</Fragment>;
  });
}

// Shows Leo's answer as paragraphs, "- " bullet lists and **bold** phrases.
// WHY not render the answer as HTML? It is text from an AI model, and HTML from a model could
// carry script. We create the <p>, <ul>, <li>, <strong> and <a> elements ourselves, so nothing in
// a reply can ever turn into markup.
function Reply({ text }) {
  const out = []; // finished paragraphs and lists
  let bullets = []; // bullet lines collected so far

  const flush = () => {
    if (bullets.length) out.push(<ul key={`u${out.length}`}>{bullets.map((b, i) => <li key={i}><Line text={b} /></li>)}</ul>);
    bullets = [];
  };

  text.split('\n').forEach((raw) => {
    // Some AI models add "## Heading" marks even when told not to. We keep only the words.
    const ln = raw.replace(/^\s*#{1,6}\s+/, '');
    const m = ln.match(/^\s*[-•*]\s+(.*)$/); // a line that starts with "- ", "• " or "* "
    if (m) bullets.push(m[1]);
    else {
      flush();
      if (ln.trim()) out.push(<p key={`p${out.length}`}><Line text={ln.trim()} /></p>);
    }
  });
  flush();
  return <>{out}</>;
}

// Leo's logo: the letter L with a small spark. currentColor means it takes the colour of the
// text around it, so one drawing works on every background.
function Mark({ size = 20 }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path d="M8 4.5v14h9.5" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M17 4.5v3.4M15.3 6.2h3.4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

// ── The Leo component ───────────────────────────────────────────────────────────

export default function Leo() {
  // STATE: values that redraw the widget when they change.
  const [open, setOpen] = useState(false); // is the chat window showing?
  // Every bubble, oldest first. Each one is { id, role, content, done, error? }:
  //   done  - false while the typing effect is still revealing the answer
  //   error - true for the red "something went wrong" bubbles
  const [msgs, setMsgs] = useState([{ id: 0, role: 'assistant', content: GREETING, done: true }]);
  const [text, setText] = useState(''); // what is typed in the box right now
  const [busy, setBusy] = useState(false); // true while we wait for an answer
  const [slow, setSlow] = useState(false); // true when the wait is long (server probably waking)
  const [nudge, setNudge] = useState(false); // is the small "Ask Leo" hint showing?
  const [announce, setAnnounce] = useState(''); // text that screen readers read aloud

  // REFS: values we must remember between redraws, but which should NOT trigger a redraw.
  const feed = useRef(null); // the scrolling list of bubbles (so we can scroll it down)
  const input = useRef(null); // the text box (so we can focus it)
  const launcher = useRef(null); // the round button (focus returns here when the window closes)
  const typer = useRef(0); // id of the running typing-effect timer
  const typing = useRef(null); // the answer being typed right now: { id, full }
  const alive = useRef(true); // false once this component has left the page

  // ── Lifecycle ──────────────────────────────────────────────────────────────────

  // Keeps `alive` honest. An answer can arrive after the visitor has left the page, and we must
  // not touch state or timers then. The cleanup function runs when the component goes away.
  // GOTCHA: in development React runs effects twice on purpose (StrictMode). That is why the flag
  // is set back to true here every time, instead of only being initialised once.
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      clearInterval(typer.current);
    };
  }, []);

  // Wake the backend early. Render's free plan lets the API sleep, so as soon as the page loads
  // we send one tiny request to /health. By the time the visitor has read the page and opens
  // Leo, the server is usually awake and the first answer is quick.
  // 'no-cors' makes it fire-and-forget: we never read the reply, so no CORS setup is needed.
  // In development API_BASE is empty (the backend is already running), so we skip it.
  useEffect(() => {
    if (!API_BASE) return;
    fetch(HEALTH_URL, { mode: 'no-cors', cache: 'no-store' }).catch(() => {});
  }, []);

  // The small "Ask Leo" hint appears once per visit, a few seconds after the page loads.
  // TRY IT: change 4500 (milliseconds) to make it appear sooner or later.
  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem(NUDGE_KEY) === '1';
    } catch {
      // Storage can be blocked by the browser. The hint then shows on each load, which is harmless.
    }
    if (seen) return undefined;
    const t = setTimeout(() => setNudge(true), 4500);
    return () => clearTimeout(t);
  }, []);

  const dismissNudge = useCallback(() => {
    setNudge(false);
    try {
      sessionStorage.setItem(NUDGE_KEY, '1');
    } catch {
      // Not important.
    }
  }, []);

  const show = useCallback(() => {
    setOpen(true);
    dismissNudge();
  }, [dismissNudge]);

  const hide = useCallback(() => {
    setOpen(false);
    launcher.current?.focus(); // keyboard users land back on the button they started from
  }, []);

  // Other parts of the page (the command menu) can open Leo, optionally with a question
  // already typed in the box (it is not sent until the visitor presses Enter):
  //   window.dispatchEvent(new CustomEvent('leo:open', { detail: { q: 'What is Nexora?' } }))
  useEffect(() => {
    const on = (e) => {
      show();
      if (e.detail?.q) setText(String(e.detail.q).slice(0, MAX_INPUT));
    };
    window.addEventListener('leo:open', on);
    return () => window.removeEventListener('leo:open', on);
  }, [show]);

  // When the window opens, put the cursor in the box. The 60 ms wait lets the opening animation
  // start first, because a closed window cannot be focused.
  useEffect(() => {
    if (open) setTimeout(() => input.current?.focus(), 60);
  }, [open]);

  // Esc closes the chat from anywhere (focus may be on the page, or on a disabled button).
  // The command menu handles its own Esc first and marks the event as handled, so we skip it then.
  useEffect(() => {
    if (!open) return undefined;
    const onEsc = (e) => {
      if (e.key === 'Escape' && !e.defaultPrevented) hide();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [open, hide]);

  // Keep the newest message in view. Visitors who prefer reduced motion get an instant jump.
  useEffect(() => {
    const el = feed.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: REDUCE ? 'auto' : 'smooth' });
  }, [msgs, busy, slow, open]);

  // ── The typing effect ──────────────────────────────────────────────────────────

  // Ends a running reveal at once, so a new question never races with the typing of the previous
  // answer. It writes the complete text into that bubble and marks it done.
  const finishTyping = useCallback(() => {
    clearInterval(typer.current);
    const t = typing.current;
    typing.current = null;
    if (t) setMsgs((m) => m.map((x) => (x.id === t.id ? { ...x, content: t.full, done: true } : x)));
  }, []);

  // Shows a reply word by word. Visitors with reduced motion, and very short replies, get it at
  // once. We find the bubble by its id (never by its position), so it is safe to add other
  // bubbles meanwhile.
  const reveal = useCallback((full) => {
    const id = nextId++;
    // The spaces stay in the list, so joining it rebuilds the text.
    const words = full.split(/(\s+)/);
    // Screen readers get the whole answer once, not 100 tiny updates, and without the ** marks
    // (some of them would read those out loud).
    setAnnounce(full.replace(/\*+/g, ''));
    if (REDUCE || words.length < 4) {
      setMsgs((m) => [...m, { id, role: 'assistant', content: full, done: true }]);
      return;
    }
    let n = 0; // how many pieces are showing so far
    // Normal answers show two pieces (a word and the space after it) per tick. A very long answer
    // is typed faster, so nobody waits more than about 3.5 seconds: 120 ticks of 28 ms.
    const step = Math.max(2, Math.ceil(words.length / 120));
    typing.current = { id, full };
    setMsgs((m) => [...m, { id, role: 'assistant', content: '', done: false }]);
    clearInterval(typer.current);
    // TRY IT: change 28 (milliseconds per tick) to 60 for slower typing, or change 120 above to
    // 300 so that long answers are typed more slowly too.
    typer.current = setInterval(() => {
      n += step;
      if (n >= words.length) {
        finishTyping();
        return;
      }
      const part = words.slice(0, n).join('');
      setMsgs((m) => m.map((x) => (x.id === id ? { ...x, content: part } : x)));
    }, 28);
  }, [finishTyping]);

  // ── Asking a question ──────────────────────────────────────────────────────────

  // Show a red error bubble (and read it out for screen readers).
  const fail = (note) => {
    setMsgs((m) => [...m, { id: nextId++, role: 'assistant', content: note, done: true, error: true }]);
    setAnnounce(note);
  };

  const ask = async (q) => {
    const question = q.trim().slice(0, MAX_INPUT);
    if (!question || busy) return;

    // If Leo is still "typing" the previous answer, finish it first. `base` is the chat with
    // that answer completed, and `history` is `base` plus the new question.
    const pending = typing.current;
    finishTyping();
    const base = msgs.map((m) => (pending && pending.id === m.id ? { ...m, content: pending.full } : m));
    const history = [...base, { id: nextId++, role: 'user', content: question }];
    setMsgs(history.map((m) => ({ ...m, done: true })));
    setText('');
    setBusy(true);
    input.current?.focus();

    // Two timers guard the wait. The first only shows a friendly note. The second cancels the
    // request (that is what AbortController is for), so nobody is left waiting forever.
    const controller = new AbortController();
    const slowTimer = setTimeout(() => {
      setSlow(true);
      setAnnounce(WAKING_NOTE);
    }, SLOW_AFTER_MS);
    const giveUpTimer = setTimeout(() => controller.abort(), GIVE_UP_AFTER_MS);

    try {
      const r = await fetch(CHAT_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ messages: toApiMessages(history) }),
        signal: controller.signal,
      });

      let data = null;
      try {
        data = await r.json();
      } catch {
        // Not JSON (for example an error page from a proxy). It counts as a failure below.
      }

      if (!alive.current) return; // the visitor left the page while we waited
      if (r.ok && data?.reply) reveal(data.reply);
      else fail(failureNote(r.status, data));
    } catch (err) {
      if (!alive.current) return;
      // AbortError means our own give-up timer fired. Anything else is a network failure
      // (offline, or the browser blocked the call because the API's ALLOWED_ORIGINS is wrong).
      fail(err?.name === 'AbortError' ? FAILURES.timeout : FAILURES.default);
    } finally {
      clearTimeout(slowTimer);
      clearTimeout(giveUpTimer);
      if (alive.current) {
        setBusy(false);
        setSlow(false);
      }
    }
  };

  const onSubmit = (e) => {
    e.preventDefault(); // stop the browser from reloading the page
    ask(text);
  };

  const fresh = msgs.length === 1; // only the greeting so far: show the suggestion chips

  // ── The markup ─────────────────────────────────────────────────────────────────

  return (
    <>
      {/* The small hint above the launcher (once per visit, never while the chat is open). */}
      {nudge && !open && (
        <button type="button" className="leo-nudge" onClick={show}>
          Questions about Anshu? Ask Leo
        </button>
      )}

      {/* The round launcher button. aria-expanded and aria-controls tell screen readers that it
          opens the panel below. */}
      <button
        ref={launcher}
        type="button"
        className={`leo-launch ${open ? 'is-open' : ''}`}
        onClick={() => (open ? hide() : show())}
        aria-label={open ? 'Close chat with Leo' : 'Chat with Leo'}
        aria-expanded={open}
        aria-controls="leo-panel"
      >
        <span className="leo-pulse" aria-hidden="true" />
        {open ? (
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
            <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : (
          <Mark size={26} />
        )}
      </button>

      {/*
        The chat window. It is always on the page and only slides in and out (see Leo.css), so
        the opening animation can play. `inert` stops keyboard users from tabbing into it while
        it is closed, and aria-hidden keeps it away from screen readers.
      */}
      <section
        id="leo-panel"
        className={`leo-panel ${open ? 'is-open' : ''}`}
        role="dialog"
        aria-label="Chat with Leo"
        aria-hidden={!open}
        inert={open ? undefined : ''}
      >
        <header className="leo-head">
          <span className="leo-avatar" aria-hidden="true">
            <Mark size={20} />
          </span>
          <div className="min-w-0">
            <p className="leo-name">Leo</p>
            <p className="leo-sub">Anshu's virtual assistant</p>
          </div>
          <button type="button" className="leo-x" onClick={hide} aria-label="Close chat">
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </header>

        {/* The messages. Visitor bubbles sit on the right (class "me"), Leo's on the left
            ("bot"). */}
        <div ref={feed} className="leo-feed">
          {msgs.map((m) => (
            <div key={m.id} className={`leo-row ${m.role === 'user' ? 'me' : 'bot'}`}>
              <div className={`leo-bubble ${m.error ? 'is-error' : ''} ${m.done ? '' : 'is-typing'}`}>
                {m.role === 'user' ? m.content : <Reply text={m.content} />}
              </div>
            </div>
          ))}

          {/* Three bouncing dots while we wait. aria-hidden: the status region below speaks
              instead. */}
          {busy && (
            <div className="leo-row bot" aria-hidden="true">
              <div className="leo-bubble leo-dots">
                <i />
                <i />
                <i />
              </div>
            </div>
          )}

          {/* After SLOW_AFTER_MS of waiting: explain why it is slow. */}
          {busy && slow && <p className="leo-wait">{WAKING_NOTE}</p>}

          {/* Suggested questions: only before the first question is asked. */}
          {fresh && !busy && (
            <div className="leo-chips">
              {SUGGESTIONS.map((s) => (
                <button key={s} type="button" className="leo-chip" onClick={() => ask(s)}>
                  {s}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Invisible to the eye, read aloud by screen readers whenever its text changes. */}
        <div className="sr-only" role="status" aria-live="polite">
          {announce}
        </div>

        <form className="leo-form" onSubmit={onSubmit}>
          <label htmlFor="leo-input" className="sr-only">
            Ask a question about Anshu
          </label>
          <input
            id="leo-input"
            ref={input}
            className="leo-input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={MAX_INPUT}
            placeholder="Ask about Anshu's work…"
            autoComplete="off"
            enterKeyHint="send"
          />
          <button type="submit" className="leo-send" disabled={busy || !text.trim()} aria-label="Send question">
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </form>
        <p className="leo-note">
          AI can make mistakes.{ME.email && ` For anything important, email ${ME.email}.`}
        </p>
      </section>
    </>
  );
}
