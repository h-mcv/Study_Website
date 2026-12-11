import {calendarSegments,holidayOn,weeklyTimetable} from './planner-calendar.ts';
import {addDays,dayLabel,readDate,timeLabel,weekday,weekdays,type PlannerData,type Segment} from './planner-model.ts';

export type SchedulePrintMode='pattern'|'dated';
type Entry={id:string;title:string;kind:string;time:string;location:string;items:{id:string;label:string;minutes:number;logged:boolean}[];note?:string;sort:number};
export function schedulePrint(data:PlannerData,date:string,mode:SchedulePrintMode){
 if(!readDate(date)||!['pattern','dated'].includes(mode))throw Error('Choose a valid week and print mode.');
 const monday=addDays(date,-weekday(date)),pattern=weeklyTimetable(data);
 function entry(slot:Segment,day:string):Entry{
  const time=timeLabel(slot.start)+'–'+timeLabel(slot.end),id=JSON.stringify([slot.eventId,slot.slotIndex,slot.sourceDate,slot.start]);
  const result:Entry={id,title:slot.title,kind:slot.kind,time,location:slot.location,sort:slot.start,items:[]};
  if(mode==='pattern'||slot.event.type!=='study')return result;
  const plans=data.studyDays?.find(d=>d.date===day),slotId=slot.event.slots.find(s=>s.index===slot.slotIndex)?.id;
  if(data.studyDays===null||plans&&!plans.readable){result.note='Saved activities need recovery.';return result;}
  if(slot.sourceDate!==day){result.note='Continues from previous day.';return result;}
  const block=plans?.blocks.find(b=>b.eventId===slot.eventId&&b.slotId===slotId);
  if(!block){result.note='No saved study activities.';return result;}
  if(block.start!==slot.start||block.end!==slot.end||block.items.reduce((n,i)=>n+i.minutes,0)>slot.end-slot.start){result.note='Saved activities do not match these times; review the study plan.';return result;}
  result.items=block.items.map(i=>({id:i.id,label:i.logged?i.loggedLabel:i.label,minutes:i.minutes,logged:i.logged}));
  if(!result.items.length)result.note='No saved study activities.';
  return result;
 }
 return {mode,monday,days:weekdays.map((name,i)=>{
  const day=addDays(monday,i),slots=mode==='pattern'?pattern[i]??[]:calendarSegments(data,day);
  const entries=slots.map(s=>entry(s,day));
  if(mode==='dated')for(const exam of data.exams)for(const sitting of exam.sittings){
   if(sitting.date!==day)continue;
   entries.push({id:JSON.stringify(['exam',exam.id,sitting.id]),title:sitting.subject+' exam',kind:exam.name,time:sitting.start===null?'Time not set':timeLabel(sitting.start)+(sitting.end===null?'':'–'+timeLabel(sitting.end)),location:'',sort:sitting.start??1440,items:[]});
  }
  const holiday=mode==='dated'?holidayOn(data,day):undefined;
  return {key:day,label:mode==='pattern'?name:dayLabel(day,'full'),holiday:holiday?holiday.name+' · '+(holiday.kind==='holiday'?'Holiday':'Day off'):'',entries:entries.sort((a,b)=>a.sort-b.sort)};
 })};
}
