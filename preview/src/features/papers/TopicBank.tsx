import {attachFields,sourceFields} from './source-fields';
import {useEffect,useRef,useState} from 'react';
import {Button} from '../../ui/controls';
import {NativeSelect,NativeInput} from '../../ui/native-controls';
import {filterPool,fullPaperUrl,materialNote,openingFilters,loadBank,paperLabel,snippet,title,urlFor,type Entry} from './topic-data';
import {BankEditor,Preview,Scheme,workFor,type Work,type Services} from './BankEditor';
import {groupSearchResults,type PaperDocument} from './paper-catalogue';
import './topic-bank.css';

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

type Chapters=Record<string,Record<string,string>>;
type Question=Entry&{chapters:Record<string,string>};
const describe=(r:Question)=>Object.entries(r.chapters).map(([name,detail])=>detail?name+' › '+detail:name);
type Props={cycle:string;subject?:string;topic?:string;services:Services};
export function TopicBank({cycle,subject='',topic='',services}:Props){
 const [rows,setRows]=useState<Question[]>([]),[error,setError]=useState(''),[retry,reload]=useState(0);
 const [limit,setLimit]=useState(6),[query,search]=useState('');
 const [filters,setFilters]=useState({cycle,subject:'',topic:'',detail:'',level:'',year:''});
 const [missing,setMissing]=useState('');
 const [work,setWork]=useState<Work[]>(),[busy,status]=useState('');
 const job=useRef<AbortController|null>(null);
 useEffect(()=>{
  const controller=new AbortController();
  void Promise.all([loadBank(AbortSignal.any([controller.signal,AbortSignal.timeout(25000)])),import('./chapters.json')]).then(([entries,module])=>{
   const index:Chapters=module.default;
   const data=entries.map(r=>({...r,chapters:index[r.id]??Object.fromEntries(r.topics.map(t=>[t,'']))}));
   if(controller.signal.aborted)return;
   const opening=openingFilters(data,cycle,subject,topic);
   setRows(data);setFilters(opening.filters);setMissing(opening.missing);
  }).catch(()=>{if(!controller.signal.aborted)setError('Could not load questions.');});
  return ()=>{controller.abort();job.current?.abort();};
 },[retry]);
 if(work)return <BankEditor volumes={work} services={services} close={()=>setWork(undefined)}/>;
 if(!rows.length)return error?<Button onClick={()=>{setError('');reload(retry+1);}}>Retry loading questions</Button>:<p role="status">Loading questions…</p>;
 const fields={cycle:'Exam',subject:'Subject',topic:'Topic',detail:'Subtopic',level:'Level',year:'Year'};
 const keys=Object.keys(fields) as (keyof typeof fields)[];
 const values=(r:Question,k:keyof typeof fields)=>k==='topic'?Object.keys(r.chapters):k==='detail'?[r.chapters[filters.topic]??''].filter(Boolean):[String(r[k])];
 const matches=rows.filter(r=>keys.every(k=>!filters[k]||values(r,k).includes(filters[k]))&&[r.subject,...r.topics,...describe(r),paperLabel(r)].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
 async function run(task:(signal:AbortSignal)=>Promise<Work|Work[]>){
  if(job.current)return;
  const controller=new AbortController();job.current=controller;status('Preparing PDF…');setError('');
  try{const result=await task(controller.signal);if(!controller.signal.aborted)setWork(Array.isArray(result)?result:[result]);}
  catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:'PDF unavailable.');}
  finally{job.current=null;status('');}
 }
 async function assemble(signal:AbortSignal){
  const {worksheet}=await import('./worksheet');
  const {combined,questions,layout}=await worksheet(matches,signal,n=>status('Downloading '+n+' of '+2*matches.length+' PDFs'));
  signal.throwIfAborted();
  const volumes=await Promise.all(questions.map(async (file,index)=>{
   const identity=layout+':'+index+':'+matches.map(r=>r.id).join(',');
   const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(identity));
   const id=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
   return workFor(matches[0]!,file,id,combined);
  }));
  signal.throwIfAborted();
  const link=document.createElement('a');link.href=URL.createObjectURL(combined);link.download='worksheet-with-schemes.pdf';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),60000);
  return volumes;
 }
 return <div data-topic-body="" className="bank-feed sl-stack ph-no-capture" data-sentry-mask="">
  <div className="bank-tools"><div className="sl-row"><strong role="status">{matches.length} {matches.length===1?'question':'questions'}</strong>
   <Button disabled={!filters.topic||!matches.length||!!busy} onClick={()=>void run(assemble)}>Create worksheet</Button>
   <Button variant="outline" onClick={()=>{setFilters({cycle:'',subject:'',topic:'',detail:'',level:'',year:''});search('');setLimit(6);}}>Reset filters</Button>
  </div>
  <div className="bank-filters"><label>Search<NativeInput type="search" value={query} placeholder="Topic or question" onChange={e=>{search(e.target.value);setLimit(6);}}/></label>
  {keys.map(k=>{
   const options=unique([...filterPool(rows,filters,k).flatMap(r=>values(r,k)),...(filters[k]?[filters[k]]:[])]);
   if(k==='detail'&&!options.length)return null;
   return <Filter key={k} label={fields[k]} values={k==='year'?options.reverse():options} value={filters[k]} change={v=>{setFilters({...filters,...(k==='cycle'?{subject:'',topic:'',detail:'',level:'',year:''}:k==='subject'?{topic:'',detail:''}:k==='topic'?{detail:''}:{}),[k]:v});setLimit(6);}}/>;
  })}</div>
  <small>{filters.topic?'Worksheet includes every matching question, followed by the schemes.':'Choose a topic to create a worksheet.'} Topics are suggestions.</small></div>
  {missing&&!filters.subject&&<p role="status">No {title(missing)} questions are sorted by topic yet. Showing other subjects.</p>}
  {busy&&<div role="status">{busy} <Button variant="outline" onClick={()=>job.current?.abort()}>Cancel</Button></div>}
  {error&&<p role="alert">{error}</p>}
  {!matches.length&&<p>No matches. Clear a filter or reset to see all questions.</p>}
  {matches.slice(0,limit).map(r=><article key={r.id} className="bank-card">
   <header><div><strong>{paperLabel(r)}</strong><small>{title(r.subject)} · {title(r.level)} · {describe(r).join(' · ')}</small>{materialNote(r)&&<small>{materialNote(r)}</small>}</div>
    <a href={urlFor(r)} target="_blank" rel="noopener noreferrer">Question PDF</a>
    <a href={fullPaperUrl(r)} target="_blank" rel="noopener noreferrer">Full paper</a>
    <Button disabled={!!busy} onClick={()=>void run(async signal=>workFor(r,attachFields(new File([new Uint8Array(await snippet(r,false,signal))],'question.pdf',{type:'application/pdf'}),await sourceFields(r.id))))}>Answer online</Button>
   </header>
   <Preview row={r}/><Scheme row={r}/>
  </article>)}
  {limit<matches.length&&<Button variant="outline" onClick={()=>setLimit(limit+6)}>Show more questions</Button>}
 </div>;
}
