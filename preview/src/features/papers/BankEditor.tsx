import {useCallback,useEffect,useRef,useState} from 'react';
import {Button} from '../../ui/controls';
import {PaperAnswers} from './PaperAnswers';
import type {PaperDraft} from './paper-workspace';
import type {PaperDocument} from './paper-catalogue';
import type {PaperAnswerService} from '../../data/paper-answer-service';
import {markSnippet,type Marker,type SnippetMark} from './snippet-marking';
import {defaultPrepYear,prepSubjects,type ExamPrepSave} from '../exam-prep/exam-prep-history';
import type {LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {type BankItem,fullPaperUrl,title} from './topic-data';
import {openPdfData,type RenderedPdf} from './pdf-renderer';
import {PositionedPdfPage,type PageRenderState} from './PositionedPdfPage';

export type Services={account?:PaperAnswerService|undefined;request?:Marker|undefined;deviceOnly?:boolean;onDirty?:(value:boolean)=>void;snapshot?:LegacyStudySnapshot|undefined;save?:ExamPrepSave|undefined;scope?:string|undefined};
export type Work={file:File;doc:PaperDocument;row?:BankItem;downloads?:{label:string;file:File}[]};
export function workFor(row:BankItem,file:File,id:string,downloads?:Work['downloads']):Work{
 const subjectId=row.paper.split('/')[1]!;
 const doc:PaperDocument={id:[row.cycle,subjectId,row.year,'bank-'+id+'.pdf'].join('/'),cycle:row.cycle,subjectId,subjectName:row.subject,year:row.year,label:downloads?'Worksheet':row.label,language:'english-version',kind:'paper',level:row.level as PaperDocument['level'],bytes:file.size,generated:true};
 return downloads?{file,doc,downloads}:{file,doc,row};
}
function Sheet({pdf,n}:{pdf:RenderedPdf;n:number}){
 const [state,set]=useState<PageRenderState>({status:'loading'});
 return <div style={{aspectRatio:state.status==='ready'?1/state.ratio:undefined}}>
  {state.status==='error'?<p role="alert">{state.message}</p>:<PositionedPdfPage pdf={pdf} number={n} onState={set}/>}
 </div>;
}
export function Preview({row,scheme=false}:{row:BankItem;scheme?:boolean}){
 const [pdf,set]=useState<RenderedPdf>();
 const [failed,fail]=useState(false);
 const [attempt,retry]=useState(0);
 const [node,ref]=useState<HTMLDivElement|null>(null);
 useEffect(()=>{
  if(!node)return;
  let controller:AbortController|undefined,opened:RenderedPdf|undefined;
  const observer=new IntersectionObserver(([entry])=>{
   if(!entry?.isIntersecting){if(opened)node.style.minHeight=node.offsetHeight+'px';controller?.abort();controller=undefined;void opened?.destroy();opened=undefined;set(undefined);return;}
   if(controller)return;
   controller=new AbortController();
   const {signal}=controller;
   void import('./worksheet').then(m=>m.previewBytes(row,scheme,signal)).then(data=>openPdfData(data,signal)).then(result=>{
    if(signal.aborted){void result.destroy();return;}
    opened=result;set(result);
   }).catch(()=>{if(!signal.aborted)fail(true);});
  },{rootMargin:'800px'});
  observer.observe(node);
  return ()=>{observer.disconnect();controller?.abort();void opened?.destroy();};
 // The item is rebuilt on each render; its identity is its ID.
 },[node,row.id,scheme,attempt]);
 return <div className="bank-pdf" ref={ref}>
  {pdf?Array.from({length:pdf.numPages},(_,i)=><Sheet key={i} pdf={pdf} n={i+1}/>):failed?<p role="alert">This {scheme?'marking scheme':'question'} could not be shown. <Button variant="outline" onClick={()=>{fail(false);retry(attempt+1);}}>Try again</Button> <a href={fullPaperUrl(scheme?row.scheme:row.paper,scheme?row.s:row.r)} target="_blank" rel="noopener noreferrer">Open the full {scheme?'marking scheme':'paper'}</a></p>:<p>Loading {scheme?'marking scheme':'question'}…</p>}
 </div>;
}
export function Scheme({row}:{row:BankItem}){
 const [show,set]=useState(false);
 return <div className="bank-scheme"><Button variant="outline" aria-expanded={show} onClick={()=>set(!show)}>{show?'Hide marking scheme':'Marking scheme'}</Button>
 {show&&<Preview row={row} scheme/>}</div>;
}
export function BankEditor({volumes,services,close}:{volumes:Work[];services:Services;close:()=>void}){
 const [index,change]=useState(0);
 return <Volume key={index} work={volumes[index]!} services={services} close={close} index={index} count={volumes.length} go={change}/>;
}
function Volume({work,services,close,index,count,go}:{work:Work;services:Services;close:()=>void;index:number;count:number;go:(index:number)=>void}){
 const [dirty,setDirty]=useState(false),[draft,setDraft]=useState<PaperDraft|null>(null);
 const editor=useRef<HTMLElement>(null);
 useEffect(()=>{editor.current?.scrollIntoView({block:'start'});},[]);
 const dirtyHandler=useRef(services.onDirty);dirtyHandler.current=services.onDirty;
 const change=useCallback((v:boolean)=>{setDirty(v);dirtyHandler.current?.(v);},[]);
 useEffect(()=>()=>dirtyHandler.current?.(false),[]);
 const [feedback,setFeedback]=useState(''),[pending,setPending]=useState<AbortController>();
 const [record,setRecord]=useState<{text:string;retry?:()=>void}>();
 // Read at call time: a slow reply or a retry must not use an old revision.
 const latest=useRef(services);latest.current=services;
 // A checked score counts towards topic evidence and follow-ups.
 async function keepMark(row:BankItem,value:SnippetMark,at:number){
  const {snapshot,save}=latest.current;
  if(!save||!snapshot||value.score===null||value.total===null)return;
  const subjectId=row.paper.split('/')[1]!,subject=prepSubjects(snapshot).find(s=>s.key===subjectId);
  if(!subject){setRecord({text:'Add '+title(row.subject)+' to your subjects to save this mark to your records.'});return;}
  // Evidence holds whole marks out of at most 400.
  if(!Number.isInteger(value.total)||value.total>400){setRecord({text:'This score could not be added to your records.'});return;}
  setRecord({text:'Saving this mark…'});
  const ok=await save({kind:'record-paper-marks',subjectId:subject.id,year:defaultPrepYear(snapshot),keepResults:false,
   paper:{id:'bank:'+row.id,label:(title(row.subject)+' '+row.label).slice(0,200)},
   results:[{question:(row.topics.join(', ')||row.ref).slice(0,200),result:{key:row.id,label:row.ref,section:'',earned:value.score,max:value.total,
    points:[{criterion:row.ref,available:value.total,awarded:value.score,feedback:value.feedback.slice(0,400)}],
    summary:value.feedback.slice(0,900),next:'Retry this question later.',mistakeType:'other',topic:(row.topics[0]??title(row.subject)).slice(0,100),cards:[],at,hash:'',notes:[]}}]}).catch(()=>false);
  setRecord(ok?{text:'Saved to your records.'}:{text:'This mark was not saved to your account.',retry:()=>void keepMark(row,value,at)});
 }
 const [links,setLinks]=useState<{label:string;name:string;href:string}[]>([]);
 useEffect(()=>{
  const made=(work.downloads??[]).map(({label,file})=>({label,name:file.name,href:URL.createObjectURL(file)}));
  setLinks(made);
  return()=>made.forEach(link=>URL.revokeObjectURL(link.href));
 },[work]);
 useEffect(()=>{setFeedback('');setRecord(undefined);},[draft]);
 useEffect(()=>()=>pending?.abort(),[pending,draft]);
 async function mark(){
  if(!services.request||!work.row||!draft||pending)return;
  const controller=new AbortController();setPending(controller);setFeedback('');setRecord(undefined);
  try{
   const value=await markSnippet(services.request,work.row,work.file,draft,controller.signal);
   if(controller.signal.aborted)return;
   setFeedback(value.score===null?value.feedback:value.score+' / '+value.total+' — '+value.feedback);
   void keepMark(work.row,value,Date.now());
  }catch(e){if(!controller.signal.aborted)setFeedback(e instanceof Error?e.message:'Marking unavailable');}
  finally{setPending(undefined);}
 }
 return <section ref={editor} className="sl-stack parity-papers" style={{scrollMarginTop:80}}>
  <div className="sl-row"><Button variant="outline" onClick={()=>{if(!dirty||window.confirm('Close this draft? Unsaved edits will be lost.')){services.onDirty?.(false);close();}}}>Back to questions</Button>
  <strong>{work.doc.label}</strong>{links.map(link=><a key={link.name} href={link.href} download={link.name}>{link.label}</a>)}</div>
  {count>1&&<div className="sl-row"><Button disabled={!index||dirty} onClick={()=>go(index-1)}>Previous part</Button>
   <span>Online part {index+1} of {count}{dirty?' · Save before switching':''}</span>
   <Button disabled={index+1===count||dirty} onClick={()=>go(index+1)}>Next part</Button></div>}
  <div className="parity-paper-viewers"><div className="parity-paper-editor"><PaperAnswers document={work.doc} localFile={work.file} dirty={dirty} onDirty={change} onDraft={setDraft} {...(services.account?{account:services.account}:{})} deviceOnly={!!services.deviceOnly}/></div></div>
  {work.row&&<>{services.request?<><p>AI marking sends this answer, its question and scheme to the grading service. Feedback is provisional. A score is added to your study records so weak topics can be followed up; it does not change your grade.</p>
   <Button disabled={!draft||!!pending} onClick={()=>void mark()}>{pending?'Checking your answer…':'Mark with AI'}</Button>
   {feedback&&<p role="status">{feedback}</p>}
   {record&&<p role="status">{record.text} {record.retry&&<Button variant="outline" onClick={record.retry}>Save again</Button>}</p>}</>:<p>Sign in for AI marking.</p>}<Scheme row={work.row}/></>}
 </section>;
}
