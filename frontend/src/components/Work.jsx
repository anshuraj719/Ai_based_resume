/*
 * Work.jsx - the "What I build at TCS" section.
 *
 *   * a heading with your current role and its tools (typed in this file, not in data.js)
 *   * three cards from WORK in data.js
 *   * a wide card that compares migrating ThoughtSpot content by hand and with the admin
 *     app. It is the Migration component below, and its step lists are typed here.
 */

import { useState } from 'react';
import { WORK } from '../data.js';
import { Section, Segment, SpotCard } from './ui.jsx';

// The steps of a migration done by hand (BEFORE) and with the admin app (AFTER).
// TRY IT: add or remove a step in either list. The step cards and the count under them follow.
const BEFORE = [
  'Export the connection and liveboards',
  'Download and zip the files',
  'Open the target environment',
  'Upload the zip and import',
];
const AFTER = ['Pick the connection or liveboard by name', 'Press Import'];

// Migration: the "Before / With the app" comparison. The Segment switches `method`, the
// steps change, and the closing line counts them.
function Migration() {
  // Which version is showing. It starts on the better one, "after".
  const [method, setMethod] = useState('after');
  const steps = method === 'before' ? BEFORE : AFTER;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h4 className="font-display text-lg font-bold">Environment migration admin app</h4>
        <Segment
          label="Migration method"
          items={[
            { id: 'before', label: 'Before' },
            { id: 'after', label: 'With the app' },
          ]}
          value={method}
          onChange={setMethod}
        />
      </div>
      <p className="mt-2 text-[15px] text-muted">
        Moves ThoughtSpot content (connections and liveboards) between environments. Activity logs stream to Databricks,
        so management can see who is doing what.
      </p>

      {/*
        key={method}: switching method rebuilds the list, which replays the rise-in animation,
        each step 110 ms after the one before.
      */}
      <ol key={method} className="mt-5 grid list-none gap-3 p-0 md:grid-cols-2">
        {steps.map((step, k) => (
          <li
            key={step}
            className="rise-in flex items-start gap-3 rounded-xl bg-soft p-4"
            style={{ animationDelay: `${k * 110}ms` }}
          >
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent font-mono text-xs tabular-nums text-onaccent">
              {k + 1}
            </span>
            <span>{step}</span>
          </li>
        ))}
      </ol>
      <p className="mt-4 font-mono text-sm text-muted">
        {method === 'before' ? `${BEFORE.length} manual steps per move` : `${AFTER.length} steps per move, with the app`}
      </p>
    </div>
  );
}

// Work: no props. Its content comes from WORK in data.js plus the typed text below.
export default function Work() {
  return (
    <Section id="work" eyebrow="Work" title="What I build at TCS">
      {/*
        Your current role at TCS. This heading and the tool tags are written here, not in data.js.
      */}
      <div className="mb-5 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h3 className="font-display text-xl font-bold">Developer, Data and AI Platform Project</h3>
        <span className="font-mono text-sm text-muted">Jun 2026 – Present</span>
      </div>
      <div className="mb-8 flex flex-wrap gap-2">
        {['ThoughtSpot', 'Databricks', 'Atlan', 'Python', 'Cloud'].map((t) => (
          <span key={t} className="tag">
            {t}
          </span>
        ))}
      </div>

      {/* The three project cards from WORK in data.js. */}
      <div className="grid gap-5 md:grid-cols-3">
        {WORK.map((w, k) => (
          <SpotCard key={w.t} i={k} className="p-6">
            <h4 className="font-display text-lg font-bold">{w.t}</h4>
            <p className="mt-2 text-[15px] text-muted">{w.d}</p>
            <p className="signal-text mt-4 text-sm font-semibold">{w.r}</p>
          </SpotCard>
        ))}

        {/*
          The wide card. tilt={false} keeps it still (it holds buttons) but leaves its glow on.
        */}
        <SpotCard tilt={false} className="p-6 md:col-span-3">
          <Migration />
        </SpotCard>
      </div>
    </Section>
  );
}
