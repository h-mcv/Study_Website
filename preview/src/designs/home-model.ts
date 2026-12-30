/**
 * The two questions the new home screens answer from the planner's own data:
 * what to do next, and how each subject is doing. Pure, so they can be tested.
 */
import {addDays,weekday,type PlannerData,type PlannerTask} from '../features/planner/planner-model.ts';
import {calendarSegments} from '../features/planner/planner-calendar.ts';
import {studyToday,topSuggestions,type StudySuggestion} from '../features/exam-prep/study-signals.ts';

export type Due='overdue'|'today'|'soon';
export type QueueItem=
 {key:string;kind:'task';task:PlannerTask;due:Due}|
 {key:string;kind:'suggestion';suggestion:StudySuggestion};

const byDue=(a:PlannerTask,b:PlannerTask)=>String(a.due).localeCompare(String(b.due))||Number(!!b.important)-Number(!!a.important)||a.title.localeCompare(b.title);

function suggestions(data:PlannerData,today:string,limit:number){
 const active=new Set(data.subjects.map(subject=>subject.id));
 return data.studySignals?topSuggestions(studyToday(data.studySignals,today,active),limit):[];
}

/** Late and due-today work first, then what saved results suggest, then the coming week. */
export function buildQueue(data:PlannerData,today:string):QueueItem[]{
 const open=data.tasks.filter(task=>!task.done&&task.due&&task.due<=addDays(today,7)).sort(byDue);
 const task=(item:PlannerTask):QueueItem=>({key:'task:'+item.id,kind:'task',task:item,due:item.due!<today?'overdue':item.due===today?'today':'soon'});
 return [
  ...open.filter(item=>item.due!<=today).map(task),
  ...suggestions(data,today,3).map((suggestion):QueueItem=>({key:'suggestion:'+suggestion.id,kind:'suggestion',suggestion})),
  ...open.filter(item=>item.due!>today).map(task)
 ];
}

/** Moves set-aside items to the back without losing them. */
export function orderQueue(queue:readonly QueueItem[],aside:readonly string[],first:string|null):QueueItem[]{
 const rank=(item:QueueItem)=>item.key===first?-1:aside.indexOf(item.key)+1;
 return [...queue].sort((a,b)=>rank(a)-rank(b));
}

export type SubjectSummary={
 id:string;name:string;color:string;paperKey:string;level:string;
 open:PlannerTask[];late:number;dueToday:number;
 nextClass:{date:string;start:number;location:string}|null;
 nextExam:{date:string;name:string;days:number}|null;
 suggestion:StudySuggestion|null;
 urgency:number;
};

const daysBetween=(from:string,to:string)=>Math.round((Date.parse(to+'T00:00:00Z')-Date.parse(from+'T00:00:00Z'))/86400000);

/** One summary per subject, the one that needs attention soonest first. */
export function summariseSubjects(data:PlannerData,today:string,now:number):SubjectSummary[]{
 const fortnight=Array.from({length:15},(_,index)=>{const date=addDays(today,index);return {date,slots:calendarSegments(data,date).filter(slot=>slot.event.type==='class')};});
 const suggested=suggestions(data,today,20);
 const profiles=new Map((data.subjectProfiles??[]).map(profile=>[profile.id,profile]));
 return data.subjects.filter(subject=>profiles.get(subject.id)?.active!==false).map(subject=>{
  const profile=profiles.get(subject.id);
  const open=data.tasks.filter(task=>!task.done&&task.subjectId===subject.id).sort((a,b)=>Number(!a.due)-Number(!b.due)||byDue(a,b));
  const late=open.filter(task=>task.due&&task.due<today).length,dueToday=open.filter(task=>task.due===today).length;
  let nextClass:SubjectSummary['nextClass']=null;
  for(const day of fortnight){
   const slot=day.slots.filter(item=>item.event.subjectId===subject.id&&(day.date!==today||item.end>now)).sort((a,b)=>a.start-b.start)[0];
   if(slot){nextClass={date:day.date,start:slot.start,location:slot.location};break;}
  }
  const exam=data.exams.flatMap(period=>period.sittings.filter(sitting=>sitting.subjectId===subject.id&&sitting.date>=today).map(sitting=>({date:sitting.date,name:period.name})))
   .sort((a,b)=>a.date.localeCompare(b.date))[0];
  const nextExam=exam?{...exam,days:daysBetween(today,exam.date)}:null;
  const soon=open.filter(task=>task.due&&task.due>today&&task.due<=addDays(today,7)).length;
  return {
   id:subject.id,name:subject.name,color:profile?.color??'#335cff',paperKey:profile?.taxonomyId||subject.id,level:profile?.level??'',
   open,late,dueToday,nextClass,nextExam,suggestion:suggested.find(item=>item.subjectId===subject.id)??null,
   urgency:late*100+dueToday*50+(nextExam&&nextExam.days<=14?(15-nextExam.days)*5:0)+soon
  };
 })
  // Level on urgency, whatever is due soonest goes first.
  .sort((a,b)=>b.urgency-a.urgency||(a.open[0]?.due??'9999').localeCompare(b.open[0]?.due??'9999')||a.name.localeCompare(b.name));
}

/** "Today", "Tomorrow", "Fri", or "14 Jan" once it is more than a week away.
 * Mid-sentence, the three relative words lose their capital. */
export function nearDate(date:string,today:string,midSentence=false){
 const days=daysBetween(today,date);
 const relative=days===0?'Today':days===1?'Tomorrow':days===-1?'Yesterday':null;
 if(relative)return midSentence?relative.toLowerCase():relative;
 if(days>1&&days<7)return ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][weekday(date)]!;
 return new Intl.DateTimeFormat('en-IE',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(date+'T00:00:00Z'));
}
