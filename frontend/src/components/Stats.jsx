/*
 * Stats.jsx - the strip of four number tiles, from STATS in data.js.
 *
 * A tile with `to` (a number) counts up from 0 as it scrolls into view. A tile with `text`
 * shows the text as written, which is for values like "10-20%" that cannot be counted up.
 * The thin dividing lines are not borders: the tiles sit on a line-coloured background
 * with a 1 pixel gap between them, so the colour shows through the gaps.
 */

import { STATS } from '../data.js';
import { Count } from './ui.jsx';

export default function Stats() {
  return (
    <div className="reveal mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line md:grid-cols-4">
      {STATS.map((s) => (
        <div key={s.label} className="min-w-0 bg-panel p-5 transition-colors duration-300 hover:bg-soft md:p-6">
          <p className="font-display text-4xl font-extrabold tabular-nums text-accent md:text-5xl">
            {s.to != null ? <Count to={s.to} /> : s.text}
          </p>
          <p className="mt-2 text-sm text-muted">{s.label}</p>
        </div>
      ))}
    </div>
  );
}
