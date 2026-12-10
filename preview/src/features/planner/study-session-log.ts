import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {decodeActivityMeasurements,type ActivityMeasurement} from '../learning/activity-history.ts';
import {readDate} from './planner-model.ts';
import {readSavedStudyPlans} from './saved-study-plans.ts';

export type StudySessionLogCommand={kind:'save-study-session';sessionId:string;date:string;taskMs:number;rating:'good'|'ok'|'bad'|null;taskIds:string[];topicIds:string[];activities?:ActivityMeasurement[]};
type Result={snapshot:LegacyStudySnapshot}|{error:string};
type CompleteTask=(snapshot:LegacyStudySnapshot,id:string)=>Result;
const rows=(value:unknown)=>Array.isArray(value)?value:[];
function uniqueIds(value:unknown):value is string[]{
 return Array.isArray(value)&&value.length<=100&&value.every(id=>typeof id==='string'&&id.length>0&&id.length<=200)&&new Set(value).size===value.length;
}
const unique=(value:unknown,id:string)=>{const matches=rows(value).filter(r=>isRecord(r)&&r.id===id);return matches.length===1&&isRecord(matches[0])?matches[0]:null;};

/** Apply the reviewed checklist and original studySessionLog schema atomically. */
export function saveStudySession(snapshot:LegacyStudySnapshot,command:StudySessionLogCommand,today:string,completeTask:CompleteTask):Result{
 if(!readDate(today)||!readDate(command.date)||command.date!==today||typeof command.sessionId!=='string'||!command.sessionId.trim()||command.sessionId.length>128||
  !Number.isFinite(command.taskMs)||command.taskMs<0||command.taskMs>86400000||!uniqueIds(command.taskIds)||!uniqueIds(command.topicIds)||
  command.rating!==null&&!['good','ok','bad'].includes(command.rating))return {error:'Review a valid current study session.'};
 const activities=command.activities===undefined?undefined:decodeActivityMeasurements(command.activities,command.taskMs);
 if(activities===null)return {error:'Review the session activity durations before saving.'};
 if(!command.taskMs&&!command.rating&&!command.taskIds.length&&!command.topicIds.length)return {error:'There is no session activity to save.'};
 if(snapshot.studySessionLog!==undefined&&!Array.isArray(snapshot.studySessionLog))return {error:'Saved session history needs recovery.'};
 const history=rows(snapshot.studySessionLog);
 if(history.some(r=>!isRecord(r)||r.id===command.sessionId))return {error:'Session history needs review, or this session was already saved.'};
 const earned=Math.round(command.taskMs/3600000*10),coins=snapshot.coins??0;
 if(typeof coins!=='number'||!Number.isSafeInteger(coins)||coins<0||coins>Number.MAX_SAFE_INTEGER-earned)return {error:'The saved coin balance needs recovery.'};
 let next=snapshot;
 for(const id of command.taskIds){
  const task=unique(next.tasks,id);
  if(!task||task.done===true||task.type==='test')return {error:'A selected homework or project is unavailable or already complete.'};
  const completed=completeTask(next,id);
  if('error' in completed)return completed;
  next=completed.snapshot;
 }
 if(command.topicIds.length){
  if(!Array.isArray(next.classTopics)||!Array.isArray(next.subjects))return {error:'Saved topics need recovery.'};
  const topics=next.classTopics;
  for(const id of command.topicIds){
   const topic=unique(topics,id),subject=topic&&typeof topic.subjectId==='string'?unique(next.subjects,topic.subjectId):null;
   if(!topic||topic.status==='paused'||!subject||subject.active===false||topic.lastStudied&&!readDate(topic.lastStudied))return {error:'A selected topic is unavailable or unreadable.'};
  }
  const picked=new Set(command.topicIds);
  next={...next,classTopics:topics.map(t=>isRecord(t)&&typeof t.id==='string'&&picked.has(t.id)?{...t,lastStudied:readDate(t.lastStudied)&&String(t.lastStudied)>today?t.lastStudied:today}:t)};
  // Invalidate only unlogged suggestions for the selected topics, leaving unrelated
  // manual work, historical logs and all other metadata untouched.
  if(next.studyPlans!==undefined){
   if(!isRecord(next.studyPlans)||readSavedStudyPlans(next.studyPlans)?.some(d=>!d.readable))return {error:'Saved study plans need recovery.'};
   const plans={...next.studyPlans};
   for(const [date,day] of Object.entries(plans)){
    if(!readDate(date)||date<today)continue;
    if(!isRecord(day)||!Array.isArray(day.blocks))return {error:'A future study plan needs recovery.'};
    plans[date]={...day,blocks:day.blocks.map(b=>isRecord(b)&&Array.isArray(b.items)?{...b,items:b.items.filter(i=>!isRecord(i)||i.logged===true||typeof i.classTopicId!=='string'||!picked.has(i.classTopicId))}:b)};
   }
   next={...next,studyPlans:plans};
  }
 }
 return {snapshot:{...next,coins:coins+earned,studySessionLog:[...history,{id:command.sessionId,date:today,overallRating:command.rating,itemCount:command.taskIds.length+command.topicIds.length,isSupervised:false,durationMinutes:Math.round(command.taskMs/60000),...(activities?.length?{learningActivitiesV1:activities}:{})}]}};
}
