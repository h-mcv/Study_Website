import type {PlannerData} from '../planner/planner-model.ts';
import {readDate} from '../planner/planner-model.ts';
import {chooseStudyActivity,materialQuestionForActivity,studyActivityCandidates} from './study-activities.ts';

/** Explicitly selected assessment scope, not a guessed exam syllabus.
 * Only due or previously unattempted reviewed questions that fit the whole
 * remaining budget and whose every required section is selected are eligible.
 * Return the ordinary material-question activity to preserve marking and
 * review ownership, rather than inventing a second assessment pipeline. */
export function selectExamPractice(data:PlannerData,subjectId:string,sectionIds:readonly string[],date:string,remaining:number,excluded:ReadonlySet<string>){
 if(!readDate(date)||!Number.isFinite(remaining)||remaining<5||!data.subjects.some(s=>s.id===subjectId)||!sectionIds.length||sectionIds.length>100||new Set(sectionIds).size!==sectionIds.length)return null;
 const covered=new Set(data.learningCoverage?.chapters.filter(c=>c.subjectId===subjectId).flatMap(c=>c.sections.filter(s=>s.status==='covered').map(s=>s.id))??[]);
 if(sectionIds.some(id=>!covered.has(id)))return null;
 const scope=new Set(sectionIds);
 const eligible=studyActivityCandidates(data,undefined,{date,subjectId}).filter(a=>{
  const q=materialQuestionForActivity(data,a);
  return !!q&&q.sectionIds.every(id=>scope.has(id));
 });
 return chooseStudyActivity(eligible,remaining,excluded);
}
