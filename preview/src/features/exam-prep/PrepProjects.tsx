import {useEffect,useRef,useState} from 'react';
import {Button,Checkbox,SelectField,TextArea,TextInput} from '../../ui/controls';
import type {LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {prepSubjects} from './exam-prep-history';
import {readPrepProjects,prepProjectUrl,exportPrepProjectDeadlines,type PrepProjectCommand,type PrepProjectSave} from './prep-projects.ts';
import {courseworkDates,courseworkSource} from '../../../../study-prep/content.js';
import {variant} from '../../site';
type Draft={kind:'create'|'edit'|'note';id:string;subjectId:string;title:string;deadline:string;brief:string;criteria:string;text:string;source:string};
const blank=(kind:Draft['kind'],id=''):Draft=>({kind,id,subjectId:'',title:'',deadline:'',brief:'',criteria:'',text:'',source:''});
export function PrepProjects({snapshot,save,onPendingChange}:{snapshot:LegacyStudySnapshot;save?:PrepProjectSave;onPendingChange?:((pending:boolean)=>void)|undefined}){
 const data=readPrepProjects(snapshot),subjects=prepSubjects(snapshot);
 const [draft,setDraft]=useState<Draft|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const pending=useRef(false);
 useEffect(()=>{onPendingChange?.(!!draft||busy);return()=>onPendingChange?.(false);},[draft,busy,onPendingChange]);
 if(!data)return <p role="status">Saved exam-preparation coursework projects need recovery. No data has been changed.</p>;
 function patch(value:Partial<Draft>){setDraft(old=>old?{...old,...value}:old);}
 async function commit(command:PrepProjectCommand,success:string,close=false){
  if(!save||pending.current)return;
  pending.current=true;setBusy(true);setMessage('');
  try{const result=await save(command);if(result){if(close)setDraft(null);setMessage(success);}else setMessage('Save not confirmed. Review account status before retrying.');}
  catch{setMessage('Coursework save could not be completed.');}finally{pending.current=false;setBusy(false);}
 }
 function submit(){
  if(!draft||busy)return;
  const fields={title:draft.title,deadline:draft.deadline,brief:draft.brief,criteria:draft.criteria};
  const command:PrepProjectCommand=draft.kind==='create'?{kind:'create',subjectId:draft.subjectId,...fields}:draft.kind==='edit'?{kind:'edit',id:draft.id,...fields}:{kind:'note',id:draft.id,text:draft.text,source:draft.source};
  void commit(command,draft.kind==='note'?'Research log saved.':'Coursework project saved.',true);
 }
 function exportDates(){const url=URL.createObjectURL(new Blob([exportPrepProjectDeadlines(data!.projects)],{type:'text/calendar;charset=utf-8'}));const link=document.createElement('a');link.href=url;link.download='coursework-deadlines.ics';link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);}
 return <section className="sl-card sl-stack" aria-label="Exam preparation coursework"><h2>Exam preparation coursework projects</h2><p>These are the original revision-tool projects, with a staged checklist, assessment criteria, brief and research log. They remain separate from timetable-linked coursework tasks above.</p>
 {save&&!draft&&<Button disabled={busy} onClick={()=>setDraft(blank('create'))}>Create coursework plan</Button>}
 {draft&&<form className="sl-card sl-stack" onSubmit={event=>{event.preventDefault();submit();}}><h3>{draft.kind==='note'?'Add research log':draft.kind==='edit'?'Edit coursework project':'Create coursework plan'}</h3>
 {draft.kind==='note'?<><TextArea label="Development log" maxLength={1200} rows={4} value={draft.text} disabled={busy} onChange={event=>patch({text:event.target.value})}/><TextInput label="Research source URL" type="url" maxLength={500} value={draft.source} disabled={busy} onChange={event=>patch({source:event.target.value})}/></>:<>
 {draft.kind==='create'&&<SelectField label="Coursework project subject" options={[{id:'',label:'Choose an active subject'},...subjects.map(row=>({id:row.id,label:row.name}))]} value={draft.subjectId} disabled={busy} onChange={subjectId=>patch({subjectId})}/>}
 <TextInput label="Coursework project name" value={draft.title} maxLength={120} required disabled={busy} onChange={event=>patch({title:event.target.value})}/><TextInput label="Coursework deadline" type="date" value={draft.deadline} required disabled={busy} onChange={event=>patch({deadline:event.target.value})}/><TextInput label="Brief or guidelines URL" type="url" value={draft.brief} maxLength={500} disabled={busy} onChange={event=>patch({brief:event.target.value})}/><TextArea label="Add assessment criteria (one per line)" rows={4} maxLength={1800} value={draft.criteria} disabled={busy} onChange={event=>patch({criteria:event.target.value})}/></>}
 <div className="sl-row"><Button type="submit" disabled={busy||(draft.kind==='note'?(!draft.text.trim()&&!draft.source.trim()||prepProjectUrl(draft.source)===null):(!draft.title.trim()||!draft.deadline||draft.kind==='create'&&!draft.subjectId||prepProjectUrl(draft.brief)===null))}>{draft.kind==='note'?'Save research log':'Save coursework plan'}</Button><Button variant="outline" disabled={busy} onClick={()=>{if(window.confirm('Discard this coursework draft?'))setDraft(null);}}>Discard coursework draft</Button></div></form>}
 {data.projects.map(project=><article key={project.id} className="sl-card sl-stack"><h3>{project.title}</h3><p>{subjects.find(row=>row.key===project.subject)?.name??project.subject} · Due {project.deadline} · {project.stages.filter(row=>row.done).length}/{project.stages.length} tasks complete</p>{prepProjectUrl(project.brief)&&<a href={prepProjectUrl(project.brief)!} target="_blank" rel="noopener noreferrer">Open saved brief</a>}
 {project.stages.map((stage,index)=><Checkbox key={index} label={stage.name+(stage.date?' · '+stage.date:'')} checked={stage.done} disabled={!save||!!draft||busy} onChange={done=>void commit({kind:'stage',id:project.id,index,done},'Checklist updated.')}/>)}
 {save&&!draft&&<div className="sl-row"><Button variant="outline" disabled={busy} onClick={()=>setDraft({...blank('edit',project.id),title:project.title,deadline:project.deadline,brief:project.brief})}>Edit project {project.title}</Button><Button variant="outline" disabled={busy} onClick={()=>setDraft(blank('note',project.id))}>Add log to {project.title}</Button></div>}
 {project.notes.length>0&&<details><summary>Research log ({project.notes.length})</summary>{project.notes.slice().reverse().map((note,index)=><div className="sl-card sl-stack" key={index}><time>{note.date}</time><p style={{whiteSpace:'pre-wrap'}}>{note.text}</p>{prepProjectUrl(note.source)&&<a href={prepProjectUrl(note.source)!} target="_blank" rel="noopener noreferrer">Research source</a>}</div>)}</details>}</article>)}
 {!data.projects.length&&<p>No exam preparation coursework projects recorded.</p>}{data.ignored>0&&<p role="status">{data.ignored} ambiguous or unreadable project records were retained but excluded from editing.</p>}
 {data.projects.length>0&&<Button variant="outline" onClick={exportDates}>Export coursework deadlines to calendar</Button>}
 {variant==='lc'&&<details><summary>Existing provisional 2027 coursework reference dates</summary><p>Check the SEC publication for the final applicable deadlines.</p><a href={courseworkSource} target="_blank" rel="noopener noreferrer">Original schedule</a>{courseworkDates.map(([subject,title,date])=><p key={String(subject)+String(title)}>{title} · {date}</p>)}</details>}
 {message&&<p role="status">{message}</p>}</section>;
}
