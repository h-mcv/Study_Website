import {nextMathVariant} from './math-variant-admission.ts';
import {buildMathVariant} from '../flashcards/math-variants.ts';
import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {embeddedDeckAllowed} from './class-coverage.ts';
import {guidedBankSelection,guidedGenerationAllowed,adaptiveRefillScope} from '../flashcards/adaptive-bank.ts';
import {applyGeneratedQuestions,type GenerationPlan,type GeneratedQuestion} from '../flashcards/adaptive-generation.ts';
import {readLegacyReviewSessions,type ReadySavedReview} from '../flashcards/legacy-review-sessions.ts';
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
 return deck.cards.find(c=>c.answer.kind==='term'&&(!!c.exactRecallAnswers?.length||!!c.numericCriterion||!!c.algebraCriterion||!!c.workingCriterion)&&!existing.has(c.id))??nextMathVariant(snapshot,scope,now)?.card??null;
}
function prepareGuidedExact(snapshot:LegacyStudySnapshot,scope:{deckId:string;subjectId:string},now:number){
 const card=guidedExactCard(snapshot,scope,now);
 if(!card||!Array.isArray(snapshot.flashcardDecks))return null;
 let q=recallQuestion(card,scope.deckId);
 if(card.mathTemplate){
  const next=nextMathVariant(snapshot,scope,now);
  if(!next||next.card.id!==card.id)return null;
  const model=buildMathVariant(card.mathTemplate,next.variant);if(!model)return null;
  q={...q,question:model.question,answer:model.answer,objective:card.front,type:'short',dimension:'application',difficulty:'application',taskData:{mathVariantV1:{version:1,template:card.mathTemplate,variant:next.variant}},learningIntentV1:{version:1,reason:'verified-math-variant',type:'short',dimension:'application'}};
 }
 const version=questionSourceVersion(q,sourceContentIndex(snapshot));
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

/** A single-deck guided feed can refill approved exact questions before
 * spending an AI request, while the normal due/retry queue takes precedence. */
export function guidedExactRefillScope(snapshot:LegacyStudySnapshot,entry:ReadySavedReview,now:number){
 if(entry.raw.nativeGuidedFeed!==true)return null;
 const scope=adaptiveRefillScope(snapshot,entry,now);
 if(!scope||scope.deckIds.length!==1||scope.mode!=='mixed')return null;
 const library=readStudyDecks(snapshot);
 const deck=library.status==='ready'?library.decks.find(d=>d.id===scope.deckIds[0]):undefined;
 if(!deck?.subjectId)return null;
 const target={deckId:deck.id,subjectId:deck.subjectId};
 return guidedExactCard(snapshot,target,now)?target:null;
}
export function advanceGuidedExact(snapshot:LegacyStudySnapshot,cursor:{sessionId:string;questionId:string}){
 const read=readLegacyReviewSessions(snapshot);
 const entry=read.status==='ready'?read.entries.find((r):r is ReadySavedReview=>r.status==='ready'&&r.id===cursor.sessionId&&r.current.id===cursor.questionId):undefined;
 if(!entry)return {error:'The saved review cursor changed.'};
 const now=Date.now(),scope=guidedExactRefillScope(snapshot,entry,now);
 const prepared=scope&&prepareGuidedExact(snapshot,scope,now);
 if(!prepared)return {error:'No eligible approved question remains. Check the current scope and workload.'};
 return applyStoredStudyCommand(prepared,{kind:'advance',...cursor});
}
