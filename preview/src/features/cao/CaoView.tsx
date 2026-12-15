import {localPath} from '../../pages-path';
import { useContext, useMemo, useState, lazy, Suspense } from 'react';
import {ParityContext} from '../../parity/presentation';
import {LegacyDialog} from '../../parity/LegacyDialog';
import {NativeButton,NativeInput} from '../../ui/native-controls';
import '../planner/legacy-timetable.css';
import { Button, TextInput, TextArea } from '../../ui/controls';
import { type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { readCaoPlan, type Course, type CourseCommand } from './cao-records.ts';
import {upcomingCaoDeadlines,caoDeadlineSource} from './cao-deadlines';
import {todayInIreland} from '../assessments/assessment-model';

import type {createStudyAiJson} from '../../data/study-ai-json';
const UniversityTools=lazy(()=>import('./UniversityTools').then(m=>({default:m.UniversityTools})));
type CaoViewProps={snapshot:LegacyStudySnapshot;saveCourse?:((command:CourseCommand)=>Promise<boolean>)|undefined;searchTarget?:{id:string;close:()=>void}|undefined;aiRequest?:ReturnType<typeof createStudyAiJson>|undefined};
export function CaoView(props:CaoViewProps){
 if(!props.searchTarget&&typeof window!=='undefined'&&/^\/university-tools\/?$/.test(localPath(window.location.pathname)))return <Suspense fallback={<p role="status">Loading university tools…</p>}><UniversityTools snapshot={props.snapshot} saveCourse={props.saveCourse} aiRequest={props.aiRequest} resources={<CaoPlanner {...props} resourcesOnly/>}/></Suspense>;
 return <CaoPlanner {...props}/>;
}
const blank={code:'',name:'',points:'',notes:''};
function CaoPlanner({snapshot,saveCourse,searchTarget,resourcesOnly=false}:CaoViewProps&{resourcesOnly?:boolean}){
 const parity=!!useContext(ParityContext);const [formOpen,setFormOpen]=useState(!!searchTarget);
 const plan=useMemo(()=>readCaoPlan(snapshot),[snapshot]);const selected=plan.courses.find(row=>row.id===searchTarget?.id);
 const [draft,setDraft]=useState(()=>selected?{code:selected.code,name:selected.name,points:selected.lastYearPoints===null?'':String(selected.lastYearPoints),notes:selected.notes}:blank);const [editing,setEditing]=useState<string|null>(selected?.id??null);const [busy,setBusy]=useState(false);const [message,setMessage]=useState('');
 const deadlines=upcomingCaoDeadlines(todayInIreland());
 const result=plan.result;const comparable=result&&result.eligible>=6?result.points:null;
 function edit(course:Course){setDraft({code:course.code,name:course.name,points:course.lastYearPoints===null?'':String(course.lastYearPoints),notes:course.notes});setEditing(course.id);setFormOpen(true);}
 async function commit(command:CourseCommand){
  if(!saveCourse||busy)return false;setBusy(true);setMessage('');
  try{const ok=await saveCourse(command);if(!ok)setMessage('The change was not confirmed. Review the account status.');return ok;}catch{setMessage('Course change could not be saved.');return false;}finally{setBusy(false);}
 }
 function closeForm(){if(busy)return;searchTarget?.close();setDraft(blank);setEditing(null);setFormOpen(false);}
 async function submit(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(await commit({kind:'save',...(editing?{id:editing}:{}),code:draft.code,name:draft.name,lastYearPoints:draft.points.trim()?Number(draft.points):null,notes:draft.notes})){
   searchTarget?.close();setDraft(blank);setEditing(null);setFormOpen(false);
  }
 }
 const courseForm=parity?<form className="parity-cao-form" onSubmit={submit}>
  <header className="tt-dialog-head"><h2>{editing?'Edit course':'Add a course'}</h2><NativeButton type="button" className="button icon" aria-label="Close" disabled={busy} onClick={closeForm}>×</NativeButton></header>
  <div className="tt-dialog-body tt-form-grid">
   <label className="tt-field">CAO code<NativeInput value={draft.code} placeholder="e.g. TR071" onChange={event=>setDraft({...draft,code:event.currentTarget.value})} required maxLength={20} disabled={busy}/></label>
   <label className="tt-field">Course name<NativeInput value={draft.name} placeholder="e.g. Law" onChange={event=>setDraft({...draft,name:event.currentTarget.value})} required maxLength={200} disabled={busy}/></label>
   <label className="tt-field">Last year's points<NativeInput type="number" min={0} max={625} step={1} value={draft.points} placeholder="e.g. 489" onChange={event=>setDraft({...draft,points:event.currentTarget.value})} disabled={busy}/></label>
   <label className="tt-field tt-form-full">Notes<NativeInput value={draft.notes} placeholder="Optional — e.g. reach, backup, open day booked" onChange={event=>setDraft({...draft,notes:event.currentTarget.value})} maxLength={3000} disabled={busy}/></label>
   {message&&<p role="status" className="tt-form-full">{message}</p>}
  </div>
  <footer className="tt-dialog-foot"><NativeButton type="button" className="button" disabled={busy} onClick={closeForm}>Cancel</NativeButton><NativeButton type="submit" className="button primary" disabled={busy}>Save</NativeButton></footer>
 </form>:<form className="sl-card sl-stack" onSubmit={submit}>
    <h4>{editing?'Edit choice':'Add a course'}</h4>
    <TextInput label="CAO code" value={draft.code} onChange={e=>setDraft({...draft,code:e.target.value})} required maxLength={20} disabled={busy}/>
    <TextInput label="Course name" value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})} required maxLength={200} disabled={busy}/>
    <TextInput label="Previous-year points" type="number" min={0} max={625} step={1} value={draft.points} onChange={e=>setDraft({...draft,points:e.target.value})} disabled={busy}/>
    <TextArea label="Notes" value={draft.notes} onChange={e=>setDraft({...draft,notes:e.target.value})} maxLength={3000} disabled={busy}/>
    <div className="sl-row"><Button type="submit" disabled={busy||!draft.code.trim()||!draft.name.trim()}>Save choice</Button>{(editing||parity)&&<Button variant="ghost" disabled={busy} onClick={closeForm}>{parity?'Cancel':'Cancel edit'}</Button>}</div>
  </form>;
 if(searchTarget)return <LegacyDialog label="Edit course" close={closeForm}>{selected?courseForm:<p>This course could not be opened.</p>}{!parity&&message&&<p role="status">{message}</p>}</LegacyDialog>;
 if(parity)return <section className="parity-landing parity-cao sl-stack" aria-label="Saved CAO planner">
  <div className="page-header"><p className="muted">{resourcesOnly?'Deadlines and your CAO points trajectory.':'Deadlines, your trajectory, and a shortlist to track.'}</p></div>
  <section className="card section" aria-label="Your CAO trajectory"><h2>Your CAO trajectory</h2>{comparable!==null?<p>Current best-6 total: <strong>{comparable} points</strong>{plan.target!==null?' · Target: '+plan.target:''}</p>:<p className="empty">No complete graded exam or mock yet — once you log one, your trajectory shows here.</p>}{result&&result.eligible<6&&<p className="small">Partial recorded total: {result.points} points from {result.eligible} eligible sittings. This is not a full six-subject estimate.</p>}</section>
  <section className="card section" aria-label="Deadlines"><h2>Deadlines</h2><div className="list">{deadlines.length?deadlines.map(d=><div className="topic-row" key={d.date}><span>{new Intl.DateTimeFormat('en-IE',{weekday:'short',month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(d.date+'T00:00:00Z'))}</span><span className="small">{d.hard?'❗ ':''}{d.label}</span></div>):<p className="empty">No verified upcoming dates in the current catalogue.</p>}</div><p className="small">2027 application cycle · deadlines at 17:00 Irish time. <a href={caoDeadlineSource} target="_blank" rel="noreferrer">Official CAO deadline and fee table</a></p></section>
  {!resourcesOnly&&<><section className="card section" aria-label="Course shortlist"><h2>Course shortlist</h2><p className="small">Add courses you're considering — code, name, and last year's points. This compares your current trajectory against last year's requirement, a rough guide, not a prediction. Order courses by your real preference, not by points.</p><div className="list">{plan.courses.length?plan.courses.map((c,i)=><div className="cao-course-row" key={c.id}>
   {saveCourse&&<div className="parity-cao-arrows"><NativeButton type="button" className="button ghost" disabled={busy||i===0} aria-label={'Move '+c.name+' up'} onClick={()=>void commit({kind:'move',id:c.id,direction:-1})}>▲</NativeButton><NativeButton type="button" className="button ghost" disabled={busy||i===plan.courses.length-1} aria-label={'Move '+c.name+' down'} onClick={()=>void commit({kind:'move',id:c.id,direction:1})}>▼</NativeButton></div>}
   <div className="parity-course-name"><strong>{i+1}. {c.name}</strong><div className="small">{c.code} · {c.lastYearPoints===null?'No saved previous-year points':c.lastYearPoints+' pts last year'}{c.notes?' · '+c.notes:''}</div></div>
   {comparable!==null&&c.lastYearPoints!==null&&<CourseMatch difference={comparable-c.lastYearPoints}/>}
   {saveCourse&&<><NativeButton type="button" className="button ghost" disabled={busy} aria-label={'Edit '+c.name} onClick={()=>edit(c)}>Edit</NativeButton><NativeButton type="button" className="button ghost danger" disabled={busy||formOpen} aria-label={'Remove '+c.name} onClick={()=>{if(window.confirm('Remove '+c.name+' from your saved CAO shortlist?'))void commit({kind:'delete',id:c.id});}}>Delete</NativeButton></>}
  </div>):<p className="empty">No courses added yet.</p>}</div>
  {saveCourse&&<NativeButton type="button" className="button primary" disabled={busy||formOpen} onClick={()=>{setDraft(blank);setEditing(null);setFormOpen(true);}}>+ Add a course</NativeButton>}</section>
  {saveCourse&&formOpen&&<LegacyDialog label={editing?'Edit course':'Add a course'} close={closeForm}>{courseForm}</LegacyDialog>}
  {!formOpen&&message&&<p role="status">{message}</p>}</>}
 </section>;
 return <section className="sl-ui sl-tool sl-stack" aria-label="Saved CAO planner">
  <h3>CAO planning</h3>
  <div className="sl-card sl-stack"><h4>Recorded results</h4>{result?<><div className="sl-metric">{result.points} points</div><p>{result.label} · {result.date} · {result.eligible} eligible sittings</p>{result.eligible<6&&<p className="sl-help">Partial total, not a full six-subject points estimate.</p>}</>:<p>No complete saved LC or mock results are available.</p>}{plan.target!==null&&<p>Saved target: {plan.target} points</p>}<p className="sl-help">Historical results only. Course cut-offs and entry requirements can change; points alone do not establish eligibility.</p></div>
  {!resourcesOnly&&<><div className="sl-card sl-stack"><h4>Course shortlist</h4><p>Saved preference order. Do not rank courses by points alone.</p>
   {plan.courses.length===0&&<p>No saved courses.</p>}
   {plan.courses.map((c,i)=><div className="class-record-row" key={c.id}><strong>{i+1}. {c.name}</strong><span>{c.code} · {c.lastYearPoints===null?'No saved previous-year points':c.lastYearPoints+' previous-year points'}</span>{c.notes&&<p>{c.notes}</p>}
   {comparable!==null&&c.lastYearPoints!==null&&<span className="sl-help">Recorded total: {Math.abs(comparable-c.lastYearPoints)} points {comparable>=c.lastYearPoints?'at or above':'below'} the saved previous-year figure.</span>}
   {saveCourse&&<div className="sl-row"><Button size="sm" variant="outline" disabled={busy||i===0} aria-label={'Move '+c.name+' up'} onClick={()=>void commit({kind:'move',id:c.id,direction:-1})}>↑</Button><Button size="sm" variant="outline" disabled={busy||i===plan.courses.length-1} aria-label={'Move '+c.name+' down'} onClick={()=>void commit({kind:'move',id:c.id,direction:1})}>↓</Button><Button size="sm" variant="outline" disabled={busy} onClick={()=>edit(c)}>Edit course</Button><Button size="sm" variant="danger" disabled={busy||editing!==null} aria-label={'Remove '+c.name} onClick={()=>{if(window.confirm('Remove '+c.name+' from your saved CAO shortlist?'))void commit({kind:'delete',id:c.id});}}>Remove</Button></div>}
   </div>)}
  </div>
  {saveCourse&&courseForm}
  {message&&<p role="status">{message}</p>}</>}
  <div className="sl-card sl-stack"><h4>Application deadlines</h4>{deadlines.length?<><p>2027 application cycle · deadlines at 17:00 Irish time.</p><ul>{deadlines.map(d=><li key={d.date}><strong>{d.date}</strong> · {d.label}</li>)}</ul></>:<p>No verified upcoming dates in the current catalogue.</p>}<p>Dates and restrictions can change. Confirm the deadlines for your own application cycle.</p><a href={caoDeadlineSource} target="_blank" rel="noreferrer">Official CAO deadline and fee table</a></div>
 </section>;
}

function CourseMatch({difference}:{difference:number}){
 if(difference>=20)return <span className="pill good">Comfortably above last year</span>;
 if(difference>=-20)return <span className="pill mixed">Close — could go either way</span>;
 return <span className="pill attention">Below last year — a reach</span>;
}
