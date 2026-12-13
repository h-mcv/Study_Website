import {isRecord} from '../../data/legacy-snapshot.ts';
import {independentMaterialAttempt,materialAttemptMatchesScope,materialSectionKey,type Material,type SourceQuestion,type MaterialAttempt} from './study-materials.ts';
import {dateKey,daysTo} from '../exam-prep/prep-model.ts';
import {spacedFirstExposures} from './spaced-exposures.ts';

export type ReviewedDifficulty={version:1;family:string;level:1|2|3};
export function decodeReviewedDifficulty(raw:unknown):ReviewedDifficulty|null{
 if(!isRecord(raw)||raw.version!==1||typeof raw.family!=='string'||!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/.test(raw.family)||!(raw.level===1||raw.level===2||raw.level===3))return null;
 return {version:1,family:raw.family,level:raw.level};
}
type Decision={level:ReviewedDifficulty['level'];reason:'entry'|'maintain'|'step-down'|'step-up'};
type Exposure={at:number;id:string;session:string;eligible:boolean;score:number;level:ReviewedDifficulty['level'];questionId:string};
/** Explicitly reviewed tiers are comparable only in the same family,
 * subject, exact covered scope and response modality. A higher difficulty
 * is not a higher grade. Progression requires recent spaced successful
 * first attempts on two distinct reviewed questions at the current tier.
 * A new unsupported response never turns earlier success into advancement.
 * Thresholds are provisional; this is a preference, not an admission gate. */
export function reviewedDifficultyPreferences(questions:readonly SourceQuestion[],materials:readonly Material[],attempts:readonly MaterialAttempt[],date:string){
 const owners=new Map(materials.map(m=>[m.id,m.subjectId]));
 const groups=new Map<string,{questions:SourceQuestion[];rows:Exposure[]}>();
 const byQuestion=new Map<string,string>(),counts=new Map<string,number>();
 for(const q of questions){
  const subject=owners.get(q.materialId),d=q.reviewedDifficulty;
  if(!subject||!d||!q.sectionIds.length||q.referenceOnly||q.rubric)continue;
  const modality=q.objectiveTask?'objective:'+q.objectiveTask.kind:'written';
  const key=JSON.stringify([subject,materialSectionKey(q.sectionIds),modality,d.family]);
  const group=groups.get(key)??{questions:[],rows:[]};group.questions.push(q);groups.set(key,group);byQuestion.set(q.id,key);
 }
 const questionsById=new Map(questions.map(q=>[q.id,q]));
 for(const a of attempts)counts.set(a.id,(counts.get(a.id)??0)+1);
 for(const a of attempts){
  const key=byQuestion.get(a.questionId),q=questionsById.get(a.questionId);
  if(!key||!q?.reviewedDifficulty||counts.get(a.id)!==1||!Number.isSafeInteger(a.at)||a.at<q.reviewedAt)continue;
  const d=new Date(a.at);if(!Number.isFinite(d.getTime()))continue;
  const elapsed=daysTo(date,dateKey(d));if(!Number.isFinite(elapsed)||elapsed<0||elapsed>30)continue;
  const score=a.feedback.earned/a.feedback.max;
  if(!Number.isFinite(score)||score<0||score>1)continue;
  const independent=q.objectiveTask?a.marking==='objective-key'&&!!a.objectiveOutcomes&&a.firstInSession&&a.assistance==='none'&&!a.disputed:independentMaterialAttempt(a);
  groups.get(key)!.rows.push({at:a.at,id:a.id,session:a.sessionId,eligible:independent&&materialAttemptMatchesScope(a,q),score,level:q.reviewedDifficulty.level,questionId:q.id});
 }
 const result=new Map<string,Decision>();
 for(const {questions:qs,rows} of groups.values()){
  const levels=[...new Set(qs.map(q=>q.reviewedDifficulty!.level))].sort((a,b)=>a-b);
  let decision:Decision={level:levels[0]!,reason:'entry'};
  const ordered=[...rows].sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id));
  const latest=ordered.at(-1),accepted=spacedFirstExposures(ordered);
  const recent=accepted.at(-1);
  if(recent){
   const current=recent.level,lower=levels.filter(l=>l<current).at(-1),higher=levels.find(l=>l>current);
   decision={level:current,reason:'maintain'};
   if(latest?.id===recent.id&&recent.score<.65&&lower!==undefined)decision={level:lower,reason:'step-down'};
   else if(latest?.id===recent.id&&higher!==undefined){
    const previous=accepted.at(-2);
    // Do not skip a reviewed level, even when the middle tier is missing.
    if(higher===current+1&&previous&&previous.level===current&&previous.questionId!==recent.questionId&&previous.score>=.85&&recent.score>=.85){
     // No intervening failed, assisted or unclassified exposure can bridge the pair.
     const between=ordered.filter(r=>r.at>=previous.at&&r.at<=recent.at);
     if(between.length===2)decision={level:higher,reason:'step-up'};
    }
   }
  }
  for(const q of qs)if(q.reviewedDifficulty!.level===decision.level)result.set(q.id,decision);
 }
 return result;
}
