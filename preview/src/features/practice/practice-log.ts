import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {decodeActivityMeasurements} from '../learning/activity-history.ts';
import {readDate} from '../planner/planner-model.ts';
import {plannerClock} from '../planner/self-study-automation.ts';
import type {PlannerRepository} from '../planner/planner-repository.ts';

/** Oral, listening and lesson practice is saved in the original study session
 * log, the same record Study Mode writes, so no new storage shape is needed.
 * The activity id names what was practised. */
export type PracticeKind='oral'|'listening'|'lesson';
export type PracticeEntry={kind:PracticeKind;key:string;ms:number;subjectId?:string;sessionId?:string};
export type PracticeRecord={date:string;minutes:number;kind:PracticeKind;key:string};

/** Anything shorter is a misclick, not a study session. */
export const MIN_PRACTICE_MS=60_000;
const MAX_PRACTICE_MS=4*3_600_000;
const kinds:readonly string[]=['oral','listening','lesson'];
const validKey=(key:string)=>/^[A-Za-z0-9][A-Za-z0-9 ._/:-]{0,400}$/.test(key);

export function practiceCommand(entry:PracticeEntry,date:string){
 if(!kinds.includes(entry.kind)||!validKey(entry.key)||!Number.isFinite(entry.ms)||entry.ms<MIN_PRACTICE_MS)return null;
 const ms=Math.min(MAX_PRACTICE_MS,Math.round(entry.ms)),minutes=Math.max(1,Math.round(ms/60_000));
 return {kind:'save-study-session' as const,sessionId:entry.sessionId??crypto.randomUUID(),date,
  // The log keeps whole minutes; never claim more observed time than the row holds.
  taskMs:minutes*60_000,rating:null,taskIds:[],topicIds:[],
  activities:[{id:entry.kind+':'+entry.key,kind:'manual' as const,subjectId:(entry.subjectId??'').slice(0,200),
   plannedMinutes:Math.min(480,minutes),observedMs:Math.min(ms,minutes*60_000),outcome:'finished' as const}]};
}

export type PracticeSaved={ok:true}|{ok:false;message:string};

export async function logPractice(repository:PlannerRepository,entry:PracticeEntry,today=()=>plannerClock().date):Promise<PracticeSaved>{
 const command=practiceCommand(entry,today());
 if(!command)return {ok:false,message:'Practise for at least a minute before saving it.'};
 // A second attempt covers another tab saving in between. The same session id
 // makes a repeat harmless if the first write did arrive.
 for(let attempt=0;attempt<2;attempt++){
  const read=await repository.load();
  if(read.status!=='ready')return {ok:false,message:'Your study record could not be loaded, so nothing was changed.'};
  const result=await repository.commit(read.revision,command);
  if(result.status==='saved')return {ok:true};
  if(result.status==='conflict')continue;
  return {ok:false,message:result.status==='rejected'?result.message:result.status==='unconfirmed'
   ?'The save was not confirmed. Refresh the page before trying again.':'The practice could not be saved.'};
 }
 return {ok:false,message:'Your study record changed elsewhere. Refresh the page and try again.'};
}

export function readPractice(snapshot:LegacyStudySnapshot,kind:PracticeKind):PracticeRecord[]{
 const log=Array.isArray(snapshot.studySessionLog)?snapshot.studySessionLog:[];
 const records:PracticeRecord[]=[];
 for(const row of log.slice(-500)){
  if(!isRecord(row)||typeof row.date!=='string'||!readDate(row.date)||typeof row.durationMinutes!=='number'
    ||!Number.isFinite(row.durationMinutes)||row.durationMinutes<0||row.durationMinutes>1440)continue;
  for(const activity of decodeActivityMeasurements(row.learningActivitiesV1,row.durationMinutes*60_000+30_000)??[]){
   if(activity.kind!=='manual'||!activity.id.startsWith(kind+':'))continue;
   records.push({date:row.date,minutes:Math.max(1,Math.round(activity.observedMs/60_000)),kind,key:activity.id.slice(kind.length+1)});
  }
 }
 return records.reverse();
}
