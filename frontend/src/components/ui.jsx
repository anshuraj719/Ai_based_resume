/*
 * ui.jsx - the small building blocks that several sections share.
 *
 *   Decode    text that scrambles for a moment, then settles into place as it scrolls into view
 *   Words     a sentence whose words rise in one after another
 *   Section   the standard frame of a section: top line, small label, big title, then content
 *   Copy      a "Copy" button that shows a burst of confetti and a confirmation
 *   Count     a number that counts up from 0 as it scrolls into view
 *   SpotCard  a card with a soft light that follows the pointer, plus a gentle 3D tilt
 *   Magnet    a link that drifts a little toward the pointer
 *   Segment   a row of buttons with a highlight that slides to the selected one
 *   Roll      the word that changes in the hero line "I build ..."
 *   Medal     the clickable award medal
 *
 * WHY one file: they are small, every section imports from here, and this is the one place to
 * look when you want to change how the site feels.
 *
 * NOTE: most of these check REDUCE and FINE from lib/env.js. They skip motion for visitors who
 * asked for less of it, and skip pointer effects on touch screens.
 */

import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ROLL } from '../data.js';
import { REDUCE, FINE } from '../lib/env.js';
import { copyText } from '../lib/clipboard.js';
import { burst } from '../lib/burst.js';

// The characters that flicker past while Decode settles into the real text.
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<>/{}[]=+*';

// Decode: text that scrambles into place when it scrolls into view, and again whenever
// `text` changes.
//   1. Wait until 80% of the text is on screen.
//   2. For 650 ms, redraw it on every frame: the first part real, the rest random glyphs.
//   3. Finish on the real text.
// Screen readers get the real text from a screen-reader-only copy and skip the scrambling.
// With reduced motion, or no IntersectionObserver, the real text simply stays.
export function Decode({ text }) {
  const [out, setOut] = useState(text);
  const ref = useRef(null);

  useEffect(() => {
    // Start (or restart, if the text changed) from the real text.
    setOut(text);
    const el = ref.current;

    // No animation when motion is reduced or the browser has no IntersectionObserver.
    if (!el || REDUCE || !('IntersectionObserver' in window)) return undefined;
    let raf = 0;

    // `done` makes sure the scramble plays only once for each piece of text.
    let done = false;

    // threshold 0.8 (see the end of this call) means: run when 80% of the text is on screen.
    const io = new IntersectionObserver(
      (entries) => {
        if (done || !entries[0].isIntersecting) return;
        done = true;
        io.disconnect();
        const t0 = performance.now();

        // TRY IT: change 650 to 2000 for a slow, dramatic scramble (the unit is milliseconds).
        const dur = 650;
        const tick = (now) => {
          const k = Math.min(1, (now - t0) / dur);

          // k runs from 0 to 1. The first `fixed` letters are already real and the rest are random
          // glyphs. Spaces and the middle-dot separator never scramble, so nothing jumps around.
          const fixed = Math.floor(text.length * k);
          let s = '';
          for (let i = 0; i < text.length; i += 1) {
            const ch = text[i];
            s += i < fixed || ch === ' ' || ch === '·' ? ch : GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
          }
          setOut(k < 1 ? s : text);
          if (k < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.8 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [text]);

  return (
    <span ref={ref}>
      {/* The real text, for screen readers only. They skip the scrambled copy below. */}
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{out}</span>
    </span>
  );
}

// Words: a sentence whose words rise in one after another. Give the parent a new key to
// replay it. Every word gets its position in --i, and .word in index.css delays each one
// 22 ms more than the one before. The {' '} after each word puts back the real space, so
// the text still wraps like normal text.
export function Words({ text, className = '' }) {
  return (
    <span className={className}>
      {text.split(' ').map((w, i) => (
        <Fragment key={`${w}-${i}`}>
          <span className="word" style={{ '--i': i }}>
            {w}
          </span>{' '}
        </Fragment>
      ))}
    </span>
  );
}

// Section: the frame every section uses.
//   id        the anchor for navigation links and "scroll to" (unique on the page)
//   eyebrow   the small label above the title (it scrambles in with Decode)
//   title     the big heading
//   aside     optional extra on the right of the title, such as a search box or buttons
//   children  the section's own content
// The "reveal" class makes the title area fade up as it scrolls into view. That is pure CSS
// (see "Scroll-driven reveal" in index.css), so browsers without support just show it.
export function Section({ id, eyebrow, title, aside, children }) {
  return (
    <section id={id} className="scroll-mt-24 border-t border-line py-14 md:py-20">
      <div className="reveal mb-8 flex flex-wrap items-end justify-between gap-5">
        <div className="min-w-0">
          <p className="eyebrow">
            <Decode text={eyebrow} />
          </p>
          <h2 className="mt-3 max-w-[22ch] font-display text-3xl font-bold tracking-tight [text-wrap:balance] md:text-4xl">
            {title}
          </h2>
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

// Copy: a button that copies `text` and tells the visitor it worked.
//   text    what goes on the clipboard
//   label   what it is called in messages ("Email" gives "Email copied")
//   onSay   shows a toast message (passed down from App.jsx)
// On success the label changes to "Copied" for 1.6 seconds and a small burst of confetti
// pops. On failure it asks the visitor to select the text by hand, so it never claims a
// copy that did not happen.
export function Copy({ text, label, onSay }) {
  const [ok, setOk] = useState(false);
  const ref = useRef(null);
  const timer = useRef(0);

  // If the button leaves the page, cancel the pending "back to Copy" timer.
  useEffect(() => () => clearTimeout(timer.current), []);

  // Runs when the button is pressed.
  const go = async () => {
    const copied = await copyText(text);
    if (!copied) {
      onSay('Select the text to copy it');
      return;
    }
    setOk(true);
    onSay(`${label} copied`);
    burst(ref.current, 10);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOk(false), 1600);
  };

  return (
    <button ref={ref} type="button" onClick={go} className="copy-btn" data-ok={ok} aria-label={`Copy ${label}`}>
      {ok ? 'Copied' : 'Copy'}
    </button>
  );
}

// Count: a number that counts up from 0 to `to` as it scrolls into view.
// It starts at the final number, so the right value is on screen even if no animation can
// run (reduced motion, or a browser without IntersectionObserver).
export function Count({ to }) {
  // `val` is the number currently shown.
  const [val, setVal] = useState(to);
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;

    // Same guard as in Decode: skip the animation and keep the final number.
    if (!el || REDUCE || !('IntersectionObserver' in window)) return undefined;
    let ran = false;
    const io = new IntersectionObserver(
      (entries) => {
        if (ran || !entries[0].isIntersecting) return;
        ran = true;
        io.disconnect();
        const t0 = performance.now();

        // TRY IT: change 1200 to 4000 for a slow count (the unit is milliseconds).
        const dur = 1200;
        setVal(0);
        const tick = (now) => {
          const k = Math.min(1, (now - t0) / dur);

          // Ease-out: 1 - (1 - k)^3 climbs quickly at first and slows down near the end, like a
          // dial coming to rest.
          setVal(Math.round(to * (1 - Math.pow(1 - k, 3))));
          if (k < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [to]);

  return <span ref={ref}>{val}</span>;
}

// SpotCard: a card with a soft light that follows the pointer and a gentle 3D tilt. Both
// are for mouse and trackpad only (FINE), and the tilt also stops for reduced motion.
//   as       the HTML tag to use, "div" by default (Certificates passes "li")
//   tilt     false turns the tilt off but keeps the glow (the migration card does this)
//   reveal   false turns off the fade-up on scroll
//   i        the card's number in its row. It staggers the fade-up, so cards arrive one by one
//   ...rest  any other attribute is passed straight to the tag
// HOW: on each pointer move we write the pointer position into the CSS variables --mx and
// --my. The glow and the lit edge in index.css (.spot) are drawn around that point.
// GOTCHA: the tilt sets `transform` on the element, while the scroll reveal animates the
// separate `translate` and `scale` properties, so the two never overwrite each other.
export function SpotCard({ as: Tag = 'div', tilt = true, reveal = true, i = 0, className = '', children, ...rest }) {
  const ref = useRef(null);
  const raf = useRef(0);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const move = (e) => {
    // No hover on touch screens, so there is nothing to follow.
    if (!FINE || !ref.current) return;
    const el = ref.current;
    const r = el.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    cancelAnimationFrame(raf.current);

    // Write the styles at most once per frame, however fast the pointer moves.
    raf.current = requestAnimationFrame(() => {
      el.style.setProperty('--mx', `${x}px`);
      el.style.setProperty('--my', `${y}px`);

      // How far to tilt: up to 3.5 degrees up or down and 4.5 degrees left or right, depending
      // on where the pointer is, plus a 3 px lift.
      // TRY IT: change 7 and 9 to 14 and 18 for a bolder tilt.
      if (tilt && !REDUCE) {
        const rx = ((0.5 - y / r.height) * 7).toFixed(2);
        const ry = ((x / r.width - 0.5) * 9).toFixed(2);
        el.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-3px)`;
      }
    });
  };

  // The pointer left: drop any pending frame and clear the tilt, so the CSS eases the card
  // back to rest.
  const leave = () => {
    cancelAnimationFrame(raf.current);
    if (ref.current) ref.current.style.transform = '';
  };

  return (
    <Tag
      ref={ref}
      className={`spot ${reveal ? 'reveal' : ''} ${className}`}
      style={{ '--i': i }}
      onPointerMove={move}
      onPointerLeave={leave}
      {...rest}
    >
      {children}
    </Tag>
  );
}

// Magnet: a link that drifts a little toward the pointer (mouse and trackpad only).
// `href` is where it goes and `className` picks the look (btn-primary or btn-ghost).
export function Magnet({ href, className = '', children }) {
  const ref = useRef(null);

  const move = (e) => {
    if (!FINE || REDUCE || !ref.current) return;
    const r = ref.current.getBoundingClientRect();

    // How far the pointer is from the button's centre, scaled down: the button follows 20% of
    // that distance sideways and 30% up or down.
    // TRY IT: change 0.2 and 0.3 to 0.5 for a stronger pull.
    const dx = (e.clientX - r.left - r.width / 2) * 0.2;
    const dy = (e.clientY - r.top - r.height / 2) * 0.3;
    ref.current.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
  };
  const leave = () => {
    if (ref.current) ref.current.style.transform = '';
  };

  return (
    <a ref={ref} href={href} className={`magnet ${className}`} onPointerMove={move} onPointerLeave={leave}>
      {children}
    </a>
  );
}

// Segment: a row of buttons where a highlight slides to the selected one.
//   label      what screen readers call the group ("Choose a role")
//   items      the buttons, as [{ id, label }, ...]
//   value      the id of the selected button
//   onChange   called with the id of the button the visitor picks
// HOW: there is one highlight element. We measure the selected button's left edge and
// width and move the highlight there; the CSS for .seg-ind in index.css eases the move.
// aria-pressed marks the selected button for screen readers, and we measure by it too.
export function Segment({ label, items, value, onChange }) {
  const wrap = useRef(null);
  const [pos, setPos] = useState({ left: 0, width: 0 });

  // useLayoutEffect (not useEffect) measures before the browser paints, so the highlight
  // never flashes in the wrong place.
  useLayoutEffect(() => {
    const measure = () => {
      const b = wrap.current?.querySelector('[aria-pressed="true"]');
      if (b) setPos({ left: b.offsetLeft, width: b.offsetWidth });
    };
    measure();
    window.addEventListener('resize', measure);
    // Web fonts change button widths after the first paint, so measure again once they load.
    document.fonts?.ready?.then(measure);
    return () => window.removeEventListener('resize', measure);
  }, [value, items.length]);

  return (
    <div ref={wrap} role="group" aria-label={label} className="seg">
      <span className="seg-ind" style={{ transform: `translateX(${pos.left}px)`, width: `${pos.width}px` }} />
      {items.map((it) => (
        <button
          key={it.id}
          type="button"
          className="seg-btn"
          aria-pressed={value === it.id}
          onClick={() => onChange(it.id)}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}

// Roll: the word that changes in the hero line "I build ...". It steps through ROLL in
// data.js and wraps back to the first word after the last. With reduced motion it stays
// on the first word.
export function Roll() {
  const [i, setI] = useState(0);

  useEffect(() => {
    if (REDUCE) return undefined;

    // Every 2.4 seconds move to the next word. The % wraps back to 0 after the last one.
    const t = setInterval(() => setI((x) => (x + 1) % ROLL.length), 2400);
    return () => clearInterval(t);
  }, []);

  return (
    <span className="roll-box">
      {/*
        key={i} makes React swap in a fresh span each time, which replays the slide-up animation
        (.roll in index.css). The box around it clips the part of the word that is still below.
      */}
      <span key={i} className="roll">
        {ROLL[i]}
      </span>
    </span>
  );
}

// Medal: the award medal. It is a real button (so keyboard users can press it) that sets
// off a burst of confetti. The SVG is decoration, so the button carries the aria-label.
export function Medal() {
  const ref = useRef(null);
  return (
    <button type="button" ref={ref} className="medal-wrap" aria-label="Celebrate this award" onClick={() => burst(ref.current, 16)}>
      {/*
        The medal: two ribbon tails, the round disc, a thin inner circle and a tick. The shine
        in index.css (.medal-wrap::after) is sized to sit exactly on the disc.
      */}
      <svg viewBox="0 0 64 64" width="56" height="56" aria-hidden="true">
        <path d="M22 6h8l4 16h-8z" fill="rgb(var(--accent))" opacity=".55" />
        <path d="M34 6h8l-4 16h-8z" fill="rgb(var(--legacy))" opacity=".75" />
        <circle cx="32" cy="40" r="18" fill="rgb(var(--accent))" />
        <circle cx="32" cy="40" r="11" fill="none" stroke="rgb(var(--onaccent))" strokeOpacity=".5" strokeWidth="2" />
        <path d="M26 40l4 4 8-8" fill="none" stroke="rgb(var(--onaccent))" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
