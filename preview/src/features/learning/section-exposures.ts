import {independentMaterialAttempt,materialAttemptMatchesScope,type StudyMaterials} from './study-materials.ts';
import {spacedFirstExposures} from './spaced-exposures.ts';
import {dateKey,daysTo} from '../exam-prep/prep-model.ts';
export type SectionExposure={id:string;at:number;session:string;eligible:boolean;score:number;kind:string;date:string};
/** Same subject, exact single reviewed section, same written assessment
 * evidence family. All validated exposures reset the independence clock.
 * A later correction or dispute cannot turn older observations into a
 * current repeated weakness. No inferred mastery or diagnosis. */
export function sectionWrittenExposures(library:StudyMaterials,subjectId:string,sectionId:string,date:string,afterDate?:string){
 const owners=new Set(library.materials.filter(m=>m.subjectId===subjectId).map(m=>m.id));
 const questions=new Map(library.questions.filter(q=>!q.objectiveTask&&!q.rubric&&owners.has(q.materialId)&&q.sectionIds.length===1&&q.sectionIds[0]===sectionId).map(q=>[q.id,q]));
 const counts=new Map<string,number>(),rows:SectionExposure[]=[];
 for(const a of library.attempts)counts.set(a.id,(counts.get(a.id)??0)+1);
 for(const a of library.attempts){
  const q=questions.get(a.questionId);if(!q||counts.get(a.id)!==1||!Number.isSafeInteger(a.at)||a.at<q.reviewedAt||!a.sessionId)continue;
  const d=new Date(a.at);if(!Number.isFinite(d.getTime()))continue;
  const key=dateKey(d),elapsed=daysTo(date,key);
  if(!Number.isFinite(elapsed)||elapsed<0||elapsed>30)continue;
  rows.push({id:a.id,at:a.at,session:a.sessionId,eligible:independentMaterialAttempt(a)&&materialAttemptMatchesScope(a,q),score:a.feedback.earned/a.feedback.max,kind:a.feedback.mistakeType,date:key});
 }
 rows.sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id));
 const accepted=spacedFirstExposures(rows),latest=rows.at(-1),recent=accepted.slice(-2);
 // A current repair signal requires two consecutive qualifying exposures.
 // If an intervening response was not independent, do not manufacture a pair.
 const after=(r:SectionExposure)=>!afterDate||afterDate>date||r.date>afterDate;
 const pair=recent.length===2&&latest?.id===recent[1]!.id&&rows.at(-2)?.id===recent[0]!.id&&recent.every(after)?recent:[];
 return {rows:rows.filter(after),accepted:accepted.filter(after),pair};
}
