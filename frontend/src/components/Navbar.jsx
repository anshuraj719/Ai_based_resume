/*
 * Navbar.jsx - the bar at the top of the page: logo, section links, search and theme switch.
 *
 * It stays at the top while you scroll (.navbar in index.css) and shows how far down the
 * page you are with a thin progress bar along its bottom edge. It holds no state of its own:
 * App.jsx passes in everything it needs, and the buttons call back into App.jsx.
 */

import { MAC } from '../lib/env.js';

// The links in the bar: [label, section id]. The id must match the `id` of a section.
// NOTE: to add a link, add it here AND add its id to SECTION_IDS in App.jsx, or the link
// will never be highlighted as you scroll.
const LINKS = [
  ['Journey', 'journey'],
  ['Work', 'work'],
  ['Nexora', 'nexora'],
  ['Skills', 'skills'],
  ['Certificates', 'certs'],
  ['Contact', 'contact'],
];

// Navbar props (all come from App.jsx):
//   active     the id of the section on screen, so its link is highlighted
//   dark       whether the dark theme is on (it decides the label of the theme button)
//   onToggle   switch theme
//   onSearch   open the command menu
export default function Navbar({ active, dark, onToggle, onSearch }) {
  return (
    <header className="navbar">
      <div className="wrap flex flex-wrap items-center gap-x-4 gap-y-2 py-3 md:gap-x-6">
        <a href="#top" className="font-display text-xl font-extrabold tracking-tight">
          AR<span className="text-accent">.</span>
        </a>

        {/*
          The section links. On phones they drop to their own row and scroll sideways if they do
          not fit. From medium screens up they sit in the middle of the bar. aria-current marks
          the link of the section on screen: screen readers announce it and .nav-link in
          index.css highlights it.
        */}
        <nav aria-label="Sections" className="order-3 w-full overflow-x-auto md:order-2 md:w-auto md:flex-1">
          <ul className="flex gap-1 whitespace-nowrap md:justify-center">
            {LINKS.map(([label, id]) => (
              <li key={id}>
                <a href={`#${id}`} className="nav-link" aria-current={active === id ? 'true' : undefined}>
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        {/*
          Search (opens the command menu) and the theme switch. The key hint shows the Cmd symbol
          on Apple devices and Ctrl elsewhere (MAC in lib/env.js). The theme button names the theme
          you will get when you press it, not the one you have now.
        */}
        <div className="order-2 ml-auto flex items-center gap-2 md:order-3">
          <button type="button" onClick={onSearch} className="pill-btn" aria-label="Open the command menu">
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              <circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" />
              <path d="M16 16l4.5 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <span className="hidden sm:inline">Search</span>
            <span className="kbd hidden md:inline">{MAC ? '⌘ K' : 'Ctrl K'}</span>
          </button>
          <button
            type="button"
            onClick={onToggle}
            className="pill-btn"
            aria-label={`Switch to ${dark ? 'light' : 'dark'} theme`}
          >
            {dark ? 'Light' : 'Dark'}
          </button>
        </div>
      </div>

      {/*
        The thin reading-progress bar along the bottom edge. App.jsx sets --p (0 to 1) as you
        scroll, and .progress in index.css turns it into the length of the bar.
      */}
      <div className="progress" aria-hidden="true" />
    </header>
  );
}
