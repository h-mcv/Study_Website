import {type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {readObjectiveEvidence,type EvidenceProjection} from './evidence-projection.ts';
import {DAY,brier,crossEntropy,type PredictionObservation} from './engine.ts';
import {estimatedReviewMinutes,personalReviewMinutes} from './review-workload.ts';
import {fsrsReview,fsrsRetrievability,fsrsProposedDue,scoreToFsrsRating,type FsrsMemory} from './fsrs-memory.ts';

export type MemoryPreview={id:string;label:string;memory:FsrsMemory;recall:number;proposedDue:number;existingDue:number|null;observations:number;minutes?:number};
/** Shadow comparison only. Reuses accepted recall observations from the existing
 * read-only projection; no fabricated prior state or changes to due dates.
 * Scores are provisional: historical grading and assistance are not verified. */
export function readMemoryPreview(snapshot:LegacyStudySnapshot,now:number,existing?:EvidenceProjection){
 const projection=existing??readObjectiveEvidence(snapshot,now);
 if(projection.status!=='ready'||projection.asOf!==now)return {status:'unavailable' as const};
 const states=new Map<string,FsrsMemory>(),predictions:PredictionObservation[]=[],baselinePredictions:PredictionObservation[]=[];
 const priorResults=new Map<string,{successes:number;count:number}>();
 let interrupted=0,stale=0;
 for(const event of projection.observations){
  if(event.format!=='recall'||event.level!==1)continue;
  let previous=states.get(event.questionId)??null;
  // An intervening correction or self-check changes the memory state in
  // an unknown way. Do not evaluate a prediction as if it never occurred.
  if(previous&&event.previousExposureAt!==undefined&&event.previousExposureAt!==previous.lastReviewAt){previous=null;interrupted++;}
  const prior=priorResults.get(event.questionId)??{successes:0,count:0};
  const actual=Number(event.score>=.85);
  if(previous){
   const elapsed=(event.at-previous.lastReviewAt)/DAY;
   if(elapsed<1)continue;
   predictions.push({predicted:fsrsRetrievability(previous.stability,elapsed),actual});
   // Smoothed previous success rate, fitted only on observations before
   // this prediction. Compare both models on exactly the same events.
   baselinePredictions.push({predicted:(prior.successes+1)/(prior.count+2),actual});
  }
  states.set(event.questionId,fsrsReview(previous,scoreToFsrsRating(event.score),event.at));
  priorResults.set(event.questionId,{successes:prior.successes+actual,count:prior.count+1});
 }
 const durations=personalReviewMinutes(projection);
 const byQuestion=new Map(projection.observations.map(o=>[o.questionId,o]));
 const rows:MemoryPreview[]=[];
 for(const objective of projection.objectives){
  const memory=states.get(objective.id);
  if(!memory)continue;
  if(objective.lastExposureAt!==null&&objective.lastExposureAt>memory.lastReviewAt){stale++;continue;}
  rows.push({id:objective.id,label:objective.label,memory,recall:fsrsRetrievability(memory.stability,(now-memory.lastReviewAt)/DAY),proposedDue:fsrsProposedDue(memory),existingDue:objective.dueAt,observations:memory.reviews,minutes:estimatedReviewMinutes(byQuestion.get(objective.id)?.questionType,byQuestion.get(objective.id)?.dimension)*(durations.get(objective.format)??1)});
 }
 rows.sort((a,b)=>a.proposedDue-b.proposedDue||a.id.localeCompare(b.id));
 return {status:'ready' as const,rows,interrupted,stale,predictionCount:predictions.length,brier:brier(predictions),crossEntropy:crossEntropy(predictions),baselineBrier:brier(baselinePredictions),baselineCrossEntropy:crossEntropy(baselinePredictions),existingDue:rows.filter(r=>r.existingDue!==null&&r.existingDue<=now).length,proposedDue:rows.filter(r=>r.proposedDue<=now).length};
}
