/*
 * Ticker.jsx - the two rows of tool names that scroll sideways under the hero.
 *
 * HOW THE ENDLESS LOOP WORKS
 *   Each row draws its list of names TWICE, side by side, inside a track. The CSS slides the
 *   track left by exactly half of its width (the "marquee" keyframes in index.css). By the
 *   time the first copy has gone, the second copy sits exactly where the first one started,
 *   so the jump back to the start cannot be seen. The second copy is aria-hidden, so screen
 *   readers do not read every name twice.
 *
 * Hover pauses a row, and the second row moves the other way (reverse). With reduced motion
 * the rows stop and can be scrolled by hand instead.
 *
 * TRY IT: add a tool name to ROW1 or ROW2. Names must be unique within a row, because each
 * name is used as the React key.
 */
const ROW1 = ['Python', 'FastAPI', 'LangChain', 'Claude API', 'Multi-agent workflows', 'RAG', 'Function calling', 'Azure AI Services', 'MLOps', 'Prompt engineering'];
const ROW2 = ['Databricks', 'ThoughtSpot', 'Atlan', 'PySpark', 'AWS', 'Azure', 'Docker', 'GitHub Actions', 'ReactJS', 'Tailwind CSS', 'MongoDB', 'SQL'];

// The colours of the small dots in front of each name, used in turn (accent, signal, legacy).
const DOTS = ['rgb(var(--accent))', 'rgb(var(--signal))', 'rgb(var(--legacy))'];

// Chips: one copy of a row's names. `hidden` marks the second copy as aria-hidden.
function Chips({ items, hidden }) {
  return (
    <div className="marquee-set" aria-hidden={hidden ? 'true' : undefined}>
      {items.map((t, k) => (
        <span key={t} className="chip">
          <i style={{ '--c': DOTS[k % DOTS.length] }} />
          {t}
        </span>
      ))}
    </div>
  );
}

// Row: draws the names twice inside one track (see the header comment).
function Row({ items, reverse }) {
  return (
    <div className={`marquee ${reverse ? 'rev' : ''}`}>
      <div className="marquee-track">
        {/* First copy, then a second copy for screen readers to skip. */}
        <Chips items={items} />
        <Chips items={items} hidden />
      </div>
    </div>
  );
}

export default function Ticker() {
  return (
    <div className="reveal mt-6 grid gap-3" role="group" aria-label="Tools and platforms I work with">
      <Row items={ROW1} />
      <Row items={ROW2} reverse />
    </div>
  );
}
