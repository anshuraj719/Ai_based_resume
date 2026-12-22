/*
 * Journey.jsx - the timeline of your path so far, from the JOURNEY list in data.js.
 *
 * WHAT IT DOES
 *   A vertical line fills up as you scroll, and each stop lights up (it gets the class "on")
 *   when the line reaches it. On wide screens the stops alternate left and right of the
 *   line. On phones every stop sits to the right of it.
 *
 * HOW
 *   One scroll handler measures the section and writes a number from 0 to 1 into the CSS
 *   variable --fill, which .jfill in index.css turns into the length of the coloured line.
 *   Everything else (the dot colour, the pulse, the date colour) is CSS reacting to "on".
 *
 * TRY IT: in update() below, change 0.55 to 0.3. The "reading line" moves higher up the
 * screen, so each stop lights up later, once it has scrolled closer to the top.
 */

import { useEffect, useRef } from 'react';
import { JOURNEY } from '../data.js';
import { Section } from './ui.jsx';

// The line fills as you scroll, and each stop lights up when the line reaches it.
export default function Journey() {
  // The element that holds the whole timeline.
  const box = useRef(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;

    // Every stop, found once up front.
    const items = [...el.querySelectorAll('.jitem')];
    let raf = 0;

    // Measure and update. onScroll below makes sure this runs at most once per frame.
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();

      // The "reading line": a point 55% of the way down the window. Whatever is above it counts
      // as already read.
      const mid = window.innerHeight * 0.55;

      // How far down the timeline the reading line has got: 0 before the top, 1 past the bottom.
      const k = Math.min(1, Math.max(0, (mid - r.top) / r.height));
      el.style.setProperty('--fill', k.toFixed(4));

      // A stop is lit ("on") once its top edge is above the reading line. toggle adds or removes
      // the class, so scrolling back up dims the stop again.
      items.forEach((item) => item.classList.toggle('on', item.getBoundingClientRect().top < mid));
    };

    // However many scroll events arrive, run update() at most once per frame.
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };

    // Run once now, so the line and the first stops are right before anyone scrolls.
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);

    // Cleanup when the section leaves the page.
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <Section id="journey" eyebrow="Journey" title="Since joining TCS in January 2026">
      <div ref={box} className="relative ml-3 md:ml-0">
        <div className="jtrack" aria-hidden="true">
          <i className="jfill" />
        </div>
        <ol className="m-0 list-none space-y-9 p-0 md:space-y-14">
          {JOURNEY.map((j, k) => {
            // On wide screens, odd stops (the 2nd, 4th ...) go right of the line and even ones
            // go left.
            const right = k % 2 === 1;

            // The key must be unique. The two awards share a title, so the date is added to tell
            // them apart.
            return (
              <li
                key={j.what + j.when}
                className="jitem relative pl-7 md:grid md:grid-cols-2 md:gap-x-14 md:pl-0"
                data-side={right ? 'right' : 'left'}
              >
                <span className="jdot" aria-hidden="true" />
                <div className={`jbody reveal ${right ? 'md:col-start-2 md:pl-6' : 'md:pr-6 md:text-right'}`}>
                  <p className="jwhen font-mono text-xs tracking-wide md:text-sm">{j.when}</p>
                  <h3 className="mt-1 font-display text-lg font-bold md:text-xl">{j.what}</h3>
                  <p className={`mt-1 max-w-[46ch] text-muted ${right ? '' : 'md:ml-auto'}`}>{j.note}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </Section>
  );
}
