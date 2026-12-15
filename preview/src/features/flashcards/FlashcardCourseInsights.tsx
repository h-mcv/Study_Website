import {useContext,useEffect,useState,type ReactNode} from 'react';
import {NativeButton,NativeSelect} from '../../ui/native-controls';
import type {LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {variant} from '../../site';
import {findProfileCourseSpec,courseSpecUrl,type CourseSpec} from '../classes/course-catalogue';
import {courseCoverage} from '../classes/course-progress';
import type {CourseSpecReader} from '../classes/course-spec-reader';
import {readClassRecords} from '../classes/class-records';
import {DesktopFlashcardContext} from './DesktopFlashcards';
import type {StudyDeck} from './backup-decks';
import './course-insights.css';

export function FlashcardCourseInsights({snapshot,decks,subjectId='',mobile=false,children}:{
 snapshot:LegacyStudySnapshot;decks:readonly StudyDeck[];subjectId?:string|null|undefined;mobile?:boolean;children:ReactNode;
}){
 const actions=useContext(DesktopFlashcardContext);
 const [tab,setTab]=useState<'overview'|'course'>('overview'),[choice,setChoice]=useState('');
 if(mobile||variant!=='lc')return children;
 const subjects=readClassRecords(snapshot).flatMap(subject=>{
  if(subjectId&&subject.id!==subjectId||!decks.some(deck=>deck.subjectId===subject.id))return [];
  const spec=findProfileCourseSpec(subject.name,subject.taxonomyId);
  return spec?[{id:subject.id,name:subject.name,taxonomyId:subject.taxonomyId,spec}]:[];
 });
 const selected=subjects.find(subject=>subject.id===choice)??subjects[0];
 return <div className="fc-curriculum-page">
  <div className="fc-curriculum-tabs" role="group" aria-label="Flashcard insights tabs">
   <NativeButton type="button" className={tab==='overview'?'active':''} aria-pressed={tab==='overview'} onClick={()=>setTab('overview')}>Learning insights</NativeButton>
   <NativeButton type="button" className={tab==='course'?'active':''} aria-pressed={tab==='course'} onClick={()=>setTab('course')}>Course specification</NativeButton>
  </div>
  {tab==='overview'?children:selected?<section aria-label="Course specification">
   <div className="fc-curriculum-controls"><label>Subject <NativeSelect aria-label="Subject" value={selected.id} onChange={event=>setChoice(event.currentTarget.value)}>
    {subjects.map(subject=><option key={subject.id} value={subject.id}>{subject.name}</option>)}
   </NativeSelect></label><a className="fc-curriculum-source" href={courseSpecUrl(selected.spec)} target="_blank" rel="noreferrer">Open original PDF ↗</a></div>
   <SavedCourseCoverage key={selected.id} snapshot={snapshot} subjectId={selected.id} taxonomyId={selected.taxonomyId} spec={selected.spec} reader={actions?.courseSpecReader}/>
  </section>:<div className="fc-curriculum-empty"><div className="fc-empty-emoji" aria-hidden="true">📘</div><h3>No matching LC specification</h3><p>This subject has no flashcard deck or no matching PDF in the LC Specs catalogue.</p></div>}
 </div>;
}

const labels:Readonly<Record<string,string>>={practical:'Not measured by flashcards',missing:'Missing from cards',unchecked:'Not checked',untested:'Covered · untested',learning:'Learning',review:'Review',secure:'Secure'} as const;

function SavedCourseCoverage({snapshot,subjectId,taxonomyId,spec,reader}:{
 snapshot:LegacyStudySnapshot;subjectId:string;taxonomyId:string;spec:CourseSpec;reader?:CourseSpecReader|undefined;
}){
 const [result,setResult]=useState<Awaited<ReturnType<CourseSpecReader>>|null>(null);
 const [attempt,setAttempt]=useState(0);
 useEffect(()=>{
  if(!reader)return;
  const controller=new AbortController();
  setResult(null);
  void reader(spec,controller.signal).then(result=>{if(!controller.signal.aborted)setResult(result);},
   ()=>{if(!controller.signal.aborted)setResult({status:'unavailable'});});
  return ()=>controller.abort();
 },[reader,spec,attempt]);
 const hasArchiveCaution=/syllabus|examination-2015/i.test(spec.file);
 const tracker='/classes?section=syllabus&subject='+encodeURIComponent(taxonomyId||subjectId);
 if(!reader||!result||result.status!=='ready')return <div className="fc-curriculum-empty">
  <h3>{!reader?'Saved course specification':!result?'Preparing '+spec.name:'Course specification'}</h3>
  <p>{!reader?'Sign in to see saved coverage.':!result?'Checking for a saved specification…':result.status==='missing'?'There is no saved specification for this source version.':'The saved specification could not be loaded.'}</p>
  {reader&&result&&result.status!=='missing'&&<NativeButton type="button" className="button ghost" onClick={()=>setAttempt(attempt+1)}>Retry</NativeButton>}
  <a className="button ghost" href={tracker}>Syllabus tracker</a>
 </div>;
 const {record}=result,progress=courseCoverage(snapshot,subjectId,spec,record);
 const stats=[['Card coverage',progress.covered,'sub-objectives'],['Practised',progress.practised,'with an answer recorded'],['Secure',progress.secure,'sub-objectives']] as const;
 const percent=(n:number,d:number)=>d?Math.round(n/d*100):0;
 return <>
  {hasArchiveCaution&&<p className="fc-curriculum-warning">Check that the archived syllabus applies to your exam year.</p>}
  <div className="fc-curriculum-source-meta">Cached specification · {record.analysedPages} of {record.pageCount} pages analysed</div>
  <div className="fc-curriculum-stats">{stats.map(([label,count,units])=><article key={label}><span>{label}</span><strong>{percent(count,progress.eligible)}%</strong><small>{count} / {progress.eligible} {units}</small></article>)}</div>
  <div className="fc-curriculum-checkline"><div><strong>Flashcard matching</strong><span>{progress.checked} of {progress.total} cards checked</span></div>
   <div className="fc-curriculum-progress" role="progressbar" aria-label="Flashcard matching" aria-valuenow={progress.checked} aria-valuemax={Math.max(progress.total,1)}><i style={{width:percent(progress.checked,progress.total)+'%'}}/></div>
   <a className="button ghost" href={tracker}>Syllabus tracker</a>
  </div>
  <div className="fc-curriculum-list-heading"><h3>Learning outcomes and intentions</h3><p>Official wording is shown first. AI-generated sub-objectives sit underneath it.</p></div>
  {progress.groups.map(group=><details className="fc-curriculum-outcome" key={group.id}>
   <summary><span><strong>{group.section||group.strand||'Course outcome'}</strong><small>{group.objectives.filter(item=>item.cards>0&&item.status!=='practical').length} covered · {group.objectives.filter(item=>item.status==='secure').length} secure{group.page?' · PDF p. '+group.page:''}</small></span><span className="fc-curriculum-chevron" aria-hidden="true">⌄</span></summary>
   <div className="fc-curriculum-official"><span>OFFICIAL SPECIFICATION WORDING</span><p>{group.officialText}</p></div>
   <div className="fc-curriculum-subs">{group.objectives.map(item=><div className="fc-curriculum-subrow" key={item.id}>
    <div className="fc-curriculum-subtext"><strong>{item.text}</strong><small>{item.cards} supporting flashcards</small></div>
    <span className={'fc-curriculum-badge '+item.status}>{labels[item.status]}</span>
   </div>)}</div>
  </details>)}
 </>;
}
