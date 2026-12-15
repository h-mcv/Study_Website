import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {readTime} from '../planner/planner-model.ts';

type ClassOccurrence={eventId:string;slotId:string;day:number;start:string;end:string;key:string;protected:boolean};
type ReviewOccurrence=ClassOccurrence&{exactDuplicate:boolean;keep:boolean};
export type DuplicateClassGroup={subjectId:string;subjectName:string;instances:ReviewOccurrence[]};
export type DuplicateCleanup={signature:string;remove:string[]};
export type DuplicateCleanupSave=(command:DuplicateCleanup)=>Promise<boolean>;

function linkedEvents(snapshot:LegacyStudySnapshot){
 const linked=new Set<unknown>();
 for(const field of ['reminders','tasks','events','studySessions'] as const){
  const values=snapshot[field];
  if(values===undefined)continue;
  if(!Array.isArray(values)||values.some(value=>!isRecord(value)))return null;
  for(const entry of values){
   if(!isRecord(entry))continue;
   for(const name of ['eventId','linkedEventId','replacesEventId','blockEventId']){
    if(typeof entry[name]==='string')linked.add(entry[name]);
   }
  }
 }
 if(snapshot.studyPlans!==undefined){
  if(!isRecord(snapshot.studyPlans))return null;
  for(const plan of Object.values(snapshot.studyPlans)){
   if(!isRecord(plan)||!Array.isArray(plan.blocks)||plan.blocks.some(block=>!isRecord(block)))return null;
   for(const block of plan.blocks)if(isRecord(block)&&typeof block.blockEventId==='string')linked.add(block.blockEventId);
  }
 }
 return linked;
}

const occurrenceKey=(eventId:string,slotId:string,day:number)=>JSON.stringify([eventId,slotId,day]);
const timing=(row:ClassOccurrence)=>row.day+'|'+row.start+'|'+row.end;
function usableSlots(slots:unknown){
 if(!Array.isArray(slots))return false;
 const ids=new Set<string>();
 for(const slot of slots){
  if(!isRecord(slot)||typeof slot.id!=='string'||!slot.id||ids.has(slot.id)||!Array.isArray(slot.days)
   ||new Set(slot.days).size!==slot.days.length||slot.days.some(day=>!Number.isInteger(day)||day<0||day>6)
   ||typeof slot.start!=='string'||typeof slot.end!=='string'||readTime(slot.start)===null||readTime(slot.end)===null)return false;
  ids.add(slot.id);
 }
 return true;
}

export function duplicateClassGroups(snapshot:LegacyStudySnapshot):DuplicateClassGroup[]{
 const events=Array.isArray(snapshot.events)?snapshot.events:[],linked=linkedEvents(snapshot);
 const eventCounts=new Map<unknown,number>(),classes=new Map<string,ClassOccurrence[]>();
 for(const event of events)if(isRecord(event))eventCounts.set(event.id,(eventCounts.get(event.id)??0)+1);
 for(const event of events){
  if(!isRecord(event)||event.type!=='class'||typeof event.id!=='string'||!event.id||typeof event.subjectId!=='string'||!event.subjectId||!Array.isArray(event.slots))continue;
  const protectedEvent=!linked||linked.has(event.id)||eventCounts.get(event.id)!==1||!usableSlots(event.slots)||
   Boolean(event.date||event.examPeriodId||event.periodBased===true||event.presetKey||event.replacesEventId||event.replacesDate);
  const items=classes.get(event.subjectId)??[];
  for(const slot of event.slots){
   if(!isRecord(slot)||typeof slot.id!=='string'||typeof slot.start!=='string'||typeof slot.end!=='string'||!Array.isArray(slot.days))continue;
   for(const day of new Set(slot.days)){
    if(!Number.isInteger(day)||day<0||day>6)continue;
    items.push({key:occurrenceKey(event.id,slot.id,day),eventId:event.id,slotId:slot.id,day,start:slot.start,end:slot.end,protected:protectedEvent});
   }
  }
  classes.set(event.subjectId,items);
 }
 const subjects=Array.isArray(snapshot.subjects)?snapshot.subjects:[];
 const groups:DuplicateClassGroup[]=[];
 for(const [subjectId,items] of classes){
  const days=new Map<number,number>(),times=new Map<string,number>(),keep=new Set<string>();
  for(const item of items){
   days.set(item.day,(days.get(item.day)??0)+1);times.set(timing(item),(times.get(timing(item))??0)+1);
   if(item.protected)keep.add(timing(item));
  }
  if(![...days.values()].some(total=>total>1))continue;
  const subject=subjects.find(value=>isRecord(value)&&value.id===subjectId);
  const subjectName=isRecord(subject)&&typeof subject.name==='string'?subject.name:'Class';
  const instances=items.sort((a,b)=>a.day-b.day||a.start.localeCompare(b.start)).map(item=>{
   const time=timing(item),checked=item.protected||!keep.has(time);keep.add(time);
   return {...item,exactDuplicate:(times.get(time)??0)>1,keep:checked};
  });
  groups.push({subjectId,subjectName,instances});
 }
 return groups.sort((a,b)=>a.subjectName.localeCompare(b.subjectName));
}

export function duplicateReviewSignature(groups:DuplicateClassGroup[]){return JSON.stringify(groups);}

export function applyDuplicateClassCleanup(snapshot:LegacyStudySnapshot,command:DuplicateCleanup){
 const groups=duplicateClassGroups(snapshot);
 if(duplicateReviewSignature(groups)!==command.signature)return {error:'Class times changed. Reopen this review before removing any times.'} as const;
 const allowed=new Set(groups.flatMap(group=>group.instances.filter(row=>!row.protected).map(row=>row.key)));
 if(!Array.isArray(snapshot.events)||!Array.isArray(command.remove)||!command.remove.length||new Set(command.remove).size!==command.remove.length||
  command.remove.some(key=>!allowed.has(key)))return {error:'Select available class times to remove.'} as const;
 const remove=new Set(command.remove);
 const selectedEvents=new Set(groups.flatMap(group=>group.instances.filter(row=>remove.has(row.key)).map(row=>row.eventId)));
 const events=snapshot.events.flatMap(event=>{
  if(!isRecord(event)||typeof event.id!=='string'||!selectedEvents.has(event.id)||!Array.isArray(event.slots))return [event];
  const eventId=event.id;
  const slots=event.slots.flatMap(slot=>{
   if(!isRecord(slot)||typeof slot.id!=='string'||!Array.isArray(slot.days))return [slot];
   const slotId=slot.id,days=slot.days.filter(day=>!remove.has(occurrenceKey(eventId,slotId,day)));
   return days.length===slot.days.length?[slot]:days.length?[{...slot,days}]:[];
  });
  return slots.length?[{...event,slots}]:[];
 });
 return {snapshot:{...snapshot,events}};
}
