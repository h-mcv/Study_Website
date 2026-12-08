import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {readDate,readTime} from '../planner/planner-model.ts';
import {invalidatePlans} from '../classes/class-topic-commands.ts';
import {todayInIreland} from './assessment-model.ts';
import {testTopics} from './test-model.ts';

export const examKinds=[{id:'christmas',label:'Christmas exams'},{id:'summer',label:'Summer exams'},{id:'mock',label:'Mock exams'},{id:'jc',label:'Junior Cycle'},{id:'lc',label:'Leaving Certificate'},{id:'other',label:'Other'}] as const;
export type ExamKind=typeof examKinds[number]['id'];
export type ExamSittingDraft={subjectId:string;customName:string;date:string;start:string;end:string;notes:string;topicIds:string[];topicsUnknown:boolean};
export type SupervisedDraft={date:string;start:string;end:string};
export type ExamSetupCommand={kind:ExamKind;name:string;start:string;end:string;sittings:ExamSittingDraft[];supervised:SupervisedDraft[]};
const rows=(v:unknown):unknown[]=>Array.isArray(v)?v:[];
const str=(v:unknown)=>typeof v==='string'?v:'';
const label=(v:unknown,max=160):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
export function examSubjects(snapshot:LegacyStudySnapshot){
 const all=rows(snapshot.subjects);
 return all.flatMap(s=>isRecord(s)&&label(s.id)&&label(s.name)&&s.active!==false&&s.examSubject!==false&&all.filter(r=>isRecord(r)&&r.id===s.id).length===1?[{id:str(s.id),label:str(s.name)}]:[]).sort((a,b)=>a.label.localeCompare(b.label));
}
export function examName(kind:unknown,name:unknown){return kind==='other'?str(name)||'Exam':examKinds.find(k=>k.id===kind)?.label||str(name)||'Exam period';}
export function applyExamSetup(snapshot:LegacyStudySnapshot,command:ExamSetupCommand,today=todayInIreland()):{snapshot:LegacyStudySnapshot}|{error:string}{
 if(!readDate(today)||!readDate(command.start)||!readDate(command.end)||command.end<command.start||!examKinds.some(k=>k.id===command.kind)||command.kind==='other'&&!label(command.name)||!Array.isArray(command.sittings)||!command.sittings.length||command.sittings.length>60||!Array.isArray(command.supervised)||command.supervised.length>120)return {error:'Choose an exam kind, valid period and at least one sitting.'};
 if(snapshot.exams!==undefined&&!Array.isArray(snapshot.exams)||snapshot.events!==undefined&&!Array.isArray(snapshot.events))return {error:'Saved examinations or timetable need recovery.'};
 const exams=rows(snapshot.exams),events=rows(snapshot.events),subjects=examSubjects(snapshot);
 const slots:{date:string;start:number;end:number}[]=[];
 const inRange=(date:string)=>!!readDate(date)&&date>=command.start&&date<=command.end;
 function timeSlot(date:string,start:string,end:string){
  const s=readTime(start),e=readTime(end);
  if(!inRange(date)||s===null||e===null||s>=e)return false;
  if(slots.some(x=>x.date===date&&x.start<e&&s<x.end))return false;
  slots.push({date,start:s,end:e});return true;
 }
 const used=new Set<string>(),sittings=[];
 for(const s of command.sittings){
  if(!s||!timeSlot(s.date,s.start,s.end)||typeof s.notes!=='string'||s.notes.length>3000||typeof s.topicsUnknown!=='boolean'||!Array.isArray(s.topicIds)||s.topicIds.length>200||new Set(s.topicIds).size!==s.topicIds.length)return {error:'Each sitting needs valid, non-overlapping times within the period.'};
  const subject=subjects.find(x=>x.id===s.subjectId);
  if(!subject&&(s.subjectId!==''||!label(s.customName)))return {error:'Choose a saved subject or enter a custom subject name.'};
  const key=subject?'saved:'+subject.id:'custom:'+s.customName.trim().toLowerCase();
  if(used.has(key))return {error:'Use one sitting per subject in this setup. Additional papers need separate review.'};used.add(key);
  const topics=s.topicsUnknown?[]:s.topicIds;
  if(topics.some(id=>!subject||!testTopics(snapshot,subject.id).some(t=>t.id===id)))return {error:'A covered topic does not belong to its subject.'};
  sittings.push({id:crypto.randomUUID(),subjectId:subject?.id??'custom-'+crypto.randomUUID(),...(subject?{}:{subjectName:s.customName.trim()}),date:s.date,time:s.start,end:s.end,notes:s.notes.trim(),topics,topicsUnknown:s.topicsUnknown});
 }
 for(const s of command.supervised)if(!s||!timeSlot(s.date,s.start,s.end))return {error:'Supervised study must not overlap any sitting or other supervised block.'};
 // Check other saved examinations and explicit exam-linked study, not the
 // ordinary weekly class timetable that may be replaced during exam periods.
 for(const e of exams){
  if(!isRecord(e)||!Array.isArray(e.sittings))return {error:'An existing exam needs review before adding another.'};
  for(const s of e.sittings){
   if(!isRecord(s))return {error:'An existing exam sitting needs review.'};
   if(typeof s.date!=='string'||!slots.some(x=>x.date===s.date))continue;
   const start=readTime(s.time),end=readTime(s.end)??(start===null?null:Math.min(start+120,1440));
   if(start===null||end===null||end<=start||slots.some(x=>x.date===s.date&&x.start<end&&start<x.end))return {error:'The proposed schedule overlaps an existing assessment or has an unverified time.'};
  }
 }
 for(const e of events){
  if(!isRecord(e)||!e.examPeriodId||!slots.some(x=>x.date===e.date))continue;
  if(!Array.isArray(e.slots))return {error:'An existing exam-linked timetable block needs review.'};
  for(const s of e.slots){
   if(!isRecord(s))return {error:'An existing timetable block needs review.'};
   const start=readTime(s.start),end=readTime(s.end);
   if(start===null||end===null||end<=start||slots.some(x=>x.date===e.date&&x.start<end&&start<x.end))return {error:'The proposed schedule overlaps existing exam-linked study.'};
  }
 }
 const id=crypto.randomUUID(),name=command.kind==='other'?command.name.trim():'';
 const exam={id,assessmentType:'exam',kind:command.kind,name,start:command.start,end:command.end,sittings};
 const supervised=command.supervised.map(s=>({id:crypto.randomUUID(),type:'study',studyKind:'supervised',skippable:false,name:'Supervised study',subjectId:'',color:'#1F8A7A',inSchool:true,details:'Supervised study for '+examName(command.kind,name)+'.',date:s.date,skipDates:[],examPeriodId:id,slots:[{id:crypto.randomUUID(),days:[],start:s.start,end:s.end}]}));
 const plans=invalidatePlans(snapshot.studyPlans,today);if('error' in plans)return {error:plans.error??'Study plans need review.'};
 return {snapshot:{...snapshot,exams:[...exams,exam],...(supervised.length?{events:[...events,...supervised]}:{}),...(plans.value!==undefined?{studyPlans:plans.value}:{})}};
}
