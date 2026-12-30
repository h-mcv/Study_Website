import {lessonsFor} from '../lessons/lesson-catalogue';
import {NativeButton} from '../../ui/native-controls';
import { lazy, Suspense, useCallback, useContext, useEffect, useMemo, useState, type CSSProperties } from 'react';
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
import {DuplicateClassReview} from './DuplicateClassReview';
import type {DuplicateCleanupSave} from './duplicate-classes';
import { SubjectOverview, SubjectPastPapers, SubjectTopics } from './SubjectPage';
import {MaterialContext} from '../materials/MaterialServices';
import {MaterialLibrary} from '../materials/MaterialLibrary';
const FormulaBook=lazy(()=>import('../formula/FormulaBook'));

const categoryLabels:Record<string,string>={stem:'STEM / problem-solving',language:'Language',humanities:'Humanities / essay-based',practical:'Practical',other:'Other'};
const SubjectLessons=lazy(()=>import('../lessons/SubjectLessons').then(module=>({default:module.SubjectLessons})));
const formulaSubjects=new Set(['maths','applied-maths','physics','chemistry','physics-chemistry']);

function CourseView({subject,snapshot,reader,importer,checkCoverage,onPendingChange,saveTopic}:{subject:ClassRecord;saveTopic?:TopicSave;snapshot:LegacyStudySnapshot;reader?:CourseSpecReader;importer?:CourseSpecImporter;checkCoverage?:CheckCoverage;onPendingChange?:((pending:boolean)=>void)|undefined}){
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
 return <CourseSpecView key={subject.id} onPendingChange={onPendingChange} spec={spec} subjectId={subject.id} snapshot={snapshot} {...(saveTopic?{savePrerequisite:saveTopic}:{})} {...(reader?{reader}:{})} {...(importer?{importer}:{})} {...(checkCoverage?{checkCoverage}:{})}/>;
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
export function ClassesView({snapshot,saveTopic,saveWordbank,saveNote,saveDuplicateCleanup,courseSpecReader,courseSpecImporter,checkCoverage,wordbankRequest,saveEssay,savePaperResult,onPendingChange,onGradePendingChange,onCoursePendingChange,onLanguagePendingChange,mathsHandoff}:{snapshot:LegacyStudySnapshot;saveTopic?:TopicSave;saveWordbank?:WordbankSave;saveNote?:NoteSave;saveDuplicateCleanup?:DuplicateCleanupSave;courseSpecReader?:CourseSpecReader;courseSpecImporter?:CourseSpecImporter;checkCoverage?:CheckCoverage;wordbankRequest?:ReturnType<typeof createStudyAiJson>;saveEssay?:EssaySave;savePaperResult?:PaperResultSave;onPendingChange?:((pending:boolean)=>void)|undefined;onGradePendingChange?:((pending:boolean)=>void)|undefined;onCoursePendingChange?:((pending:boolean)=>void)|undefined;onLanguagePendingChange?:((pending:boolean)=>void)|undefined;mathsHandoff?:NotebookMathsHandoff|undefined}){
 const presentation=useContext(ParityContext),parity=!!presentation;
 const materials=useContext(MaterialContext);
 const classes=useMemo(()=>readClassRecords(snapshot),[snapshot]);
 const [selected,setSelected]=useState(()=>{
  const selected=classes.find(item=>item.id===presentation?.searchedSubject?.id);
  if(selected)return selected.id;
  const search=new URLSearchParams(location.search);
  const subject=classes.find(item=>item.id===search.get('subject')&&item.language);
  return parity&&search.get('section')==='wordbank'?subject?.id??'':'';
 });
 const [tab,setTab]=useState(()=>parity?(selected&&!presentation?.searchedSubject?'wordbank':'overview'):'topics');
 const request=presentation?.searchedSubject;
 useEffect(()=>{if(request){setSelected(request.id);setTab('overview');}},[request]);
 const [query,setQuery]=useState('');
 const [notePending,setNotePending]=useState(false);
 const [languagePending,setLanguagePending]=useState(false);
 const reportLanguage=useCallback((pending:boolean)=>{setLanguagePending(pending);onLanguagePendingChange?.(pending);},[onLanguagePendingChange]);
 const [materialPending,setMaterialPending]=useState(false);
 const reportMaterial=useCallback((pending:boolean)=>{setMaterialPending(pending);onPendingChange?.(pending);},[onPendingChange]);
 const [gradePending,setGradePending]=useState(false);
 const [coursePending,setCoursePending]=useState(false);
 const reportCourse=useCallback((pending:boolean)=>{setCoursePending(pending);onCoursePendingChange?.(pending);},[onCoursePendingChange]);
 const reportGrade=useCallback((pending:boolean)=>{setGradePending(pending);onGradePendingChange?.(pending);},[onGradePendingChange]);
 const reportPending=useCallback((pending:boolean)=>{setNotePending(pending);onPendingChange?.(pending);},[onPendingChange]);
 const subject=classes.find(s=>s.id===selected);const filtered=classes.filter(s=>s.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
 const locked=notePending||gradePending||coursePending||languagePending||materialPending;
 if(parity){
  const search=new URLSearchParams(location.search);
  const subjectKey=search.get('subject');
  const kind=search.get('kind');
  const wordbankKind=kind==='verb'||kind==='synonyms'?kind:'vocab';
  const specSubject=classes.find(item=>item.id===subjectKey||item.taxonomyId===subjectKey);
  const spec=(item:ClassRecord)=><CourseView subject={item} snapshot={snapshot} onPendingChange={reportCourse} {...(saveTopic?{saveTopic}:{})} {...(courseSpecReader?{reader:courseSpecReader}:{})} {...(courseSpecImporter?{importer:courseSpecImporter}:{})} {...(checkCoverage?{checkCoverage}:{})}/>;
  if(search.get('section')==='syllabus')return <section className="parity-landing parity-classes">
   <a className="subject-page-back" href="/classes">← Back to Classes</a>
   {specSubject?spec(specSubject):<div className="class-grid">{classes.map(item=><a key={item.id} className="class-tile" href={'/classes?section=syllabus&subject='+encodeURIComponent(item.id)}>{item.name}</a>)}</div>}
   {!classes.length&&<p className="empty">Add a class on your Timetable to see it here.</p>}
  </section>;
  if(!subject){
   const tile=(item:ClassRecord)=>{
    const raw=(Array.isArray(snapshot.subjects)?snapshot.subjects:[]).find(row=>isRecord(row)&&row.id===item.id);
    const color=isRecord(raw)&&typeof raw.color==='string'&&/^#[0-9a-f]{6}$/i.test(raw.color)?raw.color:'var(--primary)';
    const learning=item.topics.filter(topic=>topic.status==='learning').length;
    return <NativeButton unstyled type="button" key={item.id} className="class-tile" aria-label={item.name} style={{'--subject':color} as CSSProperties} onClick={()=>{setSelected(item.id);setTab('overview');}}>
     <strong>{item.name}</strong><span className="small">{categoryLabels[item.category]}</span><span className="class-tile-count">{learning?learning+' topic'+(learning===1?'':'s')+' in progress':'No topics added yet'}</span>
    </NativeButton>;
   };
   const exam=classes.filter(item=>item.exam),nonExam=classes.filter(item=>!item.exam);
   return <section className="parity-landing parity-classes" aria-label="Saved classes">
    <div className="page-header"><div><h1>Classes</h1><p className="muted">What's currently being covered in each subject — this is what the Study page draws on.</p></div><div className="toolbar"><a className="button" href="/classes?section=syllabus">Syllabus tracker</a></div></div>
    {saveDuplicateCleanup&&<DuplicateClassReview snapshot={snapshot} save={saveDuplicateCleanup} onPendingChange={reportPending}/>}
    <div className="class-grid">{exam.length?exam.map(tile):<p className="empty">Add a class on your Timetable to see it here.</p>}</div>
    {nonExam.length>0&&<><h2 className="non-exam-heading">Non-exam subjects</h2><div className="class-grid">{nonExam.map(tile)}</div></>}
   </section>;
  }
  const subjectQuery=encodeURIComponent(subject.taxonomyId||subject.id);
  const sections:readonly (readonly [string,string])[]=[['overview','Overview'],['topics','Topics'],['notes','Notes'],['past-papers','Past Papers'],...(materials?([['material','Material']] as const):[]),['flashcards','Flashcards ↗'],...(subject.language?([['wordbank','Word Bank'],['essay','Essay Marking']] as const):[]),...(formulaSubjects.has(subject.taxonomyId)?([['formula','Formula Book']] as const):[]),...(lessonsFor(subject.taxonomyId).length?([['lessons','Interactive Lessons']] as const):[])];
  return <section className="parity-landing parity-classes" aria-label="Saved classes">
   <NativeButton unstyled type="button" className="subject-page-back" disabled={locked} onClick={()=>setSelected('')}>← Back to Classes</NativeButton>
   <div className="page-header"><div><h1>{subject.name}</h1><p className="muted">{categoryLabels[subject.category]}{subject.exam?'':' · not an exam subject'}</p></div>
    <div className="toolbar"><a className="button" href={'/classes?section=syllabus&subject='+subjectQuery} onClick={event=>{if(locked)event.preventDefault();}}>Syllabus tracker</a>
     {subject.language&&<><a className="button" href={'/tools/oral-practice?subject='+subjectQuery} onClick={event=>{if(locked)event.preventDefault();}}>Oral practice</a><a className="button" href={'/tools/listening-practice?subject='+subjectQuery} onClick={event=>{if(locked)event.preventDefault();}}>Listening practice</a></>}
    </div>
   </div>
   <div className="subject-page-layout">
    <nav className="subject-page-nav" aria-label="Subject workspace">{sections.map(([id,label])=>id==='flashcards'?<a key={id} href={'/flashcards?subject='+encodeURIComponent(subject.id)} onClick={event=>{if(locked)event.preventDefault();}}>{label}</a>:<NativeButton unstyled key={id} type="button" className={tab===id?'active':''} aria-current={tab===id?'page':undefined} disabled={locked&&tab!==id} onClick={()=>setTab(id)}>{label}</NativeButton>)}</nav>
    <div className="subject-page-content" key={subject.id+':'+tab}>
     {tab==='overview'&&<SubjectOverview subject={subject} snapshot={snapshot}/>}
     {tab==='topics'&&<SubjectTopics subject={subject} {...(saveTopic?{save:saveTopic}:{})}/>}
     {tab==='notes'&&<Notes subject={subject} snapshot={snapshot} onPendingChange={reportPending} {...(mathsHandoff?{mathsHandoff}:{})} {...(saveNote?{save:saveNote}:{})}/>}
     {tab==='past-papers'&&<SubjectPastPapers subject={subject} snapshot={snapshot} onPendingChange={reportGrade} {...(savePaperResult?{save:savePaperResult}:{})}/>}
     {tab==='wordbank'&&<Wordbank initialKind={wordbankKind} subject={subject} onPendingChange={reportLanguage} {...(saveWordbank?{save:saveWordbank}:{})} {...(wordbankRequest?{request:wordbankRequest}:{})}/>}
     {tab==='essay'&&<EssayMarking subject={subject} snapshot={snapshot} onPendingChange={reportLanguage} {...(wordbankRequest?{request:wordbankRequest}:{})} {...(saveEssay?{save:saveEssay}:{})}/>}
     {tab==='material'&&<MaterialLibrary subjectId={subject.id} onDirty={reportMaterial}/>}
     {tab==='lessons'&&<Suspense fallback={<p role="status">Loading lessons…</p>}><SubjectLessons subject={subject}/></Suspense>}
     {tab==='formula'&&<><p className="small subject-paper-intro">The Formulae and Tables booklet allowed in the exam for this subject — browse the contents on the left, or search for what you need below.</p><Suspense fallback={<p role="status">Loading formula book…</p>}><FormulaBook embedded {...(wordbankRequest?{request:wordbankRequest}:{})}/></Suspense></>}
    </div>
   </div>
  </section>;
 }
 return <section className="sl-ui sl-tool sl-stack" aria-label="Saved classes">
  {!parity&&<h3>Classes and learning records</h3>}<p className="sl-help">{saveTopic?'Topics, wordbanks and supported notebook edits save to your verified account. Unsupported notebook content is preserved. Available AI import tools require your review before saving.':'Read-only view of the opened study snapshot. Sign in to your account to edit saved class records.'}</p>
  {subject?<><Button variant="ghost" disabled={notePending||gradePending||coursePending||materialPending} onClick={()=>setSelected('')}>← All subjects</Button><h3>{subject.name}</h3>
   <Tabs label="Subject workspace" options={[{id:'topics',label:'Topics'},{id:'wordbank',label:'Wordbank'},...(subject.language?[{id:'essay',label:'Essay marking'}]:[]),{id:'notes',label:'Notes'},{id:'past-papers',label:'Past papers'},...(materials?[{id:'material',label:'Material'}]:[]),{id:'specification',label:'Course specification'}].map(option=>({...option,disabled:(materialPending&&option.id!=='material')||(notePending&&option.id!=='notes')||(gradePending&&option.id!=='past-papers')||(coursePending&&option.id!=='specification')}))} value={tab} onChange={value=>{if((!notePending||value==='notes')&&(!gradePending||value==='past-papers')&&(!coursePending||value==='specification'))setTab(value);}}>
    {tab==='material'?<MaterialLibrary key={subject.id} subjectId={subject.id} onDirty={reportMaterial}/>:tab==='topics'?<TopicList key={subject.id} subject={subject} {...(saveTopic?{save:saveTopic}:{})}/>:tab==='wordbank'?<Wordbank key={subject.id} subject={subject} {...(saveWordbank?{save:saveWordbank}:{})} {...(wordbankRequest?{request:wordbankRequest}:{})}/>:tab==='essay'&&subject.language?<EssayMarking key={subject.id} subject={subject} snapshot={snapshot} {...(wordbankRequest?{request:wordbankRequest}:{})} {...(saveEssay?{save:saveEssay}:{})}/>:tab==='past-papers'?<PaperResults key={subject.id} subjectId={subject.id} snapshot={snapshot} onPendingChange={reportGrade} {...(savePaperResult?{save:savePaperResult}:{})}/>:tab==='notes'?<Notes key={subject.id} subject={subject} snapshot={snapshot} onPendingChange={reportPending} {...(mathsHandoff?{mathsHandoff}:{})} {...(saveNote?{save:saveNote}:{})}/>:<CourseView subject={subject} snapshot={snapshot} onPendingChange={reportCourse} {...(saveTopic?{saveTopic}:{})} {...(courseSpecReader?{reader:courseSpecReader}:{})} {...(courseSpecImporter?{importer:courseSpecImporter}:{})} {...(checkCoverage?{checkCoverage}:{})}/>}
   </Tabs></>:<>
    <TextInput label="Search subjects" type="search" value={query} onChange={e=>setQuery(e.target.value)} onClear={()=>setQuery('')}/>
    {([true,false] as const).map(exam=>{const group=filtered.filter(s=>s.exam===exam);return group.length>0&&<div className="sl-stack" key={String(exam)}><h4>{exam?'Exam subjects':'Non-exam subjects'}</h4><div className="sl-grid">{group.map(s=><Button key={s.id} variant="outline" onClick={()=>{setSelected(s.id);setTab('topics');}}>{s.name} · {s.topics.filter(t=>t.status==='learning').length} in progress</Button>)}</div></div>;})}
    {!filtered.length&&<p>No matching subjects.</p>}
   </>}
 </section>;
}
