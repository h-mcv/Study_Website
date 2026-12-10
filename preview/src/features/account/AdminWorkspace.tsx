import {useEffect,useMemo,useRef,useState} from 'react';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {StudyAccountConfig} from '../../data/account-config';
import type {VerifiedStudySession,VerifiedStudyAccount} from '../../data/verified-study-read';
import {createAdminReader,type AdminRead} from '../../data/admin-reader';
import {NativeButton,NativeInput} from '../../ui/native-controls';

const sections:ReadonlyArray<{id:AdminRead;label:string}>=[
 {id:'list-users',label:'Users'},{id:'analytics-overview',label:'Analytics'},
 {id:'list-announcements',label:'Announcements'},{id:'list-study-feature-requests',label:'Feature requests'},{id:'list-chatrooms',label:'Chat rooms'}
];
export function AdminWorkspace({auth,session,account,config,transport,onClose}:{auth:Pick<SupabaseClient['auth'],'getSession'|'getUser'>;session:VerifiedStudySession;account:VerifiedStudyAccount;config:StudyAccountConfig;transport:typeof fetch;onClose:()=>void}){
 const reader=useMemo(()=>createAdminReader(auth,session,config,transport),[auth,session,account,config,transport]);
 const [access,setAccess]=useState<{scope:VerifiedStudyAccount;expiresAt:number}|null>(null);
 const [data,setData]=useState<{scope:VerifiedStudyAccount;section:AdminRead;value:Record<string,unknown>}|null>(null);
 const [pending,setPending]=useState<VerifiedStudyAccount|null>(null);
 const [message,setMessage]=useState<{scope:VerifiedStudyAccount;text:string}|null>(null);
 const password=useRef<HTMLInputElement>(null),generation=useRef(0);
 const busy=pending===account;
 const unlocked=access?.scope===account&&access.expiresAt>Date.now();
 useEffect(()=>()=>{generation.current++;reader.lock();},[reader]);
 useEffect(()=>{
  if(!access||access.scope!==account)return;
  const timer=window.setTimeout(()=>{generation.current++;reader.lock();setAccess(null);setData(null);setPending(null);setMessage({scope:account,text:'Admin session expired.'});},Math.max(0,access.expiresAt-Date.now()));
  return()=>window.clearTimeout(timer);
 },[access,account,reader]);
 function lock(){generation.current++;reader.lock();setAccess(null);setData(null);setPending(null);setMessage(null);if(password.current)password.current.value='';}
 async function unlock(){
  if(!password.current||busy)return;
  const pw=password.current.value;password.current.value='';
  const request=++generation.current;setPending(account);setData(null);setMessage(null);
  const result=await reader.unlock(pw);
  if(generation.current!==request||session.getSnapshot()!==account)return;
  setPending(null);
  if(result.status==='unlocked')setAccess({scope:account,expiresAt:result.expiresAt});
  else {setAccess(null);setMessage({scope:account,text:'Admin access could not be verified.'});}
 }
 async function load(section:AdminRead){
  if(!unlocked||busy)return;
  const request=++generation.current;setPending(account);setData(null);setMessage(null);
  const result=await reader.read(section);
  if(generation.current!==request||session.getSnapshot()!==account)return;
  setPending(null);
  if(result.status==='ready')setData({scope:account,section,value:result.data});
  else {if(result.status==='locked'||result.status==='cancelled')lock();setMessage({scope:account,text:'Admin data could not be loaded.'});}
 }
 return <section className="study-panel sl-stack" aria-label="Admin dashboard">
  <h2>Admin dashboard</h2>
  <div className="study-actions"><NativeButton type="button" onClick={()=>{lock();onClose();}}>Close admin</NativeButton>{unlocked&&<NativeButton type="button" onClick={lock}>Lock admin</NativeButton>}</div>
  {!unlocked?<form className="sl-stack" onSubmit={event=>{event.preventDefault();void unlock();}}><label>Admin password <NativeInput key={account.accountId} ref={password} type="password" autoComplete="off" required maxLength={1024}/></label><NativeButton type="submit" disabled={busy}>Unlock admin</NativeButton></form>:<>
   <p>Read-only admin preview. Account and announcement changes are not enabled here yet.</p>
   <div className="study-actions">{sections.map(section=><NativeButton key={section.id} type="button" disabled={busy} onClick={()=>void load(section.id)}>{section.label}</NativeButton>)}</div>
   {data?.scope===account&&<section aria-label={sections.find(section=>section.id===data.section)?.label??'Admin results'}><h3>{sections.find(section=>section.id===data.section)?.label}</h3><pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere',maxHeight:'32rem',overflow:'auto'}}>{JSON.stringify(data.value,null,2)}</pre></section>}
  </>}
  {busy&&<p role="status">Verifying admin access…</p>}{message?.scope===account&&<p role="status">{message.text}</p>}
 </section>;
}
