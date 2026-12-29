import {isRecord} from '../../data/legacy-snapshot.ts';
import {advanceStudyMode,type StudyModeSession} from '../planner/study-mode.ts';
import {decodeActivityMeasurement,type ActivityLogRow} from './activity-history.ts';
import {readDate} from '../planner/planner-model.ts';
import type {StudyActivity} from './study-activities.ts';
export type StudyCheckpoint={version:1;date:string;session:StudyModeSession;wallSavedAt:number;scheduledDeadline:number|null;activityId:string|null;materialIdentity?:{reviewedAt:number;scopeKey:string};reviewId:string;handled:string[];sinceBreak:number;scope:string;allowUntracked:boolean;taskIds:string[];topicIds:string[];rating:'good'|'ok'|'bad'|'';activityLog:ActivityLogRow[];
 /** Activities picked from Practise, in order. */
 queue?:string[]};
const DAY=86400000;
const str=(v:unknown,max=500):v is string=>typeof v==='string'&&v.length<=max;
const number=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const ids=(v:unknown):v is string[]=>Array.isArray(v)&&v.length<=500&&v.every(s=>str(s,500)&&!!s)&&new Set(v).size===v.length;
export function studyCheckpointKey(owner:string,brand:string){
 if(!owner.trim()||owner.length>200||!['lc','jc','hub'].includes(brand))return null;
 return 'study-mode-checkpoint-v1:'+encodeURIComponent(brand)+':'+encodeURIComponent(owner);
}
function validMaterialIdentity(value:unknown){
 if(!isRecord(value)||!Number.isSafeInteger(value.reviewedAt)||!number(value.reviewedAt,0,8640000000000000)||!str(value.scopeKey,26000))return false;
 try{const parsed:unknown=JSON.parse(value.scopeKey);return Array.isArray(parsed)&&parsed.length<=20&&parsed.every(id=>str(id,200)&&!!id.trim())&&new Set(parsed).size===parsed.length&&JSON.stringify([...parsed].sort())===value.scopeKey;}catch{return false;}
}
export function checkpointActivityMatches(checkpoint:StudyCheckpoint,activity:StudyActivity){
 if(checkpoint.activityId!==activity.id)return false;
 if(activity.kind!=='material-question')return checkpoint.materialIdentity===undefined;
 const identity=checkpoint.materialIdentity;
 // A legacy timer may be recovered, but not an unbound question whose scope
 // could have changed since the student originally selected it.
 return !!identity&&identity.reviewedAt===activity.materialReviewedAt&&identity.scopeKey===activity.materialScopeKey;
}
export function decodeStudyCheckpoint(raw:unknown):StudyCheckpoint|null{
 if(!isRecord(raw)||raw.version!==1||!readDate(raw.date)||!number(raw.wallSavedAt,0,8640000000000000)||!(raw.scheduledDeadline===null||number(raw.scheduledDeadline,Math.max(0,raw.wallSavedAt-DAY),raw.wallSavedAt+14400000))||!(raw.activityId===null||str(raw.activityId))||!str(raw.reviewId,100)||!ids(raw.handled)||!number(raw.sinceBreak,0,DAY)||!str(raw.scope,200)||typeof raw.allowUntracked!=='boolean'||!ids(raw.taskIds)||!ids(raw.topicIds)||raw.taskIds.length>100||raw.topicIds.length>100||!['','good','ok','bad'].includes(String(raw.rating))||!Array.isArray(raw.activityLog)||raw.activityLog.length>500||raw.queue!==undefined&&!ids(raw.queue))return null;
 if(raw.materialIdentity!==undefined&&(typeof raw.activityId!=='string'||!raw.activityId.startsWith('material:')||!validMaterialIdentity(raw.materialIdentity)))return null;
 const s=raw.session;
 if(!isRecord(s)||!str(s.id,128)||!s.id||!['task','deciding','break','review'].includes(String(s.phase))||!number(s.startedAt,-DAY,1e15)||!number(s.observedAt,s.startedAt,s.startedAt+DAY)||!number(s.phaseStartedAt,s.startedAt,s.observedAt)||!(s.endAt===null||number(s.endAt,s.observedAt,s.startedAt+DAY))||!number(s.taskMs,0,DAY)||!number(s.breakMs,0,DAY)||s.taskMs+s.breakMs>s.observedAt-s.startedAt+1||!Number.isSafeInteger(s.completedTasks)||!number(s.completedTasks,0,500)||typeof s.scheduled!=='boolean'||(s.adaptive!==undefined&&typeof s.adaptive!=='boolean')||(s.pausedTaskMs!==undefined&&(!number(s.pausedTaskMs,0,s.taskMs)||!['task','break'].includes(String(s.phase))))||!Array.isArray(s.plannedItems)||s.plannedItems.length>200)return null;
 if(s.scheduled&&(s.endAt===null||raw.scheduledDeadline===null)||!s.scheduled&&raw.scheduledDeadline!==null)return null;
 for(const item of s.plannedItems)if(!isRecord(item)||!str(item.id,200)||!str(item.subjectId,200)||!str(item.label)||!str(item.loggedLabel)||!Number.isSafeInteger(item.minutes)||!number(item.minutes,1,1440)||typeof item.logged!=='boolean'||(item.linked!==undefined&&typeof item.linked!=='boolean')||(item.learningActivityId!==undefined&&!str(item.learningActivityId)))return null;
 for(const row of raw.activityLog){
  if(!isRecord(row)||!str(row.title)||!(row.outcome==='finished'||row.outcome==='skipped')||row.reviewId!==undefined&&(!str(row.reviewId,128)||!row.reviewId)||row.interrupted!==undefined&&(row.interrupted!==true||row.outcome!=='skipped'))return null;
  if(row.measurement!==undefined){const measurement=decodeActivityMeasurement(row.measurement);if(!measurement||measurement.outcome!==row.outcome)return null;}
 }
 // Only bounded, validated checkpoint fields are accepted. No original
 // question, uploaded image, AI response or draft is persisted here.
 return raw as unknown as StudyCheckpoint;
}
export function restoreStudyCheckpoint(raw:unknown,date:string,monotonicNow:number,wallNow:number){
 const c=decodeStudyCheckpoint(raw);
 if(!c||!number(monotonicNow,0,1e15)||!number(wallNow,0,8640000000000000)||wallNow<c.wallSavedAt||wallNow-c.wallSavedAt>DAY||c.date!==date)return null;
 const old=c.session,shift=monotonicNow-old.observedAt;
 // Preserve elapsed time as observed at the checkpoint, not elapsed wall time
 // while the page was absent. Scheduled sessions cannot extend their real end.
 const remaining=old.endAt===null?null:Math.max(0,old.endAt-old.observedAt);
 const available=remaining===null?null:c.scheduledDeadline===null?remaining:Math.min(remaining,Math.max(0,c.scheduledDeadline-wallNow));
 const session:StudyModeSession={...old,startedAt:old.startedAt+shift,phaseStartedAt:old.phaseStartedAt+shift,observedAt:monotonicNow,endAt:available===null?null:monotonicNow+available};
 return {...c,session:available===0&&session.phase!=='review'?advanceStudyMode(session,'finish',monotonicNow):session};
}
export function readCheckpoint(storage:Pick<Storage,'getItem'>,key:string){
 try{const raw=storage.getItem(key);return raw&&raw.length<=250000?decodeStudyCheckpoint(JSON.parse(raw)):null;}catch{return null;}
}
export function writeCheckpoint(storage:Pick<Storage,'setItem'>,key:string,value:StudyCheckpoint){
 try{const checked=decodeStudyCheckpoint(value),raw=JSON.stringify(checked);if(!checked||raw.length>250000)return false;storage.setItem(key,raw);return true;}catch{return false;}
}
export function clearCheckpoint(storage:Pick<Storage,'removeItem'>,key:string){try{storage.removeItem(key);}catch{/* Browser storage can be unavailable. */}}
