import {useEffect,useState} from 'react';
import {NativeButton,NativeInput,NativeSelect,NativeTextArea} from '../../ui/native-controls';
import {type LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {AssessmentDialog} from './AssessmentDialog';
import {assessmentDate,assessmentSubject} from './legacy-assessment-display';
import {courseworkSubjects,readCoursework,type CourseworkCommand} from './coursework-model';

const projectInfo={
 art:['Practical Portfolio',true],music:['Practical Performance / Composition',false],
 'home-economics':['Food Studies Journal / Project',true],lcvp:['Portfolio Submission / Interview',false],
 history:['Research Study Report (RSR)',true],economics:['Research Study Project',true],
 'politics-society':['Active Citizenship Portfolio',true],engineering:['Practical / CAD Project',true],
 'construction-studies':['Practical Project',true],'computer-science':['Programming Portfolio',true],
 biology:['Additional Assessment Component',true],chemistry:['Additional Assessment Component',true],physics:['Additional Assessment Component',true],
 'religious-education':['Research Study / Coursework',true]
} as const;
function project(snapshot:LegacyStudySnapshot,id:string){
 const key=assessmentSubject(snapshot,id)?.taxonomyId;
 return typeof key==='string'&&Object.hasOwn(projectInfo,key)?projectInfo[key as keyof typeof projectInfo]:undefined;
}
type Draft={id?:string;subjectId:string;title:string;dueDate:string;notes:string};
export function LegacyCoursework({snapshot,save,onPendingChange,searchTarget}:{snapshot:LegacyStudySnapshot;save?:(command:CourseworkCommand)=>Promise<boolean>;onPendingChange:(pending:boolean)=>void;searchTarget?:{id:string;close:()=>void}}){
 const courses=readCoursework(snapshot).sort((a,b)=>(a.dueDate??'9999').localeCompare(b.dueDate??'9999'));
 const subjects=courseworkSubjects(snapshot).filter(s=>project(snapshot,s.id));
 const [draft,setDraft]=useState<Draft|null>(()=>{const course=courses.find(item=>item.id===searchTarget?.id&&item.editable);return course?{id:course.id,subjectId:course.subjectId,title:course.title,dueDate:course.dueDate??'',notes:course.notes}:null;}),[noSubjects,setNoSubjects]=useState(false);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const [milestoneLabel,setMilestoneLabel]=useState(''),[milestoneDate,setMilestoneDate]=useState('');
 const current=draft?.id?courses.find(c=>c.id===draft.id):undefined;
 const option=draft?project(snapshot,draft.subjectId):undefined;
 const pending=!!draft||busy;
 useEffect(()=>{onPendingChange(pending);return()=>onPendingChange(false);},[pending,onPendingChange]);
 function close(){if(busy)return;searchTarget?.close();setDraft(null);setMessage('');setMilestoneLabel('');setMilestoneDate('');}
 function add(){
  const subject=subjects[0];
  if(!subject){setNoSubjects(true);return;}
  setMessage('');setDraft({subjectId:subject.id,title:project(snapshot,subject.id)?.[0]??'',dueDate:'',notes:''});
 }
 async function commit(command:CourseworkCommand){
  if(!save||busy)return false;
  setBusy(true);setMessage('');
  try{
   const ok=await save(command);
   if(!ok)setMessage('Save not confirmed. Review account status before retrying.');
   return ok;
  }catch{setMessage('Coursework change could not be saved.');return false;}finally{setBusy(false);}
 }
 const editor=draft&&<AssessmentDialog title={current?'Edit exam task':'Add exam task'} close={close} busy={busy} actions={<>
   <NativeButton type="button" className="button" onClick={close} disabled={busy}>Cancel</NativeButton>
   {current&&<NativeButton type="button" className="button ghost" disabled={busy} onClick={()=>void commit({kind:'complete',id:current.id,done:!current.done})}>{current.done?'Mark not done':'Mark done'}</NativeButton>}
   <NativeButton type="submit" className="button primary" form="assessment-coursework-form" disabled={busy}>Save</NativeButton>
  </>}>
   <form id="assessment-coursework-form" className="form-grid" onSubmit={async e=>{e.preventDefault();if(await commit({kind:'save',...draft})){searchTarget?.close();setDraft(null);setMessage('');}}}>
    <div className="field span-2"><label htmlFor="assessment-coursework-subject">Subject</label><NativeSelect id="assessment-coursework-subject" value={draft.subjectId} disabled={busy||!!current?.milestones.length} onChange={e=>{const subjectId=e.target.value;setDraft({...draft,subjectId,title:current?draft.title:project(snapshot,subjectId)?.[0]??''});}}>
     {current&&!subjects.some(s=>s.id===current.subjectId)&&<option value={current.subjectId}>{current.subject}</option>}{subjects.map(s=><option key={s.id} value={s.id}>{s.label} — {project(snapshot,s.id)?.[0]}</option>)}
    </NativeSelect></div>
    <div className="field span-2"><label htmlFor="assessment-coursework-title">Title</label><NativeInput id="assessment-coursework-title" value={draft.title} placeholder="e.g. Portfolio — final pieces" required maxLength={160} disabled={busy} onChange={e=>setDraft({...draft,title:e.target.value})}/></div>
    <div className="field span-2"><label htmlFor="assessment-coursework-date">{option?.[1]?'Final due date':'Date'}</label><NativeInput id="assessment-coursework-date" type="date" value={draft.dueDate} disabled={busy} onChange={e=>setDraft({...draft,dueDate:e.target.value})}/></div>
    {(option?.[1]||!!current?.milestones.length)&&<div className="field span-2"><h3>Milestones</h3><div className="list">
     {current?.milestones.length?current.milestones.map(m=><div key={m.key} className="topic-row">
      <span>{m.done?'✓ ':''}{m.label}</span><span className="small">{m.dueDate?assessmentDate(m.dueDate):''}</span>
      <NativeButton type="button" className="button ghost" disabled={busy||!m.editable} onClick={()=>void commit({kind:'complete-milestone',id:current.id,milestoneId:m.id,done:!m.done})}>{m.done?'Undo':'Done'}</NativeButton>
      <NativeButton type="button" className="button ghost danger" disabled={busy||!m.editable} aria-label={'Delete milestone '+m.label} onClick={()=>{if(window.confirm('Delete '+m.label+' and its linked planner task?'))void commit({kind:'delete-milestone',id:current.id,milestoneId:m.id});}}>×</NativeButton>
     </div>):<p className="empty">No milestones yet.</p>}
    </div>{current?<div className="form-grid assessment-topics"><NativeInput aria-label="Milestone title" placeholder="e.g. First draft" value={milestoneLabel} maxLength={160} disabled={busy} onChange={e=>setMilestoneLabel(e.target.value)}/><NativeInput type="date" aria-label="Milestone date" value={milestoneDate} disabled={busy} onChange={e=>setMilestoneDate(e.target.value)}/>
     <NativeButton type="button" className="button span-2" disabled={busy||!milestoneLabel.trim()||!milestoneDate} onClick={async()=>{if(await commit({kind:'add-milestone',id:current.id,label:milestoneLabel,dueDate:milestoneDate})){setMilestoneLabel('');setMilestoneDate('');}}}>+ Add milestone</NativeButton>
    </div>:<p className="small">Save the task first, then add milestones — each becomes a real task that feeds into study scheduling.</p>}</div>}
    <div className="field span-2"><label htmlFor="assessment-coursework-notes">Notes</label><NativeTextArea id="assessment-coursework-notes" value={draft.notes} placeholder="Optional" maxLength={5000} disabled={busy} onChange={e=>setDraft({...draft,notes:e.target.value})}/></div>
    {message&&<p className="span-2" role="alert">{message}</p>}
   </form>
  </AssessmentDialog>;
 if(searchTarget)return editor||<AssessmentDialog title="Exam task unavailable" close={close}><p>This exam task could not be opened.</p></AssessmentDialog>;
 return <section className="card section legacy-coursework" aria-label="Exam Tasks">
  <div className="section-title"><h2>Exam Tasks</h2>{save&&<NativeButton type="button" className="button" disabled={pending} onClick={add}>＋ Add</NativeButton>}</div>
  <p className="small">Coursework and projects — portfolios, research studies, practicals — kept separate from ordinary homework.</p>
  <div className="holiday-list">{courses.length?courses.map(c=>{
   const info=project(snapshot,c.subjectId);
   return <div key={c.key} className="holiday-row">
    <NativeButton type="button" className="assessment-row-open" disabled={!save||!c.editable||busy} onClick={()=>{setMessage('');setDraft({id:c.id,subjectId:c.subjectId,title:c.title,dueDate:c.dueDate??'',notes:c.notes});}}>
     <strong>{c.title}</strong><span>{c.subject} · {info?info[0]+' · ':''}{c.dueDate?assessmentDate(c.dueDate):'No date set'}{c.milestones.length?' · '+c.milestones.filter(m=>m.done).length+'/'+c.milestones.length+' milestones':''}</span>
    </NativeButton>
    {c.done&&<span className="pill good">Done</span>}
    {save&&c.editable&&<NativeButton className="button ghost danger" type="button" disabled={busy} aria-label={'Delete '+c.title} onClick={()=>{if(window.confirm('Delete '+c.title+' and its linked planner tasks?'))void commit({kind:'delete',id:c.id});}}>×</NativeButton>}
   </div>;
  }):<p className="empty">Nothing added yet.</p>}</div>
  {!draft&&message&&<p role="status">{message}</p>}
  {noSubjects&&<AssessmentDialog title="No matching subjects" close={()=>setNoSubjects(false)} actions={<NativeButton type="button" className="button" onClick={()=>setNoSubjects(false)}>Close</NativeButton>}><p className="empty">None of your current subjects have a tracked coursework/project component in this list yet — this only covers a curated set of subjects known to have one, not every subject.</p></AssessmentDialog>}
  {editor}
 </section>;
}
