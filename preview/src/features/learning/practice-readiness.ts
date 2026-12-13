import {independentMaterialAttempt,materialAttemptMatchesScope,materialSectionKey,type Material,type SourceQuestion,type MaterialAttempt} from './study-materials.ts';
import {dateKey,daysTo} from '../exam-prep/prep-model.ts';
import {spacedFirstExposures} from './spaced-exposures.ts';

export const practiceScopeKey=(subjectId:string,sections:readonly string[])=>JSON.stringify([subjectId,materialSectionKey(sections)]);
/** A conservative readiness signal for choosing more demanding practice.
 * Use only current reviewed sources in the caller's eligible scope, with
 * two recent spaced independent strong results on the exact same scope.
 * Missing, disputed, assisted or remapped latest exposures cannot create
 * readiness. These are estimated practice marks, not verified mastery.
 * The latest exposure must itself qualify; corrections cannot unlock a
 * harder activity. No hardcoded subjects or topic names are involved. */
export function materialScopeReadiness(questions:readonly SourceQuestion[],materials:readonly Material[],attempts:readonly MaterialAttempt[],date:string){
 const owners=new Map(materials.map(m=>[m.id,m.subjectId]));
 const byQuestion=new Map(questions.map(q=>[q.id,q]));
 const counts=new Map<string,number>(),groups=new Map<string,{at:number;id:string;session:string;eligible:boolean;score:number}[]>();
 for(const a of attempts)counts.set(a.id,(counts.get(a.id)??0)+1);
 for(const a of attempts){
  const q=byQuestion.get(a.questionId),subject=q&&owners.get(q.materialId);
  if(!q||q.objectiveTask||q.rubric||!subject||!q.sectionIds.length||!Number.isSafeInteger(a.at)||a.at<q.reviewedAt||counts.get(a.id)!==1)continue;
  const d=new Date(a.at);if(!Number.isFinite(d.getTime()))continue;
  const elapsed=daysTo(date,dateKey(d));if(!Number.isFinite(elapsed)||elapsed<0||elapsed>30)continue;
  const key=practiceScopeKey(subject,q.sectionIds),rows=groups.get(key)??[];
  rows.push({id:a.id,at:a.at,session:a.sessionId,eligible:independentMaterialAttempt(a)&&materialAttemptMatchesScope(a,q),score:a.feedback.earned/a.feedback.max});
  groups.set(key,rows);
 }
 const ready=new Set<string>();
 for(const [key,rows] of groups){
  const accepted=spacedFirstExposures(rows),latest=rows.slice().sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id)).at(-1);
  if(accepted.at(-1)?.id!==latest?.id)continue;
  if(accepted.length>=2&&accepted.slice(-2).every(a=>a.score>=.85))ready.add(key);
 }
 return ready;
}
/** Only explicitly reviewed integration tasks receive a synthesis preference.
 * A multi-section question might just contain unrelated subparts, so
 * membership alone is not evidence that synthesis is being assessed. */
export function synthesisPracticeReady(question:SourceQuestion,subjectId:string,ready:ReadonlySet<string>,attempts:readonly MaterialAttempt[]){
 return !question.objectiveTask&&!question.rubric&&question.practiceIntent?.kind==='synthesis'&&question.sectionIds.length>=2&&question.teacherMarks===null&&!attempts.some(a=>a.questionId===question.id)&&question.sectionIds.every(id=>ready.has(practiceScopeKey(subjectId,[id])));
}
