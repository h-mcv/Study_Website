import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {readDate} from '../planner/planner-model.ts';
import {invalidatePlans} from '../classes/class-topic-commands.ts';
import {todayInIreland,validateResult,type ResultInput} from '../assessments/assessment-model.ts';

export type PaperResultCommand={subjectId:string;year:number;result:ResultInput|null};
export type PaperResultSave=(command:PaperResultCommand)=>Promise<boolean>;
const validYear=(year:unknown):year is number=>typeof year==='number'&&Number.isInteger(year)&&year>=1900&&year<=2100;
export function readPaperResults(snapshot:LegacyStudySnapshot,subjectId:string){
 const records=Array.isArray(snapshot.pastPapers)?snapshot.pastPapers:[];
 return records.flatMap(row=>isRecord(row)&&row.subjectId===subjectId&&validYear(row.year)&&isRecord(row.result)?[{year:row.year,result:row.result,editable:records.filter(r=>isRecord(r)&&r.subjectId===subjectId&&r.year===row.year).length===1}]:[]).sort((a,b)=>b.year-a.year);
}
export function applyPaperResult(snapshot:LegacyStudySnapshot,command:PaperResultCommand,today=todayInIreland()):{snapshot:LegacyStudySnapshot}|{error:string}{
 if(!readDate(today)||!validYear(command.year)||!command.subjectId||!Array.isArray(snapshot.subjects))return {error:'Choose a valid subject and paper year.'};
 const subjects=snapshot.subjects.filter(s=>isRecord(s)&&s.id===command.subjectId);
 if(subjects.length!==1||!isRecord(subjects[0])||subjects[0].active===false)return {error:'This subject is unavailable.'};
 if(snapshot.pastPapers!==undefined&&!Array.isArray(snapshot.pastPapers))return {error:'Past paper records need recovery.'};
 const records=Array.isArray(snapshot.pastPapers)?snapshot.pastPapers:[];
 const matches=records.filter(r=>isRecord(r)&&r.subjectId===command.subjectId&&r.year===command.year);
 if(matches.length>1)return {error:'More than one result exists for this subject and year. Review the saved data.'};
 const prior=matches[0];
 if(prior!==undefined&&(!isRecord(prior)||!isRecord(prior.result)))return {error:'This result needs recovery.'};
 let next:unknown[];
 if(command.result===null){if(!prior)return {error:'No saved result to clear.'};next=records.filter(r=>r!==prior);}
 else{
  const problem=validateResult(command.result);if(problem)return {error:problem};
  const old=isRecord(prior)&&isRecord(prior.result)?prior.result:{};
  const {letter,level,band,jcGrade,...remaining}=old;void letter;void level;void band;void jcGrade;
  const result={...remaining,...command.result,notes:command.result.notes.trim(),percentUnknown:command.result.percent===null,recordedDate:today};
  next=isRecord(prior)?records.map(r=>r===prior?{...prior,result}:r):[...records,{id:crypto.randomUUID(),subjectId:command.subjectId,year:command.year,result}];
 }
 const plans=invalidatePlans(snapshot.studyPlans,today);if('error' in plans)return {error:plans.error??'Study plans need review.'};
 return {snapshot:{...snapshot,pastPapers:next,...(plans.value!==undefined?{studyPlans:plans.value}:{})}};
}
