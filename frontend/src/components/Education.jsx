/*
 * Education.jsx - the "Where I studied" section: one card per entry in EDU (data.js).
 * To add a school or a course, add an object to EDU. No change is needed here.
 */

import { EDU } from '../data.js';
import { Section, SpotCard } from './ui.jsx';

export default function Education() {
  return (
    <Section id="education" eyebrow="Education" title="Where I studied">
      <div className="grid gap-4 md:grid-cols-2">
        {EDU.map((e, k) => (
          <SpotCard key={e.degree} i={k} className="p-6">
            <p className="font-mono text-sm text-accent">{e.years}</p>
            <p className="mt-2 font-display text-lg font-bold">{e.degree}</p>
            <p className="text-muted">{e.college}</p>
            <p className="mt-3 font-mono text-sm">{e.score}</p>
          </SpotCard>
        ))}
      </div>
    </Section>
  );
}
