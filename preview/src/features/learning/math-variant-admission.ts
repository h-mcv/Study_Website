import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {readStudyDecks,type StudyCard} from '../flashcards/backup-decks.ts';
import {buildMathVariant,mathVariantDescriptor,mathVariantForQuestion,VARIANT_LIMIT} from '../flashcards/math-variants.ts';
import {questionSourceCurrent,sourceContentIndex} from './question-source-version.ts';
import {questionVersion,readReviewEvidence,sourceRefsKey} from './evidence-contract.ts';
import {DAY} from './engine.ts';
import {spacedFirstExposures} from './spaced-exposures.ts';
/** Only introduce the next variant after two spaced, independent complete
 * results on the previous one. Due work and admission are checked by caller. */
export function nextMathVariant(snapshot:LegacyStudySnapshot,scope:{deckId:string;subjectId:string},now:number):{card:StudyCard;variant:number}|null{
 if(!Number.isSafeInteger(now)||now<0||!Array.isArray(snapshot.flashcardDecks))return null;
 const library=readStudyDecks(snapshot);
 if(library.status!=='ready')return null;
 const deck=library.decks.find(d=>d.id===scope.deckId&&d.subjectId===scope.subjectId);
 if(!deck)return null;
 const versions=sourceContentIndex(snapshot),questions:Record<string,unknown>[]=[];let scanned=0;
 for(const raw of snapshot.flashcardDecks){
  if(!isRecord(raw)||!isRecord(raw.aiQuiz)||!Array.isArray(raw.aiQuiz.questions))continue;
  scanned+=raw.aiQuiz.questions.length;if(scanned>20000)return null;
  for(const q of raw.aiQuiz.questions)if(isRecord(q)&&questionSourceCurrent(q,versions)&&isRecord(q.taskData)&&Object.hasOwn(q.taskData,'mathVariantV1'))questions.push(q);
 }
 const learning=snapshot.flashcardLearning,history=isRecord(learning)&&Array.isArray(learning.reviewHistory)&&learning.reviewHistory.length<=20000?learning.reviewHistory.filter(isRecord):null;
 const counts=new Map<string,number>(),historyByQuestion=new Map<string,Record<string,unknown>[]>();
 for(const h of history??[]){if(typeof h.id==='string')counts.set(h.id,(counts.get(h.id)??0)+1);if(typeof h.questionId==='string'){const rows=historyByQuestion.get(h.questionId)??[];rows.push(h);historyByQuestion.set(h.questionId,rows);}}
 for(const card of deck.cards){
  if(!card.mathTemplate)continue;
  const rows=questions.filter(q=>Array.isArray(q.sourceRefs)&&q.sourceRefs.some(r=>isRecord(r)&&r.deckId===scope.deckId&&r.cardId===card.id));
  const variants=new Map<number,Record<string,unknown>>();let valid=true;
  for(const q of rows){
   const d=mathVariantDescriptor(q);
   if(!d||d.template!==card.mathTemplate||variants.has(d.variant)||!mathVariantForQuestion(q,snapshot)){valid=false;break;}
   variants.set(d.variant,q);
  }
  if(!valid||variants.size>=VARIANT_LIMIT||[...variants.keys()].some(n=>n>=variants.size))continue;
  const next=variants.size;
  if(!buildMathVariant(card.mathTemplate,next))continue;
  if(next===0)return {card,variant:0};
  const previous=variants.get(next-1)!;
  if(!history||typeof previous.id!=='string')continue;
  const version=questionVersion(previous),refs=sourceRefsKey(previous.sourceRefs);
  if(!version||!refs)continue;
  const attempts:{at:number;session:string;score:number;eligible:boolean;id:string}[]=[];
  for(const row of historyByQuestion.get(previous.id)??[]){
   if(row.questionId!==previous.id||typeof row.id!=='string'||counts.get(row.id)!==1||typeof row.at!=='number'||!Number.isSafeInteger(row.at)||row.at<0||row.at>now||now-row.at>30*DAY||typeof row.score!=='number'||!Number.isFinite(row.score)||row.score<0||row.score>1||row.type!=='short'||row.dimension!=='application')continue;
   const evidence=readReviewEvidence(row.learningEvidence);
   if(!evidence||evidence.questionVersion!==version||sourceRefsKey(row.sourceRefs)!==refs)continue;
   attempts.push({at:row.at,session:evidence.reviewSessionId,score:row.score,eligible:evidence.firstAttempt&&evidence.marking==='matching',id:row.id});
  }
  const spaced=spacedFirstExposures(attempts).slice(-2);
  const latest=[...attempts].sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id)).at(-1);
  // A later failure, assisted response or immediate retry invalidates
  // the current progression signal even if two older successes remain.
  if(spaced.length===2&&spaced.at(-1)?.id===latest?.id&&spaced.every(r=>r.score===1))return {card,variant:next};
 }
 return null;
}
