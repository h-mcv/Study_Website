import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {readDate} from '../planner/planner-model.ts';
import {invalidatePlans} from '../classes/class-topic-commands.ts';

export const jcGrades=[['distinction','Distinction',85,100],['higherMerit','Higher Merit',70,84],['merit','Merit',55,69],['achieved','Achieved',40,54],['partiallyAchieved','Partially Achieved',20,39],['notGraded','Not Graded',0,19]] as const;
export type Grade={markingType:'letter';letter:string}|{markingType:'lc';level:'H'|'O';band:number}|{markingType:'jc';jcGrade:string};
export type ResultInput=Grade&{percent:number|null;notes:string};
export type ResultCommand={examId:string;subjectId:string;result:ResultInput|null};
type RecordValue=Readonly<Record<string,unknown>>;
const text=(v:unknown)=>typeof v==='string'?v:'';
const rows=(v:unknown):readonly unknown[]=>Array.isArray(v)?v:[];
export function todayInIreland(){const p=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Dublin',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());return ['year','month','day'].map(k=>p.find(x=>x.type===k)?.value??'').join('-');}
export function readAssessments(snapshot:LegacyStudySnapshot,today=todayInIreland()){
 const subjects=new Map<string,string>();for(const s of rows(snapshot.subjects))if(isRecord(s)&&text(s.id))subjects.set(text(s.id),text(s.name));
 const exams=rows(snapshot.exams);
 const assessments=exams.flatMap((e,index)=>{
  if(!isRecord(e))return [];
  const id=text(e.id),sittings=rows(e.sittings),test=e.assessmentType==='test';
  const date=readDate(e.start)??readDate(e.end);
  const completed=test&&isRecord(sittings[0])&&isRecord(sittings[0].result);
  const group=test?(completed?'Completed tests':date&&date<today?'Waiting for results':'Upcoming tests'):'Exams';
  return [{key:String(index),id,name:text(e.name)||({christmas:'Christmas exams',summer:'Summer exams',mock:'Mock exams',lc:'Leaving Certificate',jc:'Junior Cycle'} as Record<string,string>)[text(e.kind)]||(test?'Test':'Exam'),start:readDate(e.start),end:readDate(e.end),group,sittings:sittings.flatMap((s,i)=>{
   if(!isRecord(s))return [];
   const subjectId=text(s.subjectId),result=isRecord(s.result)?s.result:null;
   return [{key:String(i),subjectId,subject:text(s.subjectName)||subjects.get(subjectId)||'Subject',date:readDate(s.date),time:text(s.time),end:text(s.end),notes:text(s.notes),result,editable:!!id&&!!subjectId&&exams.filter(x=>isRecord(x)&&x.id===id).length===1&&sittings.filter(x=>isRecord(x)&&x.subjectId===subjectId).length===1&&(s.result===undefined||s.result===null||isRecord(s.result))}];
  })}];
 }).sort((a,b)=>(a.start??'9999').localeCompare(b.start??'9999'));
 const coursework=rows(snapshot.examTasks).flatMap((t,i)=>isRecord(t)?[{key:String(i),title:text(t.title)||'Coursework',subject:subjects.get(text(t.subjectId))??'',date:readDate(t.dueDate),done:t.done===true,milestones:rows(t.milestones).flatMap(m=>isRecord(m)?[{label:text(m.title)||text(m.label)||'Milestone',done:m.done===true}]:[])}]:[]);
 return {assessments,coursework};
}
export function validateResult(input:ResultInput):string|null{
 if(typeof input.notes!=='string'||input.notes.length>5000)return 'Use notes of up to 5,000 characters.';
 const p=input.percent;if(p!==null&&(typeof p!=='number'||!Number.isFinite(p)||p<0||p>100))return 'Percentage must be from 0 to 100.';
 if(input.markingType==='letter')return ['A','B','C','D','E','F'].includes(input.letter)?null:'Choose a letter grade.';
 if(input.markingType==='lc'){
  if(!['H','O'].includes(input.level)||!Number.isInteger(input.band)||input.band<1||input.band>8)return 'Choose a valid Leaving Certificate grade.';
  const mins=[90,80,70,60,50,40,30,0],maxs=[100,89,79,69,59,49,39,29];
  if(p!==null&&(p<mins[input.band-1]!||p>maxs[input.band-1]!))return 'Percentage and grade do not match.';
  return null;
 }
 if(input.markingType==='jc'){const grade=jcGrades.find(g=>g[0]===input.jcGrade);if(!grade)return 'Choose a Junior Cycle grade.';if(p!==null&&(p<grade[2]||p>grade[3]))return 'Percentage and grade do not match.';return null;}
 return 'Choose a marking type.';
}
export function applyResultCommand(snapshot:LegacyStudySnapshot,command:ResultCommand,today=todayInIreland()):{snapshot:LegacyStudySnapshot}|{error:string}{
 if(!readDate(today)||!Array.isArray(snapshot.exams)||!command.examId||!command.subjectId)return {error:'Assessment is unavailable.'};
 const matching=snapshot.exams.filter(e=>isRecord(e)&&e.id===command.examId);
 const exam=matching.length===1&&isRecord(matching[0])?matching[0]:null;
 if(!exam||!Array.isArray(exam.sittings))return {error:'Assessment identity is ambiguous or missing.'};
 const matches=exam.sittings.filter(s=>isRecord(s)&&s.subjectId===command.subjectId);
 const sitting=matches.length===1&&isRecord(matches[0])?matches[0]:null;
 if(!sitting||(sitting.result!==undefined&&sitting.result!==null&&!isRecord(sitting.result)))return {error:'Result needs recovery before editing.'};
 let next:RecordValue;
 if(command.result===null){const {result:discarded,...remaining}=sitting;void discarded;next=remaining;}
 else{
  const error=validateResult(command.result);if(error)return {error};
  const old=isRecord(sitting.result)?sitting.result:{};
  const {letter,level,band,jcGrade,...remaining}=old;void letter;void level;void band;void jcGrade;
  next={...sitting,result:{...remaining,...command.result,notes:command.result.notes.trim(),percentUnknown:command.result.percent===null,recordedDate:today}};
 }
 const plans=invalidatePlans(snapshot.studyPlans,today);if('error' in plans)return {error:plans.error??'Study plans need review.'};
 const updated={...exam,sittings:exam.sittings.map(s=>s===sitting?next:s)};
 return {snapshot:{...snapshot,exams:snapshot.exams.map(e=>e===exam?updated:e),...(plans.value!==undefined?{studyPlans:plans.value}:{})}};
}
export function gradeLabel(r:RecordValue|null){if(!r)return 'Awaiting result';const grade=r.markingType==='lc'?text(r.level)+String(r.band??''):r.markingType==='jc'?jcGrades.find(g=>g[0]===r.jcGrade)?.[1]:text(r.letter);return [grade,typeof r.percent==='number'&&Number.isFinite(r.percent)?r.percent+'%':''].filter(Boolean).join(' · ')||'Result recorded';}
