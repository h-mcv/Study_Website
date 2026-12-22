import {useEffect,useRef,useState} from 'react';
import {Button} from '../../ui/controls';
import {NativeSelect,NativeInput} from '../../ui/native-controls';
import {loadBank,paperLabel,snippet,title,urlFor,type Entry} from './topic-data';
import {BankEditor,Preview,Scheme,workFor,type Work,type Services} from './BankEditor';
import type {PaperDocument} from './paper-catalogue';
import './topic-bank.css';

const unique=(labels:string[])=>[...new Set(labels)].sort();
function Filter({label,values,value,change}:{label:string;values:string[];value:string;change:(v:string)=>void}){
 return <label>{label}<NativeSelect value={value} onChange={e=>change(e.target.value)}>
 <option value="">All</option>{values.map(v=><option key={v} value={v}>{v==='scheme'?'Marking scheme':title(v)}</option>)}</NativeSelect></label>;
}
export function ArchiveSearch({docs,open}:{docs:PaperDocument[];open:(doc:PaperDocument)=>void}){
 const [show,set]=useState(false),[limit,more]=useState(15);
 const [filters,update]=useState<Record<string,string>>({});
 const fields={kind:'Type',cycle:'Exam',year:'Year',subjectName:'Subject',level:'Level'};
 const keys=Object.keys(fields) as (keyof typeof fields)[];
 const matches=docs.filter(r=>keys.every(f=>!filters[f]||String(r[f])===filters[f])).sort((a,b)=>b.year-a.year);
 return <section className="bank-search"><Button variant="outline" aria-expanded={show} onClick={()=>set(!show)}>{show?'Close search':'Search papers and marking schemes'}</Button>
 {show&&<div className="sl-stack"><div className="bank-filters">{keys.map(f=>{
  const choices=unique(docs.map(r=>String(r[f])));
  return <Filter key={f} label={fields[f]} values={f==='year'?choices.reverse():choices} value={filters[f]??''} change={v=>{update({...filters,[f]:v});more(15);}}/>;
 })}</div>
 <div className="sl-row"><strong role="status">{matches.length} {matches.length===1?'result':'results'}</strong><Button variant="outline" onClick={()=>update({})}>Reset filters</Button></div>
 {matches.slice(0,limit).map(r=><div className="exam-paper-row" key={r.id}><span>{r.cycle.toUpperCase()} · {r.subjectName} · {r.year} · {r.label}</span>
 <Button variant="outline" onClick={()=>open(r)}>Open {r.kind==='paper'?'paper':'marking scheme'}</Button></div>)}
 {limit<matches.length&&<Button onClick={()=>more(limit+15)}>Show more</Button>}</div>}</section>;
}

type Props={cycle:string;subject?:string;topic?:string;services:Services};
export function TopicBank({cycle,subject='',topic='',services}:Props){
 const [rows,setRows]=useState<Entry[]>([]),[error,setError]=useState(''),[retry,reload]=useState(0);
 const [limit,setLimit]=useState(6),[query,search]=useState('');
 const [filters,setFilters]=useState({cycle,subject:subject==='maths'?'mathematics':subject.replaceAll('-',' '),topic,level:'',year:''});
 const [work,setWork]=useState<Work[]>(),[busy,status]=useState('');
 const job=useRef<AbortController|null>(null);
 useEffect(()=>{
  const controller=new AbortController();
  void loadBank(AbortSignal.any([controller.signal,AbortSignal.timeout(25000)])).then(data=>{
   if(controller.signal.aborted)return;
   setRows(data);
   setFilters(f=>({...f,subject:data.some(r=>r.subject===f.subject)?f.subject:'',topic:data.some(r=>r.topics.includes(f.topic))?f.topic:''}));
  }).catch(()=>{if(!controller.signal.aborted)setError('Could not load questions.');});
  return ()=>{controller.abort();job.current?.abort();};
 },[retry]);
 if(work)return <BankEditor volumes={work} services={services} close={()=>setWork(undefined)}/>;
 if(!rows.length)return error?<Button onClick={()=>{setError('');reload(retry+1);}}>Retry loading questions</Button>:<p role="status">Loading questions…</p>;
 const fields={cycle:'Exam',subject:'Subject',topic:'Topic',level:'Level',year:'Year'};
 const keys=Object.keys(fields) as (keyof typeof fields)[];
 const values=(r:Entry,k:keyof typeof fields)=>k==='topic'?r.topics:[String(r[k])];
 const matches=rows.filter(r=>keys.every(k=>!filters[k]||values(r,k).includes(filters[k]))&&[r.subject,...r.topics,paperLabel(r)].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
 async function run(task:(signal:AbortSignal)=>Promise<Work|Work[]>){
  if(job.current)return;
  const controller=new AbortController();job.current=controller;status('Preparing PDF…');setError('');
  try{const result=await task(controller.signal);if(!controller.signal.aborted)setWork(Array.isArray(result)?result:[result]);}
  catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:'PDF unavailable.');}
  finally{job.current=null;status('');}
 }
 async function assemble(signal:AbortSignal){
  const {worksheet}=await import('./worksheet');
  const {combined,questions}=await worksheet(matches,signal,n=>status('Preparing '+n+' of '+2*matches.length+' PDFs'));
  signal.throwIfAborted();
  const volumes=await Promise.all(questions.map(async (file,index)=>{
   const identity='worksheet-v1:'+index+':'+matches.map(r=>r.id).join(',');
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
   <Button variant="outline" onClick={()=>{setFilters({cycle:'',subject:'',topic:'',level:'',year:''});search('');setLimit(6);}}>Reset filters</Button>
  </div>
  <div className="bank-filters"><label>Search<NativeInput type="search" value={query} placeholder="Topic or question" onChange={e=>{search(e.target.value);setLimit(6);}}/></label>
  {keys.map(k=>{
   const pool=k==='topic'&&filters.subject?rows.filter(r=>r.subject===filters.subject):rows;
   const options=unique([...pool.flatMap(r=>values(r,k)),...(filters[k]?[filters[k]]:[])]);
   return <Filter key={k} label={fields[k]} values={k==='year'?options.reverse():options} value={filters[k]} change={v=>{setFilters({...filters,[k]:v});setLimit(6);}}/>;
  })}</div>
  <small>{filters.topic?'Worksheet includes every matching question, followed by the schemes.':'Choose a topic to create a worksheet.'} Topics are suggestions.</small></div>
  {busy&&<div role="status">{busy} <Button variant="outline" onClick={()=>job.current?.abort()}>Cancel</Button></div>}
  {error&&<p role="alert">{error}</p>}
  {!matches.length&&<p>No matches. Clear a filter or reset to see all questions.</p>}
  {matches.slice(0,limit).map(r=><article key={r.id} className="bank-card">
   <header><div><strong>{paperLabel(r)}</strong><small>{title(r.subject)} · {title(r.level)} · {r.topics.join(' · ')}</small></div>
    <a href={urlFor(r)} target="_blank" rel="noopener noreferrer">Question PDF</a>
    <Button disabled={!!busy} onClick={()=>void run(async signal=>workFor(r,new File([new Uint8Array(await snippet(r,false,signal))],'question.pdf',{type:'application/pdf'})))}>Answer online</Button>
   </header>
   <Preview row={r}/><Scheme row={r}/>
  </article>)}
  {limit<matches.length&&<Button variant="outline" onClick={()=>setLimit(limit+6)}>Show more questions</Button>}
 </div>;
}
