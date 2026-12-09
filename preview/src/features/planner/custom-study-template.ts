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
export function saveCustomStudyTemplate(snapshot:LegacyStudySnapshot,key:string,entries:TemplateEntry[]):{snapshot:LegacyStudySnapshot}|{error:string}{
 const slots=templateSlots(snapshot.settings);
 if(!slots)return {error:'Saved custom study timetable needs recovery.'};
 const data=readPlannerData(snapshot),matches=weeklyTimetable(data).flatMap((day,index)=>day.filter(s=>s.event.type==='study'&&s.event.slots.some(slot=>slot.index===s.slotIndex&&slot.id&&slot.end>slot.start&&key===index+'|'+s.eventId+'|'+slot.id)));
 const block=matches.length===1?matches[0]:undefined;
 const previous=readTemplateEntries(slots[key]),next=readTemplateEntries(entries);
 const subjects=new Set(distinctRecords(snapshot.subjects).filter(s=>s.active!==false).map(s=>s.id));
 if(!block||!previous||!next||next.some(e=>!subjects.has(e.subjectId))||next.reduce((n,e)=>n+e.minutes,0)>block.end-block.start)return {error:'Choose a valid recurring study block and unique subjects within its duration.'};
 const root=isRecord(snapshot.settings.customStudyTimetable)?snapshot.settings.customStudyTimetable:{};
 const nextSlots={...slots,[key]:next};
 return {snapshot:{...snapshot,settings:{...snapshot.settings,customStudyTimetable:{...root,slots:nextSlots}}}};
}
