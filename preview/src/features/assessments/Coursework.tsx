import {useEffect,useState} from 'react';
import {Button,Checkbox,SelectField,TextArea,TextInput} from '../../ui/controls';
import {type LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {dayLabel} from '../planner/planner-model';
import {courseworkSubjects,readCoursework,type CourseworkCommand} from './coursework-model';

type Save=(command:CourseworkCommand)=>Promise<boolean>;
type Draft={id?:string;subjectId:string;title:string;dueDate:string;notes:string};
export function Coursework({snapshot,save,revision,onPendingChange,blocked=false}:{snapshot:LegacyStudySnapshot;save?:Save;revision?:string|undefined;onPendingChange?:((pending:boolean)=>void)|undefined;blocked?:boolean}){
 const courses=readCoursework(snapshot),subjects=courseworkSubjects(snapshot);
 const [draft,setDraft]=useState<Draft|null>(null),[milestone,setMilestone]=useState<{id:string;label:string;dueDate:string}|null>(null);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const [base,setBase]=useState(revision);
 const pending=!!draft||!!milestone||busy,stale=(!!draft||!!milestone)&&base!==revision;
 useEffect(()=>{onPendingChange?.(pending);return()=>onPendingChange?.(false);},[pending,onPendingChange]);
 async function commit(command:CourseworkCommand){
  if(!save||busy||blocked||stale)return false;
  setBusy(true);setMessage('');
  try{const ok=await save(command);setMessage(ok?'Coursework change saved.':'Save not confirmed. Review account status before retrying.');return ok;}
  catch{setMessage('Coursework change could not be saved.');return false;}finally{setBusy(false);}
 }
 return <section className="sl-card sl-stack" aria-label="Exam tasks and coursework"><h2>Exam tasks and coursework</h2>
  {save&&<><p className="sl-help">Milestones create linked planner tasks with a 45-minute estimate. Completing a milestone updates its linked task. Removing a milestone or coursework also removes its linked tasks after confirmation.</p><Button disabled={busy||blocked||!!draft||!!milestone||!subjects.length} onClick={()=>{setBase(revision);setDraft({subjectId:subjects[0]?.id??'',title:'',dueDate:'',notes:''});}}>Add coursework</Button></>}
  {draft&&<form className="sl-card sl-stack" onSubmit={async e=>{e.preventDefault();if(await commit({kind:'save',...draft}))setDraft(null);}}>
   <h3>{draft.id?'Edit coursework':'New coursework'}</h3>
   <SelectField label="Coursework subject" options={subjects} value={draft.subjectId} onChange={v=>setDraft({...draft,subjectId:v})} disabled={busy||!!courses.find(c=>c.id===draft.id)?.milestones.length}/>
   <TextInput label="Coursework title" value={draft.title} maxLength={160} required disabled={busy} onChange={e=>setDraft({...draft,title:e.target.value})}/>
   <TextInput label="Coursework deadline" type="date" value={draft.dueDate} disabled={busy} onChange={e=>setDraft({...draft,dueDate:e.target.value})}/>
   <TextArea label="Coursework notes" value={draft.notes} maxLength={5000} disabled={busy} onChange={e=>setDraft({...draft,notes:e.target.value})}/>
   <div className="sl-row"><Button type="submit" disabled={busy||blocked||stale||!draft.title.trim()||!draft.subjectId}>Save coursework</Button><Button variant="outline" disabled={busy} onClick={()=>setDraft(null)}>Cancel</Button></div>
  </form>}
  {!courses.length&&<p>None recorded.</p>}
  {courses.map(c=><article className="sl-card sl-stack" key={c.key}><h3>{c.title}</h3><span>{[c.subject,c.dueDate?dayLabel(c.dueDate):'No deadline',c.done?'Complete':'Incomplete'].join(' · ')}</span>{c.notes&&<p>{c.notes}</p>}
   {save&&c.editable&&<div className="sl-row"><Checkbox label={'Complete '+c.title} checked={c.done} disabled={busy||blocked||!!draft||!!milestone} onChange={done=>void commit({kind:'complete',id:c.id,done})}/><Button variant="outline" disabled={busy||blocked||!!draft||!!milestone} onClick={()=>{setBase(revision);setDraft({id:c.id,subjectId:c.subjectId,title:c.title,dueDate:c.dueDate??'',notes:c.notes});}}>Edit coursework</Button><Button variant="danger" disabled={busy||blocked||!!draft||!!milestone} aria-label={'Delete coursework '+c.title} onClick={()=>{if(window.confirm('Delete '+c.title+' and its linked planner tasks?'))void commit({kind:'delete',id:c.id});}}>Delete</Button></div>}
   {c.milestones.length>0&&<><progress max={c.milestones.length} value={c.milestones.filter(m=>m.done).length}/><ul>{c.milestones.map(m=><li key={m.key}><div className="sl-row">{save&&c.editable&&m.editable?<Checkbox label={m.label} checked={m.done} disabled={busy||blocked||!!draft||!!milestone} onChange={done=>void commit({kind:'complete-milestone',id:c.id,milestoneId:m.id,done})}/>:<span>{m.done?'✓ ':''}{m.label}</span>}{m.dueDate&&<span className="sl-help">{dayLabel(m.dueDate)}</span>}{save&&c.editable&&m.editable&&<Button size="sm" variant="danger" disabled={busy||blocked||!!draft||!!milestone} aria-label={'Delete milestone '+m.label} onClick={()=>{if(window.confirm('Delete '+m.label+' and its linked planner task?'))void commit({kind:'delete-milestone',id:c.id,milestoneId:m.id});}}>Delete</Button>}</div></li>)}</ul></>}
   {save&&c.editable&&(milestone?.id===c.id?<form className="sl-stack" onSubmit={async e=>{e.preventDefault();if(await commit({kind:'add-milestone',...milestone}))setMilestone(null);}}><TextInput label="Milestone title" value={milestone.label} maxLength={160} required disabled={busy} onChange={e=>setMilestone({...milestone,label:e.target.value})}/><TextInput label="Milestone deadline" type="date" required value={milestone.dueDate} disabled={busy} onChange={e=>setMilestone({...milestone,dueDate:e.target.value})}/><div className="sl-row"><Button type="submit" disabled={busy||blocked||stale||!milestone.label.trim()||!milestone.dueDate}>Save milestone</Button><Button variant="outline" disabled={busy} onClick={()=>setMilestone(null)}>Cancel</Button></div></form>:<Button variant="outline" disabled={busy||blocked||!!milestone||!!draft} onClick={()=>{setBase(revision);setMilestone({id:c.id,label:'',dueDate:c.dueDate??''});}}>Add milestone</Button>)}
  </article>)}
  {stale&&<p role="status">Account data changed. Cancel and reopen the coursework form before saving.</p>}
  {message&&<p role="status">{message}</p>}
 </section>;
}
