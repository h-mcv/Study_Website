import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {readDate} from '../planner/planner-model.ts';
import {isPracticeMethodId} from './subject-practice-methods.ts';
import {decodeMaterialCheck,type MaterialCheck,type DatedMaterialCheck} from './material-self-check.ts';
import {type ActivityKind} from './study-activities.ts';
const kinds:readonly ActivityKind[]=['homework','coursework','flashcard-review','flashcard-create','flashcard-audit','chapter-review','saved-practice','material-question','topic-review','exam-prep','manual'];
const measuredKinds:readonly ActivityKind[]=['flashcard-create','flashcard-audit','chapter-review','topic-review','exam-prep'];
export type ActivityMeasurement={id:string;kind:ActivityKind;subjectId:string;plannedMinutes:number;timingBaseMinutes?:number;timingLimited?:true;observedMs:number;outcome:'finished'|'skipped';practiceMethod?:string;materialCheck?:MaterialCheck};
export type ActivityLogRow={title:string;outcome:'finished'|'skipped';measurement?:ActivityMeasurement;reviewId?:string;interrupted?:true};
const text=(x:unknown,max:number):x is string=>typeof x==='string'&&x.length<=max;
export function decodeActivityMeasurement(v:unknown):ActivityMeasurement|null{
 if(!isRecord(v)||!text(v.id,500)||!v.id.trim()||!kinds.includes(v.kind as ActivityKind)||!text(v.subjectId,200)||typeof v.plannedMinutes!=='number'||!Number.isFinite(v.plannedMinutes)||v.plannedMinutes<1||v.plannedMinutes>480||typeof v.observedMs!=='number'||!Number.isFinite(v.observedMs)||v.observedMs<0||v.observedMs>86400000||!(v.outcome==='finished'||v.outcome==='skipped'))return null;
 if(v.timingBaseMinutes!==undefined&&(typeof v.timingBaseMinutes!=='number'||!Number.isFinite(v.timingBaseMinutes)||v.timingBaseMinutes<1||v.timingBaseMinutes>480)||v.timingLimited!==undefined&&v.timingLimited!==true)return null;
 if(v.practiceMethod!==undefined&&(v.kind!=='chapter-review'||v.outcome!=='finished'||!isPracticeMethodId(v.practiceMethod)))return null;
 const materialCheck=v.materialCheck===undefined?undefined:decodeMaterialCheck(v.materialCheck);
 if(v.materialCheck!==undefined&&(!materialCheck||v.kind!=='material-question'||v.outcome!=='finished'||!v.id.startsWith('material:')))return null;
 return {id:v.id,kind:v.kind as ActivityKind,subjectId:v.subjectId,plannedMinutes:v.plannedMinutes,...(typeof v.timingBaseMinutes==='number'?{timingBaseMinutes:v.timingBaseMinutes}:{}),...(v.timingLimited===true?{timingLimited:true as const}:{}),observedMs:v.observedMs,outcome:v.outcome,...(typeof v.practiceMethod==='string'?{practiceMethod:v.practiceMethod}:{}),...(materialCheck?{materialCheck}:{})};
}
export function decodeActivityMeasurements(raw:unknown,taskMs:number):ActivityMeasurement[]|null{
 if(!Array.isArray(raw)||raw.length>200||!Number.isFinite(taskMs)||taskMs<0)return null;
 const rows:ActivityMeasurement[]=[],ids=new Set<string>();let sum=0;
 for(const value of raw){
  const row=decodeActivityMeasurement(value);
  if(!row||ids.has(row.id))return null;
  ids.add(row.id);sum+=row.observedMs;rows.push(row);
 }
 return sum<=taskMs+1?rows:null;
}
export function activityMeasurement(activity:{id:string;kind:ActivityKind;subjectId:string;minutes:number;timingBaseMinutes?:number;timingLimited?:true},observedMs:number,outcome:'finished'|'skipped',practiceMethod?:string,materialCheck?:MaterialCheck){
 return decodeActivityMeasurement({id:activity.id,kind:activity.kind,subjectId:activity.subjectId,plannedMinutes:activity.minutes,...(activity.timingBaseMinutes!==undefined?{timingBaseMinutes:activity.timingBaseMinutes}:{}),...(activity.timingLimited?{timingLimited:true}:{}),observedMs,outcome,...(practiceMethod?{practiceMethod}:{}),...(materialCheck?{materialCheck}:{})});
}
export type ActivityTiming={kind:ActivityKind;samples:number;sessions:number;factor:number};
/** Conservative estimates from recent finished timer activities. Time on a
 * timer is not observed attention or proof of success. Keep homework estimates,
 * question-specific budgets and review scheduling under their original owners. */
export function readActivityTiming(snapshot:LegacyStudySnapshot):ActivityTiming[]{
 if(!Array.isArray(snapshot.studySessionLog))return [];
 const groups=new Map<ActivityKind,{ratios:number[];sessions:Set<string>}>();
 const recent=snapshot.studySessionLog.slice(-100);
 const counts=new Map<string,number>();
 for(const row of recent)if(isRecord(row)&&typeof row.id==='string')counts.set(row.id,(counts.get(row.id)??0)+1);
 for(const row of recent){
  if(!isRecord(row)||typeof row.id!=='string'||counts.get(row.id)!==1||typeof row.durationMinutes!=='number'||!Number.isFinite(row.durationMinutes)||row.durationMinutes<0||row.durationMinutes>1440)continue;
  const activities=decodeActivityMeasurements(row.learningActivitiesV1,row.durationMinutes*60000+30000);
  if(!activities)continue;
  for(const a of activities){
   if(a.outcome!=='finished'||!measuredKinds.includes(a.kind)||a.observedMs<60000||a.timingLimited)continue;
   const group=groups.get(a.kind)??{ratios:[],sessions:new Set<string>()};
   group.ratios.push(Math.max(.5,Math.min(2,a.observedMs/60000/(a.timingBaseMinutes??a.plannedMinutes))));
   group.sessions.add(row.id);groups.set(a.kind,group);
  }
 }
 const timing:ActivityTiming[]=[];
 for(const [kind,g] of groups){
  if(g.ratios.length<5||g.sessions.size<3)continue;
  const sorted=g.ratios.sort((a,b)=>a-b),mid=Math.floor(sorted.length/2),median=sorted.length%2?sorted[mid]!:(sorted[mid-1]!+sorted[mid]!)/2;
  const weight=sorted.length/(sorted.length+10);
  timing.push({kind,samples:sorted.length,sessions:g.sessions.size,factor:Math.max(.75,Math.min(1.5,1+(median-1)*weight))});
 }
 return timing;
}

export type ActivityRecency={id:string;subjectId:string;kind:ActivityKind;date:string;practiceMethod?:string;methodDate?:string;materialCheck?:DatedMaterialCheck};
/** Project only explicit finished activities from valid saved sessions. This
 * indicates recent work, not recall accuracy, mastery or completion of homework. */
export function readActivityRecency(snapshot:LegacyStudySnapshot):ActivityRecency[]{
 if(!Array.isArray(snapshot.studySessionLog))return [];
 const recent=snapshot.studySessionLog.slice(-100);
 const counts=new Map<string,number>(),latest=new Map<string,ActivityRecency>();
 for(const row of recent)if(isRecord(row)&&typeof row.id==='string')counts.set(row.id,(counts.get(row.id)??0)+1);
 for(const row of recent){
  if(!isRecord(row)||typeof row.id!=='string'||counts.get(row.id)!==1||!readDate(row.date)||typeof row.date!=='string'||typeof row.durationMinutes!=='number'||!Number.isFinite(row.durationMinutes)||row.durationMinutes<0||row.durationMinutes>1440)continue;
  const activities=decodeActivityMeasurements(row.learningActivitiesV1,row.durationMinutes*60000+30000);
  if(!activities)continue;
  for(const a of activities){
   if(a.outcome!=='finished'||!['chapter-review','topic-review','material-question','flashcard-create','flashcard-audit'].includes(a.kind)||a.observedMs<60000)continue;
   const key=JSON.stringify([a.id,a.subjectId,a.kind]),old=latest.get(key);
   const date=!old||row.date>old.date?row.date:old.date;
   const newerMethod=a.practiceMethod&&(!old?.methodDate||row.date>=old.methodDate);
   const check=a.materialCheck&&(!old?.materialCheck||row.date>=old.materialCheck.date)?{...a.materialCheck,date:row.date}:old?.materialCheck;
   latest.set(key,{id:a.id,subjectId:a.subjectId,kind:a.kind,date,...(check?{materialCheck:check}:{}),...(newerMethod?{practiceMethod:a.practiceMethod!,methodDate:row.date}:old?.practiceMethod&&old.methodDate?{practiceMethod:old.practiceMethod,methodDate:old.methodDate}:{})});
  }
 }
 return [...latest.values()];
}

/** Oral, listening and lesson practice shares the study session log. It is not a
 * rated guided session, so it must not dilute the planner's workload check-in. */
export function isPracticeOnly(row:unknown){
 const activities=(row as {learningActivitiesV1?:unknown}|null)?.learningActivitiesV1;
 return Array.isArray(activities)&&activities.length>0&&activities.every((a:unknown)=>{
  const activity=a as {kind?:unknown;id?:unknown}|null;
  return activity?.kind==='manual'&&typeof activity.id==='string'&&/^(oral|listening|lesson):/.test(activity.id);
 });
}
