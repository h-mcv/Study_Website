import {lcBooklet} from './lc-booklet.ts';
import {useEffect,useRef,useState} from 'react';
import {Button} from '../../ui/controls';
import type {createStudyAiJson} from '../../data/study-ai-json.ts';
import {discardSemanticDraft} from './semantic-exam-generator.ts';
import {generateOneShotExam} from './one-shot-exam.ts';
import {readOneShotDraft,discardOneShotDraft} from './one-shot-draft-store.ts';
import {noExamJob,type AiPaperCloud} from './generated-exam-cloud.ts';
import {saveAiPdfPair,type SavedAiPaper} from './generated-exam-store.ts';
import type {PaperDocument} from './paper-catalogue.ts';
import {ownsEconomicsLayout} from './economics-exam-template.ts';
import {newSpecificationNotice} from './exam-generator.ts';

export function ExamGenerator({paper,docs,preferred,folder,request,scope,cloud,onSaved}:{paper:PaperDocument;docs:readonly PaperDocument[];preferred?:string|undefined;folder?:ReadonlyMap<string,File>|null|undefined;request?:ReturnType<typeof createStudyAiJson>|undefined;scope:string;cloud?:AiPaperCloud|undefined;onSaved:(row:SavedAiPaper,synced:boolean,warnings:readonly string[])=>void}){
 const [busy,setBusy]=useState(false),[finalizing,setFinalizing]=useState(false),[message,setMessage]=useState(''),[aiCalls,setAiCalls]=useState(0);
 const [rawDraft,setRawDraft]=useState<string|null>(null);
 const active=useRef<AbortController|null>(null);
 useEffect(()=>{let mounted=true;setRawDraft(null);void readOneShotDraft(scope,paper.id).then(d=>{if(mounted)setRawDraft(d?.raw??null);});return()=>{mounted=false;};},[scope,paper.id]);
 useEffect(()=>()=>{active.current?.abort('scope-changed');active.current=null;},[scope,paper.id]);
 // Present while an attempt is running. If the page was reloaded or left, the
 // attempt is picked up again without asking the provider for a new exam.
 const pendingKey='studylc:whole-exam-pending:'+scope+':'+paper.id;
 function pending(on:boolean){try{if(on)localStorage.setItem(pendingKey,String(Date.now()));else localStorage.removeItem(pendingKey);}catch{/* Storage is optional. */}}
 const ready=!!request&&!!cloud,newSpecification=newSpecificationNotice(paper);
 useEffect(()=>{
  let started=0;try{started=Number(localStorage.getItem(pendingKey))||0;}catch{/* Storage is optional. */}
  if(ready&&Date.now()-started<6*3600_000)void start(true);
 },[pendingKey,ready]);
 async function start(resumeOnly=false){
  if(!request||!cloud||active.current)return;
  const controller=new AbortController();active.current=controller;setBusy(true);setAiCalls(0);setMessage(resumeOnly?'Picking up your unfinished exam…':'Preparing sources…');pending(true);
  try{
   const inputs={paper,docs,scope,signal:controller.signal,loadCurriculum:cloud.loadCurriculum,call:(body:Parameters<AiPaperCloud['generateWhole']>[0],signal:AbortSignal,onResult?:(result:unknown)=>Promise<void>)=>cloud.generateWhole(body,signal,()=>{if(active.current===controller)setAiCalls(n=>n+1);},m=>{if(active.current===controller)setMessage(m);},onResult,resumeOnly),progress:(m:string)=>{if(active.current===controller)setMessage(m);},...(preferred?{preferred}:{}),...(folder?{folder}:{})};
   const result=await generateOneShotExam({...inputs,quality:true,balanced:!ownsEconomicsLayout(paper),compact:ownsEconomicsLayout(paper)||!!lcBooklet(paper),onDraft:raw=>{if(active.current===controller)setRawDraft(raw);}});
   if(active.current!==controller||controller.signal.aborted)return;
   setFinalizing(true);setMessage('Saving the examination and marking scheme…');
   const row=await saveAiPdfPair(scope,paper,result.paperPdf,result.schemePdf,controller.signal);
   await result.complete();
   pending(false);
   if(active.current===controller)setRawDraft(null);
   let synced=false;
   if(cloud&&!controller.signal.aborted){setMessage('Syncing PDF pair to your account…');try{await cloud.save(row,controller.signal);synced=true;}catch{/* The atomic browser copy is retained for retry. */}}
   if(active.current===controller&&!controller.signal.aborted)onSaved(row,synced,result.warnings);
  }catch(error){
   if(active.current!==controller||controller.signal.aborted)return;
   const text=error instanceof Error?error.message:'Exam could not be generated.';
   if(!/reconnect/i.test(text)||text===noExamJob)pending(false);
   setMessage(text===noExamJob?'':text);
  }
  finally{if(active.current===controller){active.current=null;setBusy(false);setFinalizing(false);}}
 }
 return <div className="sl-stack" aria-label="AI exam generation">
  <div className="sl-row">
   <Button disabled={busy||!request||!cloud} onClick={()=>void start()}>{busy?'Creating exam…':rawDraft?'Resume PDF conversion':'Create exam'}</Button>
   {!busy&&rawDraft&&<Button variant="outline" onClick={()=>{const url=URL.createObjectURL(new Blob([rawDraft],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='ai-exam-response.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}}>Download AI response</Button>}
   {!busy&&(rawDraft||message&&message!=='Generation cancelled.')&&<Button variant="outline" onClick={()=>{void Promise.all([discardSemanticDraft(scope,paper.id),discardOneShotDraft(scope,paper.id)]).then(()=>{setRawDraft(null);setMessage('Unfinished draft discarded.');});}}>Discard unfinished exam</Button>}
   {busy&&!finalizing&&<Button variant="outline" onClick={()=>{active.current?.abort('cancel-exam');active.current=null;pending(false);setBusy(false);setMessage('Generation cancelled.');}}>Cancel</Button>}
  </div>
  {request&&cloud&&<p className="sl-help">{paper.kind==='scheme'?'Language practice uses two marking schemes. No original question paper is available. Check the content and format before use.':ownsEconomicsLayout(paper)?'Economics uses the StudyLC booklet template and two reference years with the specification. AI-generated content requires review.':lcBooklet(paper)?'StudyLC uses the '+paper.year+' written format. Check generated questions and solutions before use.':'This subject does not yet have a verified booklet template. Its practice PDF may differ from the official layout.'}</p>}
  {newSpecification&&<p className="sl-help">{newSpecification}</p>}
  {!request||!cloud?<p className="sl-help">Sign in to create an exam.</p>:message&&<p role="status">{message}{busy&&aiCalls>0?' · '+aiCalls+' AI '+(aiCalls===1?'request':'requests')+' this attempt':''}</p>}
 </div>;
}
