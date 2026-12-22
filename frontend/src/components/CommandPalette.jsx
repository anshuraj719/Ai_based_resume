/*
 * CommandPalette.jsx - the Ctrl/Cmd+K menu: a search box on top of a list of things to do.
 *
 * WHAT A VISITOR CAN DO
 *   type               narrows the list (it matches the label, the group and the hint)
 *   Up and Down        move the highlight, wrapping around at the ends
 *   Enter, or a click  run the highlighted action
 *   Esc, or a click on the dark area   close the menu
 *
 * The list of actions is built in App.jsx (the `actions` array) and passed in, so this file
 * knows nothing about what the actions actually do.
 *
 * ACCESSIBILITY: this follows the standard "combobox with a listbox" pattern. Real keyboard
 * focus stays in the search box, and aria-activedescendant tells screen readers which row is
 * highlighted. Tab is trapped, so focus cannot wander to the page behind the menu.
 */

import { useEffect, useMemo, useRef, useState } from 'react';

// Palette: the menu itself. It is only mounted while the menu is open (see CommandPalette
// at the bottom), so every opening starts fresh (empty search, first row highlighted) and
// `autoFocus` puts the cursor in the search box.
function Palette({ onClose, actions }) {
  // q is what has been typed. idx is the highlighted row (0 = the first one).
  const [q, setQ] = useState('');
  const [idx, setIdx] = useState(0);

  // Remember what had focus before the menu opened (for example the Search button), so that
  // close() can hand it back.
  const [prev] = useState(() => document.activeElement);
  const list = useRef(null);

  // Hand focus back to where it came from when the menu closes. This is done here, in the
  // close action, and not in an effect cleanup: React StrictMode (npm run dev) runs cleanups
  // once right after mounting, which would pull focus off the search box.
  const close = () => {
    if (prev && typeof prev.focus === 'function') prev.focus();
    onClose();
  };

  // The rows to display: every action whose label, group or hint contains what was typed,
  // ignoring case. useMemo only redoes the search when the text or the actions change.
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return actions.filter((a) => !needle || `${a.label} ${a.group} ${a.hint || ''}`.toLowerCase().includes(needle));
  }, [q, actions]);

  // New search text: highlight the first match again.
  useEffect(() => setIdx(0), [q]);

  // Keep the highlighted row in view when you arrow past the edge of the list ("nearest"
  // scrolls by the smallest amount that is needed).
  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [idx, shown]);

  // Choosing an action: close the menu first (which also hands focus back), then run the
  // action 80 ms later, so it starts on a settled page.
  const run = (a) => {
    close();
    setTimeout(() => a.run(), 80);
  };

  // The keyboard. preventDefault stops the browser from also acting on these keys (for
  // example Up and Down moving the text cursor inside the search box).
  const onKey = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (shown.length) setIdx((i) => (i + 1) % shown.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (shown.length) setIdx((i) => (i - 1 + shown.length) % shown.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (shown[idx]) run(shown[idx]);
    } else if (e.key === 'Tab') {
      // Tab would move focus out of the menu to the page behind it. This is a dialog, so keep
      // focus inside.
      e.preventDefault();
    }
  };

  // The markup: a dark backdrop (clicking it closes the menu) holding the dialog, which has
  // the search box on top and the list of rows below.
  return (
    <div
      className="pal-back"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="pal" role="dialog" aria-modal="true" aria-label="Command menu">
        <input
          id="pal-input"
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={onKey}
          className="pal-input"
          placeholder="Type a command or a section name…"
          role="combobox"
          aria-expanded="true"
          aria-controls="pal-list"
          aria-activedescendant={shown[idx] ? `pal-${idx}` : undefined}
          autoComplete="off"
          spellCheck="false"
        />
        <ul id="pal-list" ref={list} className="pal-list" role="listbox" aria-label="Commands">
          {shown.length === 0 && <li className="px-3 py-6 text-center text-muted">Nothing matches that. Try another word.</li>}
          {shown.map((a, k) => (
            <li key={`${a.group}-${a.label}`} role="presentation">
              {/*
                A group heading is printed when the group differs from the row before, so actions of
                one group must stay together in the list.
              */}
              {(k === 0 || shown[k - 1].group !== a.group) && <p className="pal-group">{a.group}</p>}
              <div
                id={`pal-${k}`}
                role="option"
                aria-selected={k === idx}
                className="pal-item"
                onMouseMove={() => idx !== k && setIdx(k)}
                onClick={() => run(a)}
              >
                <span>{a.label}</span>
                {a.hint && <small>{a.hint}</small>}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

// CommandPalette: renders nothing while closed, so Palette starts fresh every time it opens.
//   open      is the menu showing?
//   onClose   called when it should close (App.jsx sets `palette` back to false)
//   actions   the list of things to offer, built in App.jsx
export default function CommandPalette({ open, onClose, actions }) {
  return open ? <Palette onClose={onClose} actions={actions} /> : null;
}
