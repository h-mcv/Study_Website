import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {addDays,eventKinds,readDate,readTime,timeLabel} from '../planner/planner-model.ts';
import {invalidatePlans} from '../classes/class-topic-commands.ts';
import {todayInIreland} from './assessment-model.ts';
import {testTopics} from './test-model.ts';
import {createAssessmentTopics} from './assessment-topics.ts';
import {applyOfficialExamImport,type OfficialCycle} from './official-exam-import.ts';

export const examKinds=[{id:'christmas',label:'Christmas exams'},{id:'summer',label:'Summer exams'},{id:'mock',label:'Mock exams'},{id:'jc',label:'Junior Cycle'},{id:'lc',label:'Leaving Certificate'},{id:'other',label:'Other'}] as const;
export type ExamKind=typeof examKinds[number]['id'];
export type ExamSittingDraft={priorSubjectId?:string;hasResults?:boolean;newTopicLabels?:string[];subjectId:string;customName:string;date:string;start:string;end:string;notes:string;topicIds:string[];topicsUnknown:boolean};
export type SupervisedDraft={existingEventId?:string;date:string;start:string;end:string};
export type ExamSetupCommand={officialImport?:{cycle:OfficialCycle;year:number};existingId?:string;kind:ExamKind;name:string;start:string;end:string;sittings:ExamSittingDraft[];supervised:SupervisedDraft[]};
/** The legacy setup assigned one study time to multiple selected dates. */
/** The first sitting that clashes, so the wizard can say so while it can still be changed. */
export function clashingSitting(sitting:ExamSittingDraft,others:readonly ExamSittingDraft[]){
 const from=readTime(sitting.start),to=readTime(sitting.end);
 if(from===null||to===null)return undefined;
 return others.find(other=>{
  const start=readTime(other.start),end=readTime(other.end);
  return other.date===sitting.date&&start!==null&&end!==null&&start<to&&from<end;
 });
}

export function supervisedDateChoices(start:string,end:string):string[]{
 if(!readDate(start)||!readDate(end)||start>end)return [];
 const result:string[]=[];
 for(let date=start;date<=end;date=addDays(date,1)){
  if(result.length>=400)return []; // Long periods can still use the single-date editor.
  result.push(date);
  if(date===end)break;
 }
 return result;
}
export function appendSupervisedDates(period:{start:string;end:string},sittings:readonly ExamSittingDraft[],existing:readonly SupervisedDraft[],dates:readonly string[],start:string,end:string):{supervised:SupervisedDraft[]}|{error:string}{
 const available=supervisedDateChoices(period.start,period.end),s=readTime(start),e=readTime(end);
 if(!dates.length||new Set(dates).size!==dates.length||existing.length+dates.length>120||dates.some(d=>!available.includes(d))||s===null||e===null||s>=e)return {error:'Choose dates within the period, a valid time and no more than 120 supervised blocks.'};
 for(const date of dates)for(const slot of [...sittings,...existing]){
  if(slot.date!==date)continue;
  const from=readTime(slot.start),to=readTime(slot.end);
  if(from===null||to===null||to<=from||s<to&&from<e)return {error:'The proposed study time overlaps or has an unverified time on '+date+'.'};
 }
 return {supervised:[...existing,...[...dates].sort().map(date=>({date,start,end}))]};
}
type Row=Readonly<Record<string,unknown>>;
const rows=(v:unknown):unknown[]=>Array.isArray(v)?v:[];
function unique(list:unknown[],id:string,key='id'):Row|null{const matches=list.filter(r=>isRecord(r)&&r[key]===id);return id&&matches.length===1&&isRecord(matches[0])?matches[0]:null;}
const str=(v:unknown)=>typeof v==='string'?v:'';
const label=(v:unknown,max=160):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
export function examSubjects(snapshot:LegacyStudySnapshot){
 const all=rows(snapshot.subjects);
 return all.flatMap(s=>isRecord(s)&&label(s.id)&&label(s.name)&&s.active!==false&&s.examSubject!==false&&all.filter(r=>isRecord(r)&&r.id===s.id).length===1?[{id:str(s.id),label:str(s.name)}]:[]).sort((a,b)=>a.label.localeCompare(b.label));
}
export function examName(kind:unknown,name:unknown){return kind==='other'?str(name)||'Exam':examKinds.find(k=>k.id===kind)?.label||str(name)||'Exam period';}
export function readEditableExamSchedules(snapshot:LegacyStudySnapshot): (ExamSetupCommand&{existingId:string;label:string})[]{
 const exams=rows(snapshot.exams),events=rows(snapshot.events),subjects=examSubjects(snapshot);
 return exams.flatMap(exam=>{
  if(!isRecord(exam)||exam.historical===true||exam.officialSource||!str(exam.id)||unique(exams,str(exam.id))!==exam||exam.assessmentType==='test'||exam.kind==='test'||!readDate(exam.start)||!readDate(exam.end)||str(exam.end)<str(exam.start)||!Array.isArray(exam.sittings)||!exam.sittings.length)return [];
  const kind=examKinds.find(k=>k.id===exam.kind)?.id??'other',name=kind==='other'?str(exam.name):'';
  if(kind==='other'&&!label(name))return [];
  const sittings:ExamSittingDraft[]=[];
  for(const s of exam.sittings){
   if(!isRecord(s)||!str(s.subjectId)||unique(exam.sittings,str(s.subjectId),'subjectId')!==s||!readDate(s.date)||str(s.date)<str(exam.start)||str(s.date)>str(exam.end))return [];
   const start=readTime(s.time),end=readTime(s.end)??(start===null?null:Math.min(start+120,1440));
   if(start===null||end===null||end<=start||end>=1440||s.topics!==undefined&&(!Array.isArray(s.topics)||s.topics.some(t=>typeof t!=='string'))||s.topicResults!==undefined&&!isRecord(s.topicResults)||s.result!==undefined&&s.result!==null&&!isRecord(s.result))return [];
   const subject=subjects.find(x=>x.id===s.subjectId),customName=subject?'':str(s.subjectName);
   if(!subject&&(!str(s.subjectId).startsWith('custom-')||!label(customName)))return [];
   const topicIds=rows(s.topics).filter((t):t is string=>typeof t==='string');
   if(new Set(topicIds).size!==topicIds.length||topicIds.some(id=>!subject||!testTopics(snapshot,subject.id).some(t=>t.id===id)))return [];
   if(isRecord(s.topicResults)&&Object.keys(s.topicResults).some(id=>!topicIds.includes(id)))return [];
   sittings.push({priorSubjectId:str(s.subjectId),hasResults:!!s.result||isRecord(s.topicResults)&&Object.keys(s.topicResults).length>0,subjectId:subject?.id??'',customName,date:str(s.date),start:timeLabel(start),end:timeLabel(end),notes:str(s.notes),topicIds,topicsUnknown:s.topicsUnknown===true});
  }
  const supervised:SupervisedDraft[]=[];
  for(const e of events.filter(e=>isRecord(e)&&e.examPeriodId===exam.id)){
   if(!isRecord(e)||!str(e.id)||unique(events,str(e.id))!==e||!readDate(e.date)||!Array.isArray(e.slots)||!e.slots.length
    ||typeof e.type!=='string'||!Object.hasOwn(eventKinds,e.type)||e.type==='holiday'||e.type==='examSitting')return [];
   if(e.slots.some(slot=>!isRecord(slot)||!str(slot.id)||(readTime(slot.start)??1440)>=(readTime(slot.end)??0)))return [];
   if(e.type!=='study'||e.studyKind!=='supervised'||e.slots.length!==1)continue;
   const s=e.slots[0];
   if(!isRecord(s))return [];
   const start=readTime(s.start),end=readTime(s.end);
   if(!str(s.id)||start===null||end===null||end<=start||end>=1440)return [];
   supervised.push({existingEventId:str(e.id),date:str(e.date),start:timeLabel(start),end:timeLabel(end)});
  }
  return [{existingId:str(exam.id),label:examName(kind,name),kind,name,start:str(exam.start),end:str(exam.end),sittings,supervised}];
 });
}
export function applyExamSetup(snapshot:LegacyStudySnapshot,command:ExamSetupCommand,today=todayInIreland()):{snapshot:LegacyStudySnapshot}|{error:string}{
 if(command.officialImport)return applyOfficialExamImport(snapshot,command.officialImport.cycle,command.officialImport.year,today);
 if(!readDate(today)||!readDate(command.start)||!readDate(command.end)||command.end<command.start||!examKinds.some(k=>k.id===command.kind)||command.kind==='other'&&!label(command.name)||!Array.isArray(command.sittings)||!command.sittings.length||command.sittings.length>60||!Array.isArray(command.supervised)||command.supervised.length>120)return {error:'Choose an exam kind, valid period and at least one sitting.'};
 if(snapshot.exams!==undefined&&!Array.isArray(snapshot.exams)||snapshot.events!==undefined&&!Array.isArray(snapshot.events))return {error:'Saved examinations or timetable need recovery.'};
 const exams=rows(snapshot.exams),events=rows(snapshot.events),subjects=examSubjects(snapshot);
 const prior=command.existingId?unique(exams,command.existingId):null;
 const editable=command.existingId?readEditableExamSchedules(snapshot).find(e=>e.existingId===command.existingId):null;
 if(command.existingId&&(!prior||!editable))return {error:'This exam schedule needs review before editing.'};
 const priorSittings=rows(prior?.sittings);
 const priorEvents=prior?events.filter(e=>isRecord(e)&&e.examPeriodId===prior.id&&editable?.supervised.some(row=>row.existingEventId===e.id)):[];
 if(prior&&events.some(e=>isRecord(e)&&e.examPeriodId===prior.id&&!priorEvents.includes(e)&&(typeof e.date!=='string'||e.date<command.start||e.date>command.end)))
  return {error:'Keep exam-linked events within the new date range or edit them in the timetable first.'};
 const retainedSubjects=new Set<string>(),retainedEvents=new Set<string>();
 const slots:{date:string;start:number;end:number}[]=[];
 const inRange=(date:string)=>!!readDate(date)&&date>=command.start&&date<=command.end;
 function timeSlot(date:string,start:string,end:string){
  const s=readTime(start),e=readTime(end);
  if(!inRange(date)||s===null||e===null||s>=e)return false;
  if(slots.some(x=>x.date===date&&x.start<e&&s<x.end))return false;
  slots.push({date,start:s,end:e});return true;
 }
 let working=snapshot,topicsAdded=false;
 const used=new Set<string>(),sittings=[];
 for(const s of command.sittings){
  if(!s||!timeSlot(s.date,s.start,s.end)||typeof s.notes!=='string'||s.notes.length>3000||typeof s.topicsUnknown!=='boolean'||!Array.isArray(s.topicIds)||s.topicIds.length>200||new Set(s.topicIds).size!==s.topicIds.length)return {error:'Each sitting needs valid, non-overlapping times within the period.'};
  const subject=subjects.find(x=>x.id===s.subjectId);
  if(!subject&&(s.subjectId!==''||!label(s.customName)))return {error:'Choose a saved subject or enter a custom subject name.'};
  const key=subject?'saved:'+subject.id:'custom:'+s.customName.trim().toLowerCase();
  if(used.has(key))return {error:'Use one sitting per subject in this setup. Additional papers need separate review.'};used.add(key);
  const topics=s.topicsUnknown?[]:s.topicIds;
  if(topics.some(id=>!subject||!testTopics(snapshot,subject.id).some(t=>t.id===id)))return {error:'A covered topic does not belong to its subject.'};
  const previous=s.priorSubjectId?unique(priorSittings,s.priorSubjectId,'subjectId'):null;
  if(s.priorSubjectId&&(!previous||retainedSubjects.has(s.priorSubjectId)||subject&&previous.subjectId!==subject.id||!subject&&(!str(previous.subjectId).startsWith('custom-')||str(previous.subjectName)!==s.customName.trim())))return {error:'Keep the original subject identity for an existing sitting.'};
  if(previous){
   retainedSubjects.add(str(previous.subjectId));
   if(previous.result!=null||isRecord(previous.topicResults)&&Object.keys(previous.topicResults).length){const oldTopics=rows(previous.topics);if((previous.topicsUnknown===true)!==s.topicsUnknown||oldTopics.length!==topics.length||oldTopics.some(t=>!topics.includes(String(t))))return {error:'Keep the recorded topics for a sitting with results.'};}
  }
  const labels=s.newTopicLabels??[];
  if(!Array.isArray(labels)||labels.length&&(!subject||s.topicsUnknown||previous&&(previous.result!=null||isRecord(previous.topicResults)&&Object.keys(previous.topicResults).length)))return {error:'New topics require a saved subject, known coverage and no recorded results.'};
  const created=labels.length&&subject?createAssessmentTopics(working,subject.id,labels,today):null;
  if(created&&'error' in created)return {error:created.error??'New topics need review.'};
  if(created){working={...working,classTopics:created.topics};topicsAdded=true;}
  sittings.push({...previous,id:previous?.id??crypto.randomUUID(),subjectId:previous?.subjectId??subject?.id??'custom-'+crypto.randomUUID(),...(subject?{}:{subjectName:s.customName.trim()}),date:s.date,time:s.start,end:s.end,notes:s.notes.trim(),topics:[...topics,...(created?.ids??[])],topicsUnknown:s.topicsUnknown});
 }
 if(priorSittings.length!==retainedSubjects.size)return {error:'Retain existing sittings in this editor; remove an exam through the confirmed deletion action.'};
 for(const s of command.supervised){
  if(!s||!timeSlot(s.date,s.start,s.end))return {error:'Supervised study must not overlap any sitting or other supervised block.'};
  if(s.existingEventId){
   const old=unique(priorEvents,s.existingEventId),saved=editable?.supervised.find(x=>x.existingEventId===s.existingEventId);
   if(!old||!saved||retainedEvents.has(s.existingEventId)||saved.date!==s.date||readTime(saved.start)!==readTime(s.start)||readTime(saved.end)!==readTime(s.end))return {error:'Retain existing supervised blocks unchanged to preserve linked study history.'};
   retainedEvents.add(s.existingEventId);
  }
 }
 if(priorEvents.length!==retainedEvents.size)return {error:'Retain existing supervised study blocks in this editor.'};
 // Check other saved examinations and explicit exam-linked study, not the
 // ordinary weekly class timetable that may be replaced during exam periods.
 for(const e of exams){
  if(e===prior||isRecord(e)&&e.historical===true)continue;
  if(!isRecord(e)||!Array.isArray(e.sittings))return {error:'An existing exam needs review before adding another.'};
  for(const s of e.sittings){
   if(!isRecord(s))return {error:'An existing exam sitting needs review.'};
   if(typeof s.date!=='string'||!slots.some(x=>x.date===s.date))continue;
   const start=readTime(s.time),end=readTime(s.end)??(start===null?null:Math.min(start+120,1440));
   if(start===null||end===null||end<=start||slots.some(x=>x.date===s.date&&x.start<end&&start<x.end))return {error:'The proposed schedule overlaps an existing assessment or has an unverified time.'};
  }
 }
 for(const e of events){
  if(!isRecord(e)||priorEvents.includes(e)||!e.examPeriodId||!slots.some(x=>x.date===e.date))continue;
  if(!Array.isArray(e.slots))return {error:'An existing exam-linked timetable block needs review.'};
  for(const s of e.slots){
   if(!isRecord(s))return {error:'An existing timetable block needs review.'};
   const start=readTime(s.start),end=readTime(s.end);
   if(start===null||end===null||end<=start||slots.some(x=>x.date===e.date&&x.start<end&&start<x.end))return {error:'The proposed schedule overlaps existing exam-linked study.'};
  }
 }
 const id=prior?str(prior.id):crypto.randomUUID(),name=command.kind==='other'?command.name.trim():'';
 const exam={...prior,id,assessmentType:'exam',kind:command.kind,name,start:command.start,end:command.end,sittings};
 const supervised=command.supervised.filter(s=>!s.existingEventId).map(s=>({id:crypto.randomUUID(),type:'study',studyKind:'supervised',skippable:false,name:'Supervised study',subjectId:'',color:'#1F8A7A',inSchool:true,details:'Supervised study for '+examName(command.kind,name)+'.',date:s.date,skipDates:[],examPeriodId:id,slots:[{id:crypto.randomUUID(),days:[],start:s.start,end:s.end}]}));
 const plans=invalidatePlans(snapshot.studyPlans,today);if('error' in plans)return {error:plans.error??'Study plans need review.'};
 return {snapshot:{...snapshot,exams:prior?exams.map(e=>e===prior?exam:e):[...exams,exam],...(topicsAdded?{classTopics:working.classTopics}:{}),...(supervised.length?{events:[...events,...supervised]}:{}),...(plans.value!==undefined?{studyPlans:plans.value}:{})}};
}
