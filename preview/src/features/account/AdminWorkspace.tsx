import {reviewAdminSchool} from './admin-school-choice';
import {onboardingSchools} from './account-setup';
import {suggestAnnouncementActions} from './announcement-action-generation';
import type {createStudyAiJson} from '../../data/study-ai-json';
import {decodeActionPayload,describeAction} from '../../../../supabase/functions/admin-api/announcement-actions.ts';
import {useContext,useEffect,useId,useMemo,useRef,useState,type FormEvent} from 'react';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {StudyAccountConfig} from '../../data/account-config';
import type {VerifiedStudySession,VerifiedStudyAccount} from '../../data/verified-study-read';
import {createAdminReader,type AdminRead,type AdminMutation} from '../../data/admin-reader';
import {isRecord} from '../../data/legacy-snapshot';
import {adminUsersCsv,adminMetric} from '../../data/admin-report';
import {authReturnUrl} from './auth-lifecycle';
import {AdminUserReport,AdminUserDirectory} from './AdminUserReport';
import {AdminStateEditor} from './AdminStateEditor';
import {LegacyDialog} from '../../parity/LegacyDialog';
import {ParityContext} from '../../parity/presentation';
import {TimetableDialog} from '../planner/TimetableDialog';
import './legacy-admin.css';
import {NativeButton,NativeInput,NativeSelect,NativeTextArea} from '../../ui/native-controls';

const records=(value:unknown):Record<string,unknown>[]=>Array.isArray(value)?value.filter((row):row is Record<string,unknown>=>row!==null&&typeof row==='object'&&!Array.isArray(row)):[];
const label=(value:unknown)=>typeof value==='string'||typeof value==='number'?String(value):'';
const object=(value:unknown):Record<string,unknown>=>value!==null&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
const metrics=[['userCount','Users'],['activeLast7','Active in 7 days'],['activeLast30','Active in 30 days'],['totalSessions','Study sessions'],['totalMinutes','Study minutes'],['totalEvents','Feature events']] as const;
function AdminAnalytics({value}:{value:Record<string,unknown>}){
 return <div className="sl-stack"><dl className="app-tool-grid">{metrics.map(([key,title])=><div key={key} className="study-panel"><dt>{title}</dt><dd>{adminMetric(value[key])}</dd></div>)}</dl>
 {([['topFeatures','Most used features'],['aiUsageBreakdown','AI usage']] as const).map(([key,title])=><section key={key}><h4>{title}</h4><table><thead><tr><th>Feature</th><th>Events</th></tr></thead><tbody>{records(value[key]).map((row,i)=><tr key={i}><td>{label(row.event)}</td><td>{adminMetric(row.count)}</td></tr>)}</tbody></table></section>)}
 <h4>Study and result correlations</h4><dl>{([['sessionsVsResult','Sessions versus result'],['minutesVsResult','Minutes versus result']] as const).map(([key,title])=>{const series=object(object(value.correlations)[key]);return <div key={key}><dt>{title}</dt><dd>r = {adminMetric(series.r)}; {records(series.points).length} observations</dd></div>;})}</dl><p>Correlation does not establish that study time causes a change in results.</p></div>;
}
function downloadUsers(rows:unknown){
 const csv=adminUsersCsv(rows);if(csv===null)return;
 const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
 const link=document.createElement('a');link.href=url;link.download='study-admin-users.csv';link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}
const sections:ReadonlyArray<{id:AdminRead;label:string}>=[
 {id:'list-users',label:'Users'},{id:'analytics-overview',label:'Analytics'},
 {id:'list-announcements',label:'Announcements'},{id:'list-study-feature-requests',label:'Feature requests'},{id:'list-chatrooms',label:'Chat rooms'}
];
function AnnouncementComposer({busy,onPublish,request,people}:{busy:boolean;request?:ReturnType<typeof createStudyAiJson>|undefined;people?:readonly string[]|undefined;onPublish:(command:Extract<AdminMutation,{action:'create-announcement'}>,description:string)=>void}){
 const [kind,setKind]=useState<'banner'|'popup'|'action'>('banner'),[actionJson,setActionJson]=useState('');
 const [rows,setRows]=useState<{key:string;label:string;json:string}[]>([]);
 const [targets,setTargets]=useState<string[]>([]),[query,setQuery]=useState('');
 const original=people!==undefined;
 const suggestions=original&&query.trim()?people.filter(email=>!targets.includes(email)&&email.toLowerCase().includes(query.trim().toLowerCase())).slice(0,8):[];
 const payload=useMemo(()=>{
  try{
   return decodeActionPayload(original?{buttons:rows.map(row=>{
    const settings=JSON.parse(row.json);
    return {label:row.label,settings:isRecord(settings)&&Object.hasOwn(settings,'settings')?settings.settings:settings};
   })}:JSON.parse(actionJson));
  }catch{return null;}
 },[actionJson,original,rows]);
 const [description,setDescription]=useState(''),[generating,setGenerating]=useState(false),[generationMessage,setGenerationMessage]=useState('');
 const pending=useRef<AbortController|null>(null);
 useEffect(()=>()=>{pending.current?.abort();pending.current=null;},[]);
 function cancel(){pending.current?.abort();pending.current=null;setGenerating(false);}
 async function generate(){
  if(!request||pending.current||!description.trim()||kind!=='action')return;
  if((original?rows.length>0:!!actionJson.trim())&&!window.confirm('Replace the current unsubmitted button draft with suggestions?'))return;
  const controller=new AbortController();pending.current=controller;setGenerating(true);setGenerationMessage('');
  try{
   const result=await suggestAnnouncementActions(description,request,controller.signal);
   if(pending.current!==controller||controller.signal.aborted)return;
   if(result.status==='ready'){
    if(original)setRows(result.value.buttons.map(button=>({key:crypto.randomUUID(),label:button.label,json:JSON.stringify({settings:button.settings},null,2)})));
    else setActionJson(JSON.stringify(result.value,null,2));setGenerationMessage('Suggestions ready. Review the exact choices before publishing.');}
   else setGenerationMessage('No valid suggestions returned. You can still enter the buttons manually.');
  }catch{if(pending.current===controller&&!controller.signal.aborted)setGenerationMessage('Suggestions unavailable. You can enter the buttons manually.');}
  finally{if(pending.current===controller){pending.current=null;setGenerating(false);}}
 }

 return <form className="planner-form" onSubmit={event=>{event.preventDefault();if(busy||generating||kind==='action'&&!payload)return;const values=new FormData(event.currentTarget);const message=String(values.get('message')??'');const targetEmails=original?targets:String(values.get('targets')??'').split(/[,\n]/).map(email=>email.trim()).filter(Boolean);onPublish({action:'create-announcement',kind,message,targetEmails,...(kind==='action'&&payload?{payload}:{})},targetEmails.length?'Publish this announcement to the listed email addresses?':'Publish this announcement to everyone?');}}>
  <h4>New announcement</h4>
  {original?<><div className="row legacy-admin-tabs" role="group" aria-label="Announcement type">
   {(['banner','popup','action'] as const).map(item=><NativeButton type="button" className={'button '+(kind===item?'primary':'ghost')} key={item} aria-pressed={kind===item}
    onClick={()=>{cancel();setKind(item);}}>{item==='banner'?'Banner':item==='popup'?'Popup':'Action popup'}</NativeButton>)}
  </div><p className="small">{kind==='banner'?'A dismissible strip at the top of the app. Stays until someone dismisses it.':kind==='popup'?'A modal shown once, on their next visit, that they must acknowledge to close.':'A popup with your message and buttons that change their settings when pressed. They can also choose “Not now”.'}</p></>
   :<label>Announcement type<NativeSelect name="kind" value={kind} onChange={event=>{const value=event.currentTarget.value;if(value==='banner'||value==='popup'||value==='action'){cancel();setKind(value);}}}><option value="banner">Banner</option><option value="popup">Popup</option><option value="action">Settings action popup</option></NativeSelect></label>}
  <label>Announcement message<NativeTextArea name="message" rows={3} required maxLength={2000} placeholder={original?'What do you want people to see?':undefined}/></label>

  {kind==='action'&&<section className="sl-stack"><p>Enter one to six labelled choices. Students see the exact changes and can choose Not now.</p>{request&&<div className="sl-stack"><label>Describe the settings choices<NativeTextArea value={description} onChange={event=>setDescription(event.currentTarget.value)} rows={2} maxLength={1000} disabled={generating} placeholder="Offer a button for dark mode and one for subject-based planning"/></label><p className="sl-help">AI receives only this description. Do not include names, email addresses or student information.</p><div className="study-actions"><NativeButton type="button" disabled={busy||generating||!description.trim()} onClick={()=>void generate()}>Generate button suggestions</NativeButton>{generating&&<NativeButton type="button" onClick={cancel}>Cancel suggestions</NativeButton>}</div>{generationMessage&&<p role="status">{generationMessage}</p>}</div>}
  {original?<><NativeButton type="button" className="button ghost" disabled={generating||rows.length>=6} onClick={()=>setRows(old=>[...old,{key:crypto.randomUUID(),label:'',json:'{"settings":{"studyPlanningMode":"custom"}}'}])}>+ Add a button by hand</NativeButton>
   {rows.map((row,index)=><div className="card section" key={row.key}><div className="row">
    <NativeInput aria-label={'Button '+(index+1)+' text'} placeholder="Button text" maxLength={60} value={row.label} disabled={generating} onChange={event=>{const label=event.currentTarget.value;setRows(old=>old.map(item=>item.key===row.key?{...item,label}:item));}}/>
    <NativeButton type="button" className="button ghost danger" aria-label={'Remove button '+(index+1)} disabled={generating} onClick={()=>setRows(old=>old.filter(item=>item.key!==row.key))}>✕</NativeButton>
   </div><NativeTextArea aria-label={'Button '+(index+1)+' settings'} rows={3} maxLength={6000} disabled={generating} value={row.json} onChange={event=>{const json=event.currentTarget.value;setRows(old=>old.map(item=>item.key===row.key?{...item,json}:item));}}/></div>)}</>
   :<label>Action buttons JSON<NativeTextArea rows={6} disabled={generating} value={actionJson} onChange={event=>setActionJson(event.target.value)} maxLength={6000} placeholder={'{"buttons":[{"label":"Dark mode","settings":{"theme":"dark"}}]}'}/></label>}
  {payload?<div aria-label="Reviewed announcement choices">{payload.buttons.map((button,i)=><p key={i}>{button.label} — {describeAction(button.settings)}</p>)}</div>:<p>Enter valid settings buttons before publishing.</p>}</section>}
  {original?<div>
   <label className="field">Only show to (optional — leave empty for everyone)<NativeInput type="search" autoComplete="off" maxLength={254} placeholder="Search by email to add someone…" value={query} onChange={event=>setQuery(event.currentTarget.value)}/></label>
   <div className="row legacy-admin-tabs">{targets.map(email=><span className="pill neutral" key={email}>{email} <NativeButton unstyled type="button" className="button icon" aria-label={'Remove '+email} onClick={()=>setTargets(old=>old.filter(item=>item!==email))}>×</NativeButton></span>)}</div>
   {suggestions.length?<div className="list">{suggestions.map(email=><NativeButton unstyled type="button" className="topic-row admin-user-row" key={email} onClick={()=>{setTargets(old=>[...old,email]);setQuery('');}}>{email}</NativeButton>)}</div>:query.trim()&&<p className="empty">No matching accounts.</p>}
  </div>:<label>Target email addresses (optional)<NativeTextArea name="targets" rows={2} placeholder="Blank means everyone. Separate addresses with commas."/></label>}
  <NativeButton type="submit" className={original?'button primary':undefined} disabled={busy||generating||kind==='action'&&!payload}>{original?'Publish':'Publish announcement'}</NativeButton>

 </form>;
}
export function AdminWorkspace({auth,session,account,config,transport,onClose,request}:{auth:Pick<SupabaseClient['auth'],'getSession'|'getUser'>;session:VerifiedStudySession;account:VerifiedStudyAccount;config:StudyAccountConfig;transport:typeof fetch;onClose:()=>void;request?:ReturnType<typeof createStudyAiJson>|undefined}){
 const parity=useContext(ParityContext)!==null;
 const [tab,setTab]=useState<AdminRead>('list-users'),[newUser,setNewUser]=useState(false);
 const createForm=useId();
 const reader=useMemo(()=>createAdminReader(auth,session,config,transport,()=>Date.now(),window.location.origin),[auth,session,account,config,transport]);
 const [access,setAccess]=useState<{scope:VerifiedStudyAccount;expiresAt:number}|null>(null);
 const [data,setData]=useState<{scope:VerifiedStudyAccount;section:AdminRead;value:Record<string,unknown>;userId?:string}|null>(null);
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
 function lock(){generation.current++;reader.lock();setAccess(null);setData(null);setPending(null);setMessage(null);setNewUser(false);if(password.current)password.current.value='';}
 async function unlock(){
  if(!password.current||busy)return;
  const pw=password.current.value;password.current.value='';
  const request=++generation.current;setPending(account);setData(null);setMessage(null);
  const result=await reader.unlock(pw);
  if(generation.current!==request||session.getSnapshot()!==account)return;
  setPending(null);
  if(result.status==='unlocked'){setAccess({scope:account,expiresAt:result.expiresAt});if(parity)void load('list-users',undefined,true);}
  else {setAccess(null);setMessage({scope:account,text:'Admin access could not be verified.'});}
 }
 async function load(section:AdminRead,userId?:string,justUnlocked=false){
  if((!unlocked&&!justUnlocked)||busy)return;
  setTab(section);
  const request=++generation.current;setPending(account);setData(null);setMessage(null);
  const result=userId?await reader.user(userId):await reader.read(section);
  const audience=parity&&section==='list-announcements'&&result.status==='ready'&&generation.current===request?await reader.read('list-users'):null;
  if(generation.current!==request||session.getSnapshot()!==account)return;
  setPending(null);
  if(result.status==='ready')setData({scope:account,section,value:audience?.status==='ready'?{...result.data,people:audience.data.users}:result.data,...(userId?{userId}:{})});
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
 function close(){lock();onClose();}
 function create(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const values=new FormData(event.currentTarget),email=String(values.get('email')??'').trim(),temporary=String(values.get('password')??'');
  if(temporary!==String(values.get('confirmPassword')??'')){setMessage({scope:account,text:'Passwords must match.'});return;}
  event.currentTarget.reset();setNewUser(false);
  void change({action:'create-user',email,password:temporary},'Create the immediately confirmed account '+email+'?');
 }
 const unlockForm=<form className="sl-stack" onSubmit={event=>{event.preventDefault();void unlock();}}>
  {parity&&<p className="small">Enter the admin password to continue.</p>}
  <label>Admin password <NativeInput key={account.accountId} ref={password} type="password" placeholder="Password" autoComplete="off" required maxLength={1024}/></label>
  <div className="row"><NativeButton type="submit" className="button primary" disabled={busy}>Unlock admin</NativeButton>
   {parity&&<NativeButton type="button" className="button ghost" onClick={close}>Cancel</NativeButton>}</div>
 </form>;
 if(parity&&!unlocked)return <TimetableDialog label="🔐 Admin Mode" close={close}>{unlockForm}{message?.scope===account&&<p role="status">{message.text}</p>}</TimetableDialog>;
 const contents=<section className={parity?"legacy-admin-page":"study-panel sl-stack"} aria-label="Admin dashboard">
  {parity?<header className="legacy-admin-head"><div><h1>🔐 Admin Mode</h1><p className="small">Signed in to an authorised account.</p></div>
   <NativeButton type="button" className="button" onClick={close}>← Back to my account</NativeButton></header>:<><h2>Admin dashboard</h2>
   <div className="study-actions"><NativeButton type="button" onClick={close}>Close admin</NativeButton>{unlocked&&<NativeButton type="button" onClick={lock}>Lock admin</NativeButton>}</div></>}
  {!unlocked?unlockForm:<>
   <div className="row legacy-admin-tabs" role="group" aria-label="Admin sections">{sections.map(section=><NativeButton type="button" key={section.id}
    className={'button '+(tab===section.id?'primary':'ghost')} aria-pressed={tab===section.id} disabled={busy} onClick={()=>void load(section.id)}>{section.label}</NativeButton>)}</div>
   {data?.scope===account&&<section aria-label={sections.find(section=>section.id===data.section)?.label??'Admin results'} className="sl-stack">
   {data.section==='analytics-overview'&&<AdminAnalytics value={data.value}/>}
   {data.section==='list-users'&&!data.userId&&<>
    {(newUser||!parity)&&(parity?<TimetableDialog label="Create user" close={()=>setNewUser(false)} actions={<>
      <NativeButton type="button" className="button ghost" onClick={()=>setNewUser(false)}>Cancel</NativeButton>
      <NativeButton type="submit" form={createForm} className="button primary" disabled={busy}>Create</NativeButton>
     </>}><CreateAccountForm id={createForm} busy={busy} submit={create}/>{message?.scope===account&&<p role="status">{message.text}</p>}</TimetableDialog>
     :<CreateAccountForm id={createForm} busy={busy} submit={create} inline/>)}
    <NativeButton type="button" disabled={busy||!Array.isArray(data.value.users)} onClick={()=>{if(window.confirm('Export the reviewed account list and study metrics as a local CSV? Keep the file private.'))downloadUsers(data.value.users);}}>Export users CSV</NativeButton>
    <AdminUserDirectory value={data.value.users} busy={busy} open={id=>void load('list-users',id)} {...(parity?{create:()=>{setMessage(null);setNewUser(true);}}:{})}/>
   </>}
   {data.section==='list-users'&&data.userId&&<div className="sl-stack">
    <NativeButton type="button" disabled={busy} onClick={()=>void load('list-users')}>Back to users</NativeButton>
    <h4>Account report</h4><dl>{(['id','email','provider','createdAt','lastSignInAt','emailConfirmedAt','bannedUntil'] as const).map(key=><div key={key}><dt>{key}</dt><dd>{label(object(data.value.authUser)[key])||'—'}</dd></div>)}</dl>
    <AdminUserReport key={data.userId} state={data.value.state} events={data.value.recentEvents}/>
    {data.userId!==account.accountId&&<form key={data.userId} className="planner-form" onSubmit={event=>{event.preventDefault();const form=event.currentTarget,values=new FormData(form),userId=data.userId!,target=label(object(data.value.authUser).email)||userId;const action=values.get('action');if(action==='set-password'){const newPassword=String(values.get('newPassword')??'');if(newPassword!==String(values.get('confirmPassword')??'')||newPassword.length<8){setMessage({scope:account,text:'Enter matching passwords of at least eight characters.'});return;}form.reset();void change({action,userId,newPassword},'Set a new password for '+target+'?');}else if(action==='ban-user'){const duration=values.get('duration');if(duration==='24h'||duration==='168h'||duration==='876000h')void change({action,userId,duration},'Ban '+target+' for '+duration+'?');}else if(action==='unban-user')void change({action,userId},'Unban '+target+'?');else if(action==='delete-user'){if(values.get('deleteConfirmation')!==target){setMessage({scope:account,text:'Type the account email or ID exactly to confirm deletion.'});return;}void change({action,userId},'Permanently delete '+target+'? This cannot be undone.');}}}>
     <h4>Account management</h4><label>Action<NativeSelect name="action" aria-label="Account action"><option value="set-password">Set password</option><option value="ban-user">Ban account</option><option value="unban-user">Unban account</option><option value="delete-user">Permanently delete account</option></NativeSelect></label>
     <label>New password (password change only)<NativeInput type="password" name="newPassword" autoComplete="new-password" maxLength={500}/></label><label>Confirm new password<NativeInput type="password" name="confirmPassword" autoComplete="new-password" maxLength={500}/></label>
     <label>Ban duration<NativeSelect name="duration" aria-label="Ban duration"><option value="24h">24 hours</option><option value="168h">7 days</option><option value="876000h">Indefinite (100 years)</option></NativeSelect></label>
     <label>Type the email or ID to confirm deletion<NativeInput name="deleteConfirmation" autoComplete="off"/></label>
     <NativeButton type="submit" disabled={busy}>Review account action</NativeButton>
    </form>}
    {data.userId!==account.accountId&&<form className="planner-form" key={data.userId+':school'} onSubmit={event=>{event.preventDefault();const schoolId=String(new FormData(event.currentTarget).get('school')??'');const review=reviewAdminSchool(data.value.state,data.value.stateUpdatedAt,schoolId);if(review.status!=='ready'){setMessage({scope:account,text:review.message});return;}void change({action:'patch-state-verified',userId:data.userId!,expectedRevision:review.review.revision,patch:review.review.patch},'Change the school for '+(label(object(data.value.authUser).email)||data.userId)+'? Existing timetable and study records are retained; a history backup will be created.');}}>
     <h4>School assignment</h4><p>Current school: {label(object(object(data.value.state).settings).schoolName)||'Not selected'}</p><label>Assign school<NativeSelect name="school" aria-label="Assign school" required defaultValue=""><option value="">Choose school</option>{onboardingSchools.map(school=><option key={school.id} value={school.id}>{school.name}</option>)}</NativeSelect></label><NativeButton type="submit" disabled={busy}>Review school assignment</NativeButton>
    </form>}
    {data.userId!==account.accountId&&<AdminStateEditor key={data.userId+':'+label(data.value.stateUpdatedAt)} state={data.value.state} revision={data.value.stateUpdatedAt} target={label(object(data.value.authUser).email)||data.userId} busy={busy} onSave={review=>void change({action:'patch-state-verified',userId:data.userId!,expectedRevision:review.revision,patch:review.patch},'Save the reviewed '+review.key+' field for '+(label(object(data.value.authUser).email)||data.userId)+' and create a backup?')}/>}
    {typeof object(data.value.authUser).email==='string'&&<NativeButton type="button" disabled={busy} onClick={()=>{const email=String(object(data.value.authUser).email);void change({action:'send-reset-email',email,redirectTo:authReturnUrl(window.location.origin,false,'recovery')},'Send a password reset email to '+email+'?');}}>Send password reset email</NativeButton>}
   </div>}
   {data.section==='list-announcements'&&<>
    <AnnouncementComposer key={account.accountId} busy={busy} request={request} {...(parity?{people:records(data.value.people).flatMap(row=>typeof row.email==='string'&&row.email.length<=254?[row.email]:[])}:{})} onPublish={(command,description)=>void change(command,description)}/>
    {records(data.value.announcements).map(row=>typeof row.id==='number'&&typeof row.active==='boolean'&&<div key={row.id} className="study-panel sl-stack"><p>{label(row.kind)} · {row.active?'Active':'Inactive'}</p><p>{label(row.message)}</p><p>{Array.isArray(row.target_emails)?row.target_emails.map(label).join(', '):'Everyone'}</p><div className="study-actions"><NativeButton type="button" disabled={busy} onClick={()=>void change({action:'set-announcement-active',id:Number(row.id),active:!row.active},row.active?'Deactivate this announcement?':'Reactivate this announcement?')}>{row.active?'Deactivate':'Reactivate'}</NativeButton><NativeButton type="button" disabled={busy} onClick={()=>void change({action:'delete-announcement',id:Number(row.id)},'Permanently delete this announcement?')}>Delete announcement</NativeButton></div></div>)}
   </>}
   {data.section==='list-study-feature-requests'&&records(data.value.requests).map(row=>(typeof row.id==='number'||typeof row.id==='string')&&<div key={row.id} className="study-panel sl-stack"><h4>{label(row.title)}</h4><p>{label(row.detail)}</p><div className="study-actions"><NativeButton type="button" disabled={busy} onClick={()=>void change({action:'moderate-study-feature-request',id:row.id as string|number,status:'published'},'Publish this feature request?')}>Publish request</NativeButton><NativeButton type="button" disabled={busy} onClick={()=>void change({action:'moderate-study-feature-request',id:row.id as string|number,status:'declined'},'Decline this feature request?')}>Decline request</NativeButton></div></div>)}
   {data.section==='list-chatrooms'&&<AdminChatrooms value={data.value.rooms}/>}</section>}
  </>}
  {busy&&<p role="status">Verifying admin access…</p>}{message?.scope===account&&<p role="status">{message.text}</p>}
 </section>;
 return parity?<LegacyDialog label="Admin Mode" close={close} fullScreen>{contents}</LegacyDialog>:contents;
}

function CreateAccountForm({id,busy,submit,inline=false}:{id:string;busy:boolean;submit:(event:FormEvent<HTMLFormElement>)=>void;inline?:boolean}){
 return <form id={id} className="planner-form" onSubmit={submit}>
  {inline&&<h4>Create account</h4>}
  <label className="field">Email address<NativeInput type="email" name="email" required maxLength={254}/></label>
  <label className="field">Temporary password<NativeInput type="password" name="password" autoComplete="new-password" minLength={8} maxLength={500} required/></label>
  <label className="field">Confirm temporary password<NativeInput type="password" name="confirmPassword" autoComplete="new-password" minLength={8} maxLength={500} required/></label>
  {inline&&<NativeButton type="submit" disabled={busy}>Create confirmed account</NativeButton>}
 </form>;
}

function AdminChatrooms({value}:{value:unknown}){
 const rooms=records(value);
 if(!rooms.length)return <p className="empty">No chat rooms yet.</p>;
 const date=(raw:unknown)=>{const value=label(raw);return Number.isFinite(Date.parse(value))?new Date(value).toLocaleDateString('en-IE',{day:'numeric',month:'short',year:'numeric'}):'Unknown';};
 return <>{rooms.map((room,index)=>{
  const members=records(room.members);
  return <section className="card section" key={label(room.id)||index}>
   <h2>{room.isGlobal===true?'🌐':'💬'} {label(room.name)} {room.isGlobal===true&&<span className="pill neutral">Everyone</span>}</h2>
   <p className="small">{room.isGlobal===true?'Built-in room — every account is implicitly a member.':'Created by '+(label(room.createdByName)||'unknown')+' ('+(label(room.createdByEmail)||'unknown')+') · '+date(room.createdAt)}</p>
   {room.isGlobal!==true&&(members.length?<div className="list">{members.map((member,i)=><div className="topic-row" key={i}><span>{label(member.name)}</span><span className="small">{label(member.email)} · joined {date(member.joinedAt)}</span></div>)}</div>:<p className="empty">No members.</p>)}
  </section>;
 })}</>;
}
