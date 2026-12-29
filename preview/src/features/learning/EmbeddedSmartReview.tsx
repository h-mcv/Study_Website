import {ExamPartPractice} from '../papers/TopicPractice';
import {readSubjectProfile} from '../../data/subject-profile';
import {prepSubjects} from '../exam-prep/exam-prep-history.ts';
import {useEffect,useMemo,useRef,useState} from 'react';
import {Button} from '../../ui/controls';
import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {type createStudyAiJson} from '../../data/study-ai-json';
import {type SaveAccountChange} from '../flashcards/AccountFlashcardEditor';
import {GuidedAccountStudySessions as AccountStudySessions} from '../flashcards/GuidedAccountStudySessions';
import {guidedBankSelection,guidedGenerationAllowed} from '../flashcards/adaptive-bank.ts';
import {requestAdaptiveBatch} from '../flashcards/adaptive-generation.ts';
import {applyStoredStudyCommand} from '../flashcards/stored-study-commands';
import {buildQuestionIndex} from '../flashcards/legacy-review-sessions';
import {startGuidedReview,guidedExactCard} from './start-guided-review.ts';
import {readLegacyReviewSessions} from '../flashcards/legacy-review-sessions.ts';
import {type CourseSpecReader} from '../classes/course-spec-reader.ts';
import {type ReadRecording} from '../flashcards/MusicRecording';
import {readReviewSummary} from '../flashcards/review-summary';
import {embeddedDeckAllowed} from './class-coverage.ts';
import {QuickCardTest} from '../study/QuickCardTest';
import {readStudyDecks} from '../flashcards/backup-decks';
import '../study/study-hub.css';

export function EmbeddedSmartReview({snapshot,revision,deckId,subjectId,reviewId,questionId,save,request,courseReader,readRecording,autoStart=false,onExitWarning,chosen=false}:{chosen?:boolean|undefined;onExitWarning?:((warning:string|undefined)=>void)|undefined;autoStart?:boolean;snapshot:LegacyStudySnapshot;revision:string;deckId:string;subjectId:string;reviewId:string;questionId?:string;save:SaveAccountChange;request?:ReturnType<typeof createStudyAiJson>|undefined;courseReader?:CourseSpecReader|undefined;readRecording?:ReadRecording|undefined}){
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[open,setOpen]=useState(true),[quick,setQuick]=useState(false);
 const pending=useRef<AbortController|null>(null),autoAttempted=useRef(false);
 useEffect(()=>()=>{pending.current?.abort();pending.current=null;},[]);
 const read=useMemo(()=>readLegacyReviewSessions(snapshot),[snapshot]);
 const entry=read.status==='ready'?read.entries.find(e=>e.status==='ready'&&e.id===reviewId):undefined;
 const damaged=read.status==='ready'&&read.entries.some(e=>e.status==='recovery-needed'&&isRecord(e.raw)&&e.raw.id===reviewId);
 const learning=isRecord(snapshot.flashcardLearning)?snapshot.flashcardLearning:{};
 const finished=Array.isArray(learning.sessions)&&learning.sessions.some(s=>isRecord(s)&&s.id===reviewId&&s.status==='completed');
 const allowed=embeddedDeckAllowed(snapshot,deckId,subjectId);
 const summary=useMemo(()=>readReviewSummary(snapshot,Date.now()),[snapshot]);
 const admission=summary.status==='ready'?summary.admission:undefined;
 const readyBank=useMemo(()=>questionId?!!buildQuestionIndex(snapshot).questions.get(questionId):guidedBankSelection(snapshot,{deckIds:[deckId],mode:'mixed'},Date.now()).length>0,[snapshot,deckId,questionId]);
 const nativeExact=useMemo(()=>!questionId&&!readyBank&&!!guidedExactCard(snapshot,{deckId,subjectId},Date.now()),[snapshot,deckId,subjectId,readyBank,questionId]);
 const canGenerate=!questionId&&!!request&&(admission?.remaining??0)>0;
 const validEntry=entry?.status==='ready'&&(questionId?entry.raw.nativeSingleReattempt===true&&entry.current.id===questionId:entry.raw.nativeBankFeed===true)&&Array.isArray(entry.raw.scopeDeckIds)&&entry.raw.scopeDeckIds.length===1&&entry.raw.scopeDeckIds[0]===deckId;
 const guardedSave:SaveAccountChange=(expected,change)=>save(expected,current=>{
  if(!embeddedDeckAllowed(current,deckId,subjectId))return {error:'Deck coverage changed. Confirm its current scope before continuing.'};
  return change(current);
 });
 async function start(){
  if(!allowed||busy||pending.current||entry||damaged||finished||!readyBank&&!nativeExact&&!canGenerate)return;
  const controller=new AbortController();pending.current=controller;
  setBusy(true);setMessage('');
  try{
   let batch:Awaited<ReturnType<typeof requestAdaptiveBatch>>|undefined;
   if(!readyBank&&!nativeExact&&request){
    if(!guidedGenerationAllowed(snapshot,Date.now()))return;
    batch=await requestAdaptiveBatch(snapshot,[deckId],'mixed',request,controller.signal,courseReader,true);
    if(controller.signal.aborted)return;
    if(batch.status!=='ready'){setMessage(batch.message);return;}
   }
   if(controller.signal.aborted)return;
   const prepared=batch?.status==='ready'?{plan:batch.plan,questions:batch.questions}:undefined;
   if(!await guardedSave(revision,current=>controller.signal.aborted?{error:'Review start cancelled.'}:questionId?applyStoredStudyCommand(current,{kind:'start-saved-question',sessionId:reviewId,deckId,subjectId,questionId}):startGuidedReview(current,{deckId,subjectId,reviewId},prepared))){if(!controller.signal.aborted)setMessage('No review could be started. Check the account status or use another activity.');}
   else if(!controller.signal.aborted)setOpen(true);
  }catch{if(!controller.signal.aborted)setMessage('Review start was not confirmed.');}finally{if(pending.current===controller){pending.current=null;setBusy(false);}}
 }
 useEffect(()=>{if(!autoStart||autoAttempted.current||!allowed||entry||damaged||finished||!readyBank&&!nativeExact&&!canGenerate)return;const id=window.setTimeout(()=>{if(autoAttempted.current)return;autoAttempted.current=true;void start();},0);return()=>window.clearTimeout(id);},[autoStart,allowed,entry,damaged,finished,readyBank,nativeExact,canGenerate,revision]);
 // A deck the student picked can always be flipped through, even when a marked
 // test is not possible (no confirmed chapter, or no questions and no AI).
 const markedPossible=allowed&&!damaged&&!!(entry||readyBank||nativeExact||canGenerate);
 if(chosen&&(quick||!markedPossible)){
  const library=readStudyDecks(snapshot),cards=library.status==='ready'?library.decks.find(d=>d.id===deckId)?.cards??[]:[];
  if(cards.length)return <QuickCardTest cards={cards} marked={markedPossible?()=>setQuick(false):undefined}/>;
 }
 if(!allowed)return <p role="status">This deck's current covered-content scope cannot be confirmed. Skip the activity or review its chapter mapping.</p>;
 if(finished)return <p role="status">Smart Test complete. Your answers are saved.</p>;
 if(damaged||entry&&!validEntry)return <p role="status">The saved review has an incompatible or damaged scope. No questions were changed.</p>;
 // The deck and subject level suggest which past question part to ask.
 const deck=Array.isArray(snapshot.flashcardDecks)?snapshot.flashcardDecks.filter(isRecord).find(d=>d.id===deckId):undefined;
 const deckName=typeof deck?.name==='string'?deck.name:typeof deck?.title==='string'?deck.title:'';
 const subjectRow=Array.isArray(snapshot.subjects)?snapshot.subjects.filter(isRecord).find(s=>s.id===subjectId):undefined;
 const subjectLevel=subjectRow?readSubjectProfile({...subjectRow,id:subjectId}).level:'';
 return <section className={autoStart?'sl-stack study-smart-test':'sl-card sl-stack'} aria-label="Smart Test within Study Mode">
  <ExamPartPractice subject={prepSubjects(snapshot).find(s=>s.id===subjectId)?.key} level={subjectLevel} hints={deckName?[deckName]:[]} onDirty={dirty=>onExitWarning?.(dirty?'Save or export the exam answer before leaving.':undefined)}/>
  {chosen&&<Button variant="ghost" size="sm" onClick={()=>setQuick(true)}>Just flip through the cards instead</Button>}
  {!entry?<>{autoStart&&(busy||!autoAttempted.current)&&(readyBank||nativeExact||canGenerate)?<p role="status">Preparing your questions…</p>:<Button disabled={busy||!readyBank&&!nativeExact&&!canGenerate} onClick={()=>void start()}>{busy?'Preparing Smart Test…':readyBank?'Start Smart Test for this deck':nativeExact?'Start approved answer practice':'Generate questions and start Smart Test'}</Button>}{!readyBank&&!nativeExact&&!canGenerate&&<p>No questions available right now. Choose another activity.</p>}{busy&&<Button variant="outline" onClick={()=>pending.current?.abort()}>Cancel preparation</Button>}{message&&<p role="status">{message}</p>}</>:!open?<><p>Review paused. Saved responses remain in your account.</p><Button onClick={()=>setOpen(true)}>Resume this Smart Test</Button></>:<AccountStudySessions snapshot={snapshot} revision={revision} selected={reviewId} select={id=>setOpen(id===reviewId)} save={guardedSave} request={request} courseReader={courseReader} readRecording={readRecording} onExitWarning={onExitWarning} embedded/>}
  
  
 </section>;
}
