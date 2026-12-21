import {NativeButton,NativeSelect} from '../../ui/native-controls';
import {useEffect,useState} from 'react';

const base='https://cdn.jsdelivr.net/gh/h-mcv/sec-exam-papers-public@5b02d6c3b9dd1aca4aca76f1a0b0e1bd57e7111b/questions-v1/';
type Entry={id:string;cycle:string;subject:string;level:string;year:number;key:string;topics:string[];paper:string};
function valid(row:unknown):row is Entry{
 if(!row||typeof row!=='object')return false;
 const r=row as Partial<Entry>;
 return typeof r.id==='string'&&/^[a-f0-9]{24}$/.test(r.id)
  &&(r.cycle==='lc'||r.cycle==='jc')&&typeof r.subject==='string'&&/^[a-z ]{1,60}$/.test(r.subject)
  &&typeof r.year==='number'&&Number.isInteger(r.year)&&r.year>=1990&&r.year<=2100
  &&typeof r.level==='string'&&['higher','ordinary','foundation','common'].includes(r.level)
  &&typeof r.key==='string'&&/^Q[A-Z0-9]{1,14}$/.test(r.key)
  &&typeof r.paper==='string'&&/^(lc|jc)\/[a-z0-9-]+\/\d{4}\/[a-z0-9-]+\.pdf$/.test(r.paper)
  &&Array.isArray(r.topics)&&r.topics.length>0&&r.topics.length<=12
  &&r.topics.every(t=>typeof t==='string'&&t.length>0&&t.length<150);
}
const fields=['cycle','subject','topic','level','year'] as const;
const labels={cycle:'Exam',subject:'Subject',topic:'Topic',level:'Level',year:'Paper year'};
const title=(v:string)=>v==='lc'?'Leaving Certificate':v==='jc'?'Junior Cycle':v.charAt(0).toUpperCase()+v.slice(1);
type Props={cycle:string;subject:string;topic:string;expanded:boolean};
export function TopicBank({cycle,subject,topic,expanded}:Props){
 const [active,setActive]=useState(expanded);
 const [rows,setRows]=useState<Entry[]>([]);
 const [error,setError]=useState(false);
 const [limit,setLimit]=useState(15);
 const [filters,setFilters]=useState([cycle,subject==='maths'?'mathematics':subject,topic]);
 useEffect(()=>{
  if(!active||rows.length||error)return;
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),20000);
  let current=true;
  async function load(){
   try{
    const response=await fetch(base+'index.json',{credentials:'omit',signal:controller.signal});
    if(!response.ok)throw Error();
    const data:unknown=await response.json();
    if(!Array.isArray(data)||!data.length||data.length>30000||!data.every(valid))throw Error();
    if(current)setRows(data);
   }catch{if(current)setError(true);}
   finally{clearTimeout(timer);}
  }
  void load();
  return ()=>{current=false;clearTimeout(timer);controller.abort();};
 },[active,error,rows.length]);
 let matches=rows;
 const controls=fields.map((field,i)=>{
  const values=(r:Entry)=>field==='topic'?r.topics:[String(r[field])];
  const options=[...new Set(matches.flatMap(values))].sort();
  if(field==='year')options.reverse();
  const selected=filters[i]??'';
  const value=options.includes(selected)?selected:'';
  if(value)matches=matches.filter(r=>values(r).includes(value));
  return <label key={field}>{labels[field]}<NativeSelect style={{display:'block',width:'100%'}} value={value}
   onChange={event=>{setFilters([...filters.slice(0,i),event.target.value]);setLimit(15);}}>
   <option value="">All</option>{options.map(v=><option key={v} value={v}>{title(v)}</option>)}
  </NativeSelect></label>;
 });
 return <details className="sl-card" open={active} onToggle={event=>setActive(event.currentTarget.open)}>
  <summary style={{cursor:'pointer',fontSize:'1.15rem',fontWeight:700}}>Questions by topic</summary>
  {active&&<div data-topic-body="" className="sl-stack ph-no-capture" data-sentry-mask="">
   {error?<p role="alert">Could not load questions. <NativeButton type="button" className="button ghost" onClick={()=>setError(false)}>Retry</NativeButton></p>
    :!rows.length?<p role="status">Loading questions…</p>:<>
    <p>Suggested topics from past papers. Check the original if a question seems incomplete.</p>
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,165px),1fr))',gap:12}}>{controls}</div>
    <p role="status">Showing {Math.min(limit,matches.length)} of {matches.length} questions</p>
    {matches.slice(0,limit).map(r=>{
     const url=base+r.id.slice(0,2)+'/'+r.id+'/';
     const paper=r.paper.includes('paper-one')?' · Paper 1':r.paper.includes('paper-two')?' · Paper 2':'';
     return <div key={r.id} className="exam-paper-row" style={{flexWrap:'wrap',gap:8}}>
      <div style={{flex:'1 1 220px'}}><strong>{r.topics.join(' · ')}</strong><br/>{r.cycle.toUpperCase()} · {title(r.subject)} · {title(r.level)} · {r.year}{paper} · {r.key}</div>
      <a className="button ghost" href={url+'question.pdf'} target="_blank" rel="noopener noreferrer">Question PDF</a>
      <a className="button ghost" href={url+'scheme.pdf'} target="_blank" rel="noopener noreferrer">Marking scheme</a>
     </div>;
    })}
    {limit<matches.length&&<NativeButton type="button" className="button ghost" onClick={()=>setLimit(limit+15)}>Show more</NativeButton>}
   </>}
  </div>}
 </details>;
}
