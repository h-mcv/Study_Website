import {useCallback,useEffect,useRef,useState} from 'react';
import type {SupabaseClient} from '@supabase/supabase-js';
import {readGoogleConnections,type GoogleConnection} from './google-background-model';
export const googleBackgroundEnabled=import.meta.env?.VITE_GOOGLE_BACKGROUND_ENABLED==='1';
type State={owner:string|null;configured:boolean;connections:GoogleConnection[];message:string;connecting:boolean;loaded:boolean};
const empty=(owner:string|null):State=>({owner,configured:false,connections:[],message:'',connecting:false,loaded:false});
export function useGoogleBackground(client:SupabaseClient,owner:string|null){
 const [state,setState]=useState<State>(()=>empty(owner));
 const current=useRef(owner);current.current=owner;
 const connections=useRef<GoogleConnection[]>([]);
 const popup=useRef<Window|null>(null),attempt=useRef<{before:Set<string>;until:number}|null>(null),busy=useRef(false);
 const invoke=useCallback(async(op:string,extra:Record<string,unknown>={})=>{
  const expected=owner;
  if(!expected||current.current!==expected||!googleBackgroundEnabled)throw Error('Sign in before connecting Google.');
  const result=await client.auth.getSession(),session=result.data.session;
  if(result.error||!session||session.user.id!==expected||current.current!==expected)throw Error('Account changed. Reopen the connection.');
  const response=await client.functions.invoke('google-connection',{body:{op,...extra},headers:{Authorization:'Bearer '+session.access_token}});
  if(current.current!==expected)throw Error('Account changed. Reopen the connection.');
  if(response.error)throw Error('Google connection service unavailable. Try again later.');
  if(!response.data||typeof response.data!=='object')throw Error('Google connection returned an invalid response.');
  if(typeof response.data.error==='string')throw Error(response.data.error);
  return response.data as Record<string,unknown>;
 },[client,owner]);
 const refresh=useCallback(async()=>{
  if(!owner||!googleBackgroundEnabled||busy.current)return;
  busy.current=true;
  try{
   const data=await invoke('status');if(current.current!==owner)return;
   const rows=readGoogleConnections(data.connections);connections.current=rows;
   const active=attempt.current;
   let message:string|undefined;
   if(active){
    if(rows.some(row=>!active.before.has(row.generation))){
     attempt.current=null;popup.current?.close();popup.current=null;message='Google connected. Finding your study information automatically.';
    }else if(Date.now()>active.until){
     attempt.current=null;popup.current?.close();popup.current=null;message='Connection was not confirmed. You can try again.';
    }
   }
   setState(old=>({...old,owner,loaded:true,configured:data.configured===true,connections:rows,connecting:!!attempt.current,message:message??old.message}));
  }catch(e){if(current.current===owner)setState(old=>({...old,owner,loaded:true,message:e instanceof Error?e.message:'Could not check Google.'}));}
  finally{busy.current=false;}
 },[owner,invoke]);
 useEffect(()=>{
  connections.current=[];attempt.current=null;popup.current?.close();popup.current=null;setState(empty(owner));
  if(!owner||!googleBackgroundEnabled)return;
  void refresh();
  let elapsed=0;
  const timer=window.setInterval(()=>{elapsed++;if(attempt.current||elapsed%24===0)void refresh();},2500);
  const focus=()=>void refresh();
  window.addEventListener('focus',focus);
  return()=>{window.clearInterval(timer);window.removeEventListener('focus',focus);popup.current?.close();popup.current=null;attempt.current=null;};
 },[owner,refresh]);
 async function connect(){
  if(!owner||!googleBackgroundEnabled||attempt.current||state.owner!==owner||!state.configured)return;
  const win=window.open('about:blank','studylc-google-connect','popup,width=600,height=720');
  if(!win){setState(old=>({...old,message:'Allow the Google sign-in popup and try again.'}));return;}
  popup.current=win;win.opener=null;
  attempt.current={before:new Set(connections.current.map(row=>row.generation)),until:Date.now()+180000};
  setState(old=>({...old,connecting:true,message:''}));
  try{
   const data=await invoke('start'),target=new URL(String(data.url??''));
   if(target.origin!=='https://accounts.google.com'||target.pathname!=='/o/oauth2/v2/auth')throw Error('Google authorisation could not be opened.');
   if(current.current!==owner||win.closed)throw Error('Connection was cancelled.');
   win.location.replace(target.href);
  }catch(e){win.close();if(current.current===owner){attempt.current=null;popup.current=null;setState(old=>({...old,connecting:false,message:e instanceof Error?e.message:'Google could not be connected.'}));}}
 }
 async function disconnect(id:string){
  if(!owner||!window.confirm('Disconnect this Google account? Automatic imports will stop. Previously imported study records will remain.'))return;
  try{const result=await invoke('disconnect',{id});if(current.current!==owner)return;
   if(result.removed===true)connections.current=connections.current.filter(row=>row.id!==id);
   setState(old=>({...old,connections:result.removed===true?old.connections.filter(row=>row.id!==id):old.connections,message:result.removed===true?(result.revoked===true?'Google disconnected.':'Disconnected in StudyLC. You may also need to remove permission in your Google account.'):'Connection was not found.'}));
   void refresh();
  }catch(e){if(current.current===owner)setState(old=>({...old,message:e instanceof Error?e.message:'Could not disconnect Google.'}));}
 }
 return {...(state.owner===owner?state:empty(owner)),enabled:googleBackgroundEnabled,connect,disconnect,refresh};
}
export type GoogleBackground=ReturnType<typeof useGoogleBackground>;
