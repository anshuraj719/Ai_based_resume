/*
 * App.jsx - the page itself. It puts every section in order and owns the few things that more
 * than one section needs to know about.
 *
 * WHAT LIVES HERE (React "state")
 *   role      which of the five role views is picked. Hero, Skills and Certificates all read it,
 *             so it lives in their shared parent.
 *   dark      whether the dark theme is on. The page follows the system until the visitor picks.
 *   palette   whether the Ctrl/Cmd+K command menu is open
 *   active    the id of the section on screen, so the navigation can highlight its link
 *   showTop   whether the back-to-top button is shown
 *   toast     the small "Email copied" message at the bottom of the screen
 *
 * YOU'D EDIT THIS FILE WHEN
 *   * you add, remove or reorder a section (see the <main> element near the bottom)
 *   * you add an action to the command menu (see the `actions` list)
 *   * you want a different keyboard shortcut (see "Effects: the keyboard")
 *
 * READING ORDER
 *   settings -> state -> effects (theme, keyboard, scrolling) -> helpers -> actions -> markup
 */

import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

// The content (data.js), two small helpers (lib/), then every piece of the page.
import { ME, ORDER, ROLES } from './data.js';
import { REDUCE } from './lib/env.js';
import { copyText } from './lib/clipboard.js';
import CursorGlow from './components/CursorGlow.jsx';
import CommandPalette from './components/CommandPalette.jsx';
import Navbar from './components/Navbar.jsx';
import Hero from './components/Hero.jsx';
import Ticker from './components/Ticker.jsx';
import Stats from './components/Stats.jsx';
import Journey from './components/Journey.jsx';
import Work from './components/Work.jsx';
import Nexora from './components/Nexora.jsx';
import Skills from './components/Skills.jsx';
import Certificates from './components/Certificates.jsx';
import Recognition from './components/Recognition.jsx';
import Education from './components/Education.jsx';
import Contact from './components/Contact.jsx';
import Leo from './components/Leo.jsx';

// ── Settings ─────────────────────────────────────────────────────────────────────

// Asks the browser whether the system is set to dark mode. The typeof check keeps this
// line safe in places that have no browser, such as tests.
const DARK_QUERY = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

// The sections the navigation highlights, in page order. Each name is the id of a <Section>.
const SECTION_IDS = ['journey', 'work', 'nexora', 'skills', 'certs', 'contact'];

// The "Go to" entries of the command menu: [label, section id]. This list is longer than the
// navigation bar's, because the menu can also jump to Recognition and Education.
// TRY IT: add ['Top of page', 'top'], reload, press Ctrl/Cmd+K and type "top".
const GO_TO = [
  ['Journey', 'journey'],
  ['Work', 'work'],
  ['Nexora', 'nexora'],
  ['Skills', 'skills'],
  ['Certificates', 'certs'],
  ['Recognition', 'awards'],
  ['Education', 'education'],
  ['Contact', 'contact'],
];

// Reads the visitor's saved theme choice: 'dark', 'light', or null if they never chose.
// WHY try/catch: some browsers throw when localStorage is blocked (private windows, strict
// privacy settings). The page must still work then, so a failed read means "no choice".
function storedTheme() {
  try {
    const t = localStorage.getItem('ar-theme');
    if (t === 'dark' || t === 'light') return t;
  } catch {
    // Storage can be blocked. The page still works without it.
  }
  return null;
}

// Scrolls smoothly to the section with this id (jumps at once when motion is reduced).
// The ?. makes an unknown id do nothing instead of crashing.
const scrollToId = (id) => document.getElementById(id)?.scrollIntoView({ behavior: REDUCE ? 'auto' : 'smooth', block: 'start' });

export default function App() {
  // ── State ──────────────────────────────────────────────────────────────────────

  // The picked role: a key of ROLES in data.js. It starts on 'agentic', the first one.
  const [role, setRole] = useState('agentic');

  // Is the dark theme on? Decided once, when the page starts, in this order:
  //   1. the choice the visitor saved last time
  //   2. a data-theme attribute that a host page or extension may have set on <html>
  //   3. the system setting
  const [dark, setDark] = useState(() => {
    const saved = storedTheme();
    if (saved) return saved === 'dark';
    const attr = document.documentElement.getAttribute('data-theme');
    if (attr === 'dark' || attr === 'light') return attr === 'dark';
    return !!(DARK_QUERY && DARK_QUERY.matches);
  });

  // The text of the small message at the bottom of the screen. Empty means none is showing.
  const [toast, setToast] = useState('');

  // The id of the section being read, for the navigation highlight. Empty above the first.
  const [active, setActive] = useState('');

  // Is the Ctrl/Cmd+K command menu open?
  const [palette, setPalette] = useState(false);

  // Show the back-to-top button? Turns true once the visitor has scrolled a good way down.
  const [showTop, setShowTop] = useState(false);

  // A ref, not state: it remembers the pending "hide the toast" timer, and changing it
  // should not redraw the page.
  const toastTimer = useRef(null);

  // ── Effects: the theme ─────────────────────────────────────────────────────────

  // Apply a saved theme choice by setting data-theme="dark" or "light" on <html>.
  // index.css switches all the colours from that attribute. With no saved choice
  // nothing is set, and index.css follows the system setting by itself.
  useEffect(() => {
    const saved = storedTheme();
    if (saved) document.documentElement.setAttribute('data-theme', saved);
  }, []);

  // Keep the toggle's label honest if something else changes data-theme (a host page, a
  // browser extension). The MutationObserver calls sync() whenever that attribute changes.
  useEffect(() => {
    const root = document.documentElement;
    const sync = () => {
      const a = root.getAttribute('data-theme');
      setDark(a === 'dark' || a === 'light' ? a === 'dark' : !!(DARK_QUERY && DARK_QUERY.matches));
    };
    const mo = new MutationObserver(sync);
    mo.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    return () => mo.disconnect();
  }, []);

  // Follow the system theme while the visitor has not picked one.
  // TRY IT: with no saved choice, switch your operating system between light and dark. The
  // page follows at once.
  useEffect(() => {
    if (!DARK_QUERY) return undefined;
    const onChange = (e) => {
      if (!storedTheme()) setDark(e.matches);
    };
    DARK_QUERY.addEventListener?.('change', onChange);
    return () => DARK_QUERY.removeEventListener?.('change', onChange);
  }, []);

  // ── Effects: the keyboard ──────────────────────────────────────────────────────

  // Keyboard shortcuts:
  //   Ctrl+K or Cmd+K   open or close the command menu (works everywhere)
  //   /                 open the command menu
  //   1 to 5            switch role
  // The "/" and number keys are ignored while the visitor is typing in a box.
  useEffect(() => {
    const onKey = (e) => {
      // preventDefault stops the browser's own shortcut for this key (some browsers use Ctrl+K
      // to focus their search box).
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPalette((v) => !v);
        return;
      }

      // Leave every other Ctrl, Cmd or Alt shortcut (copy, paste, reload...) to the browser.
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      // Typing in a box? Then "/" and the number keys are just text, so do nothing.
      const el = e.target;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      if (e.key === '/') {
        e.preventDefault();
        setPalette(true);
        return;
      }

      // A number key picks a role: key 1 is the first name in ORDER, key 2 the second, and so on.
      // Any other key gives NaN, which fails both checks below. TRY IT: press 3.
      const k = parseInt(e.key, 10);
      if (k >= 1 && k <= ORDER.length) setRole(ORDER[k - 1]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // ── Effects: scrolling ─────────────────────────────────────────────────────────

  // One scroll handler keeps three things up to date:
  //   * --p on <html>, a number from 0 (top) to 1 (bottom). The progress bar in the
  //     navigation and the circle around the back-to-top arrow use it for their length.
  //   * active, the section being read
  //   * showTop, whether to show the back-to-top button
  useEffect(() => {
    let raf = 0;

    // update() does the measuring. onScroll below makes sure it runs at most once per frame.
    const update = () => {
      raf = 0;

      // max is how far the page can scroll in total. scrollY / max is how far we are (0 to 1).
      const max = document.documentElement.scrollHeight - window.innerHeight;
      document.documentElement.style.setProperty('--p', max > 0 ? (window.scrollY / max).toFixed(4) : '0');

      // The active section is the last one, in page order, whose top edge has climbed above 40%
      // of the window height.
      let current = '';
      SECTION_IDS.forEach((id) => {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top < window.innerHeight * 0.4) current = id;
      });
      setActive(current);

      // TRY IT: change 700 to 200 and the back-to-top button appears much sooner.
      setShowTop(window.scrollY > 700);
    };

    // A scroll event can fire many times per frame. Scheduling update() with
    // requestAnimationFrame, and only when none is waiting already, keeps scrolling smooth.
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  // ── Helpers ────────────────────────────────────────────────────────────────────

  // Show a message in the toast for 1.8 seconds. Clearing the old timer first means two
  // messages in quick succession do not cut each other short.
  const say = (message) => {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 1800);
  };

  // Switch to the dark (true) or light (false) theme and remember the choice.
  // flushSync makes React finish updating the toggle label right now. toggleTheme() below
  // calls this while the browser is preparing the animated theme change, and the browser
  // takes its "after" picture the moment this function returns, so the page has to be
  // fully updated by then.
  const applyTheme = (next) => {
    flushSync(() => setDark(next));
    document.documentElement.setAttribute('data-theme', next ? 'dark' : 'light');
    try {
      localStorage.setItem('ar-theme', next ? 'dark' : 'light');
    } catch {
      // Storage can be blocked. The theme still changes for this visit.
    }
  };

  // The theme toggle. Where the browser supports the View Transitions API, the new theme
  // spreads out as a circle from the button that was clicked. Everywhere else, and for
  // visitors who asked for reduced motion, it switches instantly.
  const toggleTheme = (e) => {
    const next = !dark;
    if (REDUCE || typeof document.startViewTransition !== 'function') {
      applyTheme(next);
      return;
    }
    const b = e?.currentTarget?.getBoundingClientRect?.();
    const x = b ? b.left + b.width / 2 : window.innerWidth / 2;
    const y = b ? b.top + b.height / 2 : 48;

    // The circle has to expand until it covers the whole window, so its final radius is the
    // distance from the button to the farthest corner.
    const end = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    const t = document.startViewTransition(() => applyTheme(next));

    // Once the browser holds both pictures (old theme, new theme), expand a clipping circle
    // over the new one. 650 is the duration in milliseconds. index.css switches off the
    // default cross-fade, so this circle is the only animation you see.
    t.ready
      .then(() =>
        document.documentElement.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
          { duration: 650, easing: 'cubic-bezier(.2,.8,.2,1)', pseudoElement: '::view-transition-new(root)' },
        ),
      )
      .catch(() => {});
  };

  // Copy text, then confirm with a toast. If the browser refuses, ask the visitor to select
  // the text by hand.
  const copy = (text, label) =>
    copyText(text).then((ok) => say(ok ? `${label} copied` : 'Select the text to copy it'));

  // ── The command menu's actions ─────────────────────────────────────────────────

  // Everything the Ctrl/Cmd+K menu can do. Each entry has:
  //   group   the heading it appears under (the menu prints a heading each time the
  //           group changes, so keep entries of one group next to each other)
  //   label   the text shown. Typing in the menu searches label, group and hint.
  //   hint    optional small text on the right (here: the shortcut key)
  //   run     what happens when it is chosen
  // TRY IT: add { group: 'Actions', label: 'Say hello', run: () => say('Hello!') } next
  // to the other Actions, reload, press Ctrl/Cmd+K and type "hello".
  const actions = [
    ...GO_TO.map(([label, id]) => ({ group: 'Go to', label, run: () => scrollToId(id) })),
    ...ORDER.map((k, n) => ({
      group: 'View as',
      label: ROLES[k].head,
      hint: String(n + 1),
      run: () => {
        setRole(k);
        say(`Showing the ${ROLES[k].tab} view`);
      },
    })),

    // Components can talk to each other through window events, with no props passed around.
    // Leo.jsx listens for "leo:open" and opens the chat when it hears it.
    { group: 'Actions', label: 'Ask Leo about Anshu', run: () => window.dispatchEvent(new CustomEvent('leo:open')) },
    {
      group: 'Actions',
      label: 'Run the Nexora pipeline',
      run: () => {
        // Scroll to the section first, then start the replay once the smooth scroll has had time
        // to get there. Nexora.jsx listens for "nexora:run".
        scrollToId('nexora');
        setTimeout(() => window.dispatchEvent(new CustomEvent('nexora:run')), 600);
      },
    },
    { group: 'Actions', label: dark ? 'Switch to light theme' : 'Switch to dark theme', run: () => toggleTheme() },

    // The Copy actions put your details on the clipboard and confirm with a toast.
    { group: 'Copy', label: 'Copy email', run: () => copy(ME.email, 'Email') },
    { group: 'Copy', label: 'Copy phone number', run: () => copy(ME.phone, 'Phone') },
    { group: 'Copy', label: 'Copy LinkedIn address', run: () => copy(ME.linkedinUrl, 'LinkedIn') },
    { group: 'Copy', label: 'Copy GitHub address', run: () => copy(ME.githubUrl, 'GitHub') },
  ];

  // ── Markup ─────────────────────────────────────────────────────────────────────

  // The page, top to bottom. The comments in the markup say what each part is.
  return (
    <div id="top">
      {/* The soft light that follows the mouse (desktop only). It sits behind everything. */}
      <CursorGlow />
      <Navbar active={active} dark={dark} onToggle={toggleTheme} onSearch={() => setPalette(true)} />

      {/*
        The sections, in the order they appear. To reorder them, move the lines. Hero, Skills
        and Certificates get the picked role, so they change with it.
      */}
      <main className="wrap">
        <Hero role={role} setRole={setRole} />
        <Ticker />
        <Stats />
        <Journey />
        <Work />
        <Nexora />
        <Skills role={role} />
        <Certificates role={role} />
        <Recognition />
        <Education />
        <Contact onSay={say} />
      </main>

      {/* The footer: name, place and credit, and a link back to the top. */}
      <footer className="wrap mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-8 text-sm text-muted">
        <span>
          {ME.name} · {ME.loc} · Built with React and Tailwind CSS
        </span>
        <a href="#top" className="nav-link">
          Back to top
        </a>
      </footer>

      {/*
        Back-to-top button. It stays in the page but is faded out and unclickable until showTop is
        true (see .totop in index.css). While it is not shown, tabIndex -1 keeps keyboard users
        from tabbing to it. The first SVG draws the progress circle around the arrow: a faint
        track and a bar whose length follows --p.
      */}
      <button
        type="button"
        className={`totop ${showTop ? 'show' : ''}`}
        onClick={() => window.scrollTo({ top: 0, behavior: REDUCE ? 'auto' : 'smooth' })}
        aria-label="Back to top"
        tabIndex={showTop ? 0 : -1}
      >
        <svg className="totop-ring" viewBox="0 0 48 48" width="48" height="48" aria-hidden="true">
          <circle className="trk" cx="24" cy="24" r="22" fill="none" strokeWidth="2.5" />
          <circle className="bar" cx="24" cy="24" r="22" fill="none" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path d="M6 14l6-6 6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {/* Leo, the chatbot. It brings its own button and window, and pins itself to the corner. */}
      <Leo />

      {/* The Ctrl/Cmd+K menu. It renders nothing while closed (see CommandPalette.jsx). */}
      <CommandPalette open={palette} onClose={() => setPalette(false)} actions={actions} />

      {/* The toast. role="status" and aria-live make screen readers read each message aloud. */}
      <div className={`toast ${toast ? 'toast-on' : ''}`} role="status" aria-live="polite">
        {toast}
      </div>
    </div>
  );
}
