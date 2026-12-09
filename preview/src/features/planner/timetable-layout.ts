import type {Segment} from './planner-model.ts';
export const timetableStyles=[
 {id:'boxes',label:'Boxes'},{id:'outline',label:'Outline'},{id:'monochrome',label:'Monochrome'},{id:'table',label:'Table'},
 {id:'periods',label:'Periods'},{id:'agenda',label:'Agenda'},{id:'day',label:'Day view'},{id:'subject',label:'By subject'},
 {id:'gantt',label:'Timeline'},{id:'clock',label:'Clock'}
] as const;
export type TimetableStyle=(typeof timetableStyles)[number]['id'];
export const defaultTimetableAccent='#E93D82';
export const validTimetableStyle=(value:unknown):value is TimetableStyle=>timetableStyles.some(s=>s.id===value);
export const validTimetableColor=(value:unknown):value is string=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value);
export type TimetableDay={key:string;label:string;date:string|null;slots:Segment[]};
export function timetableBoundaries(days:TimetableDay[],periods:boolean){
 const slots=days.flatMap(d=>d.slots);
 if(!slots.length)return Array.from({length:10},(_,i)=>480+i*60);
 if(periods)return [...new Set(slots.flatMap(s=>[s.start,s.end]))].sort((a,b)=>a-b);
 const start=Math.floor(Math.min(...slots.map(s=>s.start))/60),end=Math.ceil(Math.max(...slots.map(s=>s.end))/60);
 return Array.from({length:end-start+1},(_,i)=>(i+start)*60);
}
export function timetableLanes(slots:Segment[]){
 const ends:number[]=[],placements:{slot:Segment;lane:number}[]=[];
 for(const slot of [...slots].sort((a,b)=>a.start-b.start||a.end-b.end)){
  const open=ends.findIndex(end=>end<=slot.start),lane=open<0?ends.length:open;
  ends[lane]=slot.end;placements.push({slot,lane});
 }
 return {placements,lanes:Math.max(1,ends.length)};
}
export function timetableSegmentKey(day:TimetableDay,slot:Segment){
 return JSON.stringify([day.key,slot.eventId,slot.slotIndex,slot.sourceDate,slot.start,slot.end]);
}
export function timetableDetailId(day:TimetableDay,slot:Segment){return 'planner-event-'+encodeURIComponent(timetableSegmentKey(day,slot));}
export function timetableGroups(days:TimetableDay[]){
 const groups=new Map<string,{name:string;items:{day:TimetableDay;slot:Segment}[]}>();
 for(const day of days)for(const slot of day.slots){
  const key=slot.event.subjectId||slot.eventId;
  const group=groups.get(key)??{name:slot.title,items:[]};
  group.items.push({day,slot});groups.set(key,group);
 }
 return [...groups.values()].sort((a,b)=>a.name.localeCompare(b.name));
}
