import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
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

// Recover cleanly if a stale cached HTML references an old chunk after a new deploy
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

// Ensure dev previews never remain stuck behind an old service worker
if (import.meta.env.DEV && 'serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then((regs) => {
    regs.forEach((reg) => reg.unregister().catch(() => {}));
  });
}

// In production (Vercel), check for new app versions safely with reload-loop protection
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  try {
    let reloading = false;
    const hadController = Boolean(navigator.serviceWorker.controller);

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloading) return;
      reloading = true;
      safeReloadOnce();
    });

    registerSW({
      immediate: true,
      onRegisteredSW(_swUrl, registration) {
        if (!registration) return;
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            registration.update().catch(() => {
              // ignore offline check failures
            });
          }
        });
      },
      onRegisterError() {
        // Never crash app startup if SW registration fails in restricted WebViews
      },
    });
  } catch {
    // Never crash app startup on unsupported browsers
  }
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
