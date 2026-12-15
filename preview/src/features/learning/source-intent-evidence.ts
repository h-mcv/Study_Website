import {DAY} from './engine.ts';
import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {buildQuestionIndex} from '../flashcards/legacy-review-sessions.ts';
import {readObjectiveEvidence,type EvidenceProjection} from './evidence-projection.ts';
import {readWorkingRepairs} from './working-repair.ts';
import {readAlgebraRepairs,type AlgebraRepair} from './algebra-repair.ts';
import {readNumericRepairs,type NumericRepair} from './numeric-repair.ts';
import {readRubricRepairs} from './rubric-repair.ts';
import type {FormatObservation} from './question-intent.ts';
export type SourceIntentEvidence={observations:FormatObservation[];repairPoints:string[];numericRepair?:NumericRepair;algebraRepair?:AlgebraRepair;workingRepair?:string};
export function sourceIntentEvidence(snapshot:LegacyStudySnapshot,scope:readonly string[],now:number,index=buildQuestionIndex(snapshot),projection:EvidenceProjection=readObjectiveEvidence(snapshot,now,index)){
 const allowed=new Set(scope),result=new Map<string,SourceIntentEvidence>();
 if(projection.status!=='ready'||projection.asOf!==now)return result;
 function source(questionId:string){
  const q=index.questions.get(questionId);
  if(!q||!Array.isArray(q.sourceRefs)||q.sourceRefs.length!==1)return null;
  const r=q.sourceRefs[0];
  return isRecord(r)&&typeof r.deckId==='string'&&typeof r.cardId==='string'&&allowed.has(r.deckId)?{key:JSON.stringify([r.deckId,r.cardId]),q}:null;
 }
 function row(key:string):SourceIntentEvidence{
  const entry=result.get(key)??{observations:[],repairPoints:[]};
  result.set(key,entry);return entry;
 }
 const current=new Set(projection.objectives.filter(o=>o.lastExposureAt===o.lastModelledAt).map(o=>o.id));
 for(const event of projection.observations){
  // Old observations remain in history and the scheduler, but do not
  // establish a current learning intent without a recent probe.
  if(event.at<now-30*DAY||!current.has(event.questionId))continue;
  const ref=source(event.questionId);
  if(ref)row(ref.key).observations.push({...event,...(typeof ref.q.type==='string'?{type:ref.q.type}:{})});
 }
 for(const repair of readRubricRepairs(snapshot,now,index,projection)){
  const ref=source(repair.questionId);
  if(!ref)continue;
  const points=row(ref.key).repairPoints;
  if(points.length<3&&!points.includes(repair.criterion))points.push(repair.criterion);
 }
 for(const [key,numericRepair] of readNumericRepairs(snapshot,scope,now,index))row(key).numericRepair=numericRepair;
 for(const [key,algebraRepair] of readAlgebraRepairs(snapshot,scope,now,index))row(key).algebraRepair=algebraRepair;
 for(const [key,workingRepair] of readWorkingRepairs(snapshot,scope,now,index))row(key).workingRepair=workingRepair;
 return result;
}
