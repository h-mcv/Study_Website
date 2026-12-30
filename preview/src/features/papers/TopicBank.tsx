import {useEffect,useRef,useState} from 'react';
import {Button} from '../../ui/controls';
import {NativeButton,NativeSelect,NativeInput} from '../../ui/native-controls';
import {catalogue,filterQuestions,findSubject,fullPaperUrl,itemFor,levelsOf,loadSubject,matchingParts,matchTopic,materialNote,
 questionTopics,readIds,title,topicCounts,writeIds,type BankItem,type Cycle,type Question,type Subject} from './topic-data';
import {BankEditor,Preview,Scheme,workFor,type Work,type Services} from './BankEditor';
import {groupSearchResults,type PaperDocument} from './paper-catalogue';
import './topic-bank.css';
import {estimatePages} from './bank-layout';

const unique=(labels:string[])=>[...new Set(labels)].sort();
function Filter({label,values,value,change}:{label:string;values:string[];value:string;change:(v:string)=>void}){
 return <label>{label}<NativeSelect value={value} onChange={e=>change(e.target.value)}>
 <option value="">All</option>{values.map(v=><option key={v} value={v}>{v==='scheme'?'Marking scheme':title(v)}</option>)}</NativeSelect></label>;
}
function SearchRow({files,open}:{files:PaperDocument[];open:(doc:PaperDocument)=>void}){
 const [id,choose]=useState('');
 const r=files.find(file=>file.id===id)??files[0]!;
 return <div className="exam-paper-row"><span>{r.cycle.toUpperCase()} · {r.subjectName} · {r.year} · {r.label}</span>
  {files.length>1&&<NativeSelect aria-label="PDF version" value={r.id} onChange={event=>choose(event.target.value)}>
   {files.map((file,i)=><option key={file.id} value={file.id}>{i+1} of {files.length} · {file.id.split('/').pop()?.replace(/^.*official-/,'')}</option>)}
  </NativeSelect>}
  <Button variant="outline" onClick={()=>open(r)}>Open {r.kind==='paper'?'paper':'marking scheme'}</Button></div>;
}
export function ArchiveSearch({docs,open}:{docs:PaperDocument[];open:(doc:PaperDocument)=>void}){
 const [show,set]=useState(false),[limit,more]=useState(15);
 const [filters,update]=useState<Record<string,string>>({});
 const fields={kind:'Type',cycle:'Exam',year:'Year',subjectName:'Subject',level:'Level'};
 const keys=Object.keys(fields) as (keyof typeof fields)[];
 const matches=groupSearchResults(docs.filter(r=>keys.every(f=>!filters[f]||String(r[f])===filters[f])).sort((a,b)=>b.year-a.year));
 return <section className="bank-search"><Button variant="outline" aria-expanded={show} onClick={()=>set(!show)}>{show?'Close search':'Search papers and marking schemes'}</Button>
 {show&&<div className="sl-stack"><div className="bank-filters">{keys.map(f=>{
  const choices=unique(docs.map(r=>String(r[f])));
  return <Filter key={f} label={fields[f]} values={f==='year'?choices.reverse():choices} value={filters[f]??''} change={v=>{update({...filters,[f]:v});more(15);}}/>;
 })}</div>
 <div className="sl-row"><strong role="status">{matches.length} {matches.length===1?'result':'results'}</strong><Button variant="outline" onClick={()=>update({})}>Reset filters</Button></div>
 {matches.slice(0,limit).map(files=><SearchRow key={files[0]!.id} files={files} open={open}/>)}
 {limit<matches.length&&<Button onClick={()=>more(limit+15)}>Show more</Button>}</div>}</section>;
}

type Props={cycle:string;subject?:string;topic?:string;services:Services};
// Everything in a subject, as opposed to one topic.
const every='*';
export function TopicBank({cycle,subject='',topic='',services}:Props){
 const [exam,setExam]=useState<Cycle>(cycle==='jc'?'jc':'lc');
 const [file,setFile]=useState(()=>findSubject(cycle,subject)?.file??'');
 const [data,setData]=useState<Subject>(),[error,setError]=useState(''),[retry,reload]=useState(0);
 const [level,setLevel]=useState(''),[chosen,setChosen]=useState(''),[year,setYear]=useState(''),[course,setCourse]=useState(''),[query,setQuery]=useState('');
 const [limit,setLimit]=useState(6),[hideDone,setHideDone]=useState(false);
 const [picked,setPicked]=useState<BankItem[]>([]);
 const [missing,setMissing]=useState(()=>subject&&!findSubject(cycle,subject)?'No '+title(subject.replaceAll('-',' '))+' questions are sorted by topic yet. Choose another subject.':'');
 const [work,setWork]=useState<Work[]>(),[busy,status]=useState('');
 const job=useRef<AbortController|null>(null);
 // A link's subject and topic apply once; later choices are the student's.
 const linked=useRef(topic);
 const doneKey='study-bank-done:'+exam+':'+(services.scope??'guest');
 const [done,setDone]=useState<string[]>(()=>readIds(doneKey));
 useEffect(()=>setDone(readIds(doneKey)),[doneKey]);
 useEffect(()=>()=>job.current?.abort(),[]);
 useEffect(()=>{
  const row=catalogue.find(row=>row.file===file);
  setData(undefined);setError('');
  if(!row)return;
  let active=true;
  void loadSubject(row).then(subject=>{
   if(!active)return;
   const levels=levelsOf(subject),wanted=linked.current;linked.current='';
   let level=levels[0]??'',chosen='',query='',notice='';
   if(wanted){
    const found=levels.map(name=>[name,matchTopic(subject.levels[name]??[],wanted)] as const).find(([,match])=>match);
    if(found)[level,chosen]=[found[0],found[1]!];
    else if(filterQuestions(subject,{level,query:wanted}).length)query=wanted;
    else notice='There is no '+wanted+' topic in '+title(subject.subject)+'. Choose a topic below.';
   }
   setData(subject);setLevel(level);setChosen(chosen);setQuery(query);setYear('');setCourse('');setMissing(notice);setLimit(6);
  }).catch(()=>{if(active)setError('Could not load questions.');});
  return ()=>{active=false;};
 },[file,retry]);
 if(work)return <BankEditor volumes={work} services={services} close={()=>setWork(undefined)}/>;
 async function run(task:(signal:AbortSignal)=>Promise<Work[]>){
  if(job.current)return;
  const controller=new AbortController();job.current=controller;status('Preparing PDF…');setError('');
  try{const result=await task(controller.signal);if(!controller.signal.aborted)setWork(result);}
  catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:'PDF unavailable.');}
  finally{job.current=null;status('');}
 }
 const answer=(item:BankItem)=>void run(async signal=>{
  const {answerFile}=await import('./worksheet');
  const {file,id}=await answerFile(item,signal);
  return [workFor(item,file,id)];
 });
 const assemble=()=>void run(async signal=>{
  const {worksheet}=await import('./worksheet');
  const {id,volumes,print,schemes}=await worksheet(picked,signal,(n,total)=>status('Downloading paper '+n+' of '+total+'…'));
  const downloads=[{label:'Download worksheet',file:print},{label:'Download marking schemes',file:schemes}];
  const link=document.createElement('a');link.href=URL.createObjectURL(print);link.download=print.name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),60000);
  return volumes.map((file,i)=>workFor(picked[0]!,file,i?id.slice(0,61)+String(i).padStart(3,'0'):id,downloads));
 });
 const open=(topic:string)=>{setChosen(topic);setLimit(6);setMissing('');};
 const listing=data&&(chosen||query.trim());
 const narrowed=data?filterQuestions(data,{level,year,course,query}):[];
 const matches=data?filterQuestions(data,{level,year,course,query,...(chosen&&chosen!==every?{topic:chosen}:{})}).filter(q=>!hideDone||!done.includes(q.id)):[];
 const levels=data?levelsOf(data):[];
 const courses=data?unique(data.questions.map(q=>q.course??'old')):[];
 const years=data?unique(data.questions.filter(q=>q.level===level).map(q=>String(q.year))).reverse():[];
 const toggle=(q:Question)=>setPicked(old=>old.some(item=>item.id===q.id)?old.filter(item=>item.id!==q.id):[...old,itemFor(data!,q)]);
 const mark=(id:string)=>{const next=done.includes(id)?done.filter(x=>x!==id):[...done,id];setDone(next);writeIds(doneKey,next);};
 return <div data-topic-body="" className="bank-feed sl-stack ph-no-capture" data-sentry-mask="">
  <div className="bank-tools">
   <div className="bank-filters">
    <label>Exam<NativeSelect value={exam} onChange={e=>{setExam(e.target.value==='jc'?'jc':'lc');setFile('');setMissing('');}}>
     <option value="lc">Leaving Certificate</option><option value="jc">Junior Cycle</option></NativeSelect></label>
    <label>Subject<NativeSelect value={file} onChange={e=>{setFile(e.target.value);setMissing('');}}>
     <option value="">Choose a subject</option>{catalogue.filter(row=>row.cycle===exam).map(row=><option key={row.file} value={row.file}>{title(row.subject)}</option>)}</NativeSelect></label>
    {data&&levels.length>1&&<label>Level<NativeSelect value={level} onChange={e=>{const next=e.target.value;setLevel(next);setYear('');setLimit(6);
      if(chosen!==every&&!(data.levels[next]??[]).includes(chosen))setChosen('');}}>
     {levels.map(name=><option key={name} value={name}>{title(name)}</option>)}</NativeSelect></label>}
    {courses.length>1&&<label>Course<NativeSelect value={course} onChange={e=>{setCourse(e.target.value);setLimit(6);}}>
     <option value="">All</option><option value="old">Old course</option><option value="new">New course</option></NativeSelect></label>}
    {listing&&<Filter label="Year" values={years} value={year} change={v=>{setYear(v);setLimit(6);}}/>}
    {data&&<label>Search<NativeInput type="search" value={query} placeholder="Words in the question" onChange={e=>{setQuery(e.target.value);setLimit(6);}}/></label>}
   </div>
   {data?.oldCourse&&courses.length===1&&courses[0]==='old'&&<small>These are old course papers. The new {title(data.subject)} course is first examined in 2027, so it has no papers yet.</small>}
   <small>Questions come from past SEC papers. Topics are our suggestions.</small>
  </div>
  {missing&&<p role="status">{missing}</p>}
  {busy&&<div role="status">{busy} <Button variant="outline" onClick={()=>job.current?.abort()}>Cancel</Button></div>}
  {error&&<p role="alert">{error} {file&&!data&&<Button variant="outline" onClick={()=>reload(retry+1)}>Retry loading questions</Button>}</p>}
  {!file&&<div className="bank-grid" role="group" aria-label="Subjects">{catalogue.filter(row=>row.cycle===exam).map(row=>
   <NativeButton unstyled type="button" key={row.file} onClick={()=>{setFile(row.file);setMissing('');}}><strong>{title(row.subject)}</strong><small>{row.count} questions</small></NativeButton>)}</div>}
  {file&&!data&&!error&&<p role="status">Loading questions…</p>}
  {data&&!listing&&<>
   <h2 className="bank-heading">{title(data.subject)} topics</h2>
   <div className="bank-grid" role="group" aria-label="Topics">
    <NativeButton unstyled type="button" onClick={()=>open(every)}><strong>All questions</strong><small>{narrowed.length} {narrowed.length===1?'question':'questions'}</small></NativeButton>
    {topicCounts(data,level,narrowed).map(({name,count})=><NativeButton unstyled type="button" key={name} disabled={!count} onClick={()=>open(name)}><strong>{name}</strong><small>{count?count+(count===1?' question':' questions'):'None yet'}</small></NativeButton>)}
   </div>
  </>}
  {data&&listing&&<>
   <div className="sl-row bank-listing">
    <Button variant="outline" onClick={()=>{setChosen('');setQuery('');setYear('');setLimit(6);}}>← Topics</Button>
    <h2 className="bank-heading">{chosen&&chosen!==every?chosen:query.trim()?'Search results':'All questions'}</h2>
    <strong role="status">{matches.length} {matches.length===1?'question':'questions'}</strong>
    <label className="bank-check"><NativeInput type="checkbox" unstyled checked={hideDone} onChange={e=>{setHideDone(e.target.checked);setLimit(6);}}/> Hide done</label>
    {chosen&&chosen!==every&&matches.some(q=>!picked.some(item=>item.id===q.id))&&matches.length<=25&&
     <Button variant="outline" onClick={()=>setPicked(old=>[...old,...matches.filter(q=>!old.some(item=>item.id===q.id)).map(q=>itemFor(data,q))])}>Add all to worksheet</Button>}
   </div>
   {!matches.length&&<p>No matches. Try another year, level or search.</p>}
   {matches.slice(0,limit).map(q=>{
    const item=itemFor(data,q),added=picked.some(row=>row.id===q.id),finished=done.includes(q.id),note=materialNote(q);
    const parts=chosen&&chosen!==every&&q.parts.length>1?matchingParts(data,q,chosen):[];
    return <article key={q.id} className="bank-card">
     <header><div><strong>{item.label}</strong>
      <small>{[title(data.subject),title(q.level),q.marks?q.marks+' marks':''].filter(Boolean).join(' · ')}</small>
      {parts.length>0&&<small className="bank-match">{parts.length===q.parts.length?'The whole question is on this topic.':'On this topic: part'+(parts.length===1?' ':'s ')+parts.map(p=>p.label).join(', ')}</small>}
      <small>{questionTopics(data,q).join(' · ')}</small>
      {note&&<small>{note}</small>}</div>
      <Button disabled={!!busy} onClick={()=>answer(item)}>Answer online</Button>
      <Button variant="outline" aria-pressed={added} onClick={()=>toggle(q)}>{added?'✓ On worksheet':'Add to worksheet'}</Button>
      <Button variant="outline" aria-pressed={finished} onClick={()=>mark(q.id)}>{finished?'✓ Done':'Mark as done'}</Button>
      <a href={fullPaperUrl(q.paper,q.r)} target="_blank" rel="noopener noreferrer">Full paper</a>
     </header>
     <Preview row={item}/><Scheme row={item}/>
    </article>;
   })}
   {limit<matches.length&&<Button variant="outline" onClick={()=>setLimit(limit+6)}>Show more questions</Button>}
  </>}
  {picked.length>0&&<WorksheetBar picked={picked} busy={!!busy} create={assemble} remove={id=>setPicked(old=>old.filter(item=>item.id!==id))} clear={()=>setPicked([])}/>}
 </div>;
}
function WorksheetBar({picked,busy,create,remove,clear}:{picked:BankItem[];busy:boolean;create:()=>void;remove:(id:string)=>void;clear:()=>void}){
 const pages=estimatePages(picked.map(item=>({regions:item.r})));
 return <section className="bank-worksheet" aria-label="Your worksheet">
  <div className="sl-row"><strong role="status">{picked.length} {picked.length===1?'question':'questions'} · about {pages} {pages===1?'page':'pages'}</strong>
   <Button disabled={busy} onClick={create}>Create worksheet</Button>
   <Button variant="outline" disabled={busy} onClick={clear}>Clear</Button></div>
  <details><summary>Questions on this worksheet</summary><ol>{picked.map(item=><li key={item.id}>{title(item.subject)} · {item.label} <Button variant="outline" size="sm" disabled={busy} aria-label={'Remove '+item.label} onClick={()=>remove(item.id)}>Remove</Button></li>)}</ol>
   <small>Marking schemes download as a separate file.</small></details>
 </section>;
}
