/*
 * postcss.config.js - PostCSS is the tool that processes the CSS. Vite finds this file by
 * itself, so you normally never need to touch it.
 *
 *   tailwindcss    turns the "@tailwind" lines in src/index.css, and the class names used in
 *                  the components, into real CSS
 *   autoprefixer   adds browser-specific prefixes (like -webkit-) where older browsers
 *                  need them
 */
export default {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
};
