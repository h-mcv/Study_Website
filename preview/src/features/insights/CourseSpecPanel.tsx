import {useEffect,useRef,useState} from 'react';
import {Button,SelectField} from '../../ui/controls';
import {type LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {specUrl} from './course-spec-catalogue';
import {specSubjects,specProgress,type SpecRecord} from './course-spec-model';
import {type createStudyAiJson} from '../../data/study-ai-json';
import {type SaveAccountChange} from '../flashcards/AccountFlashcardEditor';
import {applySpecMappings,mapSpecCards,uncheckedSpecCards} from './course-spec-mapping';
import {analyseCourseSpec} from './course-spec-import';
import {type CourseSpecService} from './course-spec-service';
const labels:Record<string,string>={practical:'Practical / non-flashcard',review:'Needs review',secure:'Secure evidence',learning:'Learning',untested:'Cards mapped, not tested',missing:'Missing from checked cards',unchecked:'Not yet checked'};
export function CourseSpecPanel({snapshot,service,request,writer}:{snapshot:LegacyStudySnapshot;service?:CourseSpecService;request?:ReturnType<typeof createStudyAiJson>;writer?:{revision:string;save:SaveAccountChange}}){
 const options=specSubjects(snapshot);
 const [selected,setSelected]=useState(options[0]?.id??''),[result,setResult]=useState<{specId:string;record:SpecRecord|null;status:string}|null>(null),[busy,setBusy]=useState(false),[filter,setFilter]=useState('all');
 const [draft,setDraft]=useState<{specId:string;record:SpecRecord;rejected:number}|null>(null),[message,setMessage]=useState('');
 const pending=useRef<AbortController|null>(null),[saving,setSaving]=useState(false);
 useEffect(()=>()=>{pending.current?.abort();},[]);
 const subject=options.find(o=>o.id===selected)??options[0];
 async function load(){
  if(!service||!subject||pending.current)return;
  const control=new AbortController();pending.current=control;setBusy(true);
  try{const reply=await service.get(subject.spec,control.signal);if(!control.signal.aborted)setResult({specId:subject.spec.id,record:reply.status==='ready'?reply.record:null,status:reply.status});}
  finally{if(pending.current===control){pending.current=null;setBusy(false);}}
 }
 async function analyse(){
  if(!subject||!service||!request||pending.current||result?.specId!==subject.spec.id||result.status!=='missing')return;
  const control=new AbortController();pending.current=control;setBusy(true);setMessage('');
  try{const generated=await analyseCourseSpec(subject.spec,request,control.signal,text=>{if(!control.signal.aborted)setMessage(text);});if(!control.signal.aborted){setDraft({specId:subject.spec.id,...generated});setMessage('Review the extracted wording and AI sub-objectives before caching.');}}
  catch(error){if(!control.signal.aborted)setMessage(error instanceof Error?error.message:'Analysis failed. No cache saved.');}
  finally{if(pending.current===control){pending.current=null;setBusy(false);}}
 }
 async function saveDraft(){
  if(!subject||!service||!draft||draft.specId!==subject.spec.id||pending.current)return;
  const control=new AbortController();pending.current=control;setBusy(true);setSaving(true);
  try{
   const before=await service.get(subject.spec,control.signal);
   if(control.signal.aborted)return;
   if(before.status==='ready'){setResult({specId:subject.spec.id,record:before.record,status:'ready'});setMessage('A saved analysis already exists; it was not overwritten.');setDraft(null);return;}
   if(before.status!=='missing'){setMessage('Could not confirm the cache is empty. Your draft is retained.');return;}
   const reply=await service.save(subject.spec,draft.record,control.signal);
   if(!control.signal.aborted&&reply.status==='ready'){setResult({specId:subject.spec.id,record:reply.record,status:'ready'});setDraft(null);setMessage('Specification analysis saved.');}
   else if(!control.signal.aborted)setMessage('Cache save could not be confirmed. Your draft is retained.');
  }finally{setSaving(false);if(pending.current===control){pending.current=null;setBusy(false);}}
 }
 const record=result?.specId===subject?.spec.id?result?.record:null;
 const progress=subject&&record?specProgress(snapshot,subject.id,record):null;
 const unchecked=subject&&record?uncheckedSpecCards(snapshot,subject.id,record):0;
 async function mapCards(){
  if(!subject||!record||!writer||!request||pending.current||!unchecked)return;
  if(!window.confirm('Check up to 40 unmapped flashcards? Their text will be sent to the authenticated AI service with a small set of relevant curriculum candidates.'))return;
  const control=new AbortController();pending.current=control;setBusy(true);setMessage('');
  try{const mapped=await mapSpecCards(snapshot,subject.id,record,request,control.signal,text=>{if(!control.signal.aborted)setMessage(text);});if(control.signal.aborted)return;
   if(!mapped.length){setMessage('No readable unmapped cards in this batch.');return;}
   setSaving(true);setMessage(await writer.save(writer.revision,current=>applySpecMappings(current,subject.id,record,mapped))?'Card mappings saved.':'Save not confirmed. Review the latest account state.');
  }catch(error){if(!control.signal.aborted)setMessage(error instanceof Error?error.message:'Mapping failed.');}
  finally{setSaving(false);if(pending.current===control){pending.current=null;setBusy(false);}}
 }
 if(!subject)return <section aria-label="Course specifications"><p>No matching archived Leaving Certificate specification for your saved subjects.</p></section>;
 return <section className="sl-card sl-stack" aria-label="Course specifications"><h3>Course specification progress</h3><SelectField label="Specification subject" options={options.map(o=>({id:o.id,label:o.label}))} value={subject.id} onChange={value=>{if(draft&&!window.confirm('Discard this unsaved specification analysis?'))return;setSelected(value);setDraft(null);setMessage('');}} disabled={busy}/>
 <a href={specUrl(subject.spec)} target="_blank" rel="noopener noreferrer">Open original archived specification PDF</a>
 <p className="sl-help">Check the PDF version against your examination year. AI-derived sub-objectives are study guidance, not official requirements.</p>
 {service?<Button onClick={()=>void load()} disabled={busy||!!draft}>{busy?'Checking saved specification…':'Load saved specification'}</Button>:<p>Sign in to load your account-specific specification cache.</p>}
 {result?.specId===subject.spec.id&&result.status!=='ready'&&<p role="status">{result.status==='missing'?'No saved analysis for this specification.':'The saved specification could not be verified.'}</p>}
 {result?.specId===subject.spec.id&&result.status==='missing'&&request&&service&&!draft&&<><p>Analysis sends the archived public PDF text to the authenticated AI service in batches. The PDF itself remains the source of truth.</p><Button disabled={busy} onClick={()=>void analyse()}>Import and analyse specification</Button></>}
 {busy&&!saving&&<Button variant="outline" onClick={()=>{pending.current?.abort();pending.current=null;setBusy(false);setMessage('Cancelled. No further analysis requested.');}}>Cancel request</Button>}
 {message&&<p role="status">{message}</p>}
 {draft&&draft.specId===subject.spec.id&&<section className="sl-card sl-stack" aria-label="Review specification analysis"><h4>Review extracted outcomes</h4><p>{draft.record.outcomes.length} extracted outcomes · {draft.record.analysedPages}/{draft.record.pageCount} pages with readable text · {draft.rejected} unsupported quotations excluded. Extraction may still omit requirements.</p>{draft.record.outcomes.map(o=><details key={o.id}><summary>{o.section||'Outcome'} · Page {o.page}</summary><p>{o.officialText}</p><ul>{o.subObjectives.map(s=><li key={s.id}>{s.text} (AI-generated)</li>)}</ul></details>)}<Button disabled={busy} onClick={()=>void saveDraft()}>Save reviewed analysis</Button><Button variant="outline" disabled={busy} onClick={()=>setDraft(null)}>Discard analysis</Button></section>}
 {record&&progress&&<><p>{record.analysedPages} of {record.pageCount} source pages analysed · {progress.checked}/{progress.total} cards mapped to this source version.</p>
 {writer&&request&&<><p className="sl-help">Mapping uses bounded keyword candidates and AI judgement. An empty match is not proof of missing knowledge.</p><Button variant="outline" disabled={busy||!unchecked} onClick={()=>void mapCards()}>Check next {unchecked||0} unmapped cards</Button></>}
 <p>{progress.complete?'All currently readable cards have valid mapping records.':'Coverage is incomplete. Unchecked objectives are not assumed missing.'}</p>
 <SelectField label="Objective status" value={filter} onChange={setFilter} options={[{id:'all',label:'All objectives'},...Object.entries(labels).map(([id,label])=>({id,label}))]}/>
 {progress.groups.map(({parent,objectives})=>{const visible=objectives.filter(o=>filter==='all'||o.status===filter);return visible.length?<details key={parent.id}><summary>{parent.section||parent.strand||'Learning outcome'} · {visible.length} sub-objectives</summary><p>{parent.officialText} {parent.page&&<a href={specUrl(subject.spec)+'#page='+parent.page} target="_blank" rel="noopener noreferrer">Page {parent.page}</a>}</p><ul>{visible.map(o=><li key={o.sub.id}><strong>{o.sub.text}</strong><p>{labels[o.status]} · {o.covered} mapped cards · {o.attempts} recorded attempts</p></li>)}</ul></details>:null;})}</>}
 </section>;
}
