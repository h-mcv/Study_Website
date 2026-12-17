import {SpotifyPlayerPanel} from './SpotifyPlayerPanel';
import {useEffect,useRef,useState} from 'react';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {StudyAccountConfig} from '../../data/account-config';
import type {VerifiedStudySession} from '../../data/verified-study-read';
import {createSpotifyConnection,type SpotifyConnection} from '../../data/spotify-connection';
import type {SpotifyReturn} from '../../data/spotify-auth';
import {Button} from '../../ui/controls';

const messages:Record<string,string>={
 unavailable:'Spotify could not be reached or the saved connection could not be verified.',
 superseded:'The study account changed. No further Spotify requests were sent.',
 busy:'Another Spotify operation is in progress.',
 disabled:'Spotify playback is not enabled for this release.',
 reauthorize:'Spotify authorization expired, was cancelled, or needs to be renewed. Connect again.',
 conflict:'The saved connection changed on another device. Reload it before trying again.',
 disconnected:'No saved Spotify connection is available. Connect to Spotify first.',
 'rate-limited':'Spotify has limited requests. Try again later.'
};
export function SpotifyConnectionPanel({owner,auth,session,config,transport,returned,disabled=false,inStudy=false}:{inStudy?:boolean;
 owner:string;auth:SupabaseClient['auth'];session:VerifiedStudySession;config:StudyAccountConfig;transport:typeof fetch;returned:SpotifyReturn|null;disabled?:boolean
}){
 const [service,setService]=useState<SpotifyConnection|null>(null),[connected,setConnected]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const handled=useRef<SpotifyReturn|null>(null),active=useRef<SpotifyConnection|null>(null),pending=useRef(false),autoLoaded=useRef<SpotifyConnection|null>(null);
 useEffect(()=>{
  const next=createSpotifyConnection(auth,session,config,{approved:true,origin:window.location.origin,storage:{getItem:key=>window.sessionStorage.getItem(key),setItem:(key,value)=>window.sessionStorage.setItem(key,value),removeItem:key=>window.sessionStorage.removeItem(key)},transport});
  active.current=next;setService(next);setConnected(false);setMessage('');
  return()=>{next.close();if(active.current===next)active.current=null;};
 },[owner,auth,session,config,transport]);
 async function perform(action:(connection:SpotifyConnection)=>Promise<{status:string;url?:string}>,success:string,connect:boolean,redirect=false){
  if(!service||active.current!==service||pending.current)return;
  pending.current=true;setBusy(true);setMessage('');
  try{
   const result=await action(service);
   if(active.current!==service)return;
   if(result.status==='ready'){
    if(redirect&&result.url){window.location.assign(result.url);return;}
    setConnected(connect);setMessage(success);
   }else{setConnected(false);setMessage(messages[result.status]??messages.unavailable!);}
  }catch{if(active.current===service){setConnected(false);setMessage(messages.unavailable!);}}
  finally{pending.current=false;if(active.current===service)setBusy(false);}
 }
 useEffect(()=>{
  if(!service||!returned||handled.current===returned||active.current!==service)return;
  handled.current=returned;
  void perform(connection=>connection.complete(returned),'Spotify connection saved to this study account.',true);
 },[service,returned]);
 useEffect(()=>{
  if(!inStudy||disabled||!service||returned||connected||busy||pending.current||autoLoaded.current===service)return;
  autoLoaded.current=service;
  void perform(connection=>connection.loadSaved(),'Spotify connected.',true);
 },[inStudy,disabled,service,returned,connected,busy]);
 const locked=disabled||busy||!service;
 return <section className="sl-card sl-stack" aria-label="Spotify study music">
  {!inStudy&&<><h3>Study music with Spotify</h3><p>Connect an eligible Spotify Premium account. Your Spotify refresh credential is stored only in your own study account so you can use it on another device.</p><p className="sl-help">No listening data is saved in StudyLC or StudyJC. The original browser-only Spotify credential is not adopted automatically because it has no verified study-account owner.</p></>}
  <div className="sl-row">
   <Button variant="outline" disabled={locked||connected} onClick={()=>void perform(connection=>connection.loadSaved(),'Saved Spotify connection loaded.',true)}>Load saved Spotify connection</Button>
   <Button disabled={locked} onClick={()=>{if(window.confirm(inStudy?'Connect Spotify? This leaves Study Mode to authorize your account. Save or complete your current answer first; unsaved answers may be lost. You can resume your saved session after returning.':'Connect Spotify to this study account? This opens Spotify and leaves the current page. Save any open study work first. This replaces your saved Spotify connection if one exists.'))void perform(connection=>connection.begin(),'',false,true);}}>Connect Spotify</Button>
   <Button variant="outline" disabled={locked||inStudy} onClick={()=>{if(window.confirm('Remove this account’s saved Spotify connection? Revoke access separately in Spotify if you want to remove authorization there.')){setConnected(false);void perform(connection=>connection.disconnect(),'Spotify connection removed.',false);}}}>Disconnect Spotify</Button>
  </div>
  {inStudy&&!connected&&<p className="sl-help">Connect your Spotify account or load your saved connection.</p>}
  {connected&&service&&<SpotifyPlayerPanel connection={service} session={session} owner={owner} transport={transport} disabled={locked}/>}
  {busy&&<p role="status">Checking Spotify…</p>}{message&&<p role="status">{message}</p>}
  <p><a href="https://open.spotify.com/" target="_blank" rel="noreferrer">Open Spotify</a> · <a href="https://www.spotify.com/account/apps/" target="_blank" rel="noreferrer">Manage Spotify authorization</a></p>
 </section>;
}
