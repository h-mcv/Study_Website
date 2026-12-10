import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {distinctRecords} from './backup-planner.ts';
import {readDate,readTime} from './planner-model.ts';

type Row=Readonly<Record<string,unknown>>;
type Period={id:string;label:string;kind:'period'|'reg'|'break'|'lunch';start:string;end:string};
type Assignments=Record<string,Record<string,string>>;
const makePeriod=(id:string,label:string,kind:Period['kind'],start:string,end:string):Period=>({id,label,kind,start,end});
const full=[
 makePeriod('reg','Reg','reg','08:45','08:55'),
 makePeriod('p1','Period 1','period','08:55','09:35'),
 makePeriod('p2','Period 2','period','09:35','10:15'),
 makePeriod('p3','Period 3','period','10:15','10:55'),
 makePeriod('p4','Period 4','period','10:55','11:35'),
 makePeriod('break','Break','break','11:35','11:55'),
 makePeriod('p5','Period 5','period','11:55','12:35'),
 makePeriod('p6','Period 6','period','12:35','13:15'),
 makePeriod('lunch','Lunch','lunch','13:15','13:55'),
 makePeriod('p7','Period 7','period','13:55','14:35'),
 makePeriod('p8','Period 8','period','14:35','15:15'),
 makePeriod('p9','Period 9','period','15:15','15:55'),
];
// Mirrors the frozen legacy registry; onboarding and planner consume the same schoolId.
const school={id:'st-andrews-college',name:"St Andrew's College",periods:{0:full,1:full,2:full.slice(0,8),3:full,4:full} as Record<number,Period[]>};
const str=(v:unknown)=>typeof v==='string'?v:'';
const rows=(v:unknown):Row[]=>Array.isArray(v)?v.filter(isRecord):[];
const active=(s:LegacyStudySnapshot)=>distinctRecords(s.subjects).filter(r=>r.active!==false&&str(r.name).trim());
function assignmentsOf(snapshot:LegacyStudySnapshot):Assignments|null{
 const raw=snapshot.settings.periodAssignments;
 if(raw===undefined)return rows(snapshot.events).some(e=>e.periodBased===true)?null:{};
 if(!isRecord(raw))return null;
 const subjects=distinctRecords(snapshot.subjects),out:Assignments={};
 for(const [day,value] of Object.entries(raw)){
  const periods=school.periods[Number(day)];
  if(!periods||String(Number(day))!==day||!isRecord(value))return null;
  const dayAssignments:Record<string,string>={};
  for(const [id,subject] of Object.entries(value)){
   if(!periods.some(p=>p.kind==='period'&&p.id===id)||typeof subject!=='string'||!subjects.some(s=>s.id===subject))return null;
   dayAssignments[id]=subject;
  }
  out[day]=dayAssignments;
 }
 return out;
}
type TimeSlot={start:string;end:string;days:number[]};
function existingSlots(event:Row){
 const slots=rows(event.slots);
 if(!Array.isArray(event.slots)||slots.length!==event.slots.length||!slots.length||
  new Set(slots.map(s=>s.id)).size!==slots.length||slots.some(s=>!str(s.id)||readTime(s.start)===null||readTime(s.end)===null||!Array.isArray(s.days)||s.days.some(d=>typeof d!=='number'||!Number.isInteger(d)||d<0||d>6)))return null;
 return slots;
}
function buildSlots(assignments:Assignments,subjectId:string){
 const grouped=new Map<string,TimeSlot>();
 for(const [dayKey,periods] of Object.entries(school.periods)){
  const day=Number(dayKey);let run:{start:string;end:string}|null=null;
  const flush=()=>{if(!run)return;const key=run.start+'|'+run.end,prior=grouped.get(key);if(prior)prior.days.push(day);else grouped.set(key,{...run,days:[day]});run=null;};
  for(const period of periods){
   if(period.kind!=='period'||assignments[dayKey]?.[period.id]!==subjectId){flush();continue;}
   if(run&&run.end===period.start)run.end=period.end;else{flush();run={start:period.start,end:period.end};}
  }
  flush();
 }
 return [...grouped.values()];
}
export type SchoolPeriodView={name:string;periods:Record<number,Period[]>;assignments:Assignments|null;subjects:{id:string;name:string}[]};
export function readSchoolPeriods(snapshot:LegacyStudySnapshot):SchoolPeriodView|null{
 if(snapshot.settings.schoolId!==school.id)return null;
 return {name:school.name,periods:school.periods,assignments:assignmentsOf(snapshot),subjects:active(snapshot).map(s=>({id:s.id,name:str(s.name)}))};
}
export type SchoolPeriodCommand={kind:'set-school-period';day:number;periodId:string;subjectId:string|null};
type Result={snapshot:LegacyStudySnapshot;changedEventIds:string[]}|{error:string};
export function applySchoolPeriod(snapshot:LegacyStudySnapshot,command:SchoolPeriodCommand,today:string):Result{
 if(snapshot.settings.schoolId!==school.id||!readDate(today))return {error:'Choose a supported school before editing its timetable.'};
 if(snapshot.events!==undefined&&(!Array.isArray(snapshot.events)||snapshot.events.some(e=>!isRecord(e))))return {error:'Saved timetable needs recovery.'};
 const events=rows(snapshot.events),subjects=distinctRecords(snapshot.subjects),assignments=assignmentsOf(snapshot);
 if(events.some(e=>!str(e.id))||new Set(events.map(e=>e.id)).size!==events.length)return {error:'Timetable event identities need recovery.'};
 const target=school.periods[command.day]?.find(p=>p.id===command.periodId&&p.kind==='period');
 if(!assignments||!target||!Number.isInteger(command.day)||command.subjectId!==null&&!active(snapshot).some(s=>s.id===command.subjectId))return {error:'Choose an available period and active subject.'};
 const day=String(command.day),dayAssignments={...assignments[day]},previous=dayAssignments[command.periodId];
 if(command.subjectId===null||command.subjectId===previous)delete dayAssignments[command.periodId];else dayAssignments[command.periodId]=command.subjectId;
 const next={...assignments,[day]:dayAssignments};
 const affected=new Set([previous,command.subjectId].filter((s):s is string=>typeof s==='string'&&!!s));
 const generated:Row[]=[],changedEventIds:string[]=[];
 for(const subjectId of affected){
  const subject=subjects.find(s=>s.id===subjectId);
  if(!subject)return {error:'The original subject is unavailable.'};
  const existing=events.filter(e=>e.periodBased===true&&e.subjectId===subjectId),old=existing[0];
  const prior=old?existingSlots(old):[];
  if(existing.length>1||old&&(old.type!=='class'||old.date||old.examPeriodId||!prior)||!prior)return {error:'School-derived classes need recovery.'};
  const desired=buildSlots(next,subjectId);
  if(!desired.length){
   if(old&&rows(snapshot.reminders).some(r=>r.eventId===old.id&&r.dismissed!==true&&(!readDate(r.targetDate)||str(r.targetDate)>=today)))return {error:'Dismiss upcoming class reminders before removing the final period for this subject.'};
   continue;
  }
  const slots=desired.map(s=>{const original=prior.find(p=>p.start===s.start&&p.end===s.end);return {...original,id:original?.id??crypto.randomUUID(),...s};});
  const id=str(old?.id)||crypto.randomUUID();
  generated.push({...old,id,type:'class',name:str(subject.name),subjectId,teacher:old?.teacher??'',details:old?.details??'',inSchool:true,
   color:old?.color??subject.color??'#335CFF',date:'',skipDates:old?.skipDates??[],periodBased:true,slots});
  changedEventIds.push(id);
 }
 return {snapshot:{...snapshot,settings:{...snapshot.settings,periodAssignments:next},events:[...events.filter(e=>!(e.periodBased===true&&affected.has(str(e.subjectId)))),...generated]},changedEventIds};
}


/** Match a whole freeform series without changing any existing IDs or time spans. */
export function matchSchoolClasses(snapshot:LegacyStudySnapshot):{assignments:Assignments;matches:{eventId:string;name:string}[];unmatched:number}|null{
 if(snapshot.settings.schoolId!==school.id)return null;
 const current=assignmentsOf(snapshot);
 if(!current||snapshot.events!==undefined&&(!Array.isArray(snapshot.events)||snapshot.events.some(e=>!isRecord(e))))return null;
 const events=rows(snapshot.events);
 if(events.some(e=>!str(e.id))||new Set(events.map(e=>e.id)).size!==events.length)return null;
 let assignments=current;
 const matches:{eventId:string;name:string}[]=[];
 const candidates=events.filter(e=>e.type==='class'&&!e.periodBased&&!e.date&&!e.examPeriodId&&!e.presetKey);
 for(const event of candidates){
  const subjectId=str(event.subjectId),slots=existingSlots(event);
  if(!active(snapshot).some(s=>s.id===subjectId)||!slots||events.filter(e=>e.type==='class'&&!e.date&&e.subjectId===subjectId).length!==1
    ||Object.values(assignments).some(day=>Object.values(day).includes(subjectId)))continue;
  const trial=Object.fromEntries(Object.entries(assignments).map(([d,value])=>[d,{...value}]));
  let valid=true;
  for(const slot of slots){
   const days=slot.days as number[];
   if(!days.length||new Set(days).size!==days.length){valid=false;break;}
   for(const day of days){
    const periods=(school.periods[day]??[]).filter(p=>p.kind==='period');
    const start=periods.findIndex(p=>p.start===slot.start);
    if(start<0){valid=false;break;}
    const run:Period[]=[periods[start]!];
    while(run[run.length-1]!.end!==slot.end){
     const next=periods[start+run.length];
     if(!next||next.start!==run[run.length-1]!.end){valid=false;break;}
     run.push(next);
    }
    if(!valid)break;
    const assignmentsForDay=trial[String(day)]??={};
    if(run.some(p=>!!assignmentsForDay[p.id])){valid=false;break;}
    for(const period of run)assignmentsForDay[period.id]=subjectId;
   }
   if(!valid)break;
  }
  if(!valid)continue;
  // Do not merge/split old slots while adopting the series; they may be referenced by other data.
  const signature=(s:{start:unknown;end:unknown;days:unknown})=>JSON.stringify([s.start,s.end,[...(s.days as number[])].sort((a,b)=>a-b)]);
  const desired=buildSlots(trial,subjectId).map(signature).sort();
  const original=slots.map(s=>signature({start:s.start,end:s.end,days:s.days})).sort();
  if(JSON.stringify(desired)!==JSON.stringify(original))continue;
  assignments=trial;matches.push({eventId:str(event.id),name:str(event.name)});
 }
 return {assignments,matches,unmatched:candidates.length-matches.length};
}
