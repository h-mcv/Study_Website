import {useEffect,useRef,useState} from 'react';
import {Button} from '../../ui/controls';
import {NativeSelect} from '../../ui/native-controls';
import {readPaperMarks} from '../exam-prep/paper-marks';
import {catalogue,findSubject,fullPaperUrl,itemFor,levelsOf,loadSubject,matchTopics,materialNote,readIds,title,writeIds,type Cycle,type Subject} from './topic-data';
import {candidates,nextPart,type Candidate} from './part-choice';
import {BankEditor,Preview,Scheme,workFor,type Services,type Work} from './BankEditor';
import './topic-bank.css';

export type PartPracticeProps={cycle:Cycle;subject?:string|undefined;level?:string|undefined;
 /** Names of what is being studied, most specific first. */
 hints?:readonly string[];services:Services};
export function PartPractice({cycle,subject='',level:preferred='',hints=[],services}:PartPracticeProps){
 const [file,setFile]=useState(()=>findSubject(cycle,subject)?.file??'');
 const [data,setData]=useState<Subject>(),[failed,setFailed]=useState(false),[retry,reload]=useState(0);
 const [level,setLevel]=useState(''),[topic,setTopic]=useState(''),[current,setCurrent]=useState<Candidate>(),[whole,setWhole]=useState(false);
 const [work,setWork]=useState<Work[]>(),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const job=useRef<AbortController|null>(null);
 const seenKey='study-bank-seen:'+cycle+':'+(services.scope??'guest');
 const hint=hints.join('|');
 useEffect(()=>()=>job.current?.abort(),[]);
 // Follow the activity when it moves to another subject.
 useEffect(()=>{const row=findSubject(cycle,subject);if(row)setFile(row.file);},[cycle,subject]);
 const ratio=(id:string)=>{const mark=readPaperMarks(services.snapshot,'bank:'+id)[id];return mark&&mark.max>0?mark.earned/mark.max:undefined;};
 function ask(data:Subject,level:string,topic:string,skip?:string){
  const seen=readIds(seenKey),next=nextPart(candidates(data,level,topic),seen,ratio,skip);
  setCurrent(next);setWhole(false);setError('');
  if(next)writeIds(seenKey,[...seen.filter(id=>id!==next.part.id),next.part.id]);
 }
 useEffect(()=>{
  const row=catalogue.find(row=>row.file===file);
  setData(undefined);setCurrent(undefined);setFailed(false);
  if(!row)return;
  let active=true;
  void loadSubject(row).then(data=>{
   if(!active)return;
   const levels=levelsOf(data),level=levels.includes(preferred)?preferred:levels[0]??'';
   let topic='';
   for(const name of hint.split('|')){
    topic=matchTopics((data.levels[level]??[]).filter(t=>candidates(data,level,t).length),name)[0]??'';
    if(topic)break;
   }
   setData(data);setLevel(level);setTopic(topic);
   if(topic)ask(data,level,topic);
  }).catch(()=>{if(active)setFailed(true);});
  return ()=>{active=false;};
 },[file,hint,preferred,retry]);
 if(work)return <BankEditor volumes={work} services={services} close={()=>setWork(undefined)}/>;
 const item=data&&current?itemFor(data,current.q,current.part):undefined;
 async function answer(){
  if(job.current||!item)return;
  const controller=new AbortController();job.current=controller;setBusy(true);setError('');
  try{
   const {answerFile}=await import('./worksheet');
   const {file,id}=await answerFile(item,controller.signal);
   if(!controller.signal.aborted)setWork([workFor(item,file,id)]);
  }catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:'PDF unavailable.');}
  finally{job.current=null;setBusy(false);}
 }
 const topics=data?(data.levels[level]??[]).filter(name=>candidates(data,level,name).length):[];
 const full=data&&current?itemFor(data,current.q):undefined;
 const note=current?materialNote(current.q):'';
 return <div className="bank-feed sl-stack ph-no-capture" data-sentry-mask="">
  <div className="bank-filters">
   <label>Subject<NativeSelect value={file} onChange={e=>setFile(e.target.value)}>
    <option value="">Choose a subject</option>{catalogue.filter(row=>row.cycle===cycle).map(row=><option key={row.file} value={row.file}>{title(row.subject)}</option>)}</NativeSelect></label>
   {data&&levelsOf(data).length>1&&<label>Level<NativeSelect value={level} onChange={e=>{const next=e.target.value,keep=candidates(data,next,topic).length?topic:'';setLevel(next);setTopic(keep);setCurrent(undefined);if(keep)ask(data,next,keep);}}>
    {levelsOf(data).map(name=><option key={name} value={name}>{title(name)}</option>)}</NativeSelect></label>}
   {data&&<label>Topic<NativeSelect value={topic} onChange={e=>{setTopic(e.target.value);setCurrent(undefined);if(e.target.value)ask(data,level,e.target.value);}}>
    <option value="">Choose a topic</option>{topics.map(name=><option key={name} value={name}>{name}</option>)}</NativeSelect></label>}
  </div>
  {file&&!data&&!failed&&<p role="status">Loading questions…</p>}
  {failed&&<p role="alert">Could not load questions. <Button variant="outline" onClick={()=>reload(retry+1)}>Try again</Button></p>}
  {data&&!topic&&<p>Choose a topic to get one question part on it.</p>}
  {error&&<p role="alert">{error}</p>}
  {data&&item&&current&&<article className="bank-card">
   <header><div><strong>{item.label}</strong><small>{[title(data.subject),title(level),topic].join(' · ')}</small>{note&&<small>{note}</small>}</div>
    <Button disabled={busy} onClick={()=>void answer()}>{busy?'Preparing…':'Answer online'}</Button>
    <Button variant="outline" onClick={()=>ask(data,level,topic,current.part.id)}>Another question</Button>
    {current.q.parts.length>1&&<Button variant="outline" aria-pressed={whole} onClick={()=>setWhole(!whole)}>{whole?'Show just this part':'See the whole question'}</Button>}
    <a href={fullPaperUrl(current.q.paper,current.q.r)} target="_blank" rel="noopener noreferrer">Full paper</a>
   </header>
   <Preview key={(whole?'whole:':'part:')+item.id} row={whole&&full?full:item}/>
   <Scheme key={'scheme:'+(whole?'whole:':'part:')+item.id} row={whole&&full?full:item}/>
  </article>}
 </div>;
}
