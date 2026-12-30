import type {PlannerData} from '../planner/planner-model.ts';
import type {StudyActivity} from '../learning/study-activities.ts';

/** Saved as exam preparation so that older versions of the site still read the study log. */
export function pastPaperActivity(subjectId:string,name:string,hints:readonly string[],reason='A real exam question on something you have studied'):StudyActivity{
 return {id:'past:'+subjectId,kind:'exam-prep',subjectId,title:'Past paper: '+name,minutes:15,minimum:10,priority:47,essential:false,reason,instructions:'Answer the question part before opening the marking scheme.',pastPaper:{hints:[...hints]}};
}

/** Class topics and covered sections, weakest first: what a past question may be about. */
export function studiedTopics(data:PlannerData,subjectId:string):string[]{
 const sections=(data.learningCoverage?.chapters??[]).filter(c=>c.subjectId===subjectId).flatMap(c=>c.sections.filter(s=>s.status==='covered').flatMap(s=>[...(s.topicTags??[]),s.title]));
 const topics=(data.reviewTopics??[]).filter(t=>t.subjectId===subjectId).map(t=>t.label);
 return [...new Set([...topics,...sections])].slice(0,12);
}
