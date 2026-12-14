import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {readPlannerData,distinctRecords} from './backup-planner.ts';
import {weeklyTimetable} from './planner-calendar.ts';
export type TemplateEntry={subjectId:string;minutes:number};
export type TemplateSlot={key:string;day:number;title:string;start:number;end:number;entries:TemplateEntry[]|null};
function templateSlots(settings:LegacyStudySnapshot['settings']){
 const raw=settings.customStudyTimetable;
 if(raw===undefined)return {};
 return isRecord(raw)&&isRecord(raw.slots)?raw.slots:null;
}
export function readTemplateEntries(value:unknown):TemplateEntry[]|null{
 if(value===undefined)return [];
 if(!Array.isArray(value)||value.length>100)return null;
 const result:TemplateEntry[]=[],seen=new Set<string>();
 for(const row of value){
  if(!isRecord(row)||typeof row.subjectId!=='string'||!row.subjectId||seen.has(row.subjectId)||typeof row.minutes!=='number'||!Number.isInteger(row.minutes)||row.minutes<5||row.minutes>1440)return null;
  seen.add(row.subjectId);result.push({subjectId:row.subjectId,minutes:row.minutes});
 }
 return result;
}
export function readCustomStudyTemplate(settings:LegacyStudySnapshot['settings'],data:Pick<ReturnType<typeof readPlannerData>,'events'>):TemplateSlot[]|null{
 const slots=templateSlots(settings);if(!slots)return null;
 const output:TemplateSlot[]=[],seen=new Set<string>();
 // Weekly recurring blocks only, with their original weekday + event + slot identity.
 for(const event of data.events){
  if(event.date||event.examPeriodId||event.type!=='study')continue;
  for(const slot of event.slots){
   if(!slot.id||slot.end<=slot.start)continue;
   for(const day of slot.days){
    const key=day+'|'+event.id+'|'+slot.id;
    if(seen.has(key))return null;seen.add(key);
    output.push({key,day,title:event.title,start:slot.start,end:slot.end,entries:readTemplateEntries(slots[key])});
   }
  }
 }
 return output.sort((a,b)=>a.day-b.day||a.start-b.start);
}
export type TemplateChange={key:string;entries:TemplateEntry[]};
export function saveCustomStudyTemplate(snapshot:LegacyStudySnapshot,key:string,entries:TemplateEntry[]){
 return saveCustomStudyTimetable(snapshot,[{key,entries}]);
}

export function saveCustomStudyTimetable(snapshot:LegacyStudySnapshot,changes:readonly TemplateChange[]):{snapshot:LegacyStudySnapshot}|{error:string}{
 const slots=templateSlots(snapshot.settings);
 if(!slots)return {error:'Saved custom study timetable needs recovery.'};
 if(!Array.isArray(changes)||!changes.length||changes.length>500)return {error:'Choose the recurring study blocks to save.'};
 const data=readPlannerData(snapshot);
 const durations=new Map<string,number>(),ambiguous=new Set<string>();
 for(const [index,day] of weeklyTimetable(data).entries())for(const segment of day){
  if(segment.event.type!=='study')continue;
  const slot=segment.event.slots.find(slot=>slot.index===segment.slotIndex&&slot.id&&slot.end>slot.start);
  if(!slot)continue;
  const key=index+'|'+segment.eventId+'|'+slot.id;
  if(durations.has(key))ambiguous.add(key);
  durations.set(key,segment.end-segment.start);
 }
 const subjects=new Set(distinctRecords(snapshot.subjects).filter(s=>s.active!==false).map(s=>s.id));
 const nextSlots={...slots},seen=new Set<string>();
 for(const change of changes){
  if(!isRecord(change)||typeof change.key!=='string'||seen.has(change.key)||ambiguous.has(change.key))
   return {error:'Review the selected recurring study blocks.'};
  const {key}=change,duration=durations.get(key);
  const previous=readTemplateEntries(slots[key]),next=readTemplateEntries(change.entries);
  if(duration===undefined||!previous||!next||next.some(entry=>!subjects.has(entry.subjectId))||next.reduce((sum,entry)=>sum+entry.minutes,0)>duration)
   return {error:'Choose a valid recurring study block and unique subjects within its duration.'};
  seen.add(key);
  if(next.length)nextSlots[key]=next;else delete nextSlots[key];
 }
 const root=isRecord(snapshot.settings.customStudyTimetable)?snapshot.settings.customStudyTimetable:{};
 return {snapshot:{...snapshot,settings:{...snapshot.settings,customStudyTimetable:{...root,slots:nextSlots}}}};
}

export function fillTimetableAllocations(slots:readonly TemplateSlot[],rows:Readonly<Record<string,TemplateEntry[]>>,pool:readonly {id:string}[]){
 if(!pool.length)return {};
 const filled:Record<string,TemplateEntry[]>={};
 let cursor=0;
 for(const block of slots){
  if((rows[block.key]??block.entries)?.length||block.entries===null)continue;
  const duration=block.end-block.start;
  if(duration<5)continue;
  const count=Math.max(1,Math.min(pool.length,Math.floor(duration/30)));
  const minutes=Math.floor(duration/count/5)*5;
  filled[block.key]=Array.from({length:count},()=>({subjectId:pool[cursor++%pool.length]!.id,minutes}));
 }
 return filled;
}


/** Bulk edit only compatible recurring slots. Unknown/out-of-scope entries stay intact. */
export function updateCustomStudyTemplate(snapshot:LegacyStudySnapshot,action:'fill-empty'|'clear'): {snapshot:LegacyStudySnapshot}|{error:string}{
 const slots=templateSlots(snapshot.settings);
 const blocks=readCustomStudyTemplate(snapshot.settings,readPlannerData(snapshot));
 if(!slots||!blocks||blocks.some(b=>b.entries===null))return {error:'Saved custom study timetable needs recovery.'};
 const active=distinctRecords(snapshot.subjects).filter(s=>s.active!==false&&typeof s.name==='string'&&s.name.trim());
 const exam=active.filter(s=>s.examSubject!==false),pool=exam.length?exam:active;
 if(action==='fill-empty'&&!pool.length)return {error:'Add an active subject before filling study blocks.'};
 const next={...slots};
 const fill=action==='fill-empty'?fillTimetableAllocations(blocks,{},pool):{};
 const clearKeys=action==='clear'?blocks.filter(block=>!!block.entries?.length).map(block=>block.key):[];
 if(!Object.keys(fill).length&&!clearKeys.length)return {error:action==='clear'?'No recurring allocations to clear.':'No empty recurring study blocks to fill.'};
 for(const key of clearKeys)delete next[key];
 Object.assign(next,fill);
 const previous=isRecord(snapshot.settings.customStudyTimetable)?snapshot.settings.customStudyTimetable:{};
 return {snapshot:{...snapshot,settings:{...snapshot.settings,customStudyTimetable:{...previous,slots:next}}}};
}
