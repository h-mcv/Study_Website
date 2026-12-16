import {useEffect,useRef,useState} from 'react';
import {Button} from '../../ui/controls';
import type {createStudyAiJson} from '../../data/study-ai-json.ts';
import {generateExam} from './exam-generator.ts';
import {beginExamCheckpoint} from './exam-generation-checkpoints.ts';
import type {AiPaperCloud} from './generated-exam-cloud.ts';
import {generateWholeExam} from './whole-exam-generator.ts';
import {saveAiPaper,saveAiPdfPair,type SavedAiPaper} from './generated-exam-store.ts';
import type {PaperDocument} from './paper-catalogue.ts';

export function ExamGenerator({paper,docs,preferred,folder,request,scope,cloud,onSaved}:{paper:PaperDocument;docs:readonly PaperDocument[];preferred?:string|undefined;folder?:ReadonlyMap<string,File>|null|undefined;request?:ReturnType<typeof createStudyAiJson>|undefined;scope:string;cloud?:AiPaperCloud|undefined;onSaved:(row:SavedAiPaper,synced:boolean)=>void}){
 const [busy,setBusy]=useState(false),[finalizing,setFinalizing]=useState(false),[message,setMessage]=useState(''),[aiCalls,setAiCalls]=useState(0),[basicAvailable,setBasicAvailable]=useState(false);
 const active=useRef<AbortController|null>(null);
 useEffect(()=>()=>{active.current?.abort();active.current=null;},[]);
 async function start(basic=false){
  if((!cloud&&!request)||active.current)return;
  const controller=new AbortController();active.current=controller;setBusy(true);setBasicAvailable(false);setAiCalls(0);setMessage('Preparing sources…');
  try{
   let row:SavedAiPaper;
   const progress=(m:string)=>{if(active.current===controller)setMessage(m);};
   if(cloud&&!basic){
    const pair=await generateWholeExam({paper,docs,signal:controller.signal,progress,call:cloud.generateDocument,loadCurriculum:cloud.loadCurriculum,...(preferred?{preferred}:{}),...(folder?{folder}:{})});
    if(active.current!==controller||controller.signal.aborted)return;
    setFinalizing(true);setMessage('Saving verified question paper and marking scheme…');
    row=await saveAiPdfPair(scope,paper,pair.paperPdf,pair.schemePdf,controller.signal);
   }else{
   if(!request)throw Error('Sign in to use the basic generator.');
   const measured:ReturnType<typeof createStudyAiJson>=async(input,decode,signal)=>{
    const bounded=new AbortController();
    const cancel=()=>bounded.abort();
    signal?.addEventListener('abort',cancel,{once:true});
    if(signal?.aborted)cancel();
    if(active.current===controller&&!bounded.signal.aborted)setAiCalls(n=>n+1);
    let expired=false;
    const timeout=setTimeout(()=>{expired=true;bounded.abort();},60_000);
    try{
     const response=await request(input,decode,bounded.signal);
     if(expired&&!signal?.aborted)throw Error('An AI request timed out. Click Create exam to resume verified work.');
     return response;
    }finally{clearTimeout(timeout);signal?.removeEventListener('abort',cancel);}
   };
   const checkpoint=await beginExamCheckpoint(scope,JSON.stringify({paper:paper.id,preferred}),measured);
   if(controller.signal.aborted)return;
   const result=await generateExam({paper,docs,request:checkpoint.request,signal:controller.signal,progress:m=>{if(active.current===controller)setMessage(m);},...(preferred?{preferred}:{}),...(folder?{folder}:{}),...(cloud?{loadCurriculum:cloud.loadCurriculum}:{})});
   if(active.current!==controller||controller.signal.aborted)return;
   setFinalizing(true);setMessage('Rendering and saving both PDF files…');
   row=await saveAiPaper(scope,paper,result,controller.signal);
   checkpoint.complete();
   }
   let synced=false;
   if(cloud&&!controller.signal.aborted){setMessage('Syncing PDF pair to your account…');try{await cloud.save(row,controller.signal);synced=true;}catch{/* The atomic browser copy is retained for retry. */}}
   if(active.current===controller&&!controller.signal.aborted)onSaved(row,synced);
  }catch(error){if(active.current===controller&&!controller.signal.aborted){setMessage(error instanceof Error?error.message:'Exam could not be generated.');setBasicAvailable(!!cloud&&!basic&&!!request);}}
  finally{if(active.current===controller){active.current=null;setBusy(false);setFinalizing(false);}}
 }
 return <div className="sl-stack" aria-label="AI exam generation">
  <div className="sl-row">
   <Button disabled={busy||(!cloud&&!request)} onClick={()=>void start()}>{busy?'Creating exam…':'Create exam'}</Button>
   {!busy&&basicAvailable&&<Button variant="outline" onClick={()=>void start(true)}>Use basic generator</Button>}
   {busy&&!finalizing&&<Button variant="outline" onClick={()=>{active.current?.abort();active.current=null;setBusy(false);setMessage('Generation cancelled.');}}>Cancel</Button>}
  </div>
  {!cloud&&!request?<p className="sl-help">Sign in to create an exam.</p>:message&&<p role="status">{message}{busy&&aiCalls>0?' · '+aiCalls+' AI requests this attempt':''}</p>}
 </div>;
}
