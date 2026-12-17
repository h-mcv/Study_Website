import { useEffect,useRef,useState } from 'react';
import { NativeButton,NativeInput,NativeTextArea } from '../../ui/native-controls';
import { isRecord } from '../../data/legacy-snapshot.ts';
import { type ReadySavedReview } from './legacy-review-sessions.ts';
import { readLegacyReviewResponse } from './legacy-review-response.ts';
import { type StoredStudyCommand } from './stored-study-commands.ts';
import { type StudyAnswer } from './stored-study-question.ts';
import { type DiagramTask,validStudentBoard } from './stored-diagram-task.ts';
import { type BoardAddition } from './legacy-board.ts';
import { CardBoardEditor } from './CardBoardEditor';
import { LegacyBoardPreview } from './LegacyBoardPreview';

import { type createStudyAiJson } from '../../data/study-ai-json.ts';
import { decodeAdaptiveGrade } from './adaptive-grading.ts';
import { diagramGradingInput } from './diagram-grading.ts';

type Props={embedded?:boolean;onExitWarning?:((warning:string|undefined)=>void)|undefined;task:DiagramTask;entry:ReadySavedReview;save:(command:StoredStudyCommand)=>Promise<boolean>;close:()=>void;advance:()=>Promise<void>;busy:boolean;message:string;cancel:()=>void;request?:ReturnType<typeof createStudyAiJson>|undefined};
export function GuidedDiagramReview({task,entry,save,close,advance,busy,message,cancel,request,embedded=false,onExitWarning}:Props){
 const saved=readLegacyReviewResponse(entry.current,entry.raw,entry.pendingAnswer);
 const drawing=task.kind==='draw'||task.kind==='complete';
 const [base]=useState(()=>drawing&&saved.kind==='drawing'&&validStudentBoard(task,saved.board)?saved.board:task.preview);
 const unsafe=drawing&&entry.raw.diagramAnswerBoard!=null&&(!validStudentBoard(task,entry.raw.diagramAnswerBoard));
 const [additions,setAdditions]=useState<BoardAddition[]>([]);
 const [text,setText]=useState(()=>saved.kind==='drawing'?saved.description:saved.kind==='text'?saved.answer:entry.pendingAnswer);
 const [labels,setLabels]=useState(()=>task.kind==='labels'?task.targets.map((_,i)=>saved.kind==='labels'?saved.values[i]??'':''):[]);
 const [revealed,setRevealed]=useState(false);
 const [marking,setMarking]=useState(false),[markMessage,setMarkMessage]=useState('');
 const pending=useRef<AbortController|null>(null);
 useEffect(()=>()=>pending.current?.abort(),[]);
 const result=isRecord(entry.raw.currentResult)?entry.raw.currentResult:null;
 const feed=entry.raw.nativeBankFeed===true;
 const dirty=!result&&(additions.length>0||text!==(saved.kind==='drawing'?saved.description:saved.kind==='text'?saved.answer:entry.pendingAnswer)||labels.some((label,i)=>label!==(saved.kind==='labels'?saved.values[i]??'':'')));
 useEffect(()=>{onExitWarning?.(marking||busy?'Diagram marking or question preparation is in progress. Leaving may cancel it. Continue?':dirty?'Your diagram or answer is not saved. Use Save answer and pause to keep it, or leave and discard it. Continue?':undefined);return()=>onExitWarning?.(undefined);},[dirty,marking,busy,onExitWarning]);
 const board={...base,shapes:[...base.shapes,...additions]};
 const cursor={sessionId:entry.id,questionId:entry.current.id};
 const ready=drawing?!unsafe&&board.shapes.length>task.preview.shapes.length&&(!task.requireDescription||!!text.trim()):!!text.trim();
 function answer(selfScore?:0|0.5|1):StudyAnswer{
  if(task.kind==='labels')return {kind:'labels',values:labels};
  if(drawing)return {kind:'diagram',board,description:text,...(selfScore===undefined?{}:{selfScore})};
  return {kind:'text',value:text,...(selfScore===undefined?{}:{selfScore})};
 }
 async function pause(){if(await save({kind:'checkpoint',...cursor,answer:answer()}))close();}
 async function markDiagram(){
  if(!drawing||!ready||!request||pending.current)return;
  const control=new AbortController();pending.current=control;setMarking(true);setMarkMessage('');
  try{
   const input=await diagramGradingInput(entry.current,task,board,text,control.signal);
   if(control.signal.aborted)return;
   if(!input){setMarkMessage('The diagrams could not be prepared for AI marking. Compare and self-grade instead.');return;}
   const grade=await request(input,decodeAdaptiveGrade,control.signal);
   if(control.signal.aborted)return;
   if(grade.status!=='ready'){setMarkMessage('A usable AI diagram mark is unavailable. Compare and self-grade instead.');return;}
   if(!await save({kind:'grade-diagram-ai',...cursor,answer:{kind:'diagram',board,description:text},grade:grade.value}))setMarkMessage('The mark was not confirmed saved. Review the account status.');
  }catch{if(!control.signal.aborted)setMarkMessage('AI marking failed. Your drawing has not been graded.');}
  finally{if(pending.current===control){pending.current=null;setMarking(false);}}
 }

 const comparison=<div className="app-tool-grid">
  {drawing&&<section className="sl-stack"><h4>Your diagram</h4><LegacyBoardPreview board={board}/></section>}
  <section className="sl-stack"><h4>Model diagram</h4><LegacyBoardPreview board={task.model}/><p className="card-text">{task.answer}</p></section>
 </div>;
 return <section aria-label="Saved diagram question" className={embedded?'study-question-player':undefined}>
  {!embedded&&<><NativeButton type="button" onClick={close}>Back to saved sessions</NativeButton><h3>{entry.label}</h3></>}
  <p className={embedded?'study-question-progress':undefined}>{feed?String(entry.raw.totalAnswered??0)+' answered · Adaptive review':'Question '+(entry.index+1)+' of '+entry.queue.length}</p>
  <h4 className={embedded?'study-question-prompt':undefined}>{entry.current.question}</h4>
  {unsafe?<p role="status">The original answer contains geometry that this editor cannot safely change. It has not been overwritten.</p>:result?<div className="sl-stack">
   <h4>Saved result{typeof result.score==='number'?' · '+Math.round(result.score*100)+'%':''}</h4>
   {typeof result.feedback==='string'&&<p>{result.feedback}</p>}
   {entry.pendingAnswer&&<p className="card-text">{entry.pendingAnswer}</p>}
   {comparison}
   <div className="study-actions"><NativeButton unstyled={embedded} className={embedded?'button primary study-question-complete':undefined} type="button" disabled={busy} onClick={()=>void advance()}>{busy?'Preparing more questions…':feed?'Next question':entry.index+1<entry.queue.length?'Next question':entry.retryQueue.length?'Start retry round':'Finish saved test'}</NativeButton>
   {feed&&(!embedded||message)&&<NativeButton type="button" disabled={busy} onClick={()=>{if(window.confirm('Finish this adaptive review? Your graded answers remain saved.'))void save({kind:'finish-bank',...cursor});}}>Finish review</NativeButton>}
   {busy&&<NativeButton type="button" onClick={cancel}>Cancel generation</NativeButton>}</div>
   {message&&<p role="status">{message}</p>}
  </div>:revealed?<div className="sl-stack">{comparison}
   <p>{text}</p><p>Compare your diagram with the model, then assess your answer.</p>
   <div className="study-actions">{([[1,'Got it'],[0.5,'Partly'],[0,'Missed it']] as const).map(([score,label])=><NativeButton key={score} type="button" disabled={!ready} onClick={()=>void save({kind:'grade',...cursor,answer:answer(score)})}>{label}</NativeButton>)}
   <NativeButton type="button" onClick={()=>setRevealed(false)}>Edit answer</NativeButton></div>
  </div>:<div className="sl-stack">
   {drawing?<><p>{task.kind==='complete'?'Complete the diagram.':'Draw the diagram.'}</p>{marking?<LegacyBoardPreview board={board}/>:<CardBoardEditor board={base} additions={additions} change={setAdditions} legend="Your answer drawing" allowImages={false}/>}<label>{task.requireDescription?'Required explanation':'Explanation (optional)'}<NativeTextArea rows={3} maxLength={3000} disabled={marking} value={text} onChange={event=>setText(event.currentTarget.value)}/></label></>:<>
    <LegacyBoardPreview board={task.preview}/>
    {task.kind==='labels'?<fieldset><legend>Enter the missing labels</legend>{task.targets.map((target,i)=><label key={target.shapeId}>Label {i+1}<NativeInput maxLength={500} value={labels[i]??''} onChange={event=>setLabels(previous=>previous.map((value,j)=>j===i?event.target.value:value))}/></label>)}</fieldset>:<label>Your answer<NativeTextArea rows={4} maxLength={3000} value={text} onChange={event=>setText(event.currentTarget.value)}/></label>}
   </>}
   {embedded?<><div className="study-actions"><NativeButton unstyled className="button primary study-question-complete" type="button" disabled={marking||(task.kind==='labels'?!labels.some(label=>label.trim()):!ready)} onClick={()=>{if(task.kind==='labels')void save({kind:'grade',...cursor,answer:answer()});else if(drawing&&request)void markDiagram();else setRevealed(true);}}>{marking?'Marking…':'Complete'}</NativeButton>
   {marking&&<NativeButton type="button" onClick={()=>{pending.current?.abort();pending.current=null;setMarking(false);setMarkMessage('Marking cancelled. A save already submitted may still complete.');}}>Cancel marking</NativeButton>}</div>
   {!marking&&<details className="study-question-options"><summary>Other options</summary><div className="study-actions">{drawing&&request&&<NativeButton type="button" disabled={!ready} onClick={()=>setRevealed(true)}>Compare and self-grade</NativeButton>}<NativeButton type="button" onClick={()=>void pause()}>Save answer and pause</NativeButton></div></details>}</>:<div className="study-actions">{task.kind==='labels'?<NativeButton type="button" onClick={()=>void save({kind:'grade',...cursor,answer:answer()})}>Check labels and save</NativeButton>:<NativeButton type="button" disabled={marking||!ready} onClick={()=>setRevealed(true)}>Compare with model answer</NativeButton>}
   {drawing&&request&&<NativeButton type="button" disabled={marking||!ready} onClick={()=>void markDiagram()}>{marking?'Marking diagram…':'Mark and save diagram with AI'}</NativeButton>}
   {marking&&<NativeButton type="button" onClick={()=>{pending.current?.abort();pending.current=null;setMarking(false);setMarkMessage('Marking cancelled. A save already submitted may still complete.');}}>Cancel marking</NativeButton>}
   <NativeButton type="button" disabled={marking} onClick={()=>void pause()}>Save answer and pause</NativeButton></div>}
   {markMessage&&<p role="status">{markMessage}</p>}
  </div>}
 </section>;
}
