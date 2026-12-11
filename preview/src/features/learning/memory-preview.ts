import {type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {readObjectiveEvidence,type EvidenceProjection} from './evidence-projection.ts';
import {DAY,brier,crossEntropy,type PredictionObservation} from './engine.ts';
import {fsrsReview,fsrsRetrievability,fsrsProposedDue,scoreToFsrsRating,type FsrsMemory} from './fsrs-memory.ts';

export type MemoryPreview={id:string;label:string;memory:FsrsMemory;recall:number;proposedDue:number;existingDue:number|null;observations:number};
/** Shadow comparison only. Reuses accepted recall observations from the existing
 * read-only projection; no fabricated prior state or changes to due dates.
 * Scores are provisional: historical grading and assistance are not verified. */
export function readMemoryPreview(snapshot:LegacyStudySnapshot,now:number,existing?:EvidenceProjection){
 const projection=existing??readObjectiveEvidence(snapshot,now);
 if(projection.status!=='ready'||projection.asOf!==now)return {status:'unavailable' as const};
 const states=new Map<string,FsrsMemory>(),predictions:PredictionObservation[]=[];
 for(const event of projection.observations){
  if(event.format!=='recall'||event.level!==1)continue;
  const previous=states.get(event.questionId)??null;
  if(previous){
   const elapsed=(event.at-previous.lastReviewAt)/DAY;
   if(elapsed<1)continue;
   predictions.push({predicted:fsrsRetrievability(previous.stability,elapsed),actual:Number(event.score>=.85)});
  }
  states.set(event.questionId,fsrsReview(previous,scoreToFsrsRating(event.score),event.at));
 }
 const rows:MemoryPreview[]=[];
 for(const objective of projection.objectives){
  const memory=states.get(objective.id);
  if(!memory)continue;
  rows.push({id:objective.id,label:objective.label,memory,recall:fsrsRetrievability(memory.stability,(now-memory.lastReviewAt)/DAY),proposedDue:fsrsProposedDue(memory),existingDue:objective.dueAt,observations:memory.reviews});
 }
 rows.sort((a,b)=>a.proposedDue-b.proposedDue||a.id.localeCompare(b.id));
 return {status:'ready' as const,rows,predictionCount:predictions.length,brier:brier(predictions),crossEntropy:crossEntropy(predictions),existingDue:rows.filter(r=>r.existingDue!==null&&r.existingDue<=now).length,proposedDue:rows.filter(r=>r.proposedDue<=now).length};
}
