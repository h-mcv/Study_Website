import {pagesBase} from './pages-path';
import { useEffect, useState } from 'react';
import { publicSiteOrigins, liveRelease, variant } from './site';
import { inspectLegacyPreviewShell, requestShellStatus } from './features/mobile/offline-readiness';

const workerPath = liveRelease?'/mobile/sw.js':'/mobile/react-preview-sw.js';
type InstallStatus = 'unavailable' | 'preparing' | 'ready' | 'error';

export function useMobileInstall() {
 const [status, setStatus] = useState<InstallStatus>('unavailable');
 useEffect(() => {
  const mobileBrand=variant;
  // Never replace a live installed app's service worker from an isolated preview.
  if (pagesBase || !import.meta.env.PROD || mobileBrand==='hub' || (!liveRelease&&publicSiteOrigins.includes(window.location.origin))
    || !('serviceWorker' in navigator) || !window.isSecureContext) return;

  const workers = navigator.serviceWorker;
  const expectedURL = new URL(workerPath, window.location.origin).href;
  let active = true;
  let registration: ServiceWorkerRegistration | undefined;
  let observed: ServiceWorker | null = null;
  let failed = false;
  let generation = 0;
  let lastController:ServiceWorker|null=null;

  function refresh() {
   if (!active) return;
   const check = ++generation;
   const controller = workers.controller;
   // An installed or active worker is not necessarily controlling this client.
   if (controller?.scriptURL === expectedURL && controller.state === 'activated') {
    if(lastController!==controller)setStatus('preparing');
    lastController=controller;
    void (async()=>{
     const result=await requestShellStatus(controller);
     const complete=result==='complete'||(!liveRelease&&result==='unsupported'&&'caches' in window&&(mobileBrand==='lc'||mobileBrand==='jc')&&
      await inspectLegacyPreviewShell(window.caches,window.location.origin,mobileBrand));
     // Discard a result from a replaced controller, unmounted component or
     // earlier visibility/network check.
     if(active&&generation===check&&workers.controller===controller)setStatus(complete?'ready':liveRelease&&result==='unsupported'?'preparing':'error');
    })().catch(()=>{
     if(active&&generation===check&&workers.controller===controller)setStatus('error');
    });
   } else {
    lastController=null;
    setStatus(failed||observed?.state==='redundant'?'error':'preparing');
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

  const visible=()=>{if(document.visibilityState==='visible')refresh();};
  workers.addEventListener('controllerchange', refresh);
  window.addEventListener('online',refresh);
  window.addEventListener('offline',refresh);
  document.addEventListener('visibilitychange',visible);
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
   generation++;
   workers.removeEventListener('controllerchange', refresh);
   window.removeEventListener('online',refresh);
   window.removeEventListener('offline',refresh);
   document.removeEventListener('visibilitychange',visible);
   registration?.removeEventListener('updatefound', observe);
   observed?.removeEventListener('statechange', refresh);
  };
 }, []);
 return status;
}

/** The legacy desktop worker is network-first and passes React HTML through. Request its same-URL replacement, without deleting caches or forcing activation. */
export function useRetireLegacyRootWorker(mobile:boolean){
 useEffect(()=>{if(pagesBase||mobile||!liveRelease||variant==='hub'||!('serviceWorker' in navigator)||!window.isSecureContext)return;
  void navigator.serviceWorker.getRegistration('/').then(registration=>{if(registration?.active?.scriptURL===location.origin+'/sw.js')return registration.update();return undefined;}).catch(()=>{});
 },[mobile]);
}
