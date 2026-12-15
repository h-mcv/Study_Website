import {useState} from 'react';
import {NativeButton,NativeInput} from '../../ui/native-controls';
import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {googleDiscovery} from './google-background-model';
import {weeklyActivity,type GoogleActivity} from './google-integrations';
import type {GoogleImport} from './google-import';
import type {GoogleBackground} from './use-google-background';

type Suggestion={key:string;title:string;detail:string;activities:GoogleActivity[]};
export function calendarSuggestions(background:GoogleBackground,snapshot:LegacyStudySnapshot):Suggestion[]{
 const reviewed=new Set(Array.isArray(snapshot.settings.googleBackgroundCalendarReviewed)?snapshot.settings.googleBackgroundCalendarReviewed:[]);
 const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Dublin'});
 const groups=new Map<string,GoogleActivity[]>();
 for(const connection of background.connections)for(const activity of googleDiscovery(connection).activities){
  if(activity.date<today||reviewed.has(activity.series))continue;
  groups.set(activity.series,[...groups.get(activity.series)??[],activity]);
 }
 return [...groups].flatMap(([key,events])=>{
  const first=events[0];if(!first)return [];
  const weekly=weeklyActivity(events);
  return [{key,title:first.title,detail:weekly?(weekly.weeklyDays??[]).map(day=>['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][day]).join(', ')+' · '+weekly.start+'–'+weekly.end+' · repeat weekly during term':events.map(e=>e.date+' '+e.start+'–'+e.end).join(' · '),activities:weekly?[weekly]:events}];
 }).slice(0,100);
}
export function GoogleBackgroundPanel({background,snapshot,stage,disabled=false,onImport}:{background:GoogleBackground;snapshot:LegacyStudySnapshot;stage:'profile'|'timetable'|'settings';disabled?:boolean;onImport:(review:GoogleImport)=>Promise<string>|string}){
 const [selected,setSelected]=useState<string[]>([]),[subjects,setSubjects]=useState<string[]>([]),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const [locallyReviewed,setLocallyReviewed]=useState<string[]>([]);
 const suggestions=calendarSuggestions(background,snapshot).filter(row=>!locallyReviewed.includes(row.key));
 const currentSubjects=Array.isArray(snapshot.subjects)?snapshot.subjects.filter(isRecord).map(row=>String(row.name??'').trim().toLowerCase()):[];
 const possibleSubjects=[...new Set(background.connections.flatMap(connection=>googleDiscovery(connection).subjects))].filter(name=>!currentSubjects.includes(name.trim().toLowerCase())&&!locallyReviewed.includes('subject:'+name));
 const selectedRows=suggestions.filter(row=>selected.includes(row.key));
 const selectedSubjects=possibleSubjects.filter(name=>subjects.includes(name));
 const activities=selectedRows.flatMap(row=>row.activities);
 const selectedCount=selectedRows.length+selectedSubjects.length;
 const tooMany=activities.length>40||selectedSubjects.length>30;
 async function apply(dismiss=false){
  if(disabled||busy||!selectedCount||!dismiss&&tooMany)return;
  setBusy(true);setMessage('');
  try{
   const keys=selectedRows.map(row=>row.key);
   const review:GoogleImport=dismiss?{reviewedCalendarKeys:keys}:{activities,subjects:selectedSubjects,reviewedCalendarKeys:keys};
   const result=await onImport(review);
   if(result)setMessage(result);else{
    setLocallyReviewed(old=>[...old,...keys,...selectedSubjects.map(name=>'subject:'+name)]);
    setSelected([]);setSubjects([]);setMessage(dismiss?'Selected calendar suggestions dismissed.':'Selected suggestions added.');
   }
  }catch{setMessage('Could not confirm the changes. Review your saved data before retrying.');}
  finally{setBusy(false);}
 }
 if(!background.enabled)return null;
 const connected=background.connections.filter(row=>row.status==='connected').length;
 const reviewOnly=stage==='timetable'&&snapshot.settings.onboarded===true;
 if(reviewOnly&&!suggestions.length&&!possibleSubjects.length)return null;
 return <section className="settings-stack" aria-label="Google connection" style={{width:'100%',textAlign:'left'}}>
  {!reviewOnly&&<>
   <div className="settings-row"><div><strong>Google</strong><p className="small">{connected?connected+' connected account'+(connected===1?'':'s'):background.loaded?'Not connected':'Checking connection…'}</p></div>
    <NativeButton type="button" className="button primary" disabled={disabled||background.connecting||!background.configured} onClick={()=>void background.connect()}>{background.connecting?'Connecting…':connected?'Connect another Google account':'Connect Google'}</NativeButton>
   </div>
   <p className="small">One Google permission screen. StudyLC then checks your permitted profile, recurring activities, Classroom assignments, grades and Google Tasks automatically. Calendar activities and new subjects are added only after you approve them. Matching homework and grades are imported automatically when the workspace is open.</p>
   {background.loaded&&!background.configured&&<p className="small">Google connection is not configured on this deployment.</p>}
   {background.message&&<p role="status">{background.message}</p>}
   {stage==='settings'&&background.connections.map((row,index)=>{
    const data=googleDiscovery(row),name=[data.profile.firstName,data.profile.lastName].filter(Boolean).join(' ')||'Google account '+(index+1);
    const errors=Array.isArray(row.snapshot.errors)?row.snapshot.errors:[];
    return <div key={row.id} className="settings-row"><div><strong>{name}</strong><p className="small">{row.status==='reconnect'?'Permission expired — reconnect':row.status==='error'?'Temporary refresh error':errors.length?'Connected · some permissions or services unavailable':'Connected · automatic refresh'}</p><p className="small">Last connection update: {new Date(row.updated_at).toLocaleString('en-IE')}</p></div><NativeButton type="button" disabled={disabled||background.connecting} onClick={()=>void background.disconnect(row.id)}>Disconnect</NativeButton></div>;
   })}
  </>}
  {stage!=='profile'&&(suggestions.length>0||possibleSubjects.length>0)&&<div className="card section">
   <strong>Suggested additions from Google</strong>
   <p className="small">Choose recurring activities and class names you recognise. Nothing on this list is added without your approval.</p>
   <div style={{maxHeight:280,overflowY:'auto',display:'grid',gap:10}}>
    {suggestions.map(row=><label key={row.key} style={{display:'flex',gap:8,alignItems:'flex-start'}}><NativeInput type="checkbox" checked={selected.includes(row.key)} disabled={disabled||busy} onChange={event=>setSelected(old=>event.target.checked?[...old,row.key]:old.filter(key=>key!==row.key))}/><span><strong>{row.title}</strong><br/><span className="small">{row.detail}</span></span></label>)}
    {possibleSubjects.map(name=><label key={'subject:'+name}><NativeInput type="checkbox" checked={subjects.includes(name)} disabled={disabled||busy} onChange={event=>setSubjects(old=>event.target.checked?[...old,name]:old.filter(value=>value!==name))}/> {name} <span className="small">· Classroom subject</span></label>)}
   </div>
   {tooMany&&<p role="status">Choose fewer suggestions (up to 40 occurrences and 30 subjects).</p>}
   <div className="study-actions"><NativeButton type="button" disabled={disabled||busy||!selectedCount||tooMany} onClick={()=>void apply()}>Add selected ({selectedCount})</NativeButton><NativeButton type="button" disabled={disabled||busy||!selectedRows.length||!!selectedSubjects.length} onClick={()=>void apply(true)}>Dismiss selected activities</NativeButton></div>
  </div>}
  {message&&<p role="status">{message}</p>}
 </section>;
}
