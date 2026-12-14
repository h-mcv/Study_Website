import {useEffect,useRef,useState} from 'react';
import {NativeButton} from '../../ui/native-controls';
import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {FlashcardDialog} from './DesktopFlashcards';
import {bankSelection,type AdaptiveScopeKind,type BankMode} from './adaptive-bank';
import type {StartBankReview,StartSmartReview} from './AdaptivePracticeControls';

const options=[
 ['mixed','🧠','Mixed adaptive practice','All supported question types, chosen from your flashcards and review history.'],
 ['definitions','📖','Definitions focus','Practise exact exam-ready definitions and the key terms they must contain.'],
 ['diagrams','📈','Diagram focus','Identify, label, describe, complete missing parts or draw whole diagrams.'],
 ['structured','🧾','Lists and timelines','Recall complete lists and put processes, stages or events in the correct order.'],
 ['mcq','🔤','Multiple choice only','Four carefully matched options and credible distractors.'],
 ['short','✍️','Written answers','Short answers, definitions, lists and written diagram questions.'],
] as const satisfies readonly (readonly [BankMode,string,string,string])[];

function objectiveCounts(snapshot:LegacyStudySnapshot,deckIds:readonly string[]){
 const scope=new Set(deckIds),objectives=new Map<string,boolean>();
 for(const deck of Array.isArray(snapshot.flashcardDecks)?snapshot.flashcardDecks:[]){
  if(!isRecord(deck)||!isRecord(deck.aiQuiz)||!Array.isArray(deck.aiQuiz.questions))continue;
  for(const record of deck.aiQuiz.questions){
   if(!isRecord(record)||typeof record.id!=='string'||!Array.isArray(record.sourceRefs)
     ||!record.sourceRefs.some(ref=>isRecord(ref)&&typeof ref.deckId==='string'&&scope.has(ref.deckId)))continue;
   objectives.set(record.id,record.struggling===true);
  }
 }
 return {saved:objectives.size,difficult:[...objectives.values()].filter(Boolean).length};
}

export function AdaptivePracticeChoice({snapshot,deckIds,subjectId,label,scopeKind,close,startSmartReview,startBankReview,visible,offlinePractice}:{
 snapshot:LegacyStudySnapshot;deckIds:string[];subjectId?:string|undefined;label:string;scopeKind:AdaptiveScopeKind;close:()=>void;
 startSmartReview?:StartSmartReview|undefined;startBankReview?:StartBankReview|undefined;visible:boolean;offlinePractice?:()=>void;
}){
 const active=useRef<AbortController|null>(null);
 const [mode,setMode]=useState<BankMode|null>(null),[message,setMessage]=useState('');
 const {saved,difficult}=objectiveCounts(snapshot,deckIds);
 useEffect(()=>()=>{active.current?.abort();},[]);
 useEffect(()=>{if(!visible)active.current?.abort();},[visible]);
 function dismiss(){active.current?.abort();close();}
 function available(next:BankMode){
  return !!deckIds.length&&(!!startSmartReview||!!startBankReview&&bankSelection(snapshot,{deckIds,mode:next},Date.now(),1).length>0);
 }
 async function start(next:BankMode){
  if(active.current||!visible||!available(next))return;
  const controller=new AbortController();
  active.current=controller;setMode(next);setMessage('');
  try{
   if(startSmartReview){
    const status=await startSmartReview(deckIds,next,subjectId,controller.signal,scopeKind);
    if(!controller.signal.aborted){
     if(status==='Smart Test started.')close();else setMessage(status);
    }
   }else if(startBankReview){
    await startBankReview(deckIds,next,subjectId);
    if(!controller.signal.aborted)setMessage('Check the saved review or account status.');
   }
  }catch{if(!controller.signal.aborted)setMessage('Could not open this practice session. Try again.');}
  finally{if(active.current===controller){active.current=null;setMode(null);}}
 }
 return <FlashcardDialog title={'AI practice — '+label} close={dismiss} wide>
  {mode?<div className="fc-adaptive-loading" role="status"><div className="fc-adaptive-spinner"/><h2>Preparing your next questions…</h2><p>New questions and due reviews are mixed into one continuous feed. Your answers are saved as you go.</p></div>:<>
   <p className="small fc-adaptive-modes-intro">One continuous adaptive feed, not separate mini-decks. It mixes precise definitions, multiple choice, written explanations, lists, timelines and diagram tasks. Diagram questions can ask you to identify, label, describe, complete or draw. Weak points are used to make more targeted follow-up questions.</p>
   {saved>0&&<p className="small fc-adaptive-modes-summary">Saved learning objectives: <strong>{saved}</strong> · Difficult objectives: <strong>{difficult}</strong>. All question types share one spaced-repetition history.</p>}
   {!deckIds.length&&<p className="empty">There are no flashcards in that selection yet.</p>}
   {!!deckIds.length&&<div className="fc-adaptive-modes">{options.map(([id,icon,title,description])=>
    <NativeButton unstyled type="button" className={'button '+(id==='mixed'?'primary':'ghost')} key={id}
     disabled={!visible||!available(id)} onClick={()=>void start(id)}>
     <span><strong>{icon} {title}</strong><span className="small">{description}</span></span>
    </NativeButton>)}</div>}
   {message&&<p role="status">{message}</p>}
   {offlinePractice&&<div className="row fc-study-actions"><NativeButton type="button" className="button ghost" onClick={offlinePractice}>Practise available cards offline</NativeButton></div>}
  </>}
  <div className="row fc-modal-foot fc-adaptive-modes-foot"><NativeButton unstyled type="button" className="button ghost" onClick={dismiss}>Cancel</NativeButton></div>
 </FlashcardDialog>;
}
