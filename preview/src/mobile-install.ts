import { useEffect, useState } from 'react';
import { publicSiteOrigins, site, variant } from './site';

declare const __STUDY_PRODUCTION_CANDIDATE__: boolean;
export function useMobileInstall(){
 const [status,setStatus]=useState<'unavailable'|'preparing'|'ready'|'waiting'|'error'>('unavailable');
 useEffect(()=>{
  if(!import.meta.env.PROD||!('serviceWorker' in navigator)||!window.isSecureContext)return;
  const production=__STUDY_PRODUCTION_CANDIDATE__;
  if(production?(variant==='hub'||location.origin!==site.origin):publicSiteOrigins.includes(location.origin))return;
  const script=production?'/mobile/sw.js':'/mobile/react-preview-sw.js';
  let active=true;
  const cleanups:(()=>void)[]=[];
  setStatus('preparing');
  void navigator.serviceWorker.register(script,{scope:'/mobile/',updateViaCache:'none'}).then(registration=>{
   if(!active)return;
   function update(){
    if(!active)return;
    const worker=registration.installing??registration.waiting;
    if(registration.waiting&&registration.active){setStatus('waiting');return;}
    if(registration.active?.scriptURL.endsWith(script)&&registration.active.state==='activated'){setStatus('ready');return;}
    if(worker?.state==='redundant'||!worker&&!registration.active)setStatus('error');
    else setStatus('preparing');
   }
   function observe(){const worker=registration.installing??registration.waiting;if(worker){worker.addEventListener('statechange',update);cleanups.push(()=>worker.removeEventListener('statechange',update));}update();}
   registration.addEventListener('updatefound',observe);cleanups.push(()=>registration.removeEventListener('updatefound',observe));
   navigator.serviceWorker.addEventListener('controllerchange',update);cleanups.push(()=>navigator.serviceWorker.removeEventListener('controllerchange',update));
   observe();
  }).catch(()=>{if(active)setStatus('error');});
  return()=>{active=false;cleanups.forEach(cleanup=>cleanup());};
 },[]);
 return status;
}
export function useRetireLegacyRootWorker(mobile:boolean){
 useEffect(()=>{
  if(mobile||!__STUDY_PRODUCTION_CANDIDATE__||variant==='hub'||location.origin!==site.origin||!('serviceWorker' in navigator)||!window.isSecureContext)return;
  // Same script URL/scope as the original desktop worker. Do not remove any
  // caches or force activation while another tab may still be editing.
  void navigator.serviceWorker.getRegistration('/').then(registration=>{
   if(registration?.active?.scriptURL===location.origin+'/sw.js')return registration.update();
   return undefined;
  }).catch(()=>{});
 },[mobile]);
}
