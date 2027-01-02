import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import './styles/m3-typography.css';
import { initPwaInstallListener } from './utils/pwaInstall';
import { applyTheme, getSavedTheme } from './utils/theme';

initPwaInstallListener();
applyTheme(getSavedTheme());

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
