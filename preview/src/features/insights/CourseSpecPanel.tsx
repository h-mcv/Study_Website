import {useEffect,useRef,useState} from 'react';
import {Button,SelectField} from '../../ui/controls';
import {type LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {specUrl} from './course-spec-catalogue';
import {specSubjects,specProgress,type SpecRecord} from './course-spec-model';
import {type CourseSpecService} from './course-spec-service';
const labels:Record<string,string>={practical:'Practical / non-flashcard',review:'Needs review',secure:'Secure evidence',learning:'Learning',untested:'Cards mapped, not tested',missing:'Missing from checked cards',unchecked:'Not yet checked'};
export function CourseSpecPanel({snapshot,service}:{snapshot:LegacyStudySnapshot;service?:CourseSpecService}){
 const options=specSubjects(snapshot);
 const [selected,setSelected]=useState(options[0]?.id??''),[result,setResult]=useState<{specId:string;record:SpecRecord|null;status:string}|null>(null),[busy,setBusy]=useState(false),[filter,setFilter]=useState('all');
 const pending=useRef<AbortController|null>(null);
 useEffect(()=>()=>{pending.current?.abort();},[]);
 const subject=options.find(o=>o.id===selected)??options[0];
 async function load(){
  if(!service||!subject||pending.current)return;
  const control=new AbortController();pending.current=control;setBusy(true);
  try{const reply=await service.get(subject.spec,control.signal);if(!control.signal.aborted)setResult({specId:subject.spec.id,record:reply.status==='ready'?reply.record:null,status:reply.status});}
  finally{if(pending.current===control){pending.current=null;setBusy(false);}}
 }
 const record=result?.specId===subject?.spec.id?result?.record:null;
 const progress=subject&&record?specProgress(snapshot,subject.id,record):null;
 if(!subject)return <section aria-label="Course specifications"><p>No matching archived Leaving Certificate specification for your saved subjects.</p></section>;
 return <section className="sl-card sl-stack" aria-label="Course specifications"><h3>Course specification progress</h3><SelectField label="Specification subject" options={options.map(o=>({id:o.id,label:o.label}))} value={subject.id} onChange={setSelected} disabled={busy}/>
 <a href={specUrl(subject.spec)} target="_blank" rel="noopener noreferrer">Open original archived specification PDF</a>
 <p className="sl-help">Check the PDF version against your examination year. AI-derived sub-objectives are study guidance, not official requirements.</p>
 {service?<Button onClick={()=>void load()} disabled={busy}>{busy?'Checking saved specification…':'Load saved specification'}</Button>:<p>Sign in to load your account-specific specification cache.</p>}
 {result?.specId===subject.spec.id&&result.status!=='ready'&&<p role="status">{result.status==='missing'?'No saved analysis for this specification.':'The saved specification could not be verified.'}</p>}
 {record&&progress&&<><p>{record.analysedPages} of {record.pageCount} source pages analysed · {progress.checked}/{progress.total} cards mapped to this source version.</p>
 <p>{progress.complete?'All currently readable cards have valid mapping records.':'Coverage is incomplete. Unchecked objectives are not assumed missing.'}</p>
 <SelectField label="Objective status" value={filter} onChange={setFilter} options={[{id:'all',label:'All objectives'},...Object.entries(labels).map(([id,label])=>({id,label}))]}/>
 {progress.groups.map(({parent,objectives})=>{const visible=objectives.filter(o=>filter==='all'||o.status===filter);return visible.length?<details key={parent.id}><summary>{parent.section||parent.strand||'Learning outcome'} · {visible.length} sub-objectives</summary><p>{parent.officialText} {parent.page&&<a href={specUrl(subject.spec)+'#page='+parent.page} target="_blank" rel="noopener noreferrer">Page {parent.page}</a>}</p><ul>{visible.map(o=><li key={o.sub.id}><strong>{o.sub.text}</strong><p>{labels[o.status]} · {o.covered} mapped cards · {o.attempts} recorded attempts</p></li>)}</ul></details>:null;})}</>}
 </section>;
}
