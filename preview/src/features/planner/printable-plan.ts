import { freeIntervals } from './planner-availability.ts';
import { addDays, readDate, weekday, type PlannerData, type PlannerEvent } from './planner-model.ts';

export type StudyTarget={id:string;name:string;minutes:number;priority:number};
export type FixedBlock={day:number;start:number;end:number;name:string};
export type PrintableInput={week:string;days:readonly number[];start:number;end:number;blockMinutes:number;breakMinutes:number;targets:readonly StudyTarget[];fixed:readonly FixedBlock[]};
export type PlanBlock={date:string;start:number;end:number;subjectId:string;name:string};
const empty:PlannerData={events:[],tasks:[],holidays:[],exams:[],subjects:[],term:null};
function whole(n:number,min:number,max:number){return Number.isInteger(n)&&n>=min&&n<=max;}
export function printablePlan(input:PrintableInput,planner:PlannerData=empty){
 const {week,days,start,end,blockMinutes,breakMinutes,targets,fixed}=input;
 if(!readDate(week)||weekday(week)!==0||!days.length||new Set(days).size!==days.length||days.some(d=>!whole(d,0,6)))throw Error('Choose a Monday and at least one study day.');
 if(!whole(start,0,1439)||!whole(end,1,1440)||end<=start||!whole(blockMinutes,5,180)||!whole(breakMinutes,0,60))throw Error('Use an increasing daily time window, 5–180 minute study blocks and 0–60 minute breaks.');
 if(!targets.length||targets.length>30||new Set(targets.map(t=>t.id)).size!==targets.length||targets.some(t=>!t.id||!t.name.trim()||t.name.length>160||!whole(t.minutes,5,3600)||!whole(t.priority,1,5)))throw Error('Enter unique subjects, 5–3600 target minutes and priority 1–5.');
 if(fixed.length>100||fixed.some(f=>!whole(f.day,0,6)||!whole(f.start,0,1439)||!whole(f.end,1,1440)||f.end<=f.start||!f.name.trim()||f.name.length>160))throw Error('Check fixed activities and their times.');
 // The existing dated calendar and availability engine remains authoritative
 // for term dates, holidays, overnight slots, skipped events and exams.
 const blocks:PlannerEvent[]=fixed.map((f,i)=>({id:'print-fixed-'+i,title:f.name,type:'activity',kind:'Activity',location:'',notes:'',subjectId:'',date:addDays(week,f.day),examPeriodId:'',inSchool:false,supervised:false,skipDates:[],slots:[{id:null,index:0,start:f.start,end:f.end,days:[]}]}));
 const data={...planner,events:[...planner.events,...blocks]};
 const remaining=new Map(targets.map(t=>[t.id,t.minutes]));
 const schedule:PlanBlock[]=[];
 let lastId='';
 for(const day of [...days].sort((a,b)=>a-b)){
  const date=addDays(week,day);
  // A holiday suppresses ordinary events in the dated planner. Explicit
  // fixed activities still constrain the printable plan on that day.
  const intervals=freeIntervals(data,date).map(([a,b])=>[Math.max(a,start),Math.min(b,end)] as [number,number]).filter(([a,b])=>b>a);
  let usable=intervals;
  for(const f of fixed.filter(f=>f.day===day)){
   usable=usable.flatMap(([a,b])=>f.end<=a||f.start>=b?[[a,b] as [number,number]]:[
    ...(f.start>a?[[a,Math.min(b,f.start)] as [number,number]]:[]),
    ...(f.end<b?[[Math.max(a,f.end),b] as [number,number]]:[])
   ]);
  }
  let nextStart=start;
  for(const [a,b] of usable){
   let cursor=Math.max(a,nextStart);
   while(b-cursor>=5){
    const choices=targets.filter(t=>(remaining.get(t.id)??0)>=5).sort((a,b)=>
     (Number(a.id===lastId)-Number(b.id===lastId))||b.priority-a.priority||
     (remaining.get(b.id)??0)-(remaining.get(a.id)??0)||a.id.localeCompare(b.id));
    const subject=choices[0];
    if(!subject)break;
    const duration=Math.min(blockMinutes,b-cursor,remaining.get(subject.id)!);
    schedule.push({date,start:cursor,end:cursor+duration,subjectId:subject.id,name:subject.name});
    remaining.set(subject.id,remaining.get(subject.id)!-duration);
    lastId=subject.id;
    nextStart=cursor+duration+breakMinutes;
    cursor=nextStart;
   }
  }
 }
 return {week,schedule,targets:targets.map(t=>({...t,scheduled:t.minutes-remaining.get(t.id)!,remaining:remaining.get(t.id)!})),
  totalMinutes:schedule.reduce((sum,b)=>sum+b.end-b.start,0)};
}
