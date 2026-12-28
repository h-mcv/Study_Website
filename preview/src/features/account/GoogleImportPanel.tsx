import {useEffect,useRef,useState} from 'react';
import {NativeButton,NativeInput,NativeSelect} from '../../ui/native-controls';
import {authoriseGoogle,googleClientId,loadGoogle,listGoogleCalendars,readGoogleCalendar,readGoogleClassroom,readGoogleProfile,readGoogleTasks,weeklyActivity,type GoogleService,type GoogleCalendarChoice} from './google-integrations';
import type {GoogleImport} from './google-import';
type Row={key:string;group?:string;label:string;detail:string;data:GoogleImport};
const labels:Record<GoogleService,string>={profile:'Google profile',calendar:'Google Calendar',classroom:'Google Classroom',tasks:'Google Tasks'};
const all:GoogleService[]=['profile','calendar','classroom','tasks'];
function merge(rows:Row[]):GoogleImport{
 const result:GoogleImport={};
 for(const row of rows){
  const d=row.data;
  if(d.profile)result.profile={...result.profile,...d.profile};
  if(d.activities)result.activities=[...result.activities??[],...d.activities];
  if(d.subjects)result.subjects=[...result.subjects??[],...d.subjects];
  if(d.tasks)result.tasks=[...result.tasks??[],...d.tasks];
 }
 return result;
}
async function reviewRows(service:GoogleService,token:string,calendarId='primary',includeOneOff=false):Promise<Row[]>{
 if(service==='profile'){
  const profile=await readGoogleProfile(token);
  return Object.entries(profile).map(([field,value])=>({key:field,label:field==='firstName'?'First name':field==='lastName'?'Last name':'Date of birth',detail:value,data:{profile:{[field]:value}}}));
 }
 if(service==='calendar'){
  const activities=await readGoogleCalendar(token,new Date(),calendarId,includeOneOff);
  const groups=new Map<string,typeof activities>();
  for(const row of activities)groups.set(row.series,[...groups.get(row.series)??[],row]);
  return [...groups].flatMap(([key,events])=>{
   const dated:Row={key,group:key,label:events[0]?.title??'Activity',detail:events.map(e=>e.date+' '+e.start+'–'+e.end).join(' · '),data:{activities:events}};
   const weekly=weeklyActivity(events);
   return weekly?[dated,{key:key+':weekly',group:key,label:weekly.title+' — repeat weekly',detail:(weekly.weeklyDays??[]).map(day=>['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][day]).join(', ')+' · '+weekly.start+'–'+weekly.end+' · applies during school term; future exceptions and holidays are not synced',data:{activities:[weekly]}}]:[dated];
  });
 }
 const result=service==='classroom'?await readGoogleClassroom(token):{subjects:[],tasks:await readGoogleTasks(token)};
 return [...result.subjects.map(title=>({key:'subject:'+title,label:title,detail:'Suggested subject (check the class name)',data:{subjects:[title]}})),
  ...result.tasks.filter(task=>task.due>=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Dublin'})).sort((a,b)=>a.due.localeCompare(b.due)).map(task=>({key:'task:'+task.id,label:task.title,detail:task.source+' · due '+task.due,data:{tasks:[task]}}))];
}
export function GoogleImportPanel({services=all,disabled=false,onImport}:{services?:GoogleService[];disabled?:boolean;onImport:(review:GoogleImport)=>Promise<string>|string}){
 const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const [service,setService]=useState<GoogleService|null>(null),[rows,setRows]=useState<Row[]>([]),[selected,setSelected]=useState<string[]>([]);
 const live=useRef(true),pending=useRef(false),calendarToken=useRef<string|null>(null);
 const [calendars,setCalendars]=useState<GoogleCalendarChoice[]>([]),[calendarId,setCalendarId]=useState(''),[includeOneOff,setIncludeOneOff]=useState(false);
 useEffect(()=>{live.current=true;return()=>{live.current=false;calendarToken.current=null;};},[]);
 async function enable(){
  if(pending.current)return;pending.current=true;setBusy(true);setMessage('');
  try{await loadGoogle();if(live.current)setReady(true);}catch(e){if(live.current)setMessage(e instanceof Error?e.message:'Google is unavailable.');}
  finally{pending.current=false;if(live.current)setBusy(false);}
 }
 async function read(next:GoogleService){
  if(pending.current||disabled)return;pending.current=true;setBusy(true);setMessage('');setRows([]);setSelected([]);setService(next);setCalendars([]);calendarToken.current=null;
  try{
   const token=await authoriseGoogle(next);
   if(next==='calendar'){
    const choices=await listGoogleCalendars(token);
    if(live.current){calendarToken.current=token;setCalendars(choices);setCalendarId(choices.find(item=>item.primary)?.id??choices[0]?.id??'');setIncludeOneOff(false);if(!choices.length)setMessage('No readable Google calendars were found.');}
    return;
   }
   const result=await reviewRows(next,token);
   if(live.current){setRows(result);if(!result.length)setMessage('No supported items were found.');}
  }catch(e){if(live.current)setMessage(e instanceof Error?e.message:'Google could not be connected.');}
  finally{pending.current=false;if(live.current)setBusy(false);}
 }
 async function readCalendar(){
  const token=calendarToken.current;
  if(!token||!calendarId||disabled||pending.current)return;
  calendarToken.current=null;pending.current=true;setBusy(true);setMessage('');setCalendars([]);
  try{const result=await reviewRows('calendar',token,calendarId,includeOneOff);if(live.current){setRows(result);if(!result.length)setMessage('No supported activities were found.');}}
  catch(e){if(live.current)setMessage(e instanceof Error?e.message:'Calendar could not be read.');}
  finally{pending.current=false;if(live.current)setBusy(false);}
 }
 const reviewed=merge(rows.filter(row=>selected.includes(row.key)));
 const tooMany=(reviewed.activities?.length??0)>40||(reviewed.subjects?.length??0)>30||(reviewed.tasks?.length??0)>100;
 async function apply(){
  if(!selected.length||tooMany||disabled||pending.current)return;
  pending.current=true;setBusy(true);setMessage('');
  try{const error=await onImport(reviewed);if(live.current){if(error)setMessage(error);else{setRows([]);setSelected([]);setMessage('Selected information added.');}}}
  catch{if(live.current)setMessage('Import could not be confirmed. Review your saved data before retrying.');}
  finally{pending.current=false;if(live.current)setBusy(false);}
 }
 return <section className="settings-stack" aria-label="Google imports" style={{width:'100%',textAlign:'left',marginTop:14}}>
  <strong>Import from Google</strong>
  <p className="small">Optional. Choose a Google account and review exactly what is added. Only selected information is saved; access tokens are not stored.</p>
  {!googleClientId?<p className="small">Google imports are not yet configured on this deployment.</p>:!ready?<NativeButton type="button" disabled={disabled||busy} onClick={()=>void enable()}>{busy?'Loading Google…':'Enable Google imports'}</NativeButton>:<div className="study-actions">
   {services.map(item=><NativeButton type="button" key={item} disabled={disabled||busy} onClick={()=>void read(item)}>{labels[item]}</NativeButton>)}
  </div>}
  {busy&&<p role="status">Waiting for Google or saving your selection…</p>}
  {calendars.length>0&&<div className="card section">
   <label>Choose calendar<NativeSelect value={calendarId} disabled={disabled||busy} onChange={event=>setCalendarId(event.currentTarget.value)}>{calendars.map(item=><option key={item.id} value={item.id}>{item.name}{item.primary?' (primary)':''}</option>)}</NativeSelect></label>
   <label><NativeInput type="checkbox" checked={includeOneOff} disabled={disabled||busy} onChange={event=>setIncludeOneOff(event.target.checked)}/> Include one-off appointments as well as recurring activities</label>
   <div className="study-actions"><NativeButton type="button" disabled={disabled||busy||!calendarId} onClick={()=>void readCalendar()}>Find activities</NativeButton><NativeButton type="button" onClick={()=>{calendarToken.current=null;setCalendars([]);}}>Cancel</NativeButton></div>
  </div>}
  {rows.length>0&&<div className="card section">
   <strong>Review {service?labels[service]:'Google'} information</strong>
   {service==='calendar'&&<p className="small">Timed activities from your selected calendar for the next 28 days. Choose actual dated occurrences (including fortnightly or monthly schedules), or an optional weekly copy where a consistent pattern was detected. This is not a permanent sync.</p>}
   {service==='classroom'&&<p className="small">Review class names and upcoming published assignments. Assignments marked turned in or returned by Google are excluded.</p>}
   <div style={{maxHeight:280,overflowY:'auto',display:'grid',gap:10}}>
    {rows.map(row=><label key={row.key} style={{display:'flex',gap:8,alignItems:'flex-start'}}><NativeInput type="checkbox" checked={selected.includes(row.key)} disabled={disabled||busy} onChange={event=>setSelected(old=>event.target.checked?[...old.filter(key=>!row.group||!rows.some(other=>other.key===key&&other.group===row.group)),row.key]:old.filter(key=>key!==row.key))}/><span><strong>{row.label}</strong><br/><span className="small">{row.detail}</span></span></label>)}
   </div>
   {tooMany&&<p role="status">Select fewer items (at most 40 calendar occurrences, 30 subjects and 100 tasks per import).</p>}
   <div className="study-actions"><NativeButton type="button" disabled={disabled||busy||tooMany||!selected.length} onClick={()=>void apply()}>Add selected ({selected.length})</NativeButton><NativeButton type="button" disabled={busy} onClick={()=>{setRows([]);setSelected([]);setMessage('');}}>Cancel</NativeButton></div>
  </div>}
  {message&&<p role="status">{message}</p>}
  <a href="https://myaccount.google.com/connections" target="_blank" rel="noreferrer" className="small">Manage Google permissions</a>
 </section>;
}
