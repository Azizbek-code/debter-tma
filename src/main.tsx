import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { initTelegram } from './lib/telegram';
import ThemeProvider from './lib/theme';
import { ToastProvider } from './components/ui';
import './i18n';
import './index.css';

// Initialize Telegram WebApp
console.log('Initializing Telegram WebApp...');
console.log('window.Telegram available:', !!window.Telegram);
console.log('window.Telegram.WebApp available:', !!window.Telegram?.WebApp);
initTelegram();
console.log('Telegram WebApp initialized. initData:', window.Telegram?.WebApp?.initData ? 'Present' : 'Missing');

// Register service worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Service worker registration failed - app works without it
    });
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ThemeProvider>
      <ToastProvider>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </ToastProvider>
    </ThemeProvider>
  </React.StrictMode>
);
