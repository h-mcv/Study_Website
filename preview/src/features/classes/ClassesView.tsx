import { useCallback, useContext, useMemo, useState, type CSSProperties } from 'react';
import { type createStudyAiJson } from '../../data/study-ai-json';
import {ParityContext} from '../../parity/presentation';
import { isRecord,type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { Button, ButtonGroup, TextInput, SelectField, Tabs } from '../../ui/controls';
import { readClassRecords, type ClassRecord } from './class-records.ts';
import { subjectTaxonomy } from '../../data/subject-profile.ts';
import { findProfileCourseSpec } from './course-catalogue.ts';
import { findCurriculumSubject } from '../../data/curriculum-cohorts.ts';
import { CurriculumSummary } from './CurriculumSummary';
import { type CourseSpecImporter } from './course-spec-importer.ts';
import { type CheckCoverage } from './CourseSpecView';
import { CourseSpecView } from './CourseSpecView';
import { type CourseSpecReader } from './course-spec-reader.ts';
import { type TopicCommand } from './class-topic-commands.ts';
import { Notes, type NoteSave } from './Notes';
import type {NotebookMathsHandoff} from './NotebookOutput';
import { Wordbank, type WordbankSave } from './Wordbank';
import { EssayMarking,type EssaySave } from './EssayMarking';
import { PaperResults } from '../papers/PaperResults';
import type {PaperResultSave} from '../papers/paper-results.ts';
import { variant } from '../../site';

function CourseView({subject,snapshot,reader,importer,checkCoverage,onPendingChange}:{subject:ClassRecord;snapshot:LegacyStudySnapshot;reader?:CourseSpecReader;importer?:CourseSpecImporter;checkCoverage?:CheckCoverage;onPendingChange?:((pending:boolean)=>void)|undefined}){
 const spec=variant==='lc'?findProfileCourseSpec(subject.name,subject.taxonomyId):null;
 if(!spec){
  const cycle=variant==='jc'?'jc':'lc';
  const tax=subjectTaxonomy.find(t=>t.id===subject.taxonomyId);
  const official=findCurriculumSubject(cycle,tax?.name??subject.name)??findCurriculumSubject(cycle,subject.name);
  return <section className="sl-card sl-stack" aria-label="Course specification tracker"><h4>{subject.name}</h4>
   <CurriculumSummary cycle={cycle} subjectId={official?.id??''} examYear={cycle==='lc'?snapshot.settings.graduationYear:null} level={subject.level}/>
   <p>No matching specification document in the existing archive for this subject and cycle. The official subject page above remains available.</p>
  </section>;
 }
 return <CourseSpecView key={subject.id} onPendingChange={onPendingChange} spec={spec} subjectId={subject.id} snapshot={snapshot} {...(reader?{reader}:{})} {...(importer?{importer}:{})} {...(checkCoverage?{checkCoverage}:{})}/>;
}
type TopicSave=(command:TopicCommand)=>Promise<boolean>;
function TopicList({subject,save}:{subject:ClassRecord;save?:TopicSave}){
 const [label,setLabel]=useState('');const [edit,setEdit]=useState('');const [renamed,setRenamed]=useState('');const [busy,setBusy]=useState(false);const [message,setMessage]=useState('');
 async function commit(command:TopicCommand){
  if(!save||busy)return false;
  setBusy(true);setMessage('');
  try{const ok=await save(command);if(!ok)setMessage('The change was not confirmed. Review the account status before retrying.');return ok;}
  catch{setMessage('The change could not be saved.');return false;}finally{setBusy(false);}
 }
 return <div className="sl-stack">{save&&<><p className="sl-help">Changes save through your current verified study account. As on the original site, topic changes invalidate future unlogged study suggestions; completed study items are kept.</p><form className="sl-row" onSubmit={async e=>{e.preventDefault();if(await commit({kind:'add',subjectId:subject.id,label}))setLabel('');}}><div className="sl-grow"><TextInput label="New topic" value={label} maxLength={160} onChange={e=>setLabel(e.target.value)} required disabled={busy}/></div><Button type="submit" disabled={busy||!label.trim()}>Add topic</Button></form></>}
 {message&&<p role="status">{message}</p>}
 {([['learning','Currently learning'],['paused','Paused'],['done','Completed']] as const).map(([status,label])=>{
  const topics=subject.topics.filter(t=>t.status===status);
  return <section className="sl-card sl-stack" key={status} aria-label={label}><h4>{label} ({topics.length})</h4>
    {topics.length?topics.map(t=><div key={t.id} className="class-record-row"><strong>{t.label}</strong><span className="sl-help">{[t.rating?'Rating: '+t.rating:'',t.completedDate?'Completed '+t.completedDate:'',t.lastStudied?'Last studied '+t.lastStudied:''].filter(Boolean).join(' · ')}</span>
    <details className="sl-disclosure"><summary>Topic details and difficulty</summary><div className="sl-stack"><p>First noted: {t.createdDate||'Not recorded'} · Last studied: {t.lastStudied||'Not recorded'}</p><p className="sl-help">Optional personal check-in. This records how challenging the topic felt; it does not change mastery, confidence or study suggestions.</p>{t.difficultyRatings===null?<p role="status">Saved difficulty history is unreadable. Recover it before editing.</p>:<>{save&&<ButtonGroup label={'Difficulty of '+t.label}>{(['easy','normal','challenging'] as const).map(rating=><Button key={rating} variant="outline" size="sm" disabled={busy} onClick={()=>void commit({kind:'difficulty',subjectId:subject.id,id:t.id,rating})}>{rating[0]!.toUpperCase()+rating.slice(1)}</Button>)}</ButtonGroup>}{t.difficultyRatings.length>0?<><h5>Past check-ins</h5><ul>{t.difficultyRatings.slice(-5).reverse().map((entry,index)=><li key={index}>{entry.date} · {entry.rating}</li>)}</ul></>:<p>No saved check-ins.</p>}</>}</div></details>
    {save&&<div className="sl-stack">{edit===t.id?<form className="sl-row" onSubmit={async e=>{e.preventDefault();if(await commit({kind:'rename',subjectId:subject.id,id:t.id,label:renamed}))setEdit('');}}><div className="sl-grow"><TextInput label="Topic name" value={renamed} maxLength={160} onChange={e=>setRenamed(e.target.value)} disabled={busy} required/></div><Button type="submit" disabled={busy||!renamed.trim()}>Save name</Button><Button variant="ghost" onClick={()=>setEdit('')}>Cancel</Button></form>:<div className="sl-row"><Button size="sm" variant="outline" disabled={busy} onClick={()=>{setEdit(t.id);setRenamed(t.label);}}>Rename</Button>
    {status==='learning'?<><Button size="sm" disabled={busy} onClick={()=>void commit({kind:'status',subjectId:subject.id,id:t.id,status:'done'})}>Complete</Button><Button size="sm" variant="outline" disabled={busy} onClick={()=>void commit({kind:'status',subjectId:subject.id,id:t.id,status:'paused'})}>Pause</Button></>:<Button size="sm" variant="outline" disabled={busy} onClick={()=>void commit({kind:'status',subjectId:subject.id,id:t.id,status:'learning'})}>Return to learning</Button>}
    <Button size="sm" variant="danger" disabled={busy} aria-label={'Delete topic '+t.label} onClick={()=>{if(window.confirm('Delete '+t.label+' from your saved topics? Future unlogged study suggestions will be cleared. Logged study history is retained.'))void commit({kind:'delete',subjectId:subject.id,id:t.id});}}>Delete</Button></div>}{status==='done'&&<SelectField label={'Confidence in '+t.label} options={[{id:'',label:'Not rated',disabled:true},{id:'bad',label:'Needs practice'},{id:'ok',label:'Developing'},{id:'good',label:'Confident'}]} value={['good','ok','bad'].includes(t.rating)?t.rating:''} disabled={busy} onChange={v=>{if(v==='good'||v==='ok'||v==='bad')void commit({kind:'rating',subjectId:subject.id,id:t.id,rating:v});}}/>}</div>}
    </div>):<p className="sl-help">No saved topics.</p>}
  </section>;
 })}</div>;
}
export function ClassesView({snapshot,saveTopic,saveWordbank,saveNote,courseSpecReader,courseSpecImporter,checkCoverage,wordbankRequest,saveEssay,savePaperResult,onPendingChange,onGradePendingChange,onCoursePendingChange,mathsHandoff}:{snapshot:LegacyStudySnapshot;saveTopic?:TopicSave;saveWordbank?:WordbankSave;saveNote?:NoteSave;courseSpecReader?:CourseSpecReader;courseSpecImporter?:CourseSpecImporter;checkCoverage?:CheckCoverage;wordbankRequest?:ReturnType<typeof createStudyAiJson>;saveEssay?:EssaySave;savePaperResult?:PaperResultSave;onPendingChange?:((pending:boolean)=>void)|undefined;onGradePendingChange?:((pending:boolean)=>void)|undefined;onCoursePendingChange?:((pending:boolean)=>void)|undefined;mathsHandoff?:NotebookMathsHandoff|undefined}){
 const parity=!!useContext(ParityContext);
 const classes=useMemo(()=>readClassRecords(snapshot),[snapshot]);
 const [selected,setSelected]=useState('');const [tab,setTab]=useState('topics');const [query,setQuery]=useState('');
 const [notePending,setNotePending]=useState(false);
 const [gradePending,setGradePending]=useState(false);
 const [coursePending,setCoursePending]=useState(false);
 const reportCourse=useCallback((pending:boolean)=>{setCoursePending(pending);onCoursePendingChange?.(pending);},[onCoursePendingChange]);
 const reportGrade=useCallback((pending:boolean)=>{setGradePending(pending);onGradePendingChange?.(pending);},[onGradePendingChange]);
 const reportPending=useCallback((pending:boolean)=>{setNotePending(pending);onPendingChange?.(pending);},[onPendingChange]);
 const subject=classes.find(s=>s.id===selected);const filtered=classes.filter(s=>s.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
 if(parity&&!subject){const labels:Record<string,string>={stem:'STEM / problem-solving',language:'Language',humanities:'Humanities / essay-based',practical:'Practical',other:'Other'};const tile=(s:ClassRecord)=>{const raw=(Array.isArray(snapshot.subjects)?snapshot.subjects:[]).find(row=>isRecord(row)&&row.id===s.id);const color=isRecord(raw)&&typeof raw.color==='string'&&/^#[0-9a-f]{6}$/i.test(raw.color)?raw.color:'var(--primary)';const tax=subjectTaxonomy.find(row=>row.id===s.taxonomyId);const category=tax?.category??'other';const learning=s.topics.filter(t=>t.status==='learning').length;return <Button key={s.id} variant="outline" className="class-tile" aria-label={s.name} style={{'--subject':color} as CSSProperties} onClick={()=>{setSelected(s.id);setTab('topics');}}><strong>{s.name}</strong><span className="small">{labels[category]??'Other'}</span><span className="class-tile-count">{learning?learning+' topic'+(learning===1?'':'s')+' in progress':'No topics added yet'}</span></Button>;};return <section className="parity-landing parity-classes" aria-label="Saved classes"><div className="page-header"><p className="muted">What's currently being covered in each subject — this is what the Study page draws on.</p><a className="button ghost" href="/classes?section=syllabus">Syllabus tracker</a></div><div className="class-grid">{classes.filter(s=>s.exam).length?classes.filter(s=>s.exam).map(tile):<p className="empty">Add a class on your Timetable to see it here.</p>}</div>{classes.some(s=>!s.exam)&&<><h2 style={{margin:'22px 0 12px'}}>Non-exam subjects</h2><div className="class-grid">{classes.filter(s=>!s.exam).map(tile)}</div></>}</section>;}
 return <section className="sl-ui sl-tool sl-stack" aria-label="Saved classes">
  {!parity&&<h3>Classes and learning records</h3>}<p className="sl-help">{saveTopic?'Topics, wordbanks and supported notebook edits save to your verified account. Unsupported notebook content is preserved. Available AI import tools require your review before saving.':'Read-only view of the opened study snapshot. Sign in to your account to edit saved class records.'}</p>
  {subject?<><Button variant="ghost" disabled={notePending||gradePending||coursePending} onClick={()=>setSelected('')}>← All subjects</Button><h3>{subject.name}</h3>
   <Tabs label="Subject workspace" options={[{id:'topics',label:'Topics'},{id:'wordbank',label:'Wordbank'},...(subject.language?[{id:'essay',label:'Essay marking'}]:[]),{id:'notes',label:'Notes'},{id:'past-papers',label:'Past papers'},{id:'specification',label:'Course specification'}].map(option=>({...option,disabled:(notePending&&option.id!=='notes')||(gradePending&&option.id!=='past-papers')||(coursePending&&option.id!=='specification')}))} value={tab} onChange={value=>{if((!notePending||value==='notes')&&(!gradePending||value==='past-papers')&&(!coursePending||value==='specification'))setTab(value);}}>
    {tab==='topics'?<TopicList key={subject.id} subject={subject} {...(saveTopic?{save:saveTopic}:{})}/>:tab==='wordbank'?<Wordbank key={subject.id} subject={subject} {...(saveWordbank?{save:saveWordbank}:{})} {...(wordbankRequest?{request:wordbankRequest}:{})}/>:tab==='essay'&&subject.language?<EssayMarking key={subject.id} subject={subject} snapshot={snapshot} {...(wordbankRequest?{request:wordbankRequest}:{})} {...(saveEssay?{save:saveEssay}:{})}/>:tab==='past-papers'?<PaperResults key={subject.id} subjectId={subject.id} snapshot={snapshot} onPendingChange={reportGrade} {...(savePaperResult?{save:savePaperResult}:{})}/>:tab==='notes'?<Notes key={subject.id} subject={subject} snapshot={snapshot} onPendingChange={reportPending} {...(mathsHandoff?{mathsHandoff}:{})} {...(saveNote?{save:saveNote}:{})}/>:<CourseView subject={subject} snapshot={snapshot} onPendingChange={reportCourse} {...(courseSpecReader?{reader:courseSpecReader}:{})} {...(courseSpecImporter?{importer:courseSpecImporter}:{})} {...(checkCoverage?{checkCoverage}:{})}/>}
   </Tabs></>:<>
    <TextInput label="Search subjects" type="search" value={query} onChange={e=>setQuery(e.target.value)} onClear={()=>setQuery('')}/>
    {([true,false] as const).map(exam=>{const group=filtered.filter(s=>s.exam===exam);return group.length>0&&<div className="sl-stack" key={String(exam)}><h4>{exam?'Exam subjects':'Non-exam subjects'}</h4><div className="sl-grid">{group.map(s=><Button key={s.id} variant="outline" onClick={()=>{setSelected(s.id);setTab('topics');}}>{s.name} · {s.topics.filter(t=>t.status==='learning').length} in progress</Button>)}</div></div>;})}
    {!filtered.length&&<p>No matching subjects.</p>}
   </>}
 </section>;
}
