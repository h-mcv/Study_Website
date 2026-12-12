import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {embeddedDeckAllowed} from './class-coverage.ts';
import {guidedBankSelection,guidedGenerationAllowed} from '../flashcards/adaptive-bank.ts';
import {applyGeneratedQuestions,type GenerationPlan,type GeneratedQuestion} from '../flashcards/adaptive-generation.ts';
import {readStudyDecks} from '../flashcards/backup-decks.ts';
import {deckSyncStamp} from '../flashcards/flashcard-commands.ts';
import {questionSourceCurrent,questionSourceVersion,sourceContentIndex} from './question-source-version.ts';
import {applyStoredStudyCommand,recallQuestion} from '../flashcards/stored-study-commands.ts';

/** Find a previously unintroduced approved exact-answer card in this covered
 * deck. Never replace a scheduled native question or bypass admission. */
export function guidedExactCard(snapshot:LegacyStudySnapshot,scope:{deckId:string;subjectId:string},now:number){
 if(!embeddedDeckAllowed(snapshot,scope.deckId,scope.subjectId)||!guidedGenerationAllowed(snapshot,now)||!Array.isArray(snapshot.flashcardDecks))return null;
 const library=readStudyDecks(snapshot);
 if(library.status!=='ready')return null;
 const deck=library.decks.find(d=>d.id===scope.deckId&&d.subjectId===scope.subjectId);
 const raw=snapshot.flashcardDecks.find(d=>isRecord(d)&&d.id===scope.deckId);
 if(!deck||!isRecord(raw)||Object.hasOwn(raw,'aiQuiz')&&(!isRecord(raw.aiQuiz)||!Array.isArray(raw.aiQuiz.questions)))return null;
 const versions=sourceContentIndex(snapshot),existing=new Set<string>();
 for(const d of snapshot.flashcardDecks){
  if(!isRecord(d)||!isRecord(d.aiQuiz)||!Array.isArray(d.aiQuiz.questions))continue;
  for(const q of d.aiQuiz.questions){
   if(!isRecord(q)||q.stagedCardRecall!==true||!questionSourceCurrent(q,versions)||!Array.isArray(q.sourceRefs))continue;
   for(const r of q.sourceRefs)if(isRecord(r)&&r.deckId===scope.deckId&&typeof r.cardId==='string')existing.add(r.cardId);
  }
 }
 return deck.cards.find(c=>c.answer.kind==='term'&&!!c.exactRecallAnswers?.length&&!existing.has(c.id))??null;
}
function prepareGuidedExact(snapshot:LegacyStudySnapshot,scope:{deckId:string;subjectId:string},now:number){
 const card=guidedExactCard(snapshot,scope,now);
 if(!card||!Array.isArray(snapshot.flashcardDecks))return null;
 const q=recallQuestion(card,scope.deckId),version=questionSourceVersion(q,sourceContentIndex(snapshot));
 if(!version||snapshot.flashcardDecks.some(d=>isRecord(d)&&isRecord(d.aiQuiz)&&Array.isArray(d.aiQuiz.questions)&&d.aiQuiz.questions.some(old=>isRecord(old)&&old.id===q.id)))return null;
 return {...snapshot,flashcardDecks:snapshot.flashcardDecks.map(d=>{
  if(!isRecord(d)||d.id!==scope.deckId)return d;
  const quiz=isRecord(d.aiQuiz)?d.aiQuiz:{};
  return {...d,_syncUpdatedAt:deckSyncStamp(d,now),aiQuiz:{...quiz,questions:[...(Array.isArray(quiz.questions)?quiz.questions:[]),{...q,learningSourceVersion:version}]}};
 })};
}
export function startGuidedReview(snapshot:LegacyStudySnapshot,scope:{deckId:string;subjectId:string;reviewId:string},batch?:{plan:GenerationPlan;questions:GeneratedQuestion[]}){
 if(!embeddedDeckAllowed(snapshot,scope.deckId,scope.subjectId))return {error:'Deck coverage changed. Confirm its current scope before continuing.'};
 const command={kind:'start-bank' as const,sessionId:scope.reviewId,deckIds:[scope.deckId],subjectId:scope.subjectId,mode:'mixed' as const,aiFeed:true,guidedReview:true};
 if(guidedBankSelection(snapshot,{deckIds:command.deckIds,mode:command.mode},Date.now()).length)return applyStoredStudyCommand(snapshot,command);
 const exact=prepareGuidedExact(snapshot,scope,Date.now());
 if(exact)return applyStoredStudyCommand(exact,command);
 if(!batch)return {error:'No eligible saved questions. Prepare new questions or choose another activity.'};
 if(!guidedGenerationAllowed(snapshot,Date.now())||batch.plan.deckIds.length!==1||batch.plan.deckIds[0]!==scope.deckId||batch.plan.mode!=='mixed')return {error:'The guided review budget or deck scope changed.'};
 const updated=applyGeneratedQuestions(snapshot,batch.plan,batch.questions);
 if('error' in updated)return updated;
 // A single guarded mutation saves both the questions and the starting cursor,
 // or neither. No dates change until a response is marked.
 return applyStoredStudyCommand(updated.snapshot,command);
}
