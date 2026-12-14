import React from 'react';
import ReactDOM from 'react-dom/client';
import { MotionGlobalConfig } from 'framer-motion';
import App from './App';
import './style-layer-order.css';
import './index.css';
import { Theme } from '@astryxdesign/core';
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import { defaultThemeSlug, themes } from './astryx-themes.js';
import { AppProvider } from './context/context';

// Screens, dialogs and rows appear at once: no entrance or bounce effects.
MotionGlobalConfig.skipAnimations = true;

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Theme theme={themes[defaultThemeSlug]} mode="light">
      <AppProvider>
        <App />
      </AppProvider>
    </Theme>
    
  </React.StrictMode>
);
