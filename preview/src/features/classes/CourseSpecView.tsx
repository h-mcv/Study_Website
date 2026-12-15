import { useEffect,useMemo,useRef,useState } from 'react';
import { readCurriculumEvidence } from '../learning/curriculum-evidence.ts';
import { PrerequisiteEditor } from '../learning/PrerequisiteEditor';
import type {PrerequisiteCommand} from '../learning/prerequisites.ts';
import {CurriculumSummary} from './CurriculumSummary';
import {isRecord} from '../../data/legacy-snapshot.ts';
import { type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { Button,SelectField } from '../../ui/controls';
import { type CourseSpec,courseSpecUrl } from './course-catalogue.ts';
import { courseCoverage,type CachedCourseSpec } from './course-progress.ts';
import { type CourseSpecReader } from './course-spec-reader.ts';
import { type CourseSpecImporter,type CourseSpecReview } from './course-spec-importer.ts';
export type CheckCoverage=(subjectId:string,spec:CourseSpec,record:CachedCourseSpec,signal:AbortSignal,progress:(message:string)=>void)=>Promise<string>;

const statusLabels={practical:'Practical or performance assessment',missing:'Missing from checked cards',unchecked:'Not yet checked',review:'Needs review',secure:'Secure',learning:'Learning',untested:'Covered · not practised'};
export function CourseSpecView({spec,subjectId,snapshot,reader,importer,checkCoverage,onPendingChange,savePrerequisite}:{spec:CourseSpec;savePrerequisite?:(command:PrerequisiteCommand)=>Promise<boolean>;subjectId:string;snapshot:LegacyStudySnapshot;reader?:CourseSpecReader;importer?:CourseSpecImporter;checkCoverage?:CheckCoverage;onPendingChange?:((pending:boolean)=>void)|undefined}){
 const [record,setRecord]=useState<CachedCourseSpec|null>(null),[status,setStatus]=useState('idle'),[refresh,setRefresh]=useState(0),[filter,setFilter]=useState('all'),[page,setPage]=useState(0);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[draft,setDraft]=useState<CourseSpecReview|null>(null),[draftPage,setDraftPage]=useState(0);
 const draftRef=useRef<CourseSpecReview|null>(null);
 const action=useRef<AbortController|null>(null);
 useEffect(()=>()=>{action.current?.abort();if(draftRef.current)importer?.discard(draftRef.current);},[importer]);
 useEffect(()=>{onPendingChange?.(busy||!!draft);},[busy,draft,onPendingChange]);
 useEffect(()=>()=>onPendingChange?.(false),[onPendingChange]);
 function clearDraft(){if(draftRef.current)importer?.discard(draftRef.current);draftRef.current=null;setDraft(null);setDraftPage(0);}
 async function run(work:(signal:AbortSignal)=>Promise<void>){
  if(action.current)return;
  const control=new AbortController();action.current=control;setBusy(true);setMessage('');
  try{await work(control.signal);}catch{if(!control.signal.aborted)setMessage('The operation failed. No successful save was confirmed.');}
  finally{if(action.current===control){action.current=null;setBusy(false);}}
 }
 useEffect(()=>{
  if(!reader)return;
  const controller=new AbortController();setRecord(null);setStatus('loading');
  void reader(spec,controller.signal).then(result=>{
   if(controller.signal.aborted)return;
   setStatus(result.status);if(result.status==='ready')setRecord(result.record);
  },()=>{if(!controller.signal.aborted)setStatus('unavailable');});
  return ()=>controller.abort();
 },[reader,spec,refresh]);
 const coverage=record?courseCoverage(snapshot,subjectId,spec,record):null;
 const evidence=useMemo(()=>record?readCurriculumEvidence(snapshot,subjectId,spec,record,Date.now()):null,[snapshot,subjectId,spec,record]);
 const groups=coverage?.groups.filter(g=>filter==='all'||g.objectives.some(o=>o.status===filter))??[];
 const url=courseSpecUrl(spec);
 const subjects=Array.isArray(snapshot.subjects)?snapshot.subjects.filter(s=>isRecord(s)&&s.id===subjectId):[];
 const level=subjects.length===1&&isRecord(subjects[0])?subjects[0].level:undefined;
 return <section className="sl-card sl-stack" aria-label="Course specification tracker">
  <h4>{spec.name}</h4>
  <p>Archived specification. Check that the source applies to your exam year, especially for revised subjects.</p>
  <CurriculumSummary cycle="lc" subjectId={spec.id} examYear={snapshot.settings.graduationYear} level={level}/>
  <p className="sl-help">The archived PDF has not been certified as the correct cohort document.</p>
  <a href={url} target="_blank" rel="noreferrer">Open archived specification PDF</a>
  {!reader?<p>Sign in to load your previously analysed course specification.</p>:status==='loading'?<p role="status">Loading your saved specification…</p>:status==='missing'?<p role="status">No analysed specification for this source version was found in your account.</p>:status!=='ready'?<p role="status">The cached specification could not be verified or loaded.</p>:null}
  {reader&&status!=='loading'&&<Button variant="outline" disabled={busy||!!draft} onClick={()=>setRefresh(n=>n+1)}>Reload saved specification</Button>}
  {status==='missing'&&importer&&!draft&&<><p className="sl-help">Analysis sends public archived source text in bounded batches. Nothing is cached until you review the result.</p><Button disabled={busy} onClick={()=>void run(async signal=>{const result=await importer.prepare(spec,signal,value=>{if(!signal.aborted)setMessage(value);});if(signal.aborted){if(result.status==='review')importer.discard(result.review);return;}if(result.status==='ready'){setRecord(result.record);setStatus('ready');setMessage('A saved analysis already exists.');}else if(result.status==='review'){draftRef.current=result.review;setDraft(result.review);setDraftPage(0);setMessage('Review the extracted wording and AI sub-objectives before saving.');}else setMessage(result.message);})}>Import and analyse specification</Button></>}
  {draft&&importer&&<section className="sl-card sl-stack" aria-label="Review specification analysis"><h5>Review extracted outcomes</h5><p>{draft.record.outcomes.length} extracted outcomes · {draft.record.analysedPages}/{draft.record.pageCount} source pages with readable text. Extraction may omit requirements; the PDF remains authoritative.</p>
   {draft.record.outcomes.slice(draftPage*12,draftPage*12+12).map(outcome=><details key={outcome.id}><summary>{outcome.section||outcome.strand||'Learning outcome'} · Page {outcome.page??'unknown'}</summary><p>{outcome.officialText}</p>{outcome.page&&<a href={url+'#page='+outcome.page} target="_blank" rel="noreferrer">Check source page {outcome.page}</a>}<ul>{outcome.subObjectives.map(sub=><li key={sub.id}>{sub.text} (AI-generated)</li>)}</ul></details>)}
   {draft.record.outcomes.length>12&&<div className="sl-row"><Button variant="outline" disabled={draftPage===0} onClick={()=>setDraftPage(n=>n-1)}>Previous review outcomes</Button><span>Page {draftPage+1} of {Math.ceil(draft.record.outcomes.length/12)}</span><Button variant="outline" disabled={(draftPage+1)*12>=draft.record.outcomes.length} onClick={()=>setDraftPage(n=>n+1)}>Next review outcomes</Button></div>}
   <Button disabled={busy} onClick={()=>void run(async signal=>{const result=await importer.save(draft,signal,value=>{if(!signal.aborted)setMessage(value);});if(signal.aborted)return;if(result.status==='ready'){clearDraft();setRecord(result.record);setStatus('ready');setMessage('Specification saved.');}else setMessage(result.message);})}>Save reviewed analysis</Button>
   <Button variant="outline" disabled={busy} onClick={()=>{clearDraft();setMessage('Analysis discarded. No cache was saved by this action.');}}>Discard analysis</Button>
  </section>}
  {busy&&<Button variant="outline" onClick={()=>{action.current?.abort();action.current=null;setBusy(false);setMessage('Cancelled. A submitted save may still complete; reload to verify.');}}>Cancel operation</Button>}
  {message&&<p role="status">{message}</p>}
  {record&&coverage&&<>
   <p className="sl-help">Cached AI extraction: {record.analysedPages} of {record.pageCount} source pages analysed. Review statements against the PDF. Sub-objectives are AI-generated, not official text.</p>
   <div className="sl-grid"><div><strong>{coverage.covered}/{coverage.eligible}</strong><p>Covered objectives</p></div><div><strong>{coverage.practised}/{coverage.eligible}</strong><p>Practised objectives</p></div><div><strong>{coverage.secure}/{coverage.eligible}</strong><p>Secure objectives</p></div></div>
   {evidence?.status==='ready'&&<p className="sl-help">{evidence.linked} first-response observations linked to current curriculum objectives by the learning engine. Recognition, recall and application are kept separate. These are provisional estimates, not verified exam mastery.</p>}
   <p>{coverage.checked} of {coverage.total} cards checked against this specification. {coverage.complete?'Coverage check complete for the saved cards.':'Missing coverage is not inferred until all cards are checked.'}</p>
   {checkCoverage&&<Button disabled={busy||coverage.complete} onClick={()=>void run(async signal=>{const result=await checkCoverage(subjectId,spec,record,signal,value=>{if(!signal.aborted)setMessage(value);});if(!signal.aborted)setMessage(result);})}>Check flashcard coverage</Button>}
   <p className="sl-help">Each check prepares up to 96 supported cards in bounded batches. AI matching uses a shortlist of likely objectives; missing means no match found among checked cards, not proof that the topic is absent. Unsupported cards remain unchecked.</p>
   <PrerequisiteEditor snapshot={snapshot} subjectId={subjectId} spec={spec} record={record} components={evidence?.status==='ready'?evidence.components:undefined} save={savePrerequisite}/>
   <SelectField label="Filter curriculum objectives" value={filter} onChange={v=>{setFilter(v);setPage(0);}} options={[{id:'all',label:'All objectives'},...Object.entries(statusLabels).map(([id,label])=>({id,label}))]}/>
   {!groups.length&&<p>No outcomes match this filter.</p>}
   {groups.slice(page*12,page*12+12).map(g=><details className="sl-disclosure" key={g.id}>
    <summary>{g.section||g.strand||'Learning outcome'} · {g.objectives.filter(o=>o.cards>0&&o.status!=='practical').length} covered</summary>
    <div className="sl-stack"><p>{g.officialText}</p>{g.page&&<a href={url+'#page='+g.page} target="_blank" rel="noreferrer">Check source page {g.page}</a>}
    <ul>{g.objectives.filter(o=>filter==='all'||o.status===filter).map(o=><li key={o.id}><strong>{o.text}</strong><p className="sl-help">{statusLabels[o.status as keyof typeof statusLabels]} · {o.cards} linked cards · {o.dimension}</p>{evidence?.status==='ready'&&(()=>{const model=evidence.components.get(o.id);return model&&model.status!=='practical'?<p className="sl-help">Learning evidence: {model.status==='untested'?'No classified responses':model.status==='limited'?'Limited evidence':model.status==='review'?'Review recommended':'Developing'} · Recognition {model.levels[0].observations} · Recall {model.levels[1].observations} · Application {model.levels[2].observations}</p>:null;})()}</li>)}</ul></div>
   </details>)}
   {groups.length>12&&<div className="sl-row"><Button variant="outline" disabled={page===0} onClick={()=>setPage(n=>n-1)}>Previous outcomes</Button><span>Page {page+1} of {Math.ceil(groups.length/12)}</span><Button variant="outline" disabled={(page+1)*12>=groups.length} onClick={()=>setPage(n=>n+1)}>Next outcomes</Button></div>}
  </>}
  <p className="sl-help">Only extracted statements and AI-generated sub-objectives are cached. Check the original document before relying on coverage.</p>
 </section>;
}
