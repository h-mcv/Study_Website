import {useEffect,useMemo,useRef,useState} from 'react';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {StudyAccountConfig} from '../../data/account-config';
import type {VerifiedStudySession,VerifiedStudyAccount} from '../../data/verified-study-read';
import {createAdminReader,type AdminRead,type AdminMutation} from '../../data/admin-reader';
import {NativeButton,NativeInput,NativeSelect,NativeTextArea} from '../../ui/native-controls';

const records=(value:unknown):Record<string,unknown>[]=>Array.isArray(value)?value.filter((row):row is Record<string,unknown>=>row!==null&&typeof row==='object'&&!Array.isArray(row)):[];
const label=(value:unknown)=>typeof value==='string'||typeof value==='number'?String(value):'';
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
 async function load(section:AdminRead,userId?:string){
  if(!unlocked||busy)return;
  const request=++generation.current;setPending(account);setData(null);setMessage(null);
  const result=userId?await reader.user(userId):await reader.read(section);
  if(generation.current!==request||session.getSnapshot()!==account)return;
  setPending(null);
  if(result.status==='ready')setData({scope:account,section,value:result.data});
  else {if(result.status==='locked'||result.status==='cancelled')lock();setMessage({scope:account,text:'Admin data could not be loaded.'});}
 }
 async function change(command:AdminMutation,description:string){
  if(!unlocked||busy||!window.confirm(description))return;
  const request=++generation.current;setPending(account);setMessage(null);
  const result=await reader.mutate(command);
  if(generation.current!==request||session.getSnapshot()!==account)return;
  setPending(null);setData(null);
  if(result.status==='saved')setMessage({scope:account,text:'Change confirmed by the server. Reload the section to review it.'});
  else {if(result.status==='locked'||result.status==='cancelled')lock();setMessage({scope:account,text:'Change not confirmed. Reload the section before trying again.'});}
 }
 return <section className="study-panel sl-stack" aria-label="Admin dashboard">
  <h2>Admin dashboard</h2>
  <div className="study-actions"><NativeButton type="button" onClick={()=>{lock();onClose();}}>Close admin</NativeButton>{unlocked&&<NativeButton type="button" onClick={lock}>Lock admin</NativeButton>}</div>
  {!unlocked?<form className="sl-stack" onSubmit={event=>{event.preventDefault();void unlock();}}><label>Admin password <NativeInput key={account.accountId} ref={password} type="password" autoComplete="off" required maxLength={1024}/></label><NativeButton type="submit" disabled={busy}>Unlock admin</NativeButton></form>:<>
   <p>Admin migration preview. Announcement and feature request changes require explicit confirmation. Account editing is not enabled yet.</p>
   <div className="study-actions">{sections.map(section=><NativeButton key={section.id} type="button" disabled={busy} onClick={()=>void load(section.id)}>{section.label}</NativeButton>)}</div>
   {data?.scope===account&&<section aria-label={sections.find(section=>section.id===data.section)?.label??'Admin results'} className="sl-stack"><h3>{sections.find(section=>section.id===data.section)?.label}</h3>
   {data.section==='list-users'&&records(data.value.users).length>0&&<div className="sl-stack">{records(data.value.users).map(row=>typeof row.id==='string'&&<div key={row.id} className="study-actions"><span>{label(row.email)||row.id}</span><NativeButton type="button" disabled={busy} onClick={()=>void load('list-users',String(row.id))}>View account report</NativeButton></div>)}</div>}
   {data.section==='list-announcements'&&<>
    <form className="planner-form" onSubmit={event=>{event.preventDefault();const values=new FormData(event.currentTarget);const kind=values.get('kind')==='popup'?'popup':'banner';const message=String(values.get('message')??'');const targetEmails=String(values.get('targets')??'').split(/[,\n]/).map(email=>email.trim()).filter(Boolean);void change({action:'create-announcement',kind,message,targetEmails},targetEmails.length?'Publish this announcement to the listed email addresses?':'Publish this announcement to everyone?');}}>
     <h4>New announcement</h4>
     <label>Announcement type<NativeSelect name="kind"><option value="banner">Banner</option><option value="popup">Popup</option></NativeSelect></label>
     <label>Announcement message<NativeTextArea name="message" rows={3} required maxLength={2000}/></label>
     <label>Target email addresses (optional)<NativeTextArea name="targets" rows={2} placeholder="Blank means everyone. Separate addresses with commas."/></label>
     <NativeButton type="submit" disabled={busy}>Publish announcement</NativeButton>
    </form>
    {records(data.value.announcements).map(row=>typeof row.id==='number'&&typeof row.active==='boolean'&&<div key={row.id} className="study-panel sl-stack"><p>{label(row.kind)} · {row.active?'Active':'Inactive'}</p><p>{label(row.message)}</p><p>{Array.isArray(row.target_emails)?row.target_emails.map(label).join(', '):'Everyone'}</p><div className="study-actions"><NativeButton type="button" disabled={busy} onClick={()=>void change({action:'set-announcement-active',id:Number(row.id),active:!row.active},row.active?'Deactivate this announcement?':'Reactivate this announcement?')}>{row.active?'Deactivate':'Reactivate'}</NativeButton><NativeButton type="button" disabled={busy} onClick={()=>void change({action:'delete-announcement',id:Number(row.id)},'Permanently delete this announcement?')}>Delete announcement</NativeButton></div></div>)}
   </>}
   {data.section==='list-study-feature-requests'&&records(data.value.requests).map(row=>(typeof row.id==='number'||typeof row.id==='string')&&<div key={row.id} className="study-panel sl-stack"><h4>{label(row.title)}</h4><p>{label(row.detail)}</p><div className="study-actions"><NativeButton type="button" disabled={busy} onClick={()=>void change({action:'moderate-study-feature-request',id:row.id as string|number,status:'published'},'Publish this feature request?')}>Publish request</NativeButton><NativeButton type="button" disabled={busy} onClick={()=>void change({action:'moderate-study-feature-request',id:row.id as string|number,status:'declined'},'Decline this feature request?')}>Decline request</NativeButton></div></div>)}
   <pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere',maxHeight:'32rem',overflow:'auto'}}>{JSON.stringify(data.value,null,2)}</pre></section>}
  </>}
  {busy&&<p role="status">Verifying admin access…</p>}{message?.scope===account&&<p role="status">{message.text}</p>}
 </section>;
}
