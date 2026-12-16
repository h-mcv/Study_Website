import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {readDate} from '../planner/planner-model.ts';
import {officialSessions} from './official-exam-import.ts';
import {invalidatePlans} from '../classes/class-topic-commands.ts';

export const jcGrades=[['distinction','Distinction',85,100],['higherMerit','Higher Merit',70,84],['merit','Merit',55,69],['achieved','Achieved',40,54],['partiallyAchieved','Partially Achieved',20,39],['notGraded','Not Graded',0,19]] as const;
export type Grade={markingType:'percent'}|{markingType:'letter';letter:string}|{markingType:'lc';level:'H'|'O';band:number}|{markingType:'jc';jcGrade:string};
export type ResultInput=Grade&{percent:number|null;notes:string};
export type ResultCommand={examId:string;subjectId:string;result:ResultInput|null;topicOutcomes?:readonly {topicId:string;outcome:TopicOutcome}[]};
export type TopicOutcome='right'|'mixed'|'wrong';
export type TopicOutcomeCommand={examId:string;subjectId:string;topicId:string;outcome:TopicOutcome};
function isOutcome(v:unknown):v is TopicOutcome{return v==='right'||v==='mixed'||v==='wrong';}
function topicOutcomes(snapshot:LegacyStudySnapshot,sitting:Readonly<Record<string,unknown>>){
 const selected=rows(sitting.topics),all=rows(snapshot.classTopics),saved=isRecord(sitting.topicResults)?sitting.topicResults:null;
 return [...new Set(selected.filter((id):id is string=>typeof id==='string'&&!!id))].map(id=>{
  const matches=all.filter(t=>isRecord(t)&&t.id===id);
  const topic=matches.length===1&&isRecord(matches[0])&&matches[0].subjectId===sitting.subjectId?matches[0]:null;
  const outcome=saved&&Object.hasOwn(saved,id)?saved[id]:undefined;
  return {id,label:topic&&typeof topic.label==='string'?topic.label:'Unavailable saved topic',outcome:isOutcome(outcome)?outcome:null,editable:!!topic&&selected.filter(t=>t===id).length===1&&(sitting.topicResults===undefined||!!saved)&&(outcome===undefined||isOutcome(outcome))&&sitting.topicsUnknown!==true};
 });
}
type RecordValue=Readonly<Record<string,unknown>>;
const text=(v:unknown)=>typeof v==='string'?v:'';
const rows=(v:unknown):readonly unknown[]=>Array.isArray(v)?v:[];
export function todayInIreland(now=new Date()){const p=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Dublin',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);return ['year','month','day'].map(k=>p.find(x=>x.type===k)?.value??'').join('-');}
export function readAssessments(snapshot:LegacyStudySnapshot,today=todayInIreland()){
 const subjects=new Map<string,string>();for(const s of rows(snapshot.subjects))if(isRecord(s)&&text(s.id))subjects.set(text(s.id),text(s.name));
 const exams=rows(snapshot.exams);
 const assessments=exams.flatMap((e,index)=>{
  if(!isRecord(e))return [];
  const id=text(e.id),sittings=rows(e.sittings),test=e.assessmentType==='test';
  const date=readDate(e.start)??readDate(e.end);
  const completed=test&&isRecord(sittings[0])&&isRecord(sittings[0].result);
  const historical=e.historical===true;
  const group=historical?'Past results':test?(completed?'Completed tests':date&&date<today?'Waiting for results':'Upcoming tests'):'Exams';
  return [{key:String(index),id,historical,schoolYear:typeof e.schoolYear==='number'?e.schoolYear:null,yearGroup:text(e.yearGroup),deletable:!!id&&exams.filter(x=>isRecord(x)&&x.id===id).length===1&&Array.isArray(e.sittings),official:typeof e.officialSource==='string',name:text(e.name)||({christmas:'Christmas exams',summer:'Summer exams',mock:'Mock exams',lc:'Leaving Certificate',jc:'Junior Cycle'} as Record<string,string>)[text(e.kind)]||(test?'Test':'Exam'),start:readDate(e.start),end:readDate(e.end),group,sittings:sittings.flatMap((s,i)=>{
   if(!isRecord(s))return [];
   const subjectId=text(s.subjectId),result=isRecord(s.result)?s.result:null;
   const papers=typeof e.officialYear==='number'?officialSessions(s.officialSessions,e.officialYear)??[]:[];
   return [{key:String(i),subjectId,subject:text(s.subjectName)||subjects.get(subjectId)||'Subject',date:readDate(s.date),time:text(s.time),end:text(s.end),notes:text(s.notes),officialSessions:papers,result,topicsUnknown:s.topicsUnknown===true,topicOutcomes:topicOutcomes(snapshot,s),editable:!!id&&!!subjectId&&exams.filter(x=>isRecord(x)&&x.id===id).length===1&&sittings.filter(x=>isRecord(x)&&x.subjectId===subjectId).length===1&&(s.result===undefined||s.result===null||isRecord(s.result))}];
  })}];
 }).sort((a,b)=>(a.start??'9999').localeCompare(b.start??'9999'));
 const coursework=rows(snapshot.examTasks).flatMap((t,i)=>isRecord(t)?[{key:String(i),title:text(t.title)||'Coursework',subject:subjects.get(text(t.subjectId))??'',date:readDate(t.dueDate),done:t.done===true,milestones:rows(t.milestones).flatMap(m=>isRecord(m)?[{label:text(m.title)||text(m.label)||'Milestone',done:m.done===true}]:[])}]:[]);
 return {assessments,coursework};
}
export function validateResult(input:ResultInput):string|null{
 if(typeof input.notes!=='string'||input.notes.length>5000)return 'Use notes of up to 5,000 characters.';
 const p=input.percent;if(p!==null&&(typeof p!=='number'||!Number.isFinite(p)||p<0||p>100))return 'Percentage must be from 0 to 100.';
 if(input.markingType==='percent')return p===null?'Enter a percentage.':null;
 if(input.markingType==='letter')return ['A','B','C','D','E','F'].includes(input.letter)?null:'Choose a letter grade.';
 if(input.markingType==='lc'){
  if(!['H','O'].includes(input.level)||!Number.isInteger(input.band)||input.band<1||input.band>8)return 'Choose a valid Leaving Certificate grade.';
  const mins=[90,80,70,60,50,40,30,0];
  // The upper threshold of each lower band is exclusive, including decimals.
  if(p!==null&&(p<mins[input.band-1]!||(input.band>1&&p>=mins[input.band-2]!)))return 'Percentage and grade do not match.';
  return null;
 }
 if(input.markingType==='jc'){const grade=jcGrades.find(g=>g[0]===input.jcGrade);if(!grade)return 'Choose a Junior Cycle grade.';if(p!==null&&(p<grade[2]||(grade[3]<100&&p>=grade[3]+1)))return 'Percentage and grade do not match.';return null;}
 return 'Choose a marking type.';
}
/** Shared encoding for school tests, exams and manually recorded paper results.
 * Preserve unknown legacy metadata while replacing only the chosen grade fields.
 * Date, subject identity, concurrency and plan invalidation remain writer guards.
 */
export function prepareRecordedResult(previous:unknown,input:ResultInput,today:string){
 const error=validateResult(input);
 if(error)return {error} as const;
 if(!readDate(today))return {error:'Choose a valid recording date.'} as const;
 const old=isRecord(previous)?previous:{};
 const {letter,level,band,jcGrade,...remaining}=old;void letter;void level;void band;void jcGrade;
 return {result:{...remaining,...input,notes:input.notes.trim(),percentUnknown:input.percent===null,recordedDate:today}} as const;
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
  const prepared=prepareRecordedResult(sitting.result,command.result,today);if('error' in prepared)return {error:prepared.error};
  next={...sitting,result:prepared.result};
 }
 const plans=invalidatePlans(snapshot.studyPlans,today);if('error' in plans)return {error:plans.error??'Study plans need review.'};
 const updated={...exam,sittings:exam.sittings.map(s=>s===sitting?next:s)};
 let nextSnapshot:LegacyStudySnapshot={...snapshot,exams:snapshot.exams.map(e=>e===exam?updated:e),...(plans.value!==undefined?{studyPlans:plans.value}:{})};
 const outcomes=command.topicOutcomes;
 if(outcomes!==undefined){
  if(!command.result||!Array.isArray(outcomes)||outcomes.length>200||outcomes.some(item=>!isRecord(item)||typeof item.topicId!=='string'||!isOutcome(item.outcome))||new Set(outcomes.map(item=>item.topicId)).size!==outcomes.length)return {error:'Choose unique, valid outcomes for the recorded topics.'};
  for(const item of outcomes){
   const applied=applyTopicOutcomeCommand(nextSnapshot,{examId:command.examId,subjectId:command.subjectId,topicId:item.topicId,outcome:item.outcome},today);
   if('error' in applied)return applied;
   nextSnapshot=applied.snapshot;
  }
 }
 return {snapshot:nextSnapshot};
}
export function gradeLabel(r:RecordValue|null){if(!r)return 'Awaiting result';const grade=r.markingType==='lc'?text(r.level)+String(r.band??''):r.markingType==='jc'?jcGrades.find(g=>g[0]===r.jcGrade)?.[1]:text(r.letter);return [grade,typeof r.percent==='number'&&Number.isFinite(r.percent)?r.percent+'%':''].filter(Boolean).join(' · ')||'Result recorded';}

/** Original result feedback rules: incorrect overrides confidence, mixed cannot
 * erase an existing bad rating, and correct upgrades only unrated/ok topics.
 * Update the two existing records atomically without inventing a grade. */
export function applyTopicOutcomeCommand(snapshot:LegacyStudySnapshot,command:TopicOutcomeCommand,today=todayInIreland()):{snapshot:LegacyStudySnapshot}|{error:string}{
 if(!readDate(today)||!isOutcome(command.outcome)||!command.examId||!command.subjectId||!command.topicId||!Array.isArray(snapshot.exams)||!Array.isArray(snapshot.classTopics))return {error:'Choose an available assessment topic and valid outcome.'};
 const exams=snapshot.exams,topics=snapshot.classTopics;
 const matching=exams.filter(e=>isRecord(e)&&e.id===command.examId),exam=matching.length===1&&isRecord(matching[0])?matching[0]:null;
 if(!exam||!Array.isArray(exam.sittings))return {error:'Assessment identity is ambiguous or missing.'};
 const matches=exam.sittings.filter(s=>isRecord(s)&&s.subjectId===command.subjectId),sitting=matches.length===1&&isRecord(matches[0])?matches[0]:null;
 if(!sitting||!isRecord(sitting.result)||!topicOutcomes(snapshot,sitting).some(t=>t.id===command.topicId&&t.editable))return {error:'Record an assessment result and select a valid covered topic.'};
 const candidates=topics.filter(t=>isRecord(t)&&t.id===command.topicId),topic=candidates.length===1&&isRecord(candidates[0])?candidates[0]:null;
 if(!topic||topic.subjectId!==command.subjectId)return {error:'The topic is unavailable.'};
 if(topic.rating!==undefined&&topic.rating!==null&&topic.rating!==''&&!['good','ok','bad'].includes(String(topic.rating)))return {error:'Saved topic confidence needs recovery.'};
 const prior=isRecord(sitting.topicResults)?sitting.topicResults:{};
 const updated={...sitting,topicResults:{...prior,[command.topicId]:command.outcome}};
 const rating=command.outcome==='wrong'?'bad':command.outcome==='mixed'?(topic.rating==='bad'?'bad':'ok'):(!topic.rating||topic.rating==='ok'?'good':topic.rating);
 const plans=invalidatePlans(snapshot.studyPlans,today);if('error' in plans)return {error:plans.error??'Study plans need review.'};
 return {snapshot:{...snapshot,exams:exams.map(e=>e===exam?{...exam,sittings:(exam.sittings as unknown[]).map(s=>s===sitting?updated:s)}:e),classTopics:topics.map(t=>t===topic?{...topic,rating}:t),...(plans.value!==undefined?{studyPlans:plans.value}:{})}};
}

export function deleteAssessment(snapshot:LegacyStudySnapshot,id:string,today=todayInIreland()):{snapshot:LegacyStudySnapshot}|{error:string}{
 if(!id||!readDate(today)||!Array.isArray(snapshot.exams)||snapshot.events!==undefined&&!Array.isArray(snapshot.events))return {error:'Saved assessments or timetable need recovery.'};
 const exams=snapshot.exams,matching=exams.filter(e=>isRecord(e)&&e.id===id),exam=matching.length===1&&isRecord(matching[0])?matching[0]:null;
 if(!exam||!Array.isArray(exam.sittings)||exam.sittings.some(s=>!isRecord(s)))return {error:'Assessment identity is missing or ambiguous.'};
 const events=rows(snapshot.events),linked=events.filter(e=>isRecord(e)&&e.examPeriodId===id);
 // Only remove the supervised blocks made by the original exam wizard.
 // An unfamiliar linked event needs review rather than silently deleting it.
 if(linked.some(e=>!isRecord(e)||!text(e.id)||events.filter(x=>isRecord(x)&&x.id===e.id).length!==1||e.type!=='study'||(e.studyKind!=='supervised'&&!(e.studyKind==null&&e.skippable===false))))return {error:'Review the linked timetable events before removing this assessment.'};
 const plans=invalidatePlans(snapshot.studyPlans,today);if('error' in plans)return {error:plans.error??'Study plans need review.'};
 return {snapshot:{...snapshot,exams:exams.filter(e=>e!==exam),...(linked.length?{events:events.filter(e=>!linked.includes(e))}:{}),...(plans.value!==undefined?{studyPlans:plans.value}:{})}};
}
