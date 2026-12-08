import { useEffect, useState } from 'react';
import { publicSiteOrigins } from './site';

export function useMobileInstall(){
 const [status,setStatus]=useState<'unavailable'|'preparing'|'ready'|'error'>('unavailable');
 useEffect(()=>{
  if(!import.meta.env.PROD||publicSiteOrigins.includes(window.location.origin)||!('serviceWorker' in navigator)||!window.isSecureContext)return;
  let active=true;
  setStatus('preparing');
  void navigator.serviceWorker.register('/mobile/react-preview-sw.js',{scope:'/mobile/',updateViaCache:'none'}).then(async registration=>{
   if(registration.active&&registration.active.scriptURL.endsWith('/mobile/react-preview-sw.js')){if(active)setStatus('ready');return;}
   const worker=registration.installing??registration.waiting;
   if(!worker){if(active)setStatus('error');return;}
   const update=()=>{if(!active)return;if(worker.state==='activated'||worker.state==='installed'&&registration.active)setStatus('ready');else if(worker.state==='redundant')setStatus('error');};
   worker.addEventListener('statechange',update);update();
  }).catch(()=>{if(active)setStatus('error');});
  return()=>{active=false;};
 },[]);
 return status;
}
