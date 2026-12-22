/*
 * CursorGlow.jsx - the soft light that trails the mouse across the page.
 *
 * HOW IT WORKS
 *   The pointer position is the TARGET (tx, ty). The glow's own position (x, y) chases it:
 *   on every frame it covers 14% of the remaining distance, so it moves fast when far away
 *   and eases to a stop. The position goes into the CSS variables --cx and --cy on <html>,
 *   and --co (1 or 0) fades the glow in and out. The .cursor-glow rule in index.css turns
 *   those into a position.
 *
 * It is skipped on touch screens and for reduced motion (see lib/env.js), and the frame
 * loop stops by itself once the glow has caught up, so a still mouse costs nothing.
 *
 * TRY IT: change 0.14 to 0.05 for a lazy glow, or to 1 to make it stick to the pointer.
 */

import { useEffect } from 'react';
import { FINE, REDUCE } from '../lib/env.js';

// CursorGlow: no props. It draws one empty div and does all its work in an effect.
export default function CursorGlow() {
  useEffect(() => {
    // Touch screens and reduced motion get no glow: do nothing, and leave nothing to clean up.
    if (!FINE || REDUCE) return undefined;
    const root = document.documentElement;

    // (tx, ty) is where the pointer is and (x, y) is where the glow is. raf is a frame we have
    // asked for (0 = none) and seen says whether the pointer has moved yet.
    let tx = 0;
    let ty = 0;
    let x = 0;
    let y = 0;
    let raf = 0;
    let seen = false;

    // One frame of chasing: move the glow 14% of the way to the pointer and publish its
    // position. The loop goes on only while the glow is more than half a pixel away.
    const loop = () => {
      x += (tx - x) * 0.14;
      y += (ty - y) * 0.14;
      root.style.setProperty('--cx', `${x.toFixed(1)}px`);
      root.style.setProperty('--cy', `${y.toFixed(1)}px`);
      raf = Math.abs(tx - x) > 0.5 || Math.abs(ty - y) > 0.5 ? requestAnimationFrame(loop) : 0;
    };
    const move = (e) => {
      tx = e.clientX;
      ty = e.clientY;

      // The very first move: jump straight to the pointer instead of flying in from the corner.
      if (!seen) {
        seen = true;
        x = tx;
        y = ty;
      }

      // --co is the glow's opacity (1 = shown). The CSS fades it in.
      root.style.setProperty('--co', '1');
      if (!raf) raf = requestAnimationFrame(loop);
    };
    const leave = () => root.style.setProperty('--co', '0');

    // passive: true promises we never call preventDefault, which keeps scrolling smooth.
    window.addEventListener('pointermove', move, { passive: true });

    // The pointer left the window: fade the glow out.
    root.addEventListener('mouseleave', leave);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', move);
      root.removeEventListener('mouseleave', leave);

      // Remove the variables again, so no glow position is left behind.
      ['--cx', '--cy', '--co'].forEach((p) => root.style.removeProperty(p));
    };
  }, []);

  // The glow is a plain div that index.css (.cursor-glow) positions using --cx and --cy.
  // Screen readers skip it.
  return <div className="cursor-glow" aria-hidden="true" />;
}
