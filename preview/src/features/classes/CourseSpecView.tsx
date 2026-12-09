import { useEffect,useState } from 'react';
import { type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { Button,SelectField } from '../../ui/controls';
import { type CourseSpec,courseSpecUrl } from './course-catalogue.ts';
import { courseCoverage,type CachedCourseSpec } from './course-progress.ts';
import { type CourseSpecReader } from './course-spec-reader.ts';
import { site } from '../../site';

const statusLabels={practical:'Practical or performance assessment',missing:'Missing from checked cards',unchecked:'Not yet checked',review:'Needs review',secure:'Secure',learning:'Learning',untested:'Covered · not practised'};
export function CourseSpecView({spec,subjectId,snapshot,reader}:{spec:CourseSpec;subjectId:string;snapshot:LegacyStudySnapshot;reader?:CourseSpecReader}){
 const [record,setRecord]=useState<CachedCourseSpec|null>(null),[status,setStatus]=useState('idle'),[refresh,setRefresh]=useState(0),[filter,setFilter]=useState('all'),[page,setPage]=useState(0);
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
 const groups=coverage?.groups.filter(g=>filter==='all'||g.objectives.some(o=>o.status===filter))??[];
 const url=courseSpecUrl(spec);
 return <section className="sl-card sl-stack" aria-label="Course specification tracker">
  <h4>{spec.name}</h4>
  <p>Archived specification. Check that the source applies to your exam year, especially for revised subjects.</p>
  <a href={url} target="_blank" rel="noreferrer">Open archived specification PDF</a>
  {!reader?<p>Sign in to load your previously analysed course specification.</p>:status==='loading'?<p role="status">Loading your saved specification…</p>:status==='missing'?<p role="status">No analysed specification for this source version was found in your account.</p>:status!=='ready'?<p role="status">The cached specification could not be verified or loaded.</p>:null}
  {reader&&status!=='loading'&&<Button variant="outline" onClick={()=>setRefresh(n=>n+1)}>Reload saved specification</Button>}
  {record&&coverage&&<>
   <p className="sl-help">Cached AI extraction: {record.analysedPages} of {record.pageCount} source pages analysed. Review statements against the PDF. Sub-objectives are AI-generated, not official text.</p>
   <div className="sl-grid"><div><strong>{coverage.covered}/{coverage.eligible}</strong><p>Covered objectives</p></div><div><strong>{coverage.practised}/{coverage.eligible}</strong><p>Practised objectives</p></div><div><strong>{coverage.secure}/{coverage.eligible}</strong><p>Secure objectives</p></div></div>
   <p>{coverage.checked} of {coverage.total} cards checked against this specification. {coverage.complete?'Coverage check complete for the saved cards.':'Missing coverage is not inferred until all cards are checked.'}</p>
   <SelectField label="Filter curriculum objectives" value={filter} onChange={v=>{setFilter(v);setPage(0);}} options={[{id:'all',label:'All objectives'},...Object.entries(statusLabels).map(([id,label])=>({id,label}))]}/>
   {!groups.length&&<p>No outcomes match this filter.</p>}
   {groups.slice(page*12,page*12+12).map(g=><details className="sl-disclosure" key={g.id}>
    <summary>{g.section||g.strand||'Learning outcome'} · {g.objectives.filter(o=>o.cards>0&&o.status!=='practical').length} covered</summary>
    <div className="sl-stack"><p>{g.officialText}</p>{g.page&&<a href={url+'#page='+g.page} target="_blank" rel="noreferrer">Check source page {g.page}</a>}
    <ul>{g.objectives.filter(o=>filter==='all'||o.status===filter).map(o=><li key={o.id}><strong>{o.text}</strong><p className="sl-help">{statusLabels[o.status as keyof typeof statusLabels]} · {o.cards} linked cards · {o.dimension}</p></li>)}</ul></div>
   </details>)}
   {groups.length>12&&<div className="sl-row"><Button variant="outline" disabled={page===0} onClick={()=>setPage(n=>n-1)}>Previous outcomes</Button><span>Page {page+1} of {Math.ceil(groups.length/12)}</span><Button variant="outline" disabled={(page+1)*12>=groups.length} onClick={()=>setPage(n=>n+1)}>Next outcomes</Button></div>}
  </>}
  <p className="sl-help">New PDF analysis and card matching still use the original tracker; this view reads existing validated mappings and review evidence without changing your account.</p>
  <a href={site.origin+'/classes?section=syllabus'}>Open original syllabus tracker</a>
 </section>;
}
