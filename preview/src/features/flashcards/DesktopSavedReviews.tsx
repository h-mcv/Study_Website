import {useContext,useMemo,useRef,useState} from 'react';
import {NativeButton} from '../../ui/native-controls';
import type {LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {DesktopFlashcardContext} from './DesktopFlashcards';
import {adaptiveSessionTitle} from './AdaptiveSessionLayout';
import {isAdaptiveReview} from './adaptive-bank';
import {readLegacyReviewSessions,type ReadySavedReview} from './legacy-review-sessions';
import {applyStoredStudyCommand} from './stored-study-commands';
import type {StudyDeck} from './backup-decks';

const timestamp=(value:unknown)=>typeof value==='number'&&Number.isFinite(value)?value:0;
const dateTime=new Intl.DateTimeFormat('en-IE',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Dublin'});

export function DesktopSavedReviews({snapshot,decks,subjectId,open}:{snapshot:LegacyStudySnapshot;decks:StudyDeck[];subjectId:string;open:(id:string)=>void}){
 const actions=useContext(DesktopFlashcardContext);
 const [message,setMessage]=useState(''),[busy,setBusy]=useState(false),pending=useRef(false);
 const reviews=useMemo(()=>{
  const read=readLegacyReviewSessions(snapshot);
  const known=new Set(decks.filter(deck=>!subjectId||deck.subjectId===subjectId).map(deck=>deck.id));
  return read.status==='ready'?read.entries.filter((entry):entry is ReadySavedReview=>entry.status==='ready'&&isAdaptiveReview(entry.raw,entry.queue)
   &&Array.isArray(entry.raw.scopeDeckIds)&&entry.raw.scopeDeckIds.some(id=>known.has(id)))
   .sort((a,b)=>timestamp(b.raw.updatedAt)-timestamp(a.raw.updatedAt)):[];
 },[snapshot,decks,subjectId]);
 async function discard(sessionId:string){
  if(!actions||actions.offline||pending.current||!window.confirm('Discard this saved flashcard session? Your question and review history will be kept.'))return;
  pending.current=true;setBusy(true);setMessage('');
  try{
   if(!await actions.save(actions.revision,state=>applyStoredStudyCommand(state,{kind:'discard-bank',sessionId})))setMessage('The session was not confirmed discarded. Review your account status.');
  }catch{setMessage('The session was not confirmed discarded. Review your account status.');}
  finally{pending.current=false;setBusy(false);}
 }
 if(!reviews.length&&!message)return null;
 return <section className="fc-resume-section" aria-label="Continue studying">
  <div className="fc-resume-heading"><h2>Continue studying</h2><p>Saved automatically and available on your other signed-in devices</p></div>
  <div className="fc-resume-grid">{reviews.map(review=>{
   const updated=timestamp(review.raw.updatedAt)||timestamp(review.raw.startedAt);
   const count=typeof review.raw.totalAnswered==='number'&&Number.isFinite(review.raw.totalAnswered)?Math.max(0,review.raw.totalAnswered):0;
   return <article className="fc-resume-card" key={review.id}>
    <div className="fc-resume-meta">{review.raw.status==='active'?'In progress':'Paused and saved'} · {count} answered</div>
    <strong>{adaptiveSessionTitle(review.label)}</strong>
    <div className="small">{review.raw.scopeKind==='deck'?'Deck practice':review.raw.scopeKind==='subject'?'Subject practice':'All-subject practice'}{updated>0&&updated<=8.64e15?' · Updated '+dateTime.format(updated):''}</div>
    <div className="fc-resume-actions"><NativeButton unstyled type="button" className="button primary" disabled={busy||actions?.offline} onClick={()=>open(review.id)}>Resume</NativeButton>
     <NativeButton unstyled type="button" className="button ghost danger" disabled={busy||!actions||actions.offline} onClick={()=>void discard(review.id)}>Discard</NativeButton></div>
   </article>;
  })}</div>
  {message&&<p role="status">{message}</p>}
 </section>;
}
