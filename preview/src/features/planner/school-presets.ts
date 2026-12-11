import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {readDate} from './planner-model.ts';
type Row=Readonly<Record<string,unknown>>;
type Preset={id:string;name:string;type:'study'|'meal'|'activity';years:string[]|null;slots:{days:number[];start:string;end:string}[];details?:string};
// Exact year-specific presets from the frozen legacy school registry.
const presets:Preset[]=[
 {id:'evening-study',name:'Evening Study',type:'study',years:['3rd','5th','6th'],slots:[{days:[0,1,3],start:'16:15',end:'17:30'},{days:[4],start:'16:15',end:'19:00'}],details:'In-school supervised study.'},
 {id:'school-dinner',name:'School Dinner',type:'meal',years:['3rd','5th','6th'],slots:[{days:[0,1,3],start:'17:30',end:'18:15'}]},
 {id:'late-study-3rd',name:'Late Study',type:'study',years:['3rd'],slots:[{days:[0,1,3],start:'18:15',end:'19:45'}],details:'In-school supervised study.'},
 {id:'late-study-senior',name:'Late Study',type:'study',years:['5th','6th'],slots:[{days:[0,1,3],start:'18:15',end:'21:00'}],details:'In-school supervised study.'},
 {id:'saturday-study',name:'Saturday Study',type:'study',years:['3rd','5th','6th'],slots:[{days:[5],start:'09:30',end:'12:30'}],details:'In-school supervised study.'},
 {id:'strength-conditioning',name:'Morning Strength and Conditioning',type:'activity',years:null,slots:[{days:[0,1,2,3,4],start:'07:00',end:'08:15'}]},
];
const str=(v:unknown)=>typeof v==='string'?v:'';
const rows=(v:unknown):Row[]=>Array.isArray(v)?v.filter(isRecord):[];
function available(snapshot:LegacyStudySnapshot){
 return snapshot.settings.schoolId==='st-andrews-college'?presets.filter(p=>!p.years||p.years.includes(str(snapshot.settings.yearGroup))):[];
}
function decodeSlots(event:Row,preset:Preset){
 if(event.type!==preset.type||event.date||event.examPeriodId||!Array.isArray(event.slots)||!event.slots.length)return null;
 const slots=rows(event.slots),days=new Set<number>(),ids=new Set<string>(),spans=new Set<string>();
 if(slots.length!==event.slots.length)return null;
 for(const slot of slots){
  const def=preset.slots.find(s=>s.start===slot.start&&s.end===slot.end);
  const id=str(slot.id);
  const span=String(slot.start)+'|'+String(slot.end);
  if(!def||!id||ids.has(id)||spans.has(span)||!Array.isArray(slot.days)||!slot.days.length)return null;
  ids.add(id);spans.add(span);
  for(const d of slot.days){
   if(typeof d!=='number'||!def.days.includes(d)||days.has(d))return null;
   days.add(d);
  }
 }
 return {slots,days:[...days].sort((a,b)=>a-b)};
}
export type SchoolPresetView=Preset&{enabledDays:number[]|null};
export function readSchoolPresets(snapshot:LegacyStudySnapshot):SchoolPresetView[]{
 return available(snapshot).map(p=>{
  const matches=rows(snapshot.events).filter(e=>e.presetKey===p.id);
  const event=matches[0];
  return {...p,enabledDays:matches.length>1?null:event?decodeSlots(event,p)?.days??null:[]};
 });
}
export type SchoolPresetCommand={kind:'set-school-preset';presetId:string;days:number[]};
export function applySchoolPreset(snapshot:LegacyStudySnapshot,command:SchoolPresetCommand,today:string):{snapshot:LegacyStudySnapshot;changedEventIds:string[]}|{error:string}{
 const preset=available(snapshot).find(p=>p.id===command.presetId);
 if(!readDate(today)||!preset||!Array.isArray(command.days)||new Set(command.days).size!==command.days.length||command.days.some(d=>!Number.isInteger(d)||!preset.slots.some(s=>s.days.includes(d))))return {error:'Choose valid days for an available school preset.'};
 if(snapshot.events!==undefined&&(!Array.isArray(snapshot.events)||snapshot.events.some(e=>!isRecord(e))))return {error:'Saved timetable needs recovery.'};
 const events=rows(snapshot.events),matches=events.filter(e=>e.presetKey===preset.id),old=matches[0];
 if(events.some(e=>!str(e.id))||new Set(events.map(e=>e.id)).size!==events.length||matches.length>1)return {error:'Timetable event identities need recovery.'};
 const previous=old?decodeSlots(old,preset):{slots:[],days:[]};
 if(!previous)return {error:'School preset data needs recovery before editing.'};
 if(old&&!command.days.length){
  if(rows(snapshot.reminders).some(r=>r.eventId===old.id&&r.dismissed!==true&&(!readDate(r.targetDate)||str(r.targetDate)>=today)))return {error:'Dismiss upcoming reminders before removing this school event.'};
  return {snapshot:{...snapshot,events:events.filter(e=>e!==old)},changedEventIds:[]};
 }
 if(!command.days.length)return {error:'No preset days are selected.'};
 const desired=preset.slots.flatMap(s=>{const days=s.days.filter(d=>command.days.includes(d));return days.length?[{...s,days}]:[];});
 const slots=desired.map(s=>{const prior=previous.slots.find(p=>p.start===s.start&&p.end===s.end);return {...prior,id:prior?.id??crypto.randomUUID(),...s};});
 const id=str(old?.id)||crypto.randomUUID();
 const item={...old,id,type:preset.type,name:old?.name??preset.name,subjectId:old?.subjectId??'',teacher:old?.teacher??'',inSchool:true,
  color:old?.color??(preset.type==='study'?'#1F8A7A':preset.type==='meal'?'#FFC53D':'#335CFF'),details:old?.details??preset.details??'',date:'',
  skipDates:old?.skipDates??[],presetKey:preset.id,...(preset.type==='study'?{studyKind:'supervised',skippable:false}:{}),slots};
 return {snapshot:{...snapshot,events:old?events.map(e=>e===old?item:e):[...events,item]},changedEventIds:[id]};
}


export function matchSchoolPresets(snapshot:LegacyStudySnapshot):{eventId:string;name:string;presetId:string}[]{
 const events=rows(snapshot.events),result:{eventId:string;name:string;presetId:string}[]=[];
 for(const preset of available(snapshot)){
  if(events.some(e=>e.presetKey===preset.id))continue;
  const candidates=events.filter(e=>!e.presetKey&&!e.periodBased&&!e.replacesEventId&&!e.replacesDate&&!e.autoGenerated&&e.inSchool===true
   &&!events.some(other=>other.replacesEventId===e.id)
   &&(preset.type!=='study'||e.studyKind==='supervised'||e.studyKind==null&&e.skippable===false)
   &&!!decodeSlots(e,preset));
  if(candidates.length!==1)continue;
  const event=candidates[0]!;
  if(!str(event.id)||result.some(r=>r.eventId===event.id))continue;
  result.push({eventId:str(event.id),name:str(event.name),presetId:preset.id});
 }
 return result;
}
