import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {addDays,readDate} from '../planner/planner-model.ts';
import {upcomingCaoDeadlines} from '../cao/cao-deadlines.ts';

export type StudyNotice={kind:'assessment'|'cao';label:string;date:string};
export function studyNotices(snapshot:LegacyStudySnapshot,today:string,lc:boolean):StudyNotice[]{
 if(snapshot.settings.onboarded!==true||snapshot.settings.notificationsEnabled!==true||!readDate(today))return [];
 const tomorrow=addDays(today,1);
 const notices:StudyNotice[]=[];
 const subjects=Array.isArray(snapshot.subjects)?snapshot.subjects.filter(isRecord):[];
 const exams=Array.isArray(snapshot.exams)?snapshot.exams.filter(isRecord):[];
 for(const exam of exams){
  const start=readDate(exam.start),end=readDate(exam.end);
  if(!start||!end||start>end||start>tomorrow||end<tomorrow)continue;
  const sittings=Array.isArray(exam.sittings)?exam.sittings.filter(isRecord):[];
  // A dated sitting takes precedence over a multi-day exam range. Avoid
  // claiming that a student has a sitting tomorrow on an empty day.
  const dated=sittings.filter(s=>readDate(s.date));
  const due=dated.length>0?dated.filter(s=>s.date===tomorrow&&!isRecord(s.result)):sittings.filter(s=>!isRecord(s.result));
  if(sittings.length&&!due.length)continue;
  const title=typeof exam.name==='string'&&exam.name.trim()?exam.name.trim().slice(0,160):exam.assessmentType==='test'?'Test':'Exam';
  if(due.length&&dated.length)for(const sitting of due){
   const subject=subjects.find(s=>s.id===sitting.subjectId);
   const name=typeof sitting.subjectName==='string'?sitting.subjectName:typeof subject?.name==='string'?subject.name:'';
   notices.push({kind:'assessment',label:name?title+' · '+name.slice(0,160):title,date:tomorrow});
  }else notices.push({kind:'assessment',label:title,date:tomorrow});
 }
 if(lc&&snapshot.settings.yearGroup==='6th'){
  for(const d of upcomingCaoDeadlines(today))if(d.hard&&d.date<=addDays(today,2))notices.push({kind:'cao',label:d.label+' (17:00 Irish time; verify with CAO)',date:d.date});
 }
 return [...new Map(notices.map(n=>[JSON.stringify([n.kind,n.label,n.date]),n])).values()].slice(0,30);
}
export function localNoticeDate(now:Date){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Dublin',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 return ['year','month','day'].map(k=>parts.find(p=>p.type===k)?.value??'').join('-');
}
/** Only the last sent day is stored; no exam names or account content. */
export function claimNoticeDay(storage:Pick<Storage,'getItem'|'setItem'>,key:string,today:string,legacy:unknown){
 if(!readDate(today)||readDate(legacy)&&String(legacy)>=today)return false;
 try{
  const previous=storage.getItem(key);
  if(previous&&readDate(previous)&&previous>=today)return false;
  storage.setItem(key,today);
  return storage.getItem(key)===today;
 }catch{return false;}
}
