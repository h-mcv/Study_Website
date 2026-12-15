import {SettingsHelp} from './SettingsHelp';
import { useContext,useEffect,useState,useRef } from 'react';
import {ParityContext} from '../../parity/presentation';
import { NativeButton } from '../../ui/native-controls';
import { type AccountConnections } from '../../data/account-connections.ts';

export function AccountConnectionsPanel({connections,disabled=false,spotifyManaged=false}:{
 connections:AccountConnections;disabled?:boolean;spotifyManaged?:boolean;
}){
 const [status,setStatus]=useState<{watches:number;spotify:boolean}|null>(null);
 const [pairing,setPairing]=useState<{code:string;expiresAt:string}|null>(null);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const pending=useRef(false),parity=useContext(ParityContext)!==null;
 useEffect(()=>{
  if(!parity)return;
  let active=true;
  void connections.status().then(result=>{
   if(!active||pending.current)return;
   if(result.status==='ready')setStatus({watches:result.watches,spotify:result.spotify});
   else setMessage('Connection status could not be verified.');
  }).catch(()=>{if(active)setMessage('Connection status could not be verified.');});
  return()=>{active=false;};
 },[connections,parity]);
 useEffect(()=>{
  if(!pairing)return;
  const timer=window.setTimeout(()=>setPairing(null),Math.max(0,Date.parse(pairing.expiresAt)-Date.now()));
  return()=>window.clearTimeout(timer);
 },[pairing]);
 async function perform(action:()=>Promise<void>){
  if(disabled||pending.current)return;
  pending.current=true;setBusy(true);setMessage('');
  try{await action();}catch{setMessage('Connection management is unavailable. Try checking again.');}
  finally{pending.current=false;setBusy(false);}
 }
 async function refresh(){
  setPairing(null);setStatus(null);
  const result=await connections.status();
  if(result.status==='ready')setStatus({watches:result.watches,spotify:result.spotify});
  else setMessage('Connection status could not be verified.');
 }
 async function pair(){
  setPairing(null);
  const result=await connections.pairWatch();
  if(result.status==='ready')setPairing({code:result.code,expiresAt:result.expiresAt});
  else setMessage('A pairing code could not be verified. Request a fresh code if needed.');
 }
 async function remove(provider:'watch'|'spotify'){
  const consent=provider==='watch'?'Remove all currently paired Garmin watches for this account? A previously issued pairing code can still be valid until it expires.':'Remove the saved Spotify connection from this account? Other devices may still retain Spotify credentials. This does not revoke access in Spotify itself.';
  if(!window.confirm(consent))return;
  setPairing(null);
  const result=await connections.removeSavedConnection(provider);
  await refresh();
  setMessage(result.status==='removed'?(provider==='watch'?'Current paired watch tokens removed. Outstanding pairing codes expire separately.':'Saved Spotify connection removed from the account. Other devices may still retain credentials.'):
    'Removal could not be confirmed. Review the current connection status.');
 }
 if(parity)return <section aria-label="Connected devices" className="parity-settings-connections">
  <div className="settings-row">
   <div><div className="settings-title"><strong>Spotify</strong><SettingsHelp label="Spotify">Connect to use playlists during study if playback is available. Spotify Premium is required. Disconnect removes the saved connection.</SettingsHelp></div><span className="small">{status?.spotify?'Connected':spotifyManaged?'Not connected':'Playback unavailable'}</span></div>
   {status?.spotify&&!spotifyManaged&&<NativeButton type="button" className="button danger" disabled={disabled||busy} onClick={()=>void perform(()=>remove('spotify'))}>Disconnect Spotify</NativeButton>}
  </div>
  {pairing?<div className="settings-row garmin-pairing">
   <div><strong>Garmin Watch</strong><span className="small">On your watch: Garmin Connect app &gt; My Watch &gt; Simple Study &gt; App Settings, and enter this code. Expires {new Date(pairing.expiresAt).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}.</span></div>
   <strong className="garmin-pairing-code" aria-label="Watch pairing code">{pairing.code}</strong>
   <NativeButton type="button" className="button" disabled={disabled||busy} onClick={()=>void perform(pair)}>Generate a new code</NativeButton>
  </div>:<div className="settings-row">
   <div><div className="settings-title"><strong>Garmin Watch</strong><SettingsHelp label="Garmin Watch">Pair a compatible watch to see your class schedule. Disconnect removes paired watches from this account.</SettingsHelp></div><span className="small">{status?.watches?'Paired':'Not paired'}</span></div>
   {status?.watches?<NativeButton type="button" className="button danger" disabled={disabled||busy} onClick={()=>void perform(()=>remove('watch'))}>Disconnect</NativeButton>:
    <NativeButton type="button" className="button" disabled={disabled||busy} onClick={()=>void perform(pair)}>Pair a watch</NativeButton>}
  </div>}
  {message&&<div className="settings-row"><span role="status">{message}</span><NativeButton type="button" className="button ghost" disabled={disabled||busy} onClick={()=>void perform(refresh)}>Check connected devices</NativeButton></div>}
 </section>;
 return <section className="planner-form" aria-label="Connected devices">
  <div className="settings-title"><h3>Connected devices</h3><SettingsHelp label="Connected devices">Manage connections for this account; check status or disconnect a device.</SettingsHelp></div>
  <NativeButton type="button" disabled={disabled||busy} onClick={()=>void perform(refresh)}>Check connected devices</NativeButton>
  {status&&<>
   <h4>Garmin watch</h4>
   <p>{status.watches===0?'No currently paired watches.':status.watches+' paired watch'+(status.watches===1?'':'es')+'.'}</p>
   <div className="study-actions">
    <NativeButton type="button" disabled={disabled||busy} onClick={()=>void perform(pair)}>Generate watch pairing code</NativeButton>
    {status.watches>0&&<NativeButton type="button" disabled={disabled||busy} onClick={()=>void perform(()=>remove('watch'))}>Remove paired watches</NativeButton>}
   </div>
   {pairing&&<div aria-label="Watch pairing code">
    <p>Enter this code in the Simple Study Garmin app settings in Garmin Connect. Keep it private.</p>
    <p><strong>{pairing.code}</strong></p><p>Expires {new Date(pairing.expiresAt).toLocaleTimeString()}.</p>
    <NativeButton type="button" onClick={()=>setPairing(null)}>Hide pairing code</NativeButton>
   </div>}
   <h4>Spotify</h4>
   <p>{status.spotify?'A Spotify connection is saved in this account.':'No saved Spotify connection.'} {spotifyManaged?'Use the study music panel to connect or disconnect.':'Spotify playback is not enabled for this release.'}</p>
   {status.spotify&&!spotifyManaged&&<NativeButton type="button" disabled={disabled||busy} onClick={()=>void perform(()=>remove('spotify'))}>Remove saved Spotify connection</NativeButton>}
  </>}
  {message&&<p role="status">{message}</p>}
 </section>;
}
