/*
 * Hero.jsx - the big card at the top of the page.
 *
 *   left    an animated name, the rotating "I build ..." line, the five role buttons, the picked
 *           role's headline and summary, and two buttons
 *   right   PipeCard, a small looping animation of the Nexora pipeline
 *   behind  drifting graph-paper lines, soft colour blobs and the dot network (Backdrop.jsx)
 *
 * The text for each role comes from ROLES in data.js. The `role` and `setRole` props come from
 * App.jsx, so choosing a role here also changes the Skills and Certificates sections.
 *
 * PARALLAX: while the pointer is over the card we write its position, from -1 to 1, into the CSS
 * variables --px and --py. The blobs and the right-hand card read them in index.css and shift a
 * little, which gives the card some depth. It is for mouse and trackpad only and is skipped for
 * reduced motion.
 */

import { Fragment, useEffect, useRef } from 'react';
import { AGENTS, ME, ORDER, ROLES } from '../data.js';
import { FINE, MAC, REDUCE } from '../lib/env.js';
import { Decode, Magnet, Roll, Segment, Words } from './ui.jsx';
import Backdrop from './Backdrop.jsx';

// PipeCard: a small looping animation of the Nexora pipeline: legacy code, then the three
// agents lighting up one after another, then modern code. It is pure CSS (the .pipe classes
// in index.css, one 4.8 second loop). The agent names come from AGENTS in data.js.
function PipeCard() {
  return (
    <div
      className="glow-border pipe-card min-w-0 border border-line p-5 md:p-6"
      role="group"
      aria-label="Animated preview of the Nexora pipeline"
    >
      <div className="flex items-center justify-between font-mono text-xs text-muted">
        <span>nexora · legacy to modern</span>
        <span className="flex items-center gap-2">
          <i className="live-dot" aria-hidden="true" />
          live preview
        </span>
      </div>
      <div className="pipe">
        <div className="pipe-node legacy">
          <b>Legacy code</b>
        </div>
        <div className="pipe-link l1">
          <i />
        </div>
        {AGENTS.map((a, k) => (
          <Fragment key={a.id}>
            <div className={`pipe-node agent s${k + 1}`}>
              <b>{a.n}</b>
              <span>{a.short}</span>
            </div>
            <div className={`pipe-link l${k + 2}`}>
              <i />
            </div>
          </Fragment>
        ))}
        <div className="pipe-node modern">
          <b>Modern code</b>
        </div>
      </div>
    </div>
  );
}

// AnimatedName: the name, split into single letters so each can rise in and catch the light
// on its own. Every letter gets a number (--i) and the CSS delays each one a little more
// than the one before (.nl in index.css). The h1 carries the whole name in aria-label and
// the letters are aria-hidden, so screen readers read "Anshu Raj" once, not letter by letter.
function AnimatedName({ name }) {
  // n counts letters across all the words, so the delay keeps growing from word to word.
  let n = 0;
  return (
    <h1
      className="name font-display text-6xl font-extrabold leading-[0.95] tracking-tight sm:text-7xl md:text-8xl"
      aria-label={name}
    >
      {name.split(' ').map((word, wi) => (
        <span key={`${word}-${wi}`} className="name-word" aria-hidden="true">
          {[...word].map((ch, ci) => {
            const i = n;
            n += 1;
            return (
              <span key={ci} className="nl" style={{ '--i': i }}>
                {ch}
              </span>
            );
          })}
        </span>
      ))}
    </h1>
  );
}

// Hero: `role` is the picked role and `setRole` changes it (both come from App.jsx).
export default function Hero({ role, setRole }) {
  // r is the picked role's entry in ROLES (data.js): its headline, sub-line and summary.
  const r = ROLES[role];

  // The role buttons for Segment: one per name in ORDER, labelled with the role's short name.
  const items = ORDER.map((k) => ({ id: k, label: ROLES[k].tab }));

  // ref is the hero element itself (to measure the pointer against). raf holds the id of a
  // frame we have asked for, so it can be cancelled.
  const ref = useRef(null);
  const raf = useRef(0);

  // When the hero leaves the page, cancel a frame that is still waiting.
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  // Pointer position over the hero, from -1 (left or top edge) to 1 (right or bottom edge),
  // written into --px and --py. Skipped on touch screens and for reduced motion. Waiting for
  // the next frame means the styles are written at most once per frame.
  const onMove = (e) => {
    if (!FINE || REDUCE || !ref.current) return;
    const el = ref.current;
    const b = el.getBoundingClientRect();
    const px = ((e.clientX - b.left) / b.width - 0.5) * 2;
    const py = ((e.clientY - b.top) / b.height - 0.5) * 2;
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      el.style.setProperty('--px', px.toFixed(3));
      el.style.setProperty('--py', py.toFixed(3));
    });
  };

  // The pointer left: put everything back in the centre.
  const onLeave = () => {
    cancelAnimationFrame(raf.current);
    ref.current?.style.setProperty('--px', '0');
    ref.current?.style.setProperty('--py', '0');
  };

  return (
    <section
      ref={ref}
      className="hero grid items-center gap-12 px-5 py-10 md:grid-cols-[1.1fr_0.9fr] md:px-12 md:py-16"
      onPointerMove={onMove}
      onPointerLeave={onLeave}
    >

      {/*
        Background layers, back to front: drifting graph-paper lines, three soft colour blobs, then
        the dot network (Backdrop). They are decoration only, so screen readers skip them.
      */}
      <div className="hero-grid" aria-hidden="true" />
      <i className="blob blob-a" aria-hidden="true" />
      <i className="blob blob-b" aria-hidden="true" />
      <i className="blob blob-c" aria-hidden="true" />
      <Backdrop />

      {/* Left column: eyebrow, name, rotating line, role buttons, role text and two buttons. */}
      <div className="min-w-0">
        <p className="eyebrow enter flex items-start gap-2" style={{ '--d': 0 }}>
          <i className="live-dot mt-[6px] shrink-0" aria-hidden="true" />
          <Decode text={`Developer at TCS · ${ME.loc}`} />
        </p>
        <div className="mt-5">
          <AnimatedName name={ME.name} />
        </div>
        <p className="enter mt-6 font-display text-2xl font-semibold leading-tight md:text-3xl" style={{ '--d': 5 }}>
          I build <Roll />.
        </p>

        {/*
          The role buttons. Choosing one calls setRole, which changes the hero text below and the
          Skills and Certificates sections further down the page.
        */}
        <div className="enter mt-8" style={{ '--d': 6 }}>
          <p className="mb-2 text-sm text-muted">
            Pick a role to tailor this page <span className="hidden sm:inline">(or press 1 to 5)</span>
          </p>
          <Segment label="Choose a role" items={items} value={role} onChange={setRole} />
        </div>

        {/*
          key={role}: a new key makes React build this block from scratch, which replays the rise-in
          animation each time the role changes. The minimum height stops the page below from
          jumping when the summary gets longer or shorter.
        */}
        <div key={role} className="mt-8 min-h-[10.5rem]">
          <p className="rise-in font-display text-2xl font-bold text-accent">{r.head}</p>
          <p className="rise-in mt-1 text-muted" style={{ animationDelay: '60ms' }}>
            {r.sub}
          </p>
          <p className="mt-4 max-w-[58ch] text-[17px]">
            <Words text={r.summary} />
          </p>
        </div>

        {/*
          Two buttons that jump to the Contact and Work sections. Magnet makes them drift toward
          the pointer.
        */}
        <div className="enter mt-8 flex flex-wrap gap-3" style={{ '--d': 8 }}>
          <Magnet href="#contact" className="btn-primary">
            Get in touch
          </Magnet>
          <Magnet href="#work" className="btn-ghost">
            See the work
          </Magnet>
        </div>

        {/*
          The shortcut hint. It shows from medium screens up, because touch screens have no Ctrl
          or Cmd key.
        */}
        <p className="enter mt-6 hidden items-center gap-2 text-sm text-muted md:flex" style={{ '--d': 9 }}>
          <span className="kbd">{MAC ? '⌘ K' : 'Ctrl K'}</span> opens the command menu
        </p>
      </div>

      {/*
        Right column: the pipeline preview. The outer layer shifts against the pointer (parallax),
        the middle one bobs up and down by itself, and the inner one fades in on load.
      */}
      <div className="hero-float">
        <div className="hero-bob">
          <div className="enter" style={{ '--d': 4 }}>
            <PipeCard />
          </div>
        </div>
      </div>
    </section>
  );
}
