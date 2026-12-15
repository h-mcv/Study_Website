import {type PlannerData,readDate,addDays} from '../planner/planner-model.ts';
import {freeIntervals} from '../planner/planner-availability.ts';
import {holidayOn} from '../planner/planner-calendar.ts';
import {daysTo} from '../exam-prep/prep-model.ts';
import {type ReviewSummary} from '../flashcards/review-summary.ts';
import {allocateSubjects,examProximity,subjectPriority} from './engine.ts';

type SubjectInput={id:string;name:string;dueMinutes:number;weakness:number|null;days:number|null};
export function weeklySubjectAllocation(data:PlannerData,review:ReviewSummary|undefined,start:string,nowMinute:number,budget:number,selectedIds:readonly string[]){
 if(!readDate(start)||!Number.isInteger(nowMinute)||nowMinute<0||nowMinute>1440||!Number.isSafeInteger(budget)||budget<0||budget>10080||!selectedIds.length||new Set(selectedIds).size!==selectedIds.length)throw Error('Choose a valid week, subjects and available study budget.');
 const selected=selectedIds.map(id=>data.subjects.find(s=>s.id===id));
 if(selected.some(s=>!s))throw Error('A selected subject is unavailable.');
 let freeMinutes=0;
 for(let offset=0;offset<7;offset++){
  const date=addDays(start,offset);
  if(holidayOn(data,date)?.kind==='holiday')continue;
  for(const [a,b] of freeIntervals(data,date))freeMinutes+=Math.max(0,b-Math.max(a,offset===0?nowMinute:0));
 }
 const available=Math.min(freeMinutes,budget);
 const inputs:SubjectInput[]=selected.map(s=>{
  const subject=s!;
  const decks=review?.status==='ready'?review.decks.filter(d=>d.planning?.subjectId===subject.id):[];
  const dueMinutes=decks.reduce((n,d)=>n+(d.planning?.dueMinutes??0),0);
  const classified=decks.reduce((n,d)=>n+(d.planning?.classifiedDue??0),0);
  const weakness=classified?decks.reduce((n,d)=>n+(d.planning?.classifiedDue??0)*(d.planning?.evidenceNeed??0),0)/classified:null;
  const dates=data.exams.flatMap(p=>p.sittings).filter(sitting=>sitting.subjectId===subject.id&&sitting.date>=start).map(sitting=>daysTo(sitting.date,start)).filter(Number.isFinite);
  return {id:subject.id,name:subject.name,dueMinutes,weakness,days:dates.length?Math.min(...dates):null};
 });
 // Without calibrated grades, the grade-gap term is neutral across subjects.
 // Review urgency uses 1/7 of the requested weekly budget as a reference.
 const reference=Math.max(1,available/7);
 const priorities=inputs.map(row=>({id:row.id,priority:subjectPriority(.5,Math.min(1,row.dueMinutes/reference),row.days===null?0:examProximity(row.days),row.weakness??0)}));
 const allocations=allocateSubjects(priorities,available/60).map(row=>({id:row.id,raw:row.hours*60,minutes:Math.floor(row.hours*60)}));
 let remaining=available-allocations.reduce((n,r)=>n+r.minutes,0);
 const remainders=allocations.slice().sort((a,b)=>(b.raw-b.minutes)-(a.raw-a.minutes)||a.id.localeCompare(b.id));
 for(const row of remainders){if(remaining<=0)break;row.minutes++;remaining--;}
 const rows=inputs.map(row=>({...row,minutes:allocations.find(a=>a.id===row.id)!.minutes}));
 return {start,end:addDays(start,6),budget,freeMinutes,available,rows,unallocated:budget-available};
}
