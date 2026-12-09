import {calendarSegments} from './planner-calendar.ts';
import {taskCushions} from './planner-availability.ts';
import {addDays,weekday,type PlannerData} from './planner-model.ts';

export function studyStreak(data:PlannerData,today:string){
 if(data.studyDays===null||data.studyDays?.some(d=>!d.readable))return null;
 const logged=new Set((data.studyDays??[]).filter(day=>day.date<=today&&day.blocks.some(block=>block.items.some(i=>i.logged))).map(day=>day.date));
 let current=0,date=logged.has(today)?today:addDays(today,-1),best=0,run=0,previous='';
 while(logged.has(date)){current++;date=addDays(date,-1);}
 for(const date of [...logged].sort()){
  run=previous&&addDays(previous,1)===date?run+1:1;
  best=Math.max(best,run);previous=date;
 }
 return {current,best:Math.max(best,data.bestStudyStreak??0)};
}
export function workloadSummary(data:PlannerData,today:string){
 const cushions=taskCushions(data,today),values=[...cushions.values()];
 const unestimated=data.tasks.filter(t=>!t.done&&t.type!=='test'&&t.minutes===null).length;
 if(!values.length)return {kind:'clear' as const,minutes:null,unestimated};
 const minutes=Math.min(...values);
 return {kind:minutes<0?'overbooked' as const:minutes<120?'tight' as const:'on-track' as const,minutes,unestimated};
}
export function weekBreakdown(data:PlannerData,date:string){
 const week=addDays(date,-weekday(date));
 const totals={class:0,supervised:0,selfStudy:0,activity:0,sleep:0,travel:0,other:0,exam:0};
 let occupied=0;
 for(let offset=0;offset<7;offset++){
  const day=addDays(week,offset);
  const intervals:{start:number;end:number}[]=[];
  for(const s of calendarSegments(data,day)){
   const category=s.event.type==='class'?'class':s.event.type==='study'?s.event.supervised?'supervised':'selfStudy':
    s.event.type==='activity'||s.event.type==='meal'?'activity':s.event.type==='sleep'?'sleep':s.event.type==='travel'?'travel':'other';
   totals[category]+=s.end-s.start;intervals.push(s);
  }
  for(const exam of data.exams)for(const sitting of exam.sittings){
   if(sitting.date!==day||sitting.start===null||sitting.end===null)continue;
   totals.exam+=sitting.end-sitting.start;intervals.push({start:sitting.start,end:sitting.end});
  }
  let end=0;
  for(const span of intervals.sort((a,b)=>a.start-b.start||a.end-b.end)){
   occupied+=Math.max(0,span.end-Math.max(end,span.start));end=Math.max(end,span.end);
  }
 }
 const scheduled=Object.values(totals).reduce((a,b)=>a+b,0);
 return {week,totals,free:Math.max(0,10080-occupied),overlap:Math.max(0,scheduled-occupied)};
}
