/*
 * env.js - three yes/no facts about the visitor's device, read once when the page loads.
 *
 *   REDUCE   the visitor asked their system for less motion (an accessibility setting)
 *   FINE     the main pointer is precise, like a mouse or trackpad (false on a touch screen)
 *   MAC      the device is made by Apple, so hints say "Cmd K" instead of "Ctrl K"
 *
 * WHY: fancy effects (the cursor glow, the 3D tilt, the magnetic buttons) only make sense
 * with a mouse, and people who ask for reduced motion should not get moving effects at all.
 * Components import these flags and skip those effects.
 *
 * NOTE: each value is read once, so changing the system setting while the page is open
 * takes effect after a reload.
 *
 * TRY IT: in Chrome DevTools open the Rendering panel, set "Emulate CSS media feature
 * prefers-reduced-motion" to "reduce" and reload. The animations stop.
 */
// False when there is no browser around (tests, server rendering), so importing this file
// never crashes.
const browser = typeof window !== 'undefined' && typeof window.matchMedia === 'function';

export const REDUCE = browser && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const FINE = browser && window.matchMedia('(pointer: fine)').matches;
export const MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent || '');
