import type {ReactNode} from 'react';
import {NativeButton} from '../../ui/native-controls';
import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {readStudyDecks} from './backup-decks';
import type {ReadySavedReview} from './legacy-review-sessions';
import './adaptive-practice.css';

const typeLabels:Readonly<Record<string,string>>={
 mcq:'MULTIPLE CHOICE',short:'SHORT ANSWER',definition:'EXACT DEFINITION',list:'LIST RECALL',timeline:'PUT IN ORDER',
 diagram_identify:'IDENTIFY DIAGRAM',diagram_label:'DIAGRAM LABELS',diagram_describe:'DESCRIBE DIAGRAM',
 diagram_complete:'COMPLETE DIAGRAM',diagram_draw:'DRAW DIAGRAM',
};
export function adaptiveSessionTitle(label:string){return label.replace(/ · adaptive review$/,'');}

export function AdaptiveSessionLayout({entry,snapshot,children,onPause,busy=false,working=false}:{entry:ReadySavedReview;snapshot:LegacyStudySnapshot;children:ReactNode;onPause:()=>void;busy?:boolean;working?:boolean}){
 const question=entry.current;
 const kind=typeof question.type==='string'?typeLabels[question.type]:undefined;
 const dimension=question.dimension==='application'||question.difficulty==='application'?'Application'
  :question.dimension==='understanding'||question.difficulty==='analysis'?'Understanding':'Recall';
 const answered=typeof entry.raw.totalAnswered==='number'&&Number.isFinite(entry.raw.totalAnswered)?Math.max(0,entry.raw.totalAnswered):0;
 const ref=Array.isArray(question.sourceRefs)?question.sourceRefs[0]:undefined;
 const library=readStudyDecks(snapshot);
 const deck=isRecord(ref)&&library.status==='ready'?library.decks.find(row=>row.id===ref.deckId):undefined;
 const label=adaptiveSessionTitle(entry.label);
 const result=isRecord(entry.raw.currentResult);
 return <section className="fc-adaptive-shell" aria-label="Continuous flashcard practice">
  <div className="fc-adaptive-topbar"><div><div className="fc-adaptive-eyebrow">FLASHCARD PRACTICE</div><strong>{label}</strong></div>
   <NativeButton unstyled type="button" className="button ghost fc-adaptive-pause" aria-label="Close Smart Test" disabled={busy} onClick={onPause}>✕ <span>Close</span></NativeButton>
  </div>
  {working?<div className="fc-adaptive-panel fc-adaptive-loading" role="status"><div className="fc-adaptive-spinner"/><h2>{result?'Preparing your next questions…':'Marking your answer against the flashcards…'}</h2><p>New questions and due reviews are mixed into one continuous feed. Your answers are saved as you go.</p>{children}</div>:<>
   <div className="fc-adaptive-progress-wrap"><div className="fc-adaptive-progress-label"><span>Continuous practice</span><span>Question {Math.max(1,answered+(result?0:1))}</span></div></div>
   <div className="fc-adaptive-panel">
    <div className="fc-adaptive-meta"><span className="fc-adaptive-pill">{kind??'SHORT ANSWER'}</span><span className="fc-adaptive-dimension">{dimension}</span>
     <span className="fc-adaptive-source">{deck?[deck.subject,deck.topic].filter(Boolean).join(' · '):label}</span></div>
    <h1 className="fc-adaptive-question">{question.question}</h1>
    {children}
    <div className="fc-adaptive-footer"><span>{answered} answers recorded</span><span>Progress syncs across your signed-in devices</span></div>
   </div>
   <p className="fc-adaptive-guidance">Each learning objective has its own review schedule. Definitions, structured recall and targeted diagram skills are tracked separately. Close whenever you like and it will carry on next time.</p>
  </>}
 </section>;
}
