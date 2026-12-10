import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {buildQuestionIndex} from '../flashcards/legacy-review-sessions.ts';
import {readObjectiveEvidence,type EvidenceProjection} from './evidence-projection.ts';
import {misconceptionUpdate} from './engine.ts';

const normalized=(value:string)=>value.normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
export type RubricRepair={questionId:string;criterion:string;strength:number;misses:number;lastMissAt:number};
/** A repeated, explicitly missed rubric point is a repair target, not a diagnosis
 * of a conceptual misconception. Never pool unrelated questions by label alone.
 * Accept exact current rubric labels only; free-text AI feedback is not evidence
 * that a particular criterion was missed. */
export function readRubricRepairs(snapshot:LegacyStudySnapshot,now:number,index=buildQuestionIndex(snapshot),projection:EvidenceProjection=readObjectiveEvidence(snapshot,now,index)){
 if(projection.status!=='ready'||projection.asOf!==now)return [];
 const learning=snapshot.flashcardLearning;
 if(!isRecord(learning)||!Array.isArray(learning.reviewHistory))return [];
 const history=new Map<string,Readonly<Record<string,unknown>>>();
 for(const row of learning.reviewHistory)if(isRecord(row)&&typeof row.id==='string')history.set(row.id,row);
 const models=new Map<string,RubricRepair>();
 for(const event of projection.observations){
  if(event.format==='mcq'||event.format==='cued')continue;
  const question=index.questions.get(event.questionId),row=history.get(event.id);
  if(!question||!row||!isRecord(row.learningEvidence)||row.learningEvidence.marking!=='ai'||!Array.isArray(question.rubric)||question.rubric.length>12||!Array.isArray(row.missing)||row.missing.length>10||!row.missing.every(v=>typeof v==='string'&&v.length<=250))continue;
  const labels=question.rubric.filter((v):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=250);
  if(labels.length!==question.rubric.length||new Set(labels.map(normalized)).size!==labels.length)continue;
  const missing=new Set((row.missing as string[]).map(normalized));
  for(const label of labels){
   const key=JSON.stringify([event.questionId,normalized(label)]),prior=models.get(key);
   if(event.score<.85&&missing.has(normalized(label))){
    models.set(key,{questionId:event.questionId,criterion:label,strength:misconceptionUpdate(prior?.strength??0,event.weight,'confirmed'),misses:(prior?.misses??0)+1,lastMissAt:event.at});
   }else if(prior&&event.score>=.97&&missing.size===0){
    models.set(key,{...prior,strength:misconceptionUpdate(prior.strength,event.weight,'disproved')});
   }
  }
 }
 return [...models.values()].filter(r=>r.misses>=2&&r.strength>=.10).sort((a,b)=>b.strength-a.strength||b.lastMissAt-a.lastMissAt||a.questionId.localeCompare(b.questionId)||a.criterion.localeCompare(b.criterion));
}
