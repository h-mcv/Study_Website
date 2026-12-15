import {useEffect,useRef,useState} from 'react';
import {NativeButton,NativeInput,NativeSelect} from '../../ui/native-controls';
import type {LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {authoriseGoogle,googleClientId,loadGoogle} from './google-integrations';
import {buildGoogleExport,exportGoogleCalendar,type ExportKind} from './google-calendar-export';
const choices:{kind:ExportKind;label:string}[]=[{kind:'study',label:'Study sessions'},{kind:'class',label:'Classes'},{kind:'activity',label:'Activities'},{kind:'task',label:'Homework and tasks'},{kind:'exam',label:'Exams'}];
export function GoogleCalendarExport({snapshot,disabled,isCurrent}:{snapshot:LegacyStudySnapshot;disabled:boolean;isCurrent:()=>boolean}){
 const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const [days,setDays]=useState(7),[kinds,setKinds]=useState<ExportKind[]>(['study','task','exam']),[open,setOpen]=useState(false);
 const mounted=useRef(true),pending=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 const from=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Dublin'});
 const events=open?buildGoogleExport(snapshot,from,days,kinds):[];
 async function prepare(){
  if(disabled||pending.current)return;pending.current=true;setBusy(true);setMessage('');
  try{await loadGoogle();if(mounted.current){setReady(true);setOpen(true);}}catch(e){if(mounted.current)setMessage(e instanceof Error?e.message:'Google is unavailable.');}
  finally{pending.current=false;if(mounted.current)setBusy(false);}
 }
 async function publish(){
  if(disabled||pending.current||!ready||!isCurrent()||!events.length||events.length>300)return;
  pending.current=true;setBusy(true);setMessage('');
  try{
   const token=await authoriseGoogle('calendar-export');
   const result=await exportGoogleCalendar(token,events,()=>mounted.current&&isCurrent());
   if(mounted.current){setOpen(false);setMessage(result.saved===result.total?'Created a new Google calendar with '+result.saved+' events.':'Created a new calendar but only added '+result.saved+' of '+result.total+' events. Review or delete the partial calendar in Google before retrying.');}
  }catch(e){if(mounted.current)setMessage(e instanceof Error?e.message:'Export could not be confirmed. Check Google Calendar before retrying.');}
  finally{pending.current=false;if(mounted.current)setBusy(false);}
 }
 if(!googleClientId)return null;
 return <section className="settings-stack" aria-label="Export to Google Calendar">
  <strong>Export to Google Calendar</strong>
  <p className="small">Create a new, separate StudyLC calendar containing a copy of your selected schedule. Existing calendars are not modified; this is a one-time export.</p>
  {!open?<NativeButton type="button" disabled={disabled||busy} onClick={()=>void prepare()}>Prepare calendar export</NativeButton>:<>
   <label>Export period <NativeSelect value={days} disabled={disabled||busy} onChange={event=>setDays(Number(event.currentTarget.value))}><option value={7}>Next 7 days</option><option value={14}>Next 14 days</option><option value={28}>Next 28 days</option></NativeSelect></label>
   {choices.map(({kind,label})=><label key={kind}><NativeInput type="checkbox" checked={kinds.includes(kind)} disabled={disabled||busy} onChange={event=>setKinds(old=>event.target.checked?[...old,kind]:old.filter(x=>x!==kind))}/> {label}</label>)}
   <p>{events.length} events to export{events.length>300?' — select a shorter period or fewer categories.':''}</p>
   <div style={{maxHeight:180,overflowY:'auto'}}>{events.map((event,i)=><div key={event.key+':'+i} className="small">{'date' in event.start?event.start.date:event.start.dateTime.replace('T',' ').slice(0,16)} · {event.summary}</div>)}</div>
   <NativeButton type="button" disabled={disabled||busy||!events.length||events.length>300} onClick={()=>void publish()}>Authorise and create new calendar</NativeButton>
   <NativeButton type="button" disabled={busy} onClick={()=>setOpen(false)}>Cancel</NativeButton>
  </>}
  {busy&&<p role="status">Waiting for Google or creating calendar…</p>}{message&&<p role="status">{message}</p>}
 </section>;
}
