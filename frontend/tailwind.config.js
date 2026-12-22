/*
 * tailwind.config.js - tells Tailwind CSS where to look and what to add to its toolbox.
 *
 * HOW TAILWIND WORKS HERE
 *   Tailwind scans the files listed in `content` for class names (like "mt-4" or
 *   "text-accent") and writes CSS for only the ones it finds. That keeps the stylesheet small.
 *   GOTCHA: it finds class names by reading text, not by understanding code. A name built
 *   from pieces, like `text-${colour}`, is never found, so write each class out in full.
 *   Comments are scanned as text too, so a stray word like "shadow" in a comment can add an
 *   unused rule. That is harmless, and it is why comments in this project avoid such words.
 *
 * WHAT IS ADDED
 *   colors      names such as accent, panel, ink and muted. Each points at a CSS variable
 *               from src/index.css, so "text-accent" changes with the light and dark
 *               themes without any extra classes. The <alpha-value> part makes
 *               transparency work, for example "bg-accent/20".
 *   fontFamily  font-display (headings), font-body and font-mono (labels), matching the
 *               fonts that index.html loads.
 */

/** @type {import('tailwindcss').Config} */
export default {
  // Where Tailwind looks for class names. Add a folder here if you create one outside src/.
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    // "extend" adds to Tailwind's defaults instead of replacing them, so all the usual classes
    // still work next to the ones below.
    extend: {
      // Colours read CSS variables (defined in src/index.css), so light and dark themes switch
      // with no class changes.
      colors: {
        bg: 'rgb(var(--bg) / <alpha-value>)',
        panel: 'rgb(var(--panel) / <alpha-value>)',
        soft: 'rgb(var(--soft) / <alpha-value>)',
        ink: 'rgb(var(--ink) / <alpha-value>)',
        muted: 'rgb(var(--muted) / <alpha-value>)',
        line: 'rgb(var(--line) / <alpha-value>)',
        accent: 'rgb(var(--accent) / <alpha-value>)',
        onaccent: 'rgb(var(--onaccent) / <alpha-value>)',
        signal: 'rgb(var(--signal) / <alpha-value>)',
        legacy: 'rgb(var(--legacy) / <alpha-value>)',
      },
      fontFamily: {
        display: ['"Bricolage Grotesque"', 'Figtree', 'system-ui', 'sans-serif'],
        body: ['Figtree', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
};
