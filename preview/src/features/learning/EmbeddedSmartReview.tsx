import {useMemo,useState} from 'react';
import {Button} from '../../ui/controls';
import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {type createStudyAiJson} from '../../data/study-ai-json';
import {type SaveAccountChange} from '../flashcards/AccountFlashcardEditor';
import {AccountStudySessions} from '../flashcards/AccountStudySessions';
import {applyStoredStudyCommand} from '../flashcards/stored-study-commands.ts';
import {readLegacyReviewSessions} from '../flashcards/legacy-review-sessions.ts';
import {type CourseSpecReader} from '../classes/course-spec-reader.ts';
import {type ReadRecording} from '../flashcards/MusicRecording';
import {readReviewSummary} from '../flashcards/review-summary';
import {embeddedDeckAllowed} from './class-coverage.ts';

export function EmbeddedSmartReview({snapshot,revision,deckId,subjectId,reviewId,save,request,courseReader,readRecording}:{snapshot:LegacyStudySnapshot;revision:string;deckId:string;subjectId:string;reviewId:string;save:SaveAccountChange;request?:ReturnType<typeof createStudyAiJson>|undefined;courseReader?:CourseSpecReader|undefined;readRecording?:ReadRecording|undefined}){
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[open,setOpen]=useState(true);
 const read=useMemo(()=>readLegacyReviewSessions(snapshot),[snapshot]);
 const entry=read.status==='ready'?read.entries.find(e=>e.status==='ready'&&e.id===reviewId):undefined;
 const learning=isRecord(snapshot.flashcardLearning)?snapshot.flashcardLearning:{};
 const finished=Array.isArray(learning.sessions)&&learning.sessions.some(s=>isRecord(s)&&s.id===reviewId&&s.status==='completed');
 const allowed=embeddedDeckAllowed(snapshot,deckId,subjectId);
 const summary=useMemo(()=>readReviewSummary(snapshot,Date.now()),[snapshot]);
 const admission=summary.status==='ready'?summary.admission:undefined;
 const validEntry=entry?.status==='ready'&&entry.raw.nativeBankFeed===true&&Array.isArray(entry.raw.scopeDeckIds)&&entry.raw.scopeDeckIds.length===1&&entry.raw.scopeDeckIds[0]===deckId;
 const guardedSave:SaveAccountChange=(expected,change)=>save(expected,current=>{
  if(!embeddedDeckAllowed(current,deckId,subjectId))return {error:'Deck coverage changed. Confirm its current scope before continuing.'};
  return change(current);
 });
 async function start(){
  if(!allowed||busy||entry||finished)return;
  setBusy(true);setMessage('');
  try{
   if(!await guardedSave(revision,current=>applyStoredStudyCommand(current,{kind:'start-bank',sessionId:reviewId,deckIds:[deckId],subjectId,mode:'mixed',aiFeed:true,guidedReview:true})))setMessage('No review could be started. Check the account status or use another activity.');
   else setOpen(true);
  }catch{setMessage('Review start was not confirmed.');}finally{setBusy(false);}
 }
 if(!allowed)return <p role="status">This deck's current covered-content scope cannot be confirmed. Skip the activity or review its chapter mapping.</p>;
 if(finished)return <p role="status">Smart Test finished. Your marked answers are saved; finish this study activity when ready.</p>;
 if(entry&&!validEntry)return <p role="status">The saved review has an incompatible or damaged scope. No questions were changed.</p>;
 return <div className="sl-card sl-stack" aria-label="Smart Test within Study Mode">
  {!entry?<><Button disabled={busy} onClick={()=>void start()}>Start Smart Test for this deck</Button>{message&&<p role="status">{message}</p>}</>:!open?<><p>Review paused. Saved responses remain in your account.</p><Button onClick={()=>setOpen(true)}>Resume this Smart Test</Button></>:<AccountStudySessions snapshot={snapshot} revision={revision} selected={reviewId} select={id=>setOpen(id===reviewId)} save={guardedSave} request={request} courseReader={courseReader} readRecording={readRecording} embedded/>}
  {admission&&<p className="sl-help">Guided review: {admission.remaining} additional new question{admission.remaining===1?'':'s'} currently allowed in the rolling 24-hour budget. Due reviews stay available. Manual Smart Test is unchanged.</p>}
  <p className="sl-help">Use the native review controls to finish or pause. Leaving this activity retains the saved review for later resumption.</p>
 </div>;
}
