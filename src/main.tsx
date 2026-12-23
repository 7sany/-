import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { LanguageProvider } from './lib/i18n.tsx';
import './index.css';

const RELOAD_GUARD_KEY = 'safir_sw_reload_ts';
const RELOAD_COOLDOWN_MS = 15000;

function safeReloadOnce() {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || '0');
    const now = Date.now();
    if (now - last < RELOAD_COOLDOWN_MS) return;
    sessionStorage.setItem(RELOAD_GUARD_KEY, String(now));
  } catch {
    // ignore storage errors
  }
  window.location.reload();
}

// Recover cleanly if an open tab references an old chunk after a new deploy
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  if ('caches' in window) {
    caches
      .keys()
      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
      .finally(() => safeReloadOnce());
  } else {
    safeReloadOnce();
  }
});

// Unregister any stale service workers and clear old Workbox caches so updates appear immediately
if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  try {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => Promise.all(regs.map((reg) => reg.unregister().catch(() => {}))))
      .catch(() => {
        // ignore restricted WebView errors
      });
  } catch {
    // ignore unsupported environments
  }
}

if (typeof window !== 'undefined' && 'caches' in window) {
  try {
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.includes('workbox') || k.includes('precache') || k.includes('fonts-cache'))
            .map((k) => caches.delete(k).catch(() => {}))
        )
      )
      .catch(() => {
        // ignore restricted WebView errors
      });
  } catch {
    // ignore unsupported environments
  }
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <LanguageProvider>
      <App />
    </LanguageProvider>
  </ErrorBoundary>
);
