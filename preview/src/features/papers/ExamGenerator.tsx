import {useEffect,useRef,useState} from 'react';
import {Button} from '../../ui/controls';
import type {createStudyAiJson} from '../../data/study-ai-json.ts';
import {generateExam} from './exam-generator.ts';
import {beginExamCheckpoint} from './exam-generation-checkpoints.ts';
import type {AiPaperCloud} from './generated-exam-cloud.ts';
import {saveAiPaper,type SavedAiPaper} from './generated-exam-store.ts';
import type {PaperDocument} from './paper-catalogue.ts';

export function ExamGenerator({paper,docs,preferred,folder,request,scope,cloud,onSaved,onClose}:{paper:PaperDocument;docs:readonly PaperDocument[];preferred?:string|undefined;folder?:ReadonlyMap<string,File>|null|undefined;request?:ReturnType<typeof createStudyAiJson>|undefined;scope:string;cloud?:AiPaperCloud|undefined;onSaved:(row:SavedAiPaper,synced:boolean)=>void;onClose:()=>void}){
 const [busy,setBusy]=useState(false),[finalizing,setFinalizing]=useState(false),[message,setMessage]=useState('');
 const active=useRef<AbortController|null>(null);
 useEffect(()=>()=>{active.current?.abort();active.current=null;},[]);
 async function start(){
  if(!request||active.current)return;
  const controller=new AbortController();active.current=controller;setBusy(true);setMessage('Preparing sources…');
  try{
   const checkpoint=await beginExamCheckpoint(scope,JSON.stringify({paper:paper.id,preferred}),request);
   if(controller.signal.aborted)return;
   const result=await generateExam({paper,docs,request:checkpoint.request,signal:controller.signal,progress:m=>{if(active.current===controller)setMessage(m);},...(preferred?{preferred}:{}),...(folder?{folder}:{}),...(cloud?{loadCurriculum:cloud.loadCurriculum}:{})});
   if(active.current!==controller||controller.signal.aborted)return;
   setFinalizing(true);setMessage('Rendering and saving both PDF files…');
   const row=await saveAiPaper(scope,paper,result,controller.signal);
   checkpoint.complete();
   let synced=false;
   if(cloud&&!controller.signal.aborted){setMessage('Syncing PDF pair to your account…');try{await cloud.save(row,controller.signal);synced=true;}catch{/* The atomic browser copy is retained for retry. */}}
   if(active.current===controller&&!controller.signal.aborted)onSaved(row,synced);
  }catch(error){if(active.current===controller&&!controller.signal.aborted)setMessage(error instanceof Error?error.message:'Exam could not be generated.');}
  finally{if(active.current===controller){active.current=null;setBusy(false);setFinalizing(false);}}
 }
 return <section className="sl-card sl-stack" aria-label="Create exam">
  <div className="sl-row"><h2>Create exam</h2><span className="sl-grow"/><Button variant="outline" disabled={finalizing} onClick={onClose}>Close</Button></div>
  <p>{paper.subjectName} · {paper.label} · {paper.year} format</p>
  {!request?<p>Sign in to create a new exam using AI.</p>:<><p>Generate a fresh written paper and separate PDF marking scheme using the subject's past papers, marking schemes and automatically selected course specification. Both are saved together under AI papers for this subject, with account sync when available. You can open the paper in the regular interactive viewer.</p>
   <div className="sl-row"><Button disabled={busy} onClick={()=>void start()}>Generate exam</Button>{busy&&!finalizing&&<Button variant="outline" onClick={()=>{active.current?.abort();active.current=null;setBusy(false);setMessage('Generation cancelled.');}}>Cancel</Button>}</div>
   <p className="sl-help">Written exams only. All readable source batches are analysed before generation; the AI uses selected, source-checked evidence for each question. Generated material is not official and may require review. If the AI service reaches its usage limit, retry the same exam type to resume from verified checkpoints (where browser storage permits).</p>
  </>}
  {message&&<p role="status">{message}</p>}
 </section>;
}
