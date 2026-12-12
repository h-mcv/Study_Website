import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { readStudyDecks } from './backup-decks.ts';
import { estimatedReviewMinutes, personalReviewMinutes, type DeckWorkload, REVIEW_HORIZON_DAYS } from '../learning/review-workload.ts';
import { readObjectiveEvidence } from '../learning/evidence-projection.ts';
import { DAY } from '../learning/engine.ts';
import {deckCoverageStamp} from '../learning/class-coverage.ts';
import {readRubricRepairs} from '../learning/rubric-repair.ts';
import {buildQuestionIndex} from './legacy-review-sessions.ts';
import {isWritableQuestion} from './review-checkpoint.ts';
import {studyQuestion} from './stored-study-question.ts';
import {reviewRecording} from './music-review-source.ts';
import {nextMathVariant} from '../learning/math-variant-admission.ts';
import {guidedAdmission,readGuidedReviewBudget,recentIntroductions,isUnseenQuestion,type GuidedAdmission} from '../learning/guided-admission.ts';

export type DeckReviewSummary={
 deckId:string;topic:string;subject:string;cards:number;due:number;scheduledLater:number;noSavedDate:number;
 linkedCards:number;dueCards:number;recordedPairs:number;reviewedCards:number;lastReview:number|null;planning?:DeckWorkload;coverageStamp?:string|null;repairPoints?:string[];readyUnseen?:number;readyMathVariant?:boolean
};
type ReadyReviewSummary={
 status:'ready';decks:DeckReviewSummary[];asOf:number;ignoredQuestions:number;ignoredHistory:number;
 historyStatus:'ready'|'missing'|'unavailable';admission?:GuidedAdmission
};
export type ReviewSummary=ReadyReviewSummary|{status:'missing'|'unavailable'};
type QuestionLink={deckId:string;cards:string[]};
const id=(value:unknown):value is string=>typeof value==='string'&&value.trim().length>0;
const timestamp=(value:unknown):value is number=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0;
function linkedCards(value:unknown,deckId:string,validCards:ReadonlySet<string>):string[]|null{
 if(!Array.isArray(value)||!value.length||value.length>100)return null;
 const cards=new Set<string>();
 for(const ref of value){
  if(!isRecord(ref)||ref.deckId!==deckId||!id(ref.cardId)||!validCards.has(ref.cardId))return null;
  cards.add(ref.cardId);
 }
 return [...cards].sort();
}

/** Read-only projection. Does not reschedule, grade, repair, write, or infer mastery. */
export function readReviewSummary(snapshot:LegacyStudySnapshot,now:number):ReviewSummary{
 if(!timestamp(now))throw RangeError('Invalid review summary date.');
 const library=readStudyDecks(snapshot);
 if(library.status!=='ready')return {status:library.status==='missing'?'missing':'unavailable'};
 const learning=snapshot.flashcardLearning;
 const hasEvidence=isRecord(learning)&&Array.isArray(learning.reviewHistory)&&learning.reviewHistory.some(row=>isRecord(row)&&isRecord(row.learningEvidence)&&row.learningEvidence.version===1);
 const index=buildQuestionIndex(snapshot);
 const evidence=hasEvidence?readObjectiveEvidence(snapshot,now,index):null;
 const models=new Map(evidence?.status==='ready'?evidence.objectives.map(row=>[row.id,row] as const):[]);
 // Planning weakness is observed performance, not a predicted mastery score.
 // Evidence projection already excludes self-marks, retries, invalid versions
 // and same-question observations within 24 hours. Keep the two newest.
 const recentScores=new Map<string,number[]>();
 if(evidence?.status==='ready')for(const event of evidence.observations){
  if(event.at<now-30*DAY)continue;
  const scores=recentScores.get(event.questionId)??[];
  scores.push(event.score);if(scores.length>2)scores.shift();
  recentScores.set(event.questionId,scores);
 }
 const durations=personalReviewMinutes(evidence);
 const summaries=new Map<string,DeckReviewSummary>(library.decks.map(deck=>[deck.id,{
  deckId:deck.id,topic:deck.topic,subject:deck.subject,cards:deck.cards.length,due:0,scheduledLater:0,noSavedDate:0,
  linkedCards:0,dueCards:0,recordedPairs:0,reviewedCards:0,lastReview:null,readyUnseen:0,planning:{dueMinutes:0,next14Minutes:0,classifiedDue:0,evidenceNeed:0,subjectId:deck.subjectId??null}
 } satisfies DeckReviewSummary] as const));
 const cards=new Map(library.decks.map(deck=>[deck.id,new Set(deck.cards.map(card=>card.id))]));
 const linked=new Map<string,Set<string>>(),due=new Map<string,Set<string>>(),reviewed=new Map<string,Set<string>>();
 const pairs=new Map<string,Set<string>>();
 const include=(map:Map<string,Set<string>>,key:string,values:readonly string[])=>{
  const set=map.get(key)??new Set<string>();for(const value of values)set.add(value);map.set(key,set);
 };
 const rawDecks=Array.isArray(snapshot.flashcardDecks)?snapshot.flashcardDecks:[];
 const questions:{owner:string|null;row:unknown}[]=[];
 let ignoredQuestions=0;
 for(const raw of rawDecks){
  if(isRecord(raw)&&id(raw.id)&&summaries.has(raw.id))summaries.get(raw.id)!.coverageStamp=deckCoverageStamp(raw);
  if(!isRecord(raw)||!isRecord(raw.aiQuiz)||!Array.isArray(raw.aiQuiz.questions))continue;
  if(raw.aiQuiz.questions.length+questions.length>20000)return {status:'unavailable'};
  for(const row of raw.aiQuiz.questions)questions.push({owner:id(raw.id)?raw.id:null,row});
 }
 const counts=new Map<string,number>();
 for(const {row} of questions)if(isRecord(row)&&id(row.id))counts.set(row.id,(counts.get(row.id)??0)+1);
 const byQuestion=new Map<string,QuestionLink>();
 for(const {owner,row} of questions){
  if(!owner||!isRecord(row)||!id(row.id)||counts.get(row.id)!==1||!id(row.question)){ignoredQuestions++;continue;}
  const summary=summaries.get(owner),available=cards.get(owner);
  const refs=available&&linkedCards(row.sourceRefs,owner,available);
  if(!summary||!refs){ignoredQuestions++;continue;}
  if(!index.questions.get(row.id)){ignoredQuestions++;continue;}
  byQuestion.set(row.id,{deckId:owner,cards:refs});include(linked,owner,refs);
  if(timestamp(row.dueAt)){
   const model=models.get(row.id);
   const minutes=estimatedReviewMinutes(row.type,row.dimension)*(model?durations.get(model.format)??1:1);
   if(row.dueAt<=now){
    summary.due++;include(due,owner,refs);
    const planning=summary.planning!;
    planning.dueMinutes+=minutes;
    const scores=recentScores.get(row.id);
    if(scores?.length===2){planning.classifiedDue++;planning.evidenceNeed+=1-(scores[0]!+scores[1]!)/2;}
   }else{summary.scheduledLater++;if(row.dueAt<=now+REVIEW_HORIZON_DAYS*DAY)summary.planning!.next14Minutes+=minutes;}
  }else{
   summary.noSavedDate++;
   // Missing or malformed schedule data is not automatically unseen. Only
   // usable, never-reviewed questions with no due date enter this estimate.
   const question=index.questions.get(row.id);
   if(isUnseenQuestion(row)){
    if(question&&isWritableQuestion(question)&&studyQuestion(question,snapshot)&&reviewRecording(question,library.decks).kind!=='unavailable')summary.readyUnseen=(summary.readyUnseen??0)+1;
   }
  }
 }
 if(evidence?.status==='ready'){
  for(const repair of readRubricRepairs(snapshot,now,index,evidence)){
   const link=byQuestion.get(repair.questionId),summary=link&&summaries.get(link.deckId);
   if(!summary)continue;
   const points=summary.repairPoints??=[];
   if(points.length<3&&!points.includes(repair.criterion))points.push(repair.criterion);
  }
 }
 let historyStatus:ReadyReviewSummary['historyStatus']='missing',ignoredHistory=0;
 if(learning!==undefined&&!isRecord(learning))historyStatus='unavailable';
 else if(isRecord(learning)&&learning.reviewHistory!==undefined){
  const history=learning.reviewHistory;
  if(!Array.isArray(history)||history.length>20000)historyStatus='unavailable';
  else{
   historyStatus='ready';
   const historyCounts=new Map<string,number>();
   for(const row of history)if(isRecord(row)&&id(row.id))historyCounts.set(row.id,(historyCounts.get(row.id)??0)+1);
   for(const row of history){
    if(!isRecord(row)||!id(row.id)||historyCounts.get(row.id)!==1||!id(row.questionId)||!id(row.sessionId)||!timestamp(row.at)||row.at>now||typeof row.score!=='number'||!Number.isFinite(row.score)||row.score<0||row.score>1){ignoredHistory++;continue;}
    const link=byQuestion.get(row.questionId);
    if(!link){ignoredHistory++;continue;}
    const summary=summaries.get(link.deckId),available=cards.get(link.deckId);
    const refs=available&&linkedCards(row.sourceRefs,link.deckId,available);
    if(!summary||!refs||JSON.stringify(refs)!==JSON.stringify(link.cards)){ignoredHistory++;continue;}
    include(pairs,link.deckId,[JSON.stringify([row.questionId,row.sessionId])]);
    include(reviewed,link.deckId,refs);
    summary.lastReview=summary.lastReview===null?row.at:Math.max(summary.lastReview,row.at);
   }
  }
 }
 for(const summary of summaries.values()){
  if(summary.planning)summary.planning.evidenceNeed=summary.planning.classifiedDue?summary.planning.evidenceNeed/summary.planning.classifiedDue:0;
  summary.linkedCards=linked.get(summary.deckId)?.size??0;summary.dueCards=due.get(summary.deckId)?.size??0;
  summary.recordedPairs=pairs.get(summary.deckId)?.size??0;summary.reviewedCards=reviewed.get(summary.deckId)?.size??0;
 }
 // Do not infer a review date or count a variant as an existing question.
 for(const deck of library.decks){
  if(deck.subjectId&&deck.cards.some(c=>c.mathTemplate)&&nextMathVariant(snapshot,{deckId:deck.id,subjectId:deck.subjectId},now))summaries.get(deck.id)!.readyMathVariant=true;
 }
 const result:ReadyReviewSummary={status:'ready',decks:[...summaries.values()],asOf:now,ignoredQuestions,ignoredHistory,historyStatus};
 return {...result,admission:guidedAdmission(result,readGuidedReviewBudget(snapshot.settings),recentIntroductions(snapshot,now))};
}
