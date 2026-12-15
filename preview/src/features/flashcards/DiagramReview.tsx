import { useEffect,useRef,useState } from 'react';
import { NativeButton,NativeInput,NativeTextArea } from '../../ui/native-controls';
import { isRecord,type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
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
import {AdaptiveSessionLayout} from './AdaptiveSessionLayout';
import {FlashcardDialog} from './DesktopFlashcards';

type Props={task:DiagramTask;snapshot?:LegacyStudySnapshot;entry:ReadySavedReview;save:(command:StoredStudyCommand)=>Promise<boolean>;close:()=>void;advance:()=>Promise<void>;busy:boolean;message:string;cancel:()=>void;request?:ReturnType<typeof createStudyAiJson>|undefined};
export function DiagramReview({task,entry,save,close,advance,busy,message,cancel,request,snapshot}:Props){
 const saved=readLegacyReviewResponse(entry.current,entry.raw,entry.pendingAnswer);
 const drawing=task.kind==='draw'||task.kind==='complete';
 const [base]=useState(()=>drawing&&saved.kind==='drawing'&&validStudentBoard(task,saved.board)?saved.board:task.preview);
 const unsafe=drawing&&entry.raw.diagramAnswerBoard!=null&&(!validStudentBoard(task,entry.raw.diagramAnswerBoard));
 const [additions,setAdditions]=useState<BoardAddition[]>([]);
 const [text,setText]=useState(()=>saved.kind==='drawing'?saved.description:saved.kind==='text'?saved.answer:entry.pendingAnswer);
 const [labels,setLabels]=useState(()=>task.kind==='labels'?task.targets.map((_,i)=>saved.kind==='labels'?saved.values[i]??'':''):[]);
 const [revealed,setRevealed]=useState(false);
 const [boardOpen,setBoardOpen]=useState(false),[savingBoard,setSavingBoard]=useState(false);
 const [boardBackup,setBoardBackup]=useState<BoardAddition[]>([]);
 const [marking,setMarking]=useState(false),[markMessage,setMarkMessage]=useState('');
 const pending=useRef<AbortController|null>(null),boardWrite=useRef(false);
 useEffect(()=>()=>pending.current?.abort(),[]);
 const result=isRecord(entry.raw.currentResult)?entry.raw.currentResult:null;
 const feed=entry.raw.nativeBankFeed===true;
 const board={...base,shapes:[...base.shapes,...additions]};
 const drawn=drawing&&board.shapes.length>task.preview.shapes.length;
 const cursor={sessionId:entry.id,questionId:entry.current.id};
 const ready=drawing?!unsafe&&board.shapes.length>task.preview.shapes.length&&(!task.requireDescription||!!text.trim()):!!text.trim();
 function answer(selfScore?:0|0.5|1):StudyAnswer{
  if(task.kind==='labels')return {kind:'labels',values:labels};
  if(drawing)return {kind:'diagram',board,description:text,...(selfScore===undefined?{}:{selfScore})};
  return {kind:'text',value:text,...(selfScore===undefined?{}:{selfScore})};
 }
 async function pause(){
  const command:StoredStudyCommand=snapshot?{kind:'pause-bank',...cursor,...(result||unsafe?{}:{answer:answer()})}:{kind:'checkpoint',...cursor,answer:answer()};
  if(await save(command))close();else setMarkMessage('The session was not confirmed saved. Review the account status.');
 }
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

 function openBoard(){setBoardBackup(additions);setBoardOpen(true);}
 function cancelBoard(){if(!boardWrite.current){setAdditions(boardBackup);setBoardOpen(false);}}
 async function useBoard(){
  if(boardWrite.current)return;
  boardWrite.current=true;setSavingBoard(true);setMarkMessage('');
  try{
   if(await save({kind:'checkpoint',...cursor,answer:answer()}))setBoardOpen(false);
   else setMarkMessage('The drawing was not confirmed saved. Review the account status.');
  }finally{boardWrite.current=false;setSavingBoard(false);}
 }
 const comparison=<div className="app-tool-grid">
  {drawing&&<section className="sl-stack"><h4>Your diagram</h4><LegacyBoardPreview board={board}/></section>}
  <section className="sl-stack"><h4>Model diagram</h4><LegacyBoardPreview board={task.model}/><p className="card-text">{task.answer}</p></section>
 </div>;
 if(snapshot){
  const checking=marking||busy;
  return <AdaptiveSessionLayout entry={entry} snapshot={snapshot} onPause={()=>void pause()} busy={checking} working={checking}>
   {checking?<NativeButton unstyled type="button" className="button ghost" onClick={()=>{pending.current?.abort();pending.current=null;setMarking(false);cancel();}}>Cancel {result?'generation':'marking'}</NativeButton>:<>
    {task.kind!=='draw'&&<div className="fc-adaptive-diagram-image"><LegacyBoardPreview board={task.preview}/></div>}
    {unsafe?<p role="status">The original answer contains geometry that this editor cannot safely change. It has not been overwritten.</p>:result?
     <section className={'fc-adaptive-feedback '+(result.correct===true?'is-correct':'is-review')} aria-live="polite">
      <div className="fc-adaptive-feedback-title">{result.correct===true?'✓ Correct':'↻ Review this objective'}{typeof result.score==='number'&&<strong>{Math.round(result.score*100)}%</strong>}</div>
      {typeof result.feedback==='string'&&<p>{result.feedback}</p>}
      <div className="fc-adaptive-model-answer"><strong>Model answer / marking points</strong><p>{task.answer}</p></div>
      {Array.isArray(result.missing)&&result.missing.length>0&&<div className="fc-adaptive-model-answer"><strong>Important points to improve</strong><p>{result.missing.filter(value=>typeof value==='string').join(' · ')}</p></div>}
      {typeof entry.current.rationale==='string'&&entry.current.rationale&&<div className="fc-adaptive-model-answer"><strong>Why this is right</strong><p>{entry.current.rationale}</p></div>}
      <div className="fc-adaptive-diagram-image"><strong>Model diagram</strong><LegacyBoardPreview board={task.model}/></div>
      <NativeButton unstyled type="button" className="button primary fc-adaptive-submit" onClick={()=>void advance()}>Next question <span aria-hidden="true">→</span></NativeButton>
      {message&&<NativeButton unstyled type="button" className="button ghost" onClick={()=>{if(window.confirm('Finish this adaptive review? Your graded answers remain saved.'))void save({kind:'finish-bank',...cursor});}}>Finish review</NativeButton>}
     </section>:revealed?<>{comparison}<div className="row">
      {([[1,'Got it'],[0.5,'Partly'],[0,'Missed it']] as const).map(([score,label])=><NativeButton unstyled className="button ghost" key={score} type="button" disabled={!ready} onClick={()=>void save({kind:'grade',...cursor,answer:answer(score)})}>{label}</NativeButton>)}
      <NativeButton unstyled type="button" className="button ghost" onClick={()=>setRevealed(false)}>Edit answer</NativeButton>
     </div></>:drawing?<>
      <div className="fc-adaptive-drawing-panel"><div><strong>{task.kind==='complete'?'Complete the diagram':'Draw the diagram'}</strong>
       <p>{drawn?'Your drawing is saved for this question. You can reopen it to make changes.':task.kind==='complete'?'The diagram is missing one or more important components. Add them on the drawing board.':'Construct the diagram from memory, including the important labels and relationships.'}</p>
      </div><NativeButton unstyled className="button" type="button" onClick={openBoard}>✎ {drawn?'Edit drawing':'Open drawing board'}</NativeButton></div>
      {task.requireDescription&&<div className="fc-adaptive-answer-wrap"><label>Brief explanation<NativeTextArea rows={3} maxLength={3000} placeholder="Explain the relationship the diagram shows…" value={text} onChange={event=>setText(event.currentTarget.value)}/></label></div>}
      <NativeButton unstyled type="button" className="button primary fc-adaptive-submit" disabled={!ready} onClick={()=>{if(request)void markDiagram();else setRevealed(true);}}>Check diagram</NativeButton>
      {markMessage&&<NativeButton unstyled type="button" className="button ghost" disabled={!ready} onClick={()=>setRevealed(true)}>Compare with model answer</NativeButton>}
      {boardOpen&&<FlashcardDialog wide title="Drawing board" close={cancelBoard}>
       <fieldset disabled={savingBoard}><legend className="sr-only">Drawing controls</legend><CardBoardEditor board={base} additions={additions} change={setAdditions} legend="Your answer drawing" allowImages={false}/></fieldset>
       {markMessage&&<p role="status">{markMessage}</p>}
       <div className="row fc-modal-foot"><NativeButton unstyled type="button" className="button ghost" disabled={savingBoard} onClick={cancelBoard}>Cancel</NativeButton>
        <NativeButton unstyled type="button" className="button primary" disabled={savingBoard} onClick={()=>void useBoard()}>Use drawing</NativeButton></div>
      </FlashcardDialog>}
     </>:task.kind==='labels'?<>
      <div className="fc-adaptive-label-grid">{task.targets.map((target,i)=><label key={target.shapeId}><span aria-hidden="true">{i+1}</span><NativeInput aria-label={'Label '+(i+1)} placeholder={'Label '+(i+1)} maxLength={500} value={labels[i]??''} onChange={event=>setLabels(previous=>previous.map((value,j)=>j===i?event.target.value:value))}/></label>)}</div>
      <NativeButton unstyled type="button" className="button primary fc-adaptive-submit" onClick={()=>void save({kind:'grade',...cursor,answer:answer()})}>Check labels</NativeButton>
     </>:<div className="fc-adaptive-answer-wrap">
      <label>Your answer<NativeTextArea rows={5} maxLength={3000} placeholder={task.kind==='identify'?'Name the diagram and what it represents…':'Describe the important features and relationships shown…'} value={text} onChange={event=>setText(event.currentTarget.value)}/></label>
      <NativeButton unstyled type="button" className="button primary fc-adaptive-submit" disabled={!ready} onClick={()=>setRevealed(true)}>Check answer</NativeButton>
     </div>}
    {(message||markMessage)&&<p role="status">{message||markMessage}</p>}
   </>}
  </AdaptiveSessionLayout>;
 }
 const body=<>
  {unsafe?<p role="status">The original answer contains geometry that this editor cannot safely change. It has not been overwritten.</p>:result?<div className="sl-stack">
   <h4>Saved result{typeof result.score==='number'?' · '+Math.round(result.score*100)+'%':''}</h4>
   {typeof result.feedback==='string'&&<p>{result.feedback}</p>}
   {entry.pendingAnswer&&<p className="card-text">{entry.pendingAnswer}</p>}
   {comparison}
   <div className="study-actions"><NativeButton type="button" disabled={busy} onClick={()=>void advance()}>{busy?'Preparing more questions…':feed?'Continue review':entry.index+1<entry.queue.length?'Next saved question':entry.retryQueue.length?'Start retry round':'Finish saved test'}</NativeButton>
   {feed&&<NativeButton type="button" disabled={busy} onClick={()=>{if(window.confirm('Finish this adaptive review? Your graded answers remain saved.'))void save({kind:'finish-bank',...cursor});}}>Finish review</NativeButton>}
   {busy&&<NativeButton type="button" onClick={cancel}>Cancel generation</NativeButton>}</div>
   {message&&<p role="status">{message}</p>}
  </div>:revealed?<div className="sl-stack">{comparison}
   <p>{text}</p><p>Compare your answer with the original model and self-assess the essential features. No automatic visual mark is claimed.</p>
   <div className="study-actions">{([[1,'Got it'],[0.5,'Partly'],[0,'Missed it']] as const).map(([score,label])=><NativeButton key={score} type="button" disabled={!ready} onClick={()=>void save({kind:'grade',...cursor,answer:answer(score)})}>{label}</NativeButton>)}
   <NativeButton type="button" onClick={()=>setRevealed(false)}>Edit answer</NativeButton></div>
  </div>:<div className="sl-stack">
   {drawing?<><p>{task.kind==='complete'?'Add the missing components to the supplied partial diagram.':'Draw the diagram from memory.'}</p>{marking?<LegacyBoardPreview board={board}/>:<CardBoardEditor board={base} additions={additions} change={setAdditions} legend="Your answer drawing" allowImages={false}/>}<label>{task.requireDescription?'Required explanation':'Explanation (optional)'}<NativeTextArea rows={3} maxLength={3000} disabled={marking} value={text} onChange={event=>setText(event.currentTarget.value)}/></label></>:<>
    <LegacyBoardPreview board={task.preview}/>
    {task.kind==='labels'?<fieldset><legend>Enter the missing labels</legend>{task.targets.map((target,i)=><label key={target.shapeId}>Label {i+1}<NativeInput maxLength={500} value={labels[i]??''} onChange={event=>setLabels(previous=>previous.map((value,j)=>j===i?event.target.value:value))}/></label>)}</fieldset>:<label>Your answer<NativeTextArea rows={4} maxLength={3000} value={text} onChange={event=>setText(event.currentTarget.value)}/></label>}
   </>}
   <div className="study-actions">{task.kind==='labels'?<NativeButton type="button" onClick={()=>void save({kind:'grade',...cursor,answer:answer()})}>Check labels and save</NativeButton>:<NativeButton type="button" disabled={marking||!ready} onClick={()=>setRevealed(true)}>Compare with model answer</NativeButton>}
   {drawing&&request&&<NativeButton type="button" disabled={marking||!ready} onClick={()=>void markDiagram()}>{marking?'Marking diagram…':'Mark and save diagram with AI'}</NativeButton>}
   {marking&&<NativeButton type="button" onClick={()=>{pending.current?.abort();pending.current=null;setMarking(false);setMarkMessage('Marking cancelled. A save already submitted may still complete.');}}>Cancel marking</NativeButton>}
   <NativeButton type="button" disabled={marking} onClick={()=>void pause()}>Save answer and pause</NativeButton></div>
   {markMessage&&<p role="status">{markMessage}</p>}
  </div>}
 </>;
 return <section aria-label="Saved diagram question">
  <NativeButton type="button" onClick={close}>Back to saved sessions</NativeButton>
  <h3>{entry.label}</h3>
  <p>{feed?String(entry.raw.totalAnswered??0)+' answered · Adaptive review':'Question '+(entry.index+1)+' of '+entry.queue.length}</p>
  <h4>{entry.current.question}</h4>
  {body}
 </section>;
}
