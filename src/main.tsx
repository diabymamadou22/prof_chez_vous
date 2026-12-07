import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  if (import.meta.env.DEV) {
    // Clean up any stale dev Service Worker / Workbox cache so live edits always render immediately
    const hadController = Boolean(navigator.serviceWorker.controller);
    void navigator.serviceWorker.getRegistrations().then(async (regs) => {
      const unregistered = await Promise.all(regs.map((reg) => reg.unregister()));
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((key) => caches.delete(key)));
      }
      if (hadController && unregistered.some(Boolean) && !sessionStorage.getItem('scv_dev_sw_cleaned')) {
        sessionStorage.setItem('scv_dev_sw_cleaned', '1');
        window.location.reload();
      }
    });
  } else {
    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    });

    const updateSW = registerSW({
      immediate: true,
      onRegisteredSW(_swUrl, registration) {
        if (registration) {
          void registration.update();
        }
      },
      onNeedRefresh() {
        void updateSW(true);
      },
      onOfflineReady() {
        // Service worker ready for 100% offline usage
      },
    });
  }
}

createRoot(document.getElementById('root')!).render(<App />);
