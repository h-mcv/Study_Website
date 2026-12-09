import { useEffect, useState } from 'react';
import { publicSiteOrigins } from './site';

const workerPath = '/mobile/react-preview-sw.js';
type InstallStatus = 'unavailable' | 'preparing' | 'ready' | 'error';

export function useMobileInstall() {
 const [status, setStatus] = useState<InstallStatus>('unavailable');
 useEffect(() => {
  // Never replace a live installed app's service worker from an isolated preview.
  if (!import.meta.env.PROD || publicSiteOrigins.includes(window.location.origin)
    || !('serviceWorker' in navigator) || !window.isSecureContext) return;

  const workers = navigator.serviceWorker;
  const expectedURL = new URL(workerPath, window.location.origin).href;
  let active = true;
  let registration: ServiceWorkerRegistration | undefined;
  let observed: ServiceWorker | null = null;
  let failed = false;

  function refresh() {
   if (!active) return;
   // An installed or active worker is not necessarily controlling this client.
   // In particular, a legacy controller may still own the installed app.
   if (workers.controller?.scriptURL === expectedURL && workers.controller.state === 'activated') {
    setStatus('ready');
   } else if (failed || observed?.state === 'redundant') {
    setStatus('error');
   } else {
    setStatus('preparing');
   }
  }

  function observe() {
   const next = registration?.installing ?? registration?.waiting ?? registration?.active ?? null;
   if (observed !== next) {
    observed?.removeEventListener('statechange', refresh);
    observed = next;
    observed?.addEventListener('statechange', refresh);
   }
   refresh();
  }

  workers.addEventListener('controllerchange', refresh);
  refresh();
  void workers.register(workerPath, {scope: '/mobile/', updateViaCache: 'none'}).then(next => {
   if (!active) return;
   registration = next;
   registration.addEventListener('updatefound', observe);
   observe();
  }).catch(() => {
   failed = true;
   refresh();
  });

  return () => {
   active = false;
   workers.removeEventListener('controllerchange', refresh);
   registration?.removeEventListener('updatefound', observe);
   observed?.removeEventListener('statechange', refresh);
  };
 }, []);
 return status;
}
