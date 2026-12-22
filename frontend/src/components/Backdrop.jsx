/*
 * Backdrop.jsx - the drifting network of dots and lines behind the hero, drawn on a <canvas>.
 *
 * HOW IT WORKS
 *   * `pts` is a list of dots. Each has a position (x, y), a speed (vx, vy) and a radius (r).
 *   * On every frame move() nudges the dots and draw() paints them: a line between any two
 *     dots closer than LINK pixels (the closer, the stronger the line), lines from the
 *     pointer to the dots within REACH pixels of it, and then the dots themselves.
 *   * The pointer also pulls nearby dots a little toward it.
 *
 * KEEPING IT LIGHT
 *   * It stops drawing when the hero is off screen (IntersectionObserver) or the tab is in
 *     the background (visibilitychange), so it costs nothing while you cannot see it.
 *   * With reduced motion it paints one still picture and never animates.
 *   * The canvas has at most 2x as many real pixels as CSS pixels, so it stays sharp on
 *     dense screens without wasting memory.
 *   * Colours come from the CSS variables --accent and --ink, so it follows the theme.
 *
 * TRY IT: change LINK to 200 and the dots join up from much farther away.
 */

import { useEffect, useRef } from 'react';
import { REDUCE } from '../lib/env.js';

const LINK = 125; // distance at which two particles are joined by a line
const REACH = 150; // distance at which the pointer pulls and joins particles

// Backdrop: a canvas that fills its parent, the hero. Everything happens inside one effect,
// and its cleanup undoes it all (see the notes at the top of the file).
export default function Backdrop() {
  const cv = useRef(null);

  useEffect(() => {
    const canvas = cv.current;
    const host = canvas && canvas.parentElement;
    const ctx = canvas && canvas.getContext('2d');
    if (!canvas || !host || !ctx) return undefined;

    // The canvas size in CSS pixels (w, h), the dots (pts), the two colours as "r,g,b" text,
    // the id of the frame we have asked for (raf, 0 = none) and whether the hero is on screen.
    let w = 1;
    let h = 1;
    let pts = [];
    let accent = '28,74,222';
    let ink = '16,24,22';
    let raf = 0;
    let visible = true;

    // The pointer position inside the hero, and whether it is over the hero at all.
    const mouse = { x: -999, y: -999, on: false };

    // Read the theme colours from CSS. A variable holds "28 74 222" (with spaces) and rgba()
    // wants "28,74,222". If a variable is missing, the previous value is kept.
    const readColours = () => {
      const s = getComputedStyle(document.documentElement);
      accent = s.getPropertyValue('--accent').trim().split(/\s+/).join(',') || accent;
      ink = s.getPropertyValue('--ink').trim().split(/\s+/).join(',') || ink;
    };

    // Paint one frame. The two loops look at every pair of dots once (j starts after i). With
    // at most 68 dots that is about 2,300 pairs, which is cheap.
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < pts.length; i += 1) {
        const a = pts[i];
        for (let j = i + 1; j < pts.length; j += 1) {
          const b = pts[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;

          // Compare squared distances, so no square root is needed until the dots are known to be
          // close enough.
          const d2 = dx * dx + dy * dy;
          if (d2 < LINK * LINK) {
            // The line is at its strongest (opacity 0.34) when the dots touch and fades to nothing
            // at LINK.
            ctx.strokeStyle = `rgba(${accent},${((1 - Math.sqrt(d2) / LINK) * 0.34).toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }

        // A line from the pointer to each dot within REACH, stronger the closer the dot is.
        if (mouse.on) {
          const d = Math.hypot(a.x - mouse.x, a.y - mouse.y);
          if (d < REACH) {
            ctx.strokeStyle = `rgba(${accent},${((1 - d / REACH) * 0.85).toFixed(3)})`;
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(mouse.x, mouse.y);
            ctx.stroke();
          }
        }

        // The dot itself: the text colour at 42% opacity.
        ctx.fillStyle = `rgba(${ink},.42)`;
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    // Advance every dot by one step.
    const move = () => {
      for (const p of pts) {
        // The pointer gives nearby dots a tiny push toward it on every frame.
        if (mouse.on) {
          const dx = mouse.x - p.x;
          const dy = mouse.y - p.y;
          const d = Math.hypot(dx, dy);
          if (d < REACH && d > 1) {
            p.vx += (dx / d) * 0.014;
            p.vy += (dy / d) * 0.014;
          }
        }

        // A tiny random nudge on every frame makes the dots wander instead of travelling in
        // straight lines.
        p.vx += (Math.random() - 0.5) * 0.014;
        p.vy += (Math.random() - 0.5) * 0.014;

        // Cap the speed at 0.85 pixels per frame, so a dot can never fly away.
        const sp = Math.hypot(p.vx, p.vy);
        if (sp > 0.85) {
          p.vx = (p.vx / sp) * 0.85;
          p.vy = (p.vy / sp) * 0.85;
        }
        p.x += p.vx;
        p.y += p.vy;

        // A dot that leaves one edge comes back in from the opposite edge (10 px outside, so it
        // slides in rather than popping up).
        if (p.x < -10) p.x = w + 10;
        else if (p.x > w + 10) p.x = -10;
        if (p.y < -10) p.y = h + 10;
        else if (p.y > h + 10) p.y = -10;
      }
    };

    // One animation frame: move, draw, then ask for the next frame (start() does the asking).
    const step = () => {
      raf = 0;
      move();
      draw();
      start();
    };

    // A function declaration, not a const arrow: step() above calls it before this line, and
    // declarations (unlike consts) can be used before they appear in the file.
    // It only asks for a frame when that makes sense: none is waiting already, the hero is on
    // screen, the tab is in the foreground and motion is allowed.
    function start() {
      if (!raf && visible && !document.hidden && !REDUCE) raf = requestAnimationFrame(step);
    }
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    // Fit the canvas to the hero. This runs at the start and whenever the hero changes size.
    // The canvas gets dpr times as many real pixels as CSS pixels (dpr is at most 2) and
    // setTransform scales the drawing to match, so all the maths here stays in CSS pixels.
    const size = () => {
      const r = host.getBoundingClientRect();
      w = Math.max(1, Math.round(r.width));
      h = Math.max(1, Math.round(r.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // About one dot per 15,000 square pixels, but never fewer than 22 or more than 68.
      const n = Math.max(22, Math.min(68, Math.round((w * h) / 15000)));
      pts = Array.from({ length: n }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.4,
        vy: (Math.random() - 0.5) * 0.4,
        r: 1 + Math.random() * 1.6,
      }));
      draw();
    };

    // The pointer position relative to the hero, because that is the area we draw in.
    const onMove = (e) => {
      const r = host.getBoundingClientRect();
      mouse.x = e.clientX - r.left;
      mouse.y = e.clientY - r.top;
      mouse.on = true;
    };
    const onLeave = () => {
      mouse.on = false;
    };

    // Tab hidden: stop drawing. Tab back in front: carry on.
    const onVisibility = () => (document.hidden ? stop() : start());

    // Start up: read the colours, fit the canvas and begin animating.
    readColours();
    size();
    start();

    // Fit the canvas again whenever the hero changes size (window resized, phone turned).
    const ro = new ResizeObserver(size);
    ro.observe(host);

    // Pause when the hero scrolls out of view and resume when it comes back.
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) start();
      else stop();
    });
    io.observe(host);
    // Colours follow the theme, whether it comes from the toggle or from the system setting.
    const mo = new MutationObserver(() => {
      readColours();
      if (REDUCE) draw();
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onScheme = () => {
      readColours();
      if (REDUCE) draw();
    };
    mq.addEventListener?.('change', onScheme);
    host.addEventListener('pointermove', onMove);
    host.addEventListener('pointerleave', onLeave);
    document.addEventListener('visibilitychange', onVisibility);

    // Cleanup: undo everything above, so nothing keeps running after the component leaves.
    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      mo.disconnect();
      mq.removeEventListener?.('change', onScheme);
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerleave', onLeave);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // The canvas is decoration, so screen readers skip it. index.css (.hero-canvas) stretches it
  // over the hero and turns off its pointer events. That is why the pointer is listened for
  // on the hero (`host` above) and not on the canvas.
  return <canvas ref={cv} className="hero-canvas" aria-hidden="true" />;
}
