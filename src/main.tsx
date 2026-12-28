import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { initPwaInstallListener } from './utils/pwaInstall';

initPwaInstallListener();
import { App } from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const swUrl = `${import.meta.env.BASE_URL}sw.js`;
    navigator.serviceWorker.register(swUrl).catch(() => {
      // Ignora falha silenciosamente em ambiente de desenvolvimento local
    });
  });
}
