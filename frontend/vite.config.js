/*
 * vite.config.js - settings for Vite, the tool that runs and builds this React app.
 *
 *   npm run dev       start the development server at http://localhost:5173
 *   npm run build     make the production files in dist/  (this is what Render publishes)
 *   npm run preview   serve the built files locally, to check them before you deploy
 *
 * You rarely need to edit this file.
 */

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// While you develop, the Python backend runs here (uvicorn's default address, see the README).
const BACKEND = 'http://127.0.0.1:8000';

export default defineConfig({
  // './' makes every file link in the built index.html relative, so the build works from any
  // folder or sub-path (Render, GitHub Pages, a plain file server).
  base: './',

  plugins: [react()],

  server: {
    port: 5173,

    // The dev server listens on this computer only. Keep it that way: do not add `host: true`
    // (or run vite with --host) unless you trust everyone on your network. A development server
    // is a tool for you, not something to put in front of the internet.

    // THE DEV PROXY. In the browser, Leo calls "/api/chat" on the SAME address as the page
    // (localhost:5173), and Vite quietly forwards those calls to the backend. That means:
    //   * you need no CORS setup while developing, and
    //   * the code in Leo.jsx is identical in development and in production.
    // In production there is no proxy: VITE_API_URL points the browser straight at the API.
    proxy: {
      '/api': BACKEND,
      '/health': BACKEND,
    },
  },
});
