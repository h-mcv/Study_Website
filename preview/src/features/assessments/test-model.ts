import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {readDate,readTime,timeLabel} from '../planner/planner-model.ts';
import {readPlannerData} from '../planner/backup-planner.ts';
import {calendarSegments} from '../planner/planner-calendar.ts';
import {invalidatePlans} from '../classes/class-topic-commands.ts';
import {todayInIreland} from './assessment-model.ts';
import {courseworkSubjects} from './coursework-model.ts';
import {createAssessmentTopics} from './assessment-topics.ts';
type Row=Readonly<Record<string,unknown>>;
const rows=(v:unknown):unknown[]=>Array.isArray(v)?v:[];
const str=(v:unknown)=>typeof v==='string'?v:'';
function unique(list:unknown[],id:string):Row|null{
 const found=list.filter(r=>isRecord(r)&&r.id===id);
 return id&&found.length===1&&isRecord(found[0])?found[0]:null;
}
export type TestCommand={kind:'save-test';id?:string;subjectId:string;name:string;date:string;topicIds:string[];topicsUnknown:boolean;newTopicLabels?:string[]};
export function testTopics(snapshot:LegacyStudySnapshot,subjectId:string){
 const all=rows(snapshot.classTopics);
 return all.flatMap(t=>isRecord(t)&&str(t.id)&&str(t.label)&&t.subjectId===subjectId&&unique(all,str(t.id))===t?[{id:str(t.id),label:str(t.label)}]:[]);
}
export function testTime(snapshot:LegacyStudySnapshot,subjectId:string,date:string){
 if(!readDate(date)||!subjectId)return {time:null,reason:'Choose a subject and date.'};
 const data=readPlannerData(snapshot);
 const classes=data.events.filter(e=>e.type==='class'&&e.subjectId===subjectId);
 if(!classes.length)return {time:'09:30',reason:'No saved class timetable for this subject; the original default is 09:30.'};
 const matches=calendarSegments(data,date).filter(row=>row.event.type==='class'&&row.event.subjectId===subjectId&&row.sourceDate===date);
 if(!matches.length)return {time:null,reason:'This subject has no scheduled class on that date.'};
 return {time:timeLabel(matches[0]!.start),reason:'Start time taken from the first scheduled class that day.'};
}
export function readEditableTests(snapshot:LegacyStudySnapshot){
 const all=rows(snapshot.exams);
 return all.flatMap(e=>{
  if(!isRecord(e)||e.historical===true||e.assessmentType!=='test'||!str(e.id)||unique(all,str(e.id))!==e||!Array.isArray(e.sittings)||e.sittings.length!==1||!isRecord(e.sittings[0]))return [];
  const s=e.sittings[0];
  if(!courseworkSubjects(snapshot).some(x=>x.id===s.subjectId)||!str(e.name)||!readDate(s.date)||s.topics!==undefined&&(!Array.isArray(s.topics)||s.topics.some(t=>typeof t!=='string'))||s.topicsUnknown!==undefined&&typeof s.topicsUnknown!=='boolean')return [];
  const topicIds=Array.isArray(s.topics)?s.topics as string[]:[];
  if(topicIds.some(id=>!testTopics(snapshot,str(s.subjectId)).some(t=>t.id===id)))return [];
  if(s.topicResults!==undefined&&(!isRecord(s.topicResults)||Object.keys(s.topicResults).some(id=>!topicIds.includes(id))))return [];
  return [{id:str(e.id),subjectId:str(s.subjectId),name:str(e.name),date:str(s.date),topicIds,topicsUnknown:s.topicsUnknown===true,hasResults:s.result!=null||isRecord(s.topicResults)&&Object.keys(s.topicResults).length>0}];
 });
}
export function applyTestCommand(snapshot:LegacyStudySnapshot,command:TestCommand,today=todayInIreland()):{snapshot:LegacyStudySnapshot}|{error:string}{
 if(command.kind!=='save-test'||!readDate(today)||!readDate(command.date)||typeof command.name!=='string'||!command.name.trim()||command.name.length>160||!courseworkSubjects(snapshot).some(s=>s.id===command.subjectId)||typeof command.topicsUnknown!=='boolean'||!Array.isArray(command.topicIds)||command.topicIds.some(t=>typeof t!=='string')||new Set(command.topicIds).size!==command.topicIds.length||command.topicIds.length>200)return {error:'Choose a valid subject, name, date and topics.'};
 if(snapshot.exams!==undefined&&!Array.isArray(snapshot.exams))return {error:'Saved assessments need recovery.'};
 const all=rows(snapshot.exams),old=command.id?unique(all,command.id):null;
 const editable=command.id?readEditableTests(snapshot).find(t=>t.id===command.id):null;
 if(command.id&&(!old||!editable||editable.subjectId!==command.subjectId))return {error:'This test needs review before editing. Existing subjects cannot be changed here.'};
 const labels=command.newTopicLabels??[];
 if(!Array.isArray(labels)||command.topicsUnknown&&labels.length||editable?.hasResults&&labels.length)return {error:'New topics require known coverage and no recorded results.'};
 const created=labels.length?createAssessmentTopics(snapshot,command.subjectId,labels,today):null;
 if(created&&'error' in created)return {error:created.error??'New topics need review.'};
 const topicIds=command.topicsUnknown?[]:command.topicIds;
 if(topicIds.some(id=>!testTopics(snapshot,command.subjectId).some(t=>t.id===id)))return {error:'One or more selected topics are unavailable.'};
 if(editable?.hasResults&&(editable.topicsUnknown!==command.topicsUnknown||editable.topicIds.length!==topicIds.length||editable.topicIds.some(id=>!topicIds.includes(id))))return {error:'Retain the recorded topics when a test already has results.'};
 const previous=old&&Array.isArray(old.sittings)&&isRecord(old.sittings[0])?old.sittings[0]:null;
 const retainedTime=previous&&previous.date===command.date&&readTime(previous.time)!==null&&readTime(previous.time)!<1440?str(previous.time):null;
 const time=retainedTime??testTime(snapshot,command.subjectId,command.date).time;
 if(!time)return {error:'Choose a day with a scheduled class for this subject.'};
 const sitting={...previous,subjectId:command.subjectId,date:command.date,time,topics:[...topicIds,...(created?.ids??[])],topicsUnknown:command.topicsUnknown};
 const updated={...(old??{id:crypto.randomUUID()}),assessmentType:'test',kind:'test',name:command.name.trim(),start:command.date,end:command.date,sittings:[sitting]};
 const plans=invalidatePlans(snapshot.studyPlans,today);if('error' in plans)return {error:plans.error??'Study plans need review.'};
 return {snapshot:{...snapshot,exams:old?all.map(e=>e===old?updated:e):[...all,updated],...(created?{classTopics:created.topics}:{}),...(plans.value!==undefined?{studyPlans:plans.value}:{})}};
}
