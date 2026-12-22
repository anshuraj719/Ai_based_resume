/*
 * burst.js - a tiny confetti effect used by the Copy buttons and the award medals.
 *
 * burst(element, count) adds a short-lived <span class="burst"> inside `element`, holding
 * `count` little pieces. Each piece gets four CSS variables (where it flies, how far it
 * spins, its colour) and the "burst" keyframes in index.css do the actual animation. After
 * 900 ms the span is removed again, so nothing piles up in the page.
 *
 * TRY IT: ui.jsx calls burst(ref.current, 10) for the Copy button and burst(ref.current, 16)
 * for the medal. Raise the numbers for a bigger burst.
 */

import { REDUCE } from './env.js';

// The colours the pieces cycle through: the accent, signal and legacy colours from index.css.
// They are CSS variables, so the confetti follows the light and dark themes.
const COLORS = ['rgb(var(--accent))', 'rgb(var(--signal))', 'rgb(var(--legacy))'];

// burst(host, count): scatter `count` small pieces outward from the centre of `host`.
// The host must have a CSS position of its own (.copy-btn and .medal-wrap do), because the
// pieces are placed from its centre. Nothing happens when motion is reduced.
export function burst(host, count = 12) {
  if (!host || REDUCE) return;
  const box = document.createElement('span');
  box.className = 'burst';
  box.setAttribute('aria-hidden', 'true');
  for (let k = 0; k < count; k += 1) {
    const piece = document.createElement('i');

    // Spread the pieces evenly around a circle, each nudged a little at random so it does not
    // look like a clock face.
    const angle = (Math.PI * 2 * k) / count + Math.random() * 0.5;

    // Each piece flies between 34 and 74 pixels.
    const dist = 34 + Math.random() * 40;

    // The keyframes in index.css read these four variables: where the piece ends up (--x and
    // --y), how far it spins (--r) and its colour (--c).
    piece.style.setProperty('--x', `${(Math.cos(angle) * dist).toFixed(1)}px`);
    piece.style.setProperty('--y', `${(Math.sin(angle) * dist).toFixed(1)}px`);
    piece.style.setProperty('--r', `${Math.round(Math.random() * 360)}deg`);
    piece.style.setProperty('--c', COLORS[k % COLORS.length]);
    box.appendChild(piece);
  }
  host.appendChild(box);

  // The animation lasts 0.75 s. Remove the pieces a little after, so nothing piles up.
  setTimeout(() => box.remove(), 900);
}
