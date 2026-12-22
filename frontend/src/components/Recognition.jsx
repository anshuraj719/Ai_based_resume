/*
 * Recognition.jsx - the "Recognised twice since joining TCS" section: one card and one
 * medal per award. Click a medal for a burst of confetti.
 *
 * TO ADD AN AWARD: add its date to AWARDS below, add a stop to JOURNEY and raise the awards
 * tile in STATS (both in data.js), and update the title ("twice") in the markup.
 */

import { Medal, Section, SpotCard } from './ui.jsx';

// The dates of the awards. Each date becomes one card.
const AWARDS = ['5 Aug 2026', '16 Nov 2026'];

export default function Recognition() {
  return (
    <Section id="awards" eyebrow="Recognition" title="Recognised twice since joining TCS">
      <div className="grid gap-4 md:grid-cols-2">
        {AWARDS.map((date, k) => (
          <SpotCard key={date} i={k} className="flex items-center gap-5 p-6">
            <Medal />
            <div className="min-w-0">
              <p className="font-mono text-sm text-accent">{date}</p>
              <p className="mt-1 font-display text-lg font-bold">On the Spot (Team) Award</p>
              <p className="text-[15px] text-muted">Given by TCS project leadership. Tap the medal.</p>
            </div>
          </SpotCard>
        ))}
      </div>
    </Section>
  );
}
