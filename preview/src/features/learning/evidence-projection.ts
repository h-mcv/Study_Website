import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {buildQuestionIndex} from '../flashcards/legacy-review-sessions.ts';
import {readStudyDecks} from '../flashcards/backup-decks.ts';
import {questionVersion,readReviewEvidence,sourceRefsKey} from './evidence-contract.ts';
import {DAY,MINUTE,emptyMemory,currentRecall,reviewMemory,desiredRetention,evidenceWeight,masteryUpdate,transferPrior,transferUpdate,transferEstimate,uncertainty,reviewUrgency,successProbability,priority,type MemoryState,type MemoryType,type QuestionFormat,type TransferState,type TransferLevel,type Benefit} from './engine.ts';

type Dimension='recall'|'understanding'|'application';
type Classification={format:QuestionFormat;level:TransferLevel;memory:MemoryType|null};
type Question=NonNullable<ReturnType<typeof buildQuestionIndex>['questions'] extends Map<string,infer T>?T:never>;
export type ObjectiveEvidence={
 id:string;deckIds:string[];label:string;dueAt:number|null;format:QuestionFormat;level:TransferLevel;chanceGuess?:number;
 mastery:number;effectiveN:number;observations:number;recorded:number;unclassified:number;
 memory:MemoryState;transfer:TransferState[];lastExposureAt:number|null;lastModelledAt:number|null;
 provisionalPriority:number|null;status:'untested'|'limited'|'practise'|'positive';
};
export type ModelledObservation={id:string;questionId:string;questionType?:string;dimension?:Dimension;marking?:'matching'|'ai';previousExposureAt?:number|null;reviewSessionId:string;at:number;score:number;weight:number;format:QuestionFormat;level:TransferLevel;curriculum:unknown;responseMs?:number};
export type EvidenceProjection={status:'ready';observations:ModelledObservation[];asOf:number;historyStatus:'ready'|'missing';objectives:ObjectiveEvidence[];ignored:number;unclassified:number}|{status:'unavailable'};
const validTime=(value:unknown):value is number=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0;
const validId=(value:unknown):value is string=>typeof value==='string'&&value.trim().length>0&&value.length<=500;
const validScore=(value:unknown):value is number=>typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=1;
function dimension(q:Question):Dimension{
 return q.dimension==='recall'||q.dimension==='understanding'||q.dimension==='application'?q.dimension:q.difficulty==='application'?'application':q.difficulty==='analysis'?'understanding':'recall';
}
function classify(q:Question):Classification{
 if(q.type==='mcq')return {format:'mcq',level:0,memory:null};
 if(q.type==='definition')return {format:'recall',level:1,memory:'definition'};
 if(q.type==='list')return {format:'recall',level:1,memory:'list'};
 if(q.type==='timeline'||q.type==='diagram_label'||q.type==='diagram_identify')return {format:'cued',level:1,memory:null};
 if(dimension(q)==='application')return {format:'application',level:2,memory:null};
 if(dimension(q)==='understanding'||typeof q.type==='string'&&q.type.startsWith('diagram_'))return {format:'explanation',level:2,memory:null};
 return {format:'recall',level:1,memory:'fact'};
}
function base(q:Question,deckLabels:ReadonlyMap<string,string>):ObjectiveEvidence|null{
 if(!Array.isArray(q.sourceRefs)||!sourceRefsKey(q.sourceRefs))return null;
 const deckIds=[...new Set(q.sourceRefs.flatMap(ref=>isRecord(ref)&&validId(ref.deckId)?[ref.deckId]:[]))].sort();
 if(!deckIds.length||deckIds.some(id=>!deckLabels.has(id)))return null;
 const c=classify(q);
 // Uniform random-choice chance is a property of the question, not a
 // fitted guess probability for the student. Do not infer it from scores.
 const chanceGuess=q.type==='mcq'&&Array.isArray(q.choices)&&q.choices.length>=2&&q.choices.length<=12&&q.choices.every(x=>typeof x==='string'&&x.trim())&&new Set(q.choices).size===q.choices.length&&q.choices.includes(q.answer)?1/q.choices.length:undefined;
 return {id:q.id,deckIds,label:deckIds.map(id=>deckLabels.get(id)!).join(' / '),
  dueAt:validTime(q.dueAt)?q.dueAt:null,format:c.format,level:c.level,...(chanceGuess===undefined?{}:{chanceGuess}),
  mastery:.5,effectiveN:0,observations:0,recorded:0,unclassified:0,
  memory:emptyMemory(),transfer:Array.from({length:6},transferPrior),lastExposureAt:null,lastModelledAt:null,
  provisionalPriority:null,status:'untested'};
}
function scorePriority(model:ObjectiveEvidence,now:number){
 if(model.dueAt===null||model.dueAt>now||model.lastExposureAt!==model.lastModelledAt||model.observations<2||model.effectiveN<.15)return null;
 const recall=currentRecall(model.memory,now);
 const addresses:Benefit[]=['urgency','masteryGap','uncertainty'];
 if(model.level===2)addresses.push('transferGap');
 const parameters=model.format==='mcq'?{guess:model.chanceGuess??.25,slip:.08}:model.format==='cued'?{guess:.12,slip:.08}:{guess:.03,slip:.1};
 return priority({id:model.id,eligible:true,addresses,
  urgency:Math.max(reviewUrgency(recall,.88,true),Math.min(1,(now-model.dueAt)/(14*DAY))),
  masteryGap:Math.max(0,.9-model.mastery),
  transferGap:model.level===2?Math.max(0,.85-transferEstimate(model.transfer[2]!)):0,
  uncertainty:uncertainty(model.effectiveN),importance:.5,
  predictedSuccess:successProbability(model.mastery,0,parameters),
  targetSuccess:model.level===2?.75:.85,novelty:1,minutes:model.level===2?2:.5});
}

/** Read-only replay from the existing snapshot. Never writes, changes a saved due date,
 * or treats recognition/self marking/AI-generated applications as verified exam mastery.
 * Legacy records without provenance count as activity but not independent evidence.
 */
export function readObjectiveEvidence(snapshot:LegacyStudySnapshot,now:number,existingIndex?:ReturnType<typeof buildQuestionIndex>):EvidenceProjection{
 if(!validTime(now))return {status:'unavailable'};
 const library=readStudyDecks(snapshot);
 if(library.status!=='ready')return {status:'unavailable'};
 const rawDecks=Array.isArray(snapshot.flashcardDecks)?snapshot.flashcardDecks:[];
 let questionCount=0;
 for(const raw of rawDecks){if(isRecord(raw)&&isRecord(raw.aiQuiz)&&Array.isArray(raw.aiQuiz.questions))questionCount+=raw.aiQuiz.questions.length;}
 if(questionCount>20_000)return {status:'unavailable'};
 const learning=snapshot.flashcardLearning;
 if(learning!==undefined&&!isRecord(learning))return {status:'unavailable'};
 const rawHistory=isRecord(learning)?learning.reviewHistory:undefined;
 if(rawHistory!==undefined&&(!Array.isArray(rawHistory)||rawHistory.length>20_000))return {status:'unavailable'};
 const history:unknown[]=Array.isArray(rawHistory)?rawHistory:[];
 const historyStatus=rawHistory===undefined?'missing':'ready';
 const {questions}=existingIndex??buildQuestionIndex(snapshot);
 const labels=new Map(library.decks.map(deck=>[deck.id,[deck.subject,deck.topic].filter(Boolean).join(' · ')]));
 const models=new Map<string,ObjectiveEvidence>();
 for(const [id,q] of questions){if(!q)continue;const model=base(q,labels);if(model)models.set(id,model);}
 const counts=new Map<string,number>();
 for(const row of history)if(isRecord(row)&&validId(row.id))counts.set(row.id,(counts.get(row.id)??0)+1);
 let ignored=0,unclassified=0;
 const rows:{row:Readonly<Record<string,unknown>>;at:number;score:number;questionId:string;sessionId:string;id:string}[]=[];
 for(const row of history){
  if(!isRecord(row)||!validId(row.id)||counts.get(row.id)!==1||!validId(row.questionId)||!validId(row.sessionId)||!validTime(row.at)||row.at>now||!validScore(row.score)){ignored++;continue;}
  const q=questions.get(row.questionId);
  const links=sourceRefsKey(row.sourceRefs);
  if(!q||!models.has(q.id)||!links||links!==sourceRefsKey(q.sourceRefs)){ignored++;continue;}
  rows.push({row,at:row.at,score:row.score,questionId:row.questionId,sessionId:row.sessionId,id:row.id});
 }
 rows.sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id));
 const seenPairs=new Set<string>();
 const observations:ModelledObservation[]=[];
 const versions=new Map<string,string|null>();
 for(const event of rows){
  const q=questions.get(event.questionId)!,model=models.get(event.questionId)!;
  const evidence=readReviewEvidence(event.row.learningEvidence);
  if(!evidence&&event.row.learningEvidence!==undefined){ignored++;continue;}
  if(evidence){
   if(!versions.has(q.id))versions.set(q.id,questionVersion(q));
   if(evidence.questionVersion!==versions.get(q.id)||event.row.type!==(q.type||'short')||event.row.dimension!==dimension(q)){ignored++;continue;}
  }
  const pair=JSON.stringify([event.questionId,evidence?.reviewSessionId??event.sessionId]);
  const firstPair=!seenPairs.has(pair);seenPairs.add(pair);
  if(firstPair)model.recorded++;
  const previousExposure=model.lastExposureAt;model.lastExposureAt=event.at;
  if(!evidence){if(firstPair){model.unclassified++;unclassified++;}continue;}
  // A numerical final-answer check does not establish the method used,
  // transfer, or independent recall. Retain the saved practice result and
  // ordinary schedule, but do not use it to update these mastery models.
  if(isRecord(q.taskData)&&(Object.hasOwn(q.taskData,'numericCriterion')||Object.hasOwn(q.taskData,'algebraCriterion')||Object.hasOwn(q.taskData,'workingCriterion')||Object.hasOwn(q.taskData,'mathVariantV1'))){if(firstPair){model.unclassified++;unclassified++;}continue;}
  // A retry or a self-assessed response may be useful practice but cannot prove unaided ability.
  // Require 24 hours since the latest exposure, including corrections or self-checks.
  // Spacing since the last accepted observation alone would admit a recently cued response.
  if(!firstPair||!evidence.firstAttempt||evidence.marking==='self'||previousExposure!==null&&event.at-previousExposure<DAY)continue;
  const c=classify(q),elapsed=previousExposure===null?null:(event.at-previousExposure)/MINUTE;
  // Generated or user-supplied answer keys have not been independently audited,
  // even when an answer can be compared deterministically.
  const w=evidenceWeight({reliability:'unvalidatedAI',assistance:'none',novelty:'identical',elapsedMinutes:elapsed});
  model.mastery=masteryUpdate(model.mastery,event.score,w,c.format,model.chanceGuess);
  model.effectiveN+=w;model.observations++;model.lastModelledAt=event.at;
  model.transfer[c.level]=transferUpdate(model.transfer[c.level]!,event.score,w);
  observations.push({id:event.id,questionId:q.id,questionType:typeof q.type==='string'&&q.type?q.type:'short',dimension:dimension(q),marking:evidence.marking,previousExposureAt:previousExposure,reviewSessionId:evidence.reviewSessionId,at:event.at,score:event.score,weight:w,format:c.format,level:c.level,curriculum:event.row.learningCurriculum,...(evidence.responseMs===undefined?{}:{responseMs:evidence.responseMs})});
  if(c.memory!==null){
   const outcome=event.score>=.85?'success':event.score>=.65?'minor':event.score>=.5?'partial':'failure';
   model.memory=reviewMemory(model.memory,{at:event.at,outcome,independent:true,kind:'recall',type:c.memory,target:desiredRetention(c.memory==='definition'?'definition':'fact'),reliability:.5});
  }
 }
 for(const model of models.values()){
  model.status=model.recorded===0?'untested':model.observations<2||model.effectiveN<.15?'limited':model.mastery<.65?'practise':'positive';
  model.provisionalPriority=scorePriority(model,now);
 }
 return {status:'ready',asOf:now,historyStatus,objectives:[...models.values()],observations,ignored,unclassified};
}

/** Direct recent performance for guided decisions; not a mastery estimate.
 * Use only accepted observations from the current projection, and require
 * two spaced first responses on the same question. Unknown is absent. */
export function recentQuestionNeed(projection:EvidenceProjection|null,now:number){
 const result=new Map<string,number>(),scores=new Map<string,number[]>();
 if(projection?.status!=='ready'||projection.asOf!==now)return result;
 for(const event of projection.observations){
  if(event.at<now-30*DAY)continue;
  const rows=scores.get(event.questionId)??[];
  rows.push(event.score);if(rows.length>2)rows.shift();scores.set(event.questionId,rows);
 }
 const current=new Set(projection.objectives.filter(o=>o.lastExposureAt===o.lastModelledAt).map(o=>o.id));
 for(const [id,rows] of scores)if(rows.length===2&&current.has(id))result.set(id,1-(rows[0]!+rows[1]!)/2);
 return result;
}
