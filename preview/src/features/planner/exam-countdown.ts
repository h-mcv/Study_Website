import { dateKey, daysTo } from '../../../../study-prep/model.js';
import { addDays, readDate, type PlannerData } from './planner-model.ts';

export function countdown(date: string, today: string = dateKey()) {
  if (!readDate(date) || !readDate(today)) throw new Error('Choose a valid calendar date.');
  const days = daysTo(date,today);
  return { days, weeks: Math.floor(Math.max(0,days)/7), extraDays: Math.max(0,days)%7,
    status: days < 0 ? 'past' as const : days === 0 ? 'today' as const : 'upcoming' as const };
}

export function revisionMilestones(date: string, today: string = dateKey()) {
  countdown(date,today);
  // Suggested, optional dates; never presented as official deadlines.
  return [{before:28,label:'Review topic coverage'},{before:14,label:'Practise mixed questions'},{before:7,label:'Review mistakes and check exam arrangements'}]
    .map(item=>({...item,date:addDays(date,-item.before)}))
    .filter(item=>Boolean(readDate(item.date))&&item.date>=today);
}

export function nextPersonalExam(data: PlannerData, today: string = dateKey()) {
  if(!readDate(today))throw new Error('Choose a valid calendar date.');
  const candidates = data.exams.flatMap(period => [
    ...(period.start && readDate(period.start) ? [{id:JSON.stringify([period.id,'start']),title:period.name+' begins',date:period.start,start:null as number|null,kind:'period' as const}] : []),
    ...period.sittings.filter(sitting=>Boolean(readDate(sitting.date))).map(sitting=>({
      id:JSON.stringify([period.id,sitting.id]),title:sitting.subject+' · '+period.name,date:sitting.date,start:sitting.start,kind:'sitting' as const
    }))
  ]).filter(item=>item.date>=today);
  candidates.sort((a,b)=>a.date.localeCompare(b.date)||
    Number(a.kind==='period')-Number(b.kind==='period')||(a.start??1440)-(b.start??1440)||a.id.localeCompare(b.id));
  const next=candidates[0];
  return next?{...next,...countdown(next.date,today)}:null;
}
