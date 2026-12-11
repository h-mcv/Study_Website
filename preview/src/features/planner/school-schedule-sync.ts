import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {matchSchoolClasses} from './school-periods.ts';
import {matchSchoolPresets} from './school-presets.ts';
export type SchoolSyncView={pending:boolean;matches:{eventId:string;name:string;kind:'class'|'preset'}[];unmatchedClasses:number};
export function schoolSyncPreview(snapshot:LegacyStudySnapshot):SchoolSyncView|null{
 const classes=matchSchoolClasses(snapshot);
 if(!classes)return null;
 const presets=matchSchoolPresets(snapshot);
 return {pending:snapshot.settings.needsScheduleSync===true,matches:[...classes.matches.map(m=>({...m,kind:'class' as const})),...presets.map(m=>({eventId:m.eventId,name:m.name,kind:'preset' as const}))],unmatchedClasses:classes.unmatched};
}
export function schoolSyncFingerprint(view:SchoolSyncView){
 return JSON.stringify([view.pending,view.matches.map(m=>[m.eventId,m.kind]),view.unmatchedClasses]);
}
export function applySchoolSync(snapshot:LegacyStudySnapshot,fingerprint:string):{snapshot:LegacyStudySnapshot;changedEventIds:string[]}|{error:string}{
 const preview=schoolSyncPreview(snapshot),classes=matchSchoolClasses(snapshot);
 if(!preview||!classes||typeof fingerprint!=='string'||fingerprint.length>30000||schoolSyncFingerprint(preview)!==fingerprint)return {error:'School timetable matching changed. Reload and review it again.'};
 if(!preview.matches.length&&!preview.pending)return {error:'No eligible matching events were found.'};
 const presets=matchSchoolPresets(snapshot),events=Array.isArray(snapshot.events)?snapshot.events:[];
 return {snapshot:{...snapshot,settings:{...snapshot.settings,periodAssignments:classes.assignments,needsScheduleSync:false},
 events:events.map(event=>{
  if(!isRecord(event))return event;
  if(classes.matches.some(m=>m.eventId===event.id))return {...event,periodBased:true};
  const match=presets.find(m=>m.eventId===event.id);
  return match?{...event,presetKey:match.presetId}:event;
 })},changedEventIds:preview.matches.map(m=>m.eventId)};
}
