/*
 * Nexora.jsx - the Nexora project section: a diagram you can replay, plus the CCL projects.
 *
 * THE REPLAY
 *   "Run the pipeline" (also the first time the section scrolls into view, and the command menu)
 *   prints the LOG lines from data.js one at a time. Each line says which stop of the diagram is
 *   working, so the diagram lights up in step with the terminal:
 *
 *     Legacy code -> Planner -> Executor -> Tester -> Modern code
 *
 * STATE (what the component remembers)
 *   sel       which agent's card is shown (0, 1 or 2)
 *   running   a replay is in progress
 *   shown     how many log lines have been printed so far
 *   done      a replay has finished (every stop shows a tick)
 *   From these we work out `stage`, the stop that is working right now (see Flow below).
 *
 * YOU'D EDIT THIS FILE WHEN
 *   * you change the paragraph under the title or the tool tags (they are typed here)
 *   * you change the replay speed (the 700 and 1000 below, in milliseconds)
 *   The agents, the log lines and the CCL cards come from data.js. The look of the diagram is CSS
 *   in index.css (search for "Nexora flow diagram").
 */

import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { AGENTS, CCL, LOG } from '../data.js';
import { REDUCE } from '../lib/env.js';
import { Section, SpotCard } from './ui.jsx';

// Icon shapes, as SVG path data on a 24 by 24 canvas, drawn as outlines. The names match the
// stops: planner, executor and tester are the agent ids from data.js, and legacy and
// modern are the two end stops.
const ICONS = {
  legacy: 'M7 3h7l4 4v14H7zM14 3v4h4M10.5 12.5L9 14l1.5 1.5M14.5 12.5L16 14l-1.5 1.5',
  planner: 'M6 16a2 2 0 100 4 2 2 0 000-4zM18 4a2 2 0 100 4 2 2 0 000-4zM8 18h5a3 3 0 003-3 3 3 0 00-3-3h-2a3 3 0 01-3-3 3 3 0 013-3h5',
  executor: 'M13 2L4 14h7l-1 8 9-12h-7z',
  tester: 'M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6zM9 12l2 2 4-4',
  modern: 'M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8zM18 15l.8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8z',
};

// The five stops of the diagram: legacy code goes in, the three agents work on it in turn,
// and modern code comes out. The agents are taken from AGENTS in data.js.
//   kind   'legacy', 'agent' or 'modern' (index.css styles each kind differently)
//   n, s   the name and the one-line label shown on the stop
const NODES = [
  { id: 'legacy', kind: 'legacy', n: 'Legacy code', s: 'old code goes in' },
  ...AGENTS.map((a) => ({ id: a.id, kind: 'agent', n: a.n, s: a.short })),
  { id: 'modern', kind: 'modern', n: 'Modern code', s: 'modernised code comes out' },
];

function Icon({ name }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={ICONS[name]} />
    </svg>
  );
}

// Flow: the diagram. It only draws; it holds no state of its own.
//   stage   -1 before a run, 0 to 4 for the stop that is working, 5 once everything has
//           finished
//   sel     the selected agent (0 to 2), which gets the accent edge
//   onSel   called when the visitor clicks an agent
function Flow({ stage, sel, onSel }) {
  return (
    <div className="flow glow-border border border-line" role="group" aria-label="Nexora pipeline: legacy code, planner, executor, tester, modern code">
      <div className="flow-row">
        {NODES.map((nd, k) => {
          // Each stop is idle (not reached yet), active (working now) or done. index.css styles the
          // three states from the data-state attribute, so no class juggling is needed here.
          const state = stage < 0 ? 'idle' : k < stage ? 'done' : k === stage ? 'active' : 'idle';

          // Agents use their own id as the icon name. The two end stops use their kind.
          const iconName = nd.kind === 'agent' ? nd.id : nd.kind;

          // The inside of a stop (icon and text) is the same for every kind, so build it once.
          const body = (
            <>
              <span className="flow-ic">
                <Icon name={iconName} />
              </span>
              <span className="min-w-0">
                <b>{nd.n}</b>
                <small>{nd.s}</small>
                <span className="sr-only">{state === 'done' ? ' (finished)' : state === 'active' ? ' (working)' : ''}</span>
              </span>
            </>
          );
          return (
            <Fragment key={nd.id}>
              {/*
                The connector before each stop except the first. It lights up once the run reaches
                the stop.
              */}
              {k > 0 && (
                <span className={`flow-link ${stage >= k ? 'on' : ''}`} aria-hidden="true">
                  <i />
                </span>
              )}

              {/*
                The three agents are buttons: click one to read about it in the Agent card. The two
                ends are plain boxes.
              */}
              {nd.kind === 'agent' ? (
                <button
                  type="button"
                  className="flow-node"
                  data-kind="agent"
                  data-state={state}
                  data-sel={sel === k - 1}
                  aria-pressed={sel === k - 1}
                  onClick={() => onSel(k - 1)}
                >
                  {body}
                </button>
              ) : (
                <div className="flow-node" data-kind={nd.kind} data-state={state}>
                  {body}
                </div>
              )}
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}

// Nexora: no props. The agents, log lines and CCL cards come from data.js.
export default function Nexora() {
  // sel: the agent whose card is shown. running: a replay is in progress. shown: how many log
  // lines have been printed. done: a replay has finished.
  const [sel, setSel] = useState(0);
  const [running, setRunning] = useState(false);
  const [shown, setShown] = useState(0);
  const [done, setDone] = useState(false);
  const box = useRef(null);

  // auto turns true as soon as a replay has started, by itself or by a click, so scrolling
  // past the section again never restarts it.
  const auto = useRef(false);

  // Start a replay from the beginning. useCallback keeps the same function between redraws,
  // which lets the effects below depend on it without restarting themselves.
  const run = useCallback(() => {
    auto.current = true;
    setDone(false);
    setShown(0);
    setRunning(true);
  }, []);

  // Stop and clear everything (the Reset button).
  const reset = () => {
    setRunning(false);
    setDone(false);
    setShown(0);
  };

  // Writes one log line at a time, then holds on the last stop before marking everything
  // finished. With reduced motion every delay is 0.
  // TRY IT: the 700 and 1000 are delays in milliseconds (before the first line, and between
  // lines). Change 1000 to 2000 to slow the replay down.
  useEffect(() => {
    if (!running) return undefined;
    if (shown >= LOG.length) {
      const t = setTimeout(() => {
        setRunning(false);
        setDone(true);
      }, REDUCE ? 0 : 1000);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setShown((s) => s + 1), REDUCE ? 0 : shown === 0 ? 700 : 1000);
    return () => clearTimeout(t);
  }, [running, shown]);

  // Work out which stop is active. -1: nothing yet. While running, the latest log line says
  // which step is working (+1, because stop 0 is "Legacy code"). When finished, stage is past
  // the last stop, so all five show as done.
  let stage = -1;
  if (done) stage = NODES.length;
  else if (running) stage = shown === 0 ? 0 : LOG[shown - 1].a + 1;

  // While the replay runs, the selected agent follows the one that is working.
  useEffect(() => {
    if (running && stage >= 1 && stage <= 3) setSel(stage - 1);
  }, [running, stage]);

  // Play once when the section first scrolls into view (40% of it showing). Skipped for
  // reduced motion, where the visitor starts the replay with the button.
  useEffect(() => {
    const el = box.current;
    if (!el || REDUCE || !('IntersectionObserver' in window)) return undefined;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || auto.current) return;
        io.disconnect();
        run();
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [run]);

  // The command menu can start a run too: App.jsx sends a "nexora:run" event when you pick
  // "Run the Nexora pipeline". The cleanup removes the listener again.
  useEffect(() => {
    window.addEventListener('nexora:run', run);
    return () => window.removeEventListener('nexora:run', run);
  }, [run]);

  // The agent whose card is shown.
  const agent = AGENTS[sel];

  return (
    <Section id="nexora" eyebrow="Project · TCS Ignite" title="Nexora turns legacy code into modern code, with three agents">
      <div ref={box}>
        <div className="grid gap-6 md:grid-cols-[1.3fr_0.7fr] md:items-end">
          <div className="min-w-0">
            {/*
              This paragraph is written here, not in data.js. The "90 to 95%" figure also appears in
              data.js (STATS and JOURNEY), so change it in all three places.
            */}
            <p className="max-w-[56ch] text-[17px]">
              Nexora is an AI-based tool that modernises legacy code. I built the three agents and served as Single Point
              of Contact (SPoC) for the project. It cut manual modernisation effort by 90 to 95%.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {['Python', 'FastAPI', 'LangChain', 'ReactJS'].map((t) => (
                <span key={t} className="tag">
                  {t}
                </span>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 md:justify-end">
            <button type="button" onClick={run} disabled={running} className="btn-primary">
              {running ? 'Running…' : shown || done ? 'Run again' : 'Run the pipeline'}
            </button>
            {(shown > 0 || done) && !running && (
              <button type="button" onClick={reset} className="btn-ghost">
                Reset
              </button>
            )}
          </div>
        </div>

        <div className="mt-8">
          <Flow stage={stage} sel={sel} onSel={setSel} />
        </div>

        {/*
          Below the diagram: the card for the selected agent, and the terminal that prints the log.
        */}
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-line bg-panel p-5">
            <p className="font-mono text-xs uppercase tracking-[0.14em] text-accent">{`Agent ${sel + 1} of 3`}</p>
            <div key={sel} className="rise-in">
              <p className="mt-2 font-display text-xl font-bold">{agent.n} agent</p>
              <p className="mt-2 text-muted">{agent.d}</p>
            </div>
          </div>

          {/*
            aria-live="polite": screen readers announce new log lines without cutting in on
            whatever they are already saying.
          */}
          <div className="term" aria-live="polite">
            <div className="flex items-center px-4 py-2.5 font-mono text-xs text-muted">
              <i className="dot bg-legacy" />
              <i className="dot bg-accent" />
              <i className="dot bg-signal" />
              <span className="ml-2">nexora.log</span>
              <span className="ml-auto tabular-nums">{`${shown}/${LOG.length}`}</span>
            </div>
            <div className="term-bar" style={{ '--k': shown / LOG.length }}>
              <i />
            </div>
            <div className="min-h-[11.5rem] px-4 py-4 font-mono text-[13px] leading-7">
              {shown === 0 && !running && <p className="text-muted">Press run to watch the agents hand work to each other.</p>}
              {LOG.slice(0, shown).map((line, k) => (
                <p key={k} className="rise-in flex gap-2">
                  <span className="signal-text">›</span>
                  <span>{line.t}</span>
                </p>
              ))}
              {running && (
                <p className="text-muted">
                  <span className="blink">▌</span>
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* The CCL internship projects, from CCL in data.js. */}
      <h3 className="mb-4 mt-14 font-display text-lg font-bold">Internship projects at CCL</h3>
      <div className="grid gap-4 md:grid-cols-3">
        {CCL.map((c, k) => (
          <SpotCard key={c.n} i={k} className="p-5">
            <h4 className="font-display font-bold">{c.n}</h4>
            <p className="mt-2 text-[15px] text-muted">{c.d}</p>
          </SpotCard>
        ))}
      </div>
      <p className="mt-4 font-mono text-sm text-muted">ReactJS · Tailwind CSS · Express.js · MongoDB</p>
    </Section>
  );
}
