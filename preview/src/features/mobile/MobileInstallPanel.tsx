import {pagesBase} from '../../pages-path';
import { useEffect, useRef, useState } from 'react';
import { NativeButton } from '../../ui/native-controls';
import { useMobileInstall } from '../../mobile-install';
import { publicSiteOrigins,liveRelease } from '../../site';

interface InstallPromptEvent extends Event {
 prompt():Promise<unknown>;
 userChoice:Promise<{outcome:'accepted'|'dismissed'}>;
}
type StandaloneNavigator=Navigator&{standalone?:boolean};

export function MobileInstallPanel(){
 const status=useMobileInstall();
 const [online,setOnline]=useState(()=>navigator.onLine);
 const [standalone,setStandalone]=useState(()=>window.matchMedia('(display-mode: standalone)').matches||(navigator as StandaloneNavigator).standalone===true);
 const [prompt,setPrompt]=useState<InstallPromptEvent|null>(null);
 const [message,setMessage]=useState('');
 const [opening,setOpening]=useState(false);
 const mounted=useRef(false);
 useEffect(()=>{
  mounted.current=true;
  const display=window.matchMedia('(display-mode: standalone)');
  const syncConnection=()=>setOnline(navigator.onLine);
  const syncDisplay=()=>setStandalone(display.matches||(navigator as StandaloneNavigator).standalone===true);
  const capture=(event:Event)=>{
   // The Chromium prompt is optional. Unsupported browsers retain manual instructions.
   const candidate=event as InstallPromptEvent;
   if(typeof candidate.prompt!=='function'||!candidate.userChoice)return;
   event.preventDefault();
   setPrompt(candidate);
  };
  const installed=()=>{setPrompt(null);setMessage('Installation completed. Open the installed app from your home screen.');syncDisplay();};
  window.addEventListener('online',syncConnection);
  window.addEventListener('offline',syncConnection);
  display.addEventListener('change',syncDisplay);
  const eligible=!pagesBase&&import.meta.env.PROD&&window.isSecureContext&&(liveRelease||!publicSiteOrigins.includes(window.location.origin));
  if(eligible){
   window.addEventListener('beforeinstallprompt',capture);
   window.addEventListener('appinstalled',installed);
  }
  syncConnection();syncDisplay();
  return ()=>{
   mounted.current=false;
   window.removeEventListener('online',syncConnection);
   window.removeEventListener('offline',syncConnection);
   display.removeEventListener('change',syncDisplay);
   if(eligible){
    window.removeEventListener('beforeinstallprompt',capture);
    window.removeEventListener('appinstalled',installed);
   }
  };
 },[]);

 async function install(){
  if(!prompt||opening||status!=='ready')return;
  const event=prompt;
  setPrompt(null);setOpening(true);setMessage('');
  try{
   await event.prompt();
   const result=await event.userChoice;
   if(mounted.current)setMessage(result.outcome==='accepted'?'Installation accepted. Use the home-screen icon once the browser finishes.':'Installation dismissed. You can use the browser’s install menu later.');
  }catch{
   if(mounted.current)setMessage('The install prompt could not be opened. Use your browser’s install menu instead.');
  }finally{if(mounted.current)setOpening(false);}
 }

 return <section className="sl-card sl-stack" aria-label="Mobile installation and connectivity">
  <h2>Mobile app</h2>
  <p role="status">{status==='ready'?'Offline app shell ready. Open a flashcard backup to study without a network.':status==='preparing'?'Preparing offline app shell. An existing app window may need to close before an update can take control.':status==='error'?'Offline installation could not be completed. You can still study an open backup.':pagesBase?'Online-only mobile backup. Install the offline app on the official StudyLC or StudyJC website.':liveRelease?'Flashcard-only mobile app. Open in a secure browser to install.':'Flashcard-only mobile preview. Installation is available in secure built previews.'}</p>
  {!online&&<p role="status">Your browser reports that it is offline. Account changes and AI services may require a connection.</p>}
  {standalone?<p>Opened as an installed app.</p>:status==='ready'&&<>
   {prompt&&<NativeButton type="button" disabled={opening} onClick={()=>void install()}>{liveRelease?'Install mobile app':'Install mobile preview'}</NativeButton>}
   <details><summary>Install from your browser</summary><p>On iPhone or iPad, open in Safari and use Share → Add to Home Screen. In supported Android or desktop browsers, use the install option in the browser menu. {liveRelease?'This update retains the existing installed app identity.':'This preview installs separately from your original app.'}</p></details>
  </>}
  {message&&<p role="status">{message}</p>}
 </section>;
}
