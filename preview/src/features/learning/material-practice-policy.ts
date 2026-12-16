import {independentMaterialAttempt,materialAttemptMatchesScope,type Material,type MaterialAttempt,type SourceQuestion} from './study-materials.ts';
import {spacedFirstExposures} from './spaced-exposures.ts';
import {dateKey,daysTo} from '../exam-prep/prep-model.ts';
const day=(at:number)=>{
 const d=new Date(at);if(!Number.isFinite(d.getTime()))return null;
 return dateKey(d);
};
/** Calendar-day practice spacing, not a memory estimate. Repeated questions
 * and AI-estimated marks are not evidence of unseen examination transfer. */
export function materialPracticePolicy(q:SourceQuestion,m:Material,attempts:readonly MaterialAttempt[],date:string){
 const rows=attempts.filter(a=>a.questionId===q.id&&a.at>=q.reviewedAt).sort((a,b)=>b.at-a.at||a.id.localeCompare(b.id));
 const last=rows[0],lastDay=last?day(last.at):null;
 if(last&&(!lastDay||lastDay>date))return {eligible:false,priority:0,intervalDays:null,reason:'future-or-invalid'};
 if(q.rubric||q.objectiveTask){
  // Rubric work is separate from written AI evidence. A self-check can
  // request a short revisit but never contributes independent ability.
  // Teacher-reported awards are explicitly labelled, not authenticated.
  // Give an unattempted reviewed assessment format a bounded first-exposure
  // preference. Otherwise a large written bank and its repeat backlog can
  // indefinitely crowd out listening, speaking and objective practice.
  // This is selection only: urgent work and weak evidence can still win.
  if(!last||!lastDay)return {eligible:true,priority:70,intervalDays:null,reason:q.objectiveTask?'reviewed-objective':'reviewed-rubric'};
  const valid=(a:MaterialAttempt)=>!a.disputed&&materialAttemptMatchesScope(a,q)&&a.assistance==='none'&&a.firstInSession&&(q.objectiveTask?a.marking==='objective-key'&&!!a.objectiveOutcomes:!!a.rubricScores)&&a.feedback.max>0;
  const accepted=spacedFirstExposures(rows.map(a=>({at:a.at,id:a.id,session:a.sessionId,eligible:valid(a)})));
  const fresh=accepted.at(-1)?.id===last.id,acceptedIds=new Set(accepted.map(a=>a.id));
  const independent=fresh&&(last.marking==='teacher-reported'||last.marking==='objective-key');
  const score=last.feedback.earned/last.feedback.max;
  let good=0;
  // A self check, dispute, retry or assisted exposure interrupts the
  // teacher-reported success streak; a later restart cannot extend it.
  for(const a of rows){if(!acceptedIds.has(a.id)||!(a.marking==='teacher-reported'||a.marking==='objective-key')||a.feedback.earned/a.feedback.max<.85)break;good++;}
  const interval=q.objectiveTask?(!fresh||score<.85?1:good>=3?7:good===2?5:3):!fresh?1:independent?score<.5?1:score<.85?2:good>=3?28:good===2?14:7:score===1?3:1;
  const elapsed=daysTo(date,lastDay),eligible=elapsed>=interval;
  return {eligible,priority:62+(valid(last)?24*(1-score):0)+(eligible?Math.min(10,Math.max(0,elapsed-interval)):0),intervalDays:interval,reason:q.objectiveTask?'reviewed-objective':valid(last)?last.marking==='teacher-reported'?'teacher-reported-rubric':'self-assessed-rubric':'reviewed-rubric'};
 }
 const accepted=spacedFirstExposures(rows.map(a=>({at:a.at,id:a.id,session:a.sessionId,eligible:independentMaterialAttempt(a)&&materialAttemptMatchesScope(a,q),attempt:a})));
 const previous=accepted.at(-1)?.attempt,acceptedIds=new Set(accepted.map(a=>a.id));
 let good=0;
 for(const a of rows){if(!acceptedIds.has(a.id)||a.feedback.earned/a.feedback.max<.85)break;good++;}
 const score=previous?previous.feedback.earned/previous.feedback.max:null;
 const teacherScore=q.teacherMarks!==null&&q.maxMarks!==null?q.teacherMarks/q.maxMarks:null;
 const lossRatio=teacherScore===null?0:1-teacherScore;
 const basePriority=score!==null?62+24*(1-score):m.kind==='school-exam'&&teacherScore===1?35:62+18*lossRatio;
 // A later calendar day with only guided, disputed or same-day retry
 // results cannot inherit a long interval from an older successful attempt.
 const independentOnLatestDay=previous?.id===last?.id;
 const interval=last?(last.disputed===true||!materialAttemptMatchesScope(last,q)||last.assistance!=='none'||score===null||!independentOnLatestDay?1:score<.5?1:score<.85?2:good>=3?28:good===2?14:7):null;
 const elapsed=lastDay?daysTo(date,lastDay):Infinity;
 // Even coached or same-session work postpones another prompt until tomorrow.
 const eligible=interval===null||elapsed>=interval;
 return {eligible,priority:basePriority+(eligible&&interval!==null?Math.min(10,Math.max(0,elapsed-interval)):0),intervalDays:interval,reason:previous?'estimated-repeat':teacherScore!==null?'teacher-marked-source':'reviewed-source'};
}

/** Prefer a different reviewed question after successful repair of a weakness.
 * A new question in this library is not necessarily unseen in real life; the
 * bonus affects selection only, not the student's mastery or transfer score. */
export function materialTransferBonus(candidate:SourceQuestion,material:Material,eligibleQuestions:readonly SourceQuestion[],materials:readonly Material[],attempts:readonly MaterialAttempt[],date:string){
 if(candidate.objectiveTask||candidate.rubric||candidate.teacherMarks!==null||!candidate.sectionIds.length||attempts.some(a=>a.questionId===candidate.id))return 0;
 const scope=JSON.stringify([...candidate.sectionIds].sort());
 const byQuestion=new Map<string,MaterialAttempt[]>();
 for(const a of attempts){const rows=byQuestion.get(a.questionId)??[];rows.push(a);byQuestion.set(a.questionId,rows);}
 const norm=(value:string)=>value.trim().replace(/\s+/g,' ').toLowerCase();
 for(const previous of eligibleQuestions){
  if(previous.objectiveTask||previous.rubric||previous.id===candidate.id||JSON.stringify([...previous.sectionIds].sort())!==scope||norm(previous.prompt)===norm(candidate.prompt))continue;
  const source=materials.find(m=>m.id===previous.materialId);
  if(!source||source.subjectId!==material.subjectId)continue;
  // Do not reward a duplicate question imported under the same paper identity.
  if((source.id===material.id||previous.archive?.paperId&&previous.archive.paperId===candidate.archive?.paperId)&&norm(previous.reference)===norm(candidate.reference))continue;
  const rows=(byQuestion.get(previous.id)??[]).filter(a=>{
   const key=day(a.at);return a.at>=previous.reviewedAt&&!!key&&key<=date&&daysTo(date,key)<=30;
  }).sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id));
  const independent=spacedFirstExposures(rows.map(a=>({at:a.at,id:a.id,session:a.sessionId,eligible:independentMaterialAttempt(a)&&materialAttemptMatchesScope(a,previous),attempt:a}))).map(r=>r.attempt).reverse();
  const last=independent[0];
  if(!last||last.id!==rows.at(-1)?.id||last.feedback.earned/last.feedback.max<.85)continue;
  const weak=previous.teacherMarks!==null&&previous.maxMarks!==null&&previous.teacherMarks/previous.maxMarks<.85||independent.slice(1).some(a=>a.feedback.earned/a.feedback.max<.85);
  if(weak)return 12;
 }
 return 0;
}
