import type {SavedStudyItem} from './saved-study-plans.ts';
import type {PlannerData} from './planner-model.ts';
import {calendarSegments} from './planner-calendar.ts';
import {plannerClock} from './self-study-automation.ts';

export type StudyPhase='task'|'deciding'|'break'|'review';
export type StudyModeSession={
 id:string;phase:StudyPhase;startedAt:number;observedAt:number;phaseStartedAt:number;endAt:number|null;
 taskMs:number;breakMs:number;completedTasks:number;plannedItems:SavedStudyItem[];scheduled:boolean;adaptive?:boolean;pausedTaskMs?:number;
};
export type StudyModeAction='tick'|'finish-task'|'skip-task'|'take-break'|'next-task'|'finish';
const MAX_SESSION=24*60*60*1000;

export function createStudyMode(id:string,now:number,minutes:number|null,plannedItems:SavedStudyItem[]=[],scheduled=false,adaptive=false):StudyModeSession{
 if(!id||!Number.isFinite(now)||now<0||minutes!==null&&(!Number.isInteger(minutes)||minutes<1||minutes>240))throw Error('Invalid study session.');
 return {id,phase:'task',startedAt:now,observedAt:now,phaseStartedAt:now,endAt:minutes===null?null:now+minutes*60000,taskMs:0,breakMs:0,completedTasks:0,plannedItems:plannedItems.filter(i=>!i.logged),scheduled,...(adaptive?{adaptive:true}:{})};
}
/** Re-evaluate the timetable at the actual wall-clock start, not a stale render. */
export function scheduledStudyAt(data:PlannerData,wallNow:Date){
 const current=plannerClock(wallNow);
 const active=calendarSegments(data,current.date).filter(s=>s.sourceDate===current.date&&s.event.type==='study'&&s.start<=current.minute&&s.end>current.minute);
 if(active.length!==1)return null;
 const segment=active[0]!,slot=segment.event.slots.find(s=>s.index===segment.slotIndex);
 const block=slot?.id?data.studyDays?.find(d=>d.date===current.date&&d.readable)?.blocks.find(b=>b.eventId===segment.eventId&&b.slotId===slot.id&&b.start===segment.start&&b.end===segment.end):undefined;
 const remainingMs=Math.min(240*60000,(segment.end-current.minute)*60000-wallNow.getSeconds()*1000-wallNow.getMilliseconds());
 return remainingMs>0?{segment,remainingMs,items:block?.items??[]}:null;
}
export function createScheduledStudyMode(id:string,now:number,data:PlannerData,wallNow:Date):StudyModeSession|null{
 const scheduled=scheduledStudyAt(data,wallNow);
 if(!scheduled)return null;
 const session=createStudyMode(id,now,Math.ceil(scheduled.remainingMs/60000),scheduled.items,true);
 return {...session,endAt:now+scheduled.remainingMs};
}
function elapsed(session:StudyModeSession,now:number){
 const span=Math.max(0,now-session.phaseStartedAt);
 return {taskMs:session.taskMs+(session.phase==='task'?span:0),breakMs:session.breakMs+(session.phase==='break'?span:0)};
}
export function canTakeBreak(session:StudyModeSession){
 return session.adaptive===true||!session.scheduled||!session.plannedItems.length||session.completedTasks<session.plannedItems.length;
}
export function advanceStudyMode(session:StudyModeSession,action:StudyModeAction,now:number):StudyModeSession{
 if(session.phase==='review'||!Number.isFinite(now))return session;
 const deadline=Math.min(session.endAt??Infinity,session.startedAt+MAX_SESSION);
 const at=Math.min(deadline,Math.max(session.observedAt,now));
 const current={...session,observedAt:at};
 const completed={...current};delete completed.pausedTaskMs;
 if(at>=deadline||action==='finish')return {...completed,...elapsed(session,at),phase:'review',phaseStartedAt:at,completedTasks:session.completedTasks+Number(action==='finish-task'&&session.phase==='task')};
 if(action==='finish-task'&&session.phase==='task')return {...completed,...elapsed(session,at),phase:'deciding',phaseStartedAt:at,completedTasks:session.completedTasks+1};
 if(action==='skip-task'&&session.adaptive&&session.phase==='task')return {...completed,...elapsed(session,at),phase:'deciding',phaseStartedAt:at};
 if(action==='take-break'&&session.phase==='task')return {...current,...elapsed(session,at),pausedTaskMs:(session.pausedTaskMs??0)+Math.max(0,at-session.phaseStartedAt),phase:'break',phaseStartedAt:at};
 if(action==='take-break'&&session.phase==='deciding'&&canTakeBreak(session))return {...current,phase:'break',phaseStartedAt:at};
 if(action==='next-task'&&(session.phase==='break'||session.adaptive&&session.phase==='deciding'))return {...current,...elapsed(session,at),phase:'task',phaseStartedAt:at};
 return current;
}
export function studyModeTime(session:StudyModeSession){
 return {taskElapsed:session.phase==='task'?session.observedAt-session.phaseStartedAt:0,
 breakElapsed:session.phase==='break'?session.observedAt-session.phaseStartedAt:0,
 sessionTime:session.endAt===null?session.observedAt-session.startedAt:Math.max(0,session.endAt-session.observedAt)};
}


/** Resolve an adaptive transition without starting a phantom task when the
 * engine has nothing eligible. Decision and break time are not focused work. */
export function resolveGuidedNextTask(session:StudyModeSession,now:number,hasActivity:boolean){
 if(!session.adaptive||session.phase!=='deciding'&&session.phase!=='break')return session;
 return advanceStudyMode(session,hasActivity?'next-task':'finish',now);
}


/** Keep an active guided answer on screen at a timed deadline. The clock
 * is frozen at the deadline, so finishing or saving cannot add extra time.
 * Manual timers, breaks and between-task decisions still end normally. */
export function observeStudyMode(session:StudyModeSession,now:number,holdAnswer=false):StudyModeSession{
 if(holdAnswer&&session.adaptive&&session.phase==='task'&&session.endAt!==null&&Number.isFinite(now)&&now>=session.endAt){
  return session.observedAt===session.endAt?session:{...session,observedAt:session.endAt};
 }
 return advanceStudyMode(session,'tick',now);
}
