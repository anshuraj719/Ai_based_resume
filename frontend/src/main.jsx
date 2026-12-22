/*
 * main.jsx - the entry point. The browser starts running the app here.
 *
 * index.html holds an empty <div id="root">. This file tells React to draw the whole page
 * (the App component) inside that div, and loads the global styles from index.css.
 *
 * NOTE: <React.StrictMode> only matters while you run "npm run dev". It sets up each effect,
 * cleans it up and sets it up again on purpose, so code that forgets to clean up shows its
 * bug early. It does nothing in the production build.
 */

import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';

// Find that empty div and draw the app inside it.
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
