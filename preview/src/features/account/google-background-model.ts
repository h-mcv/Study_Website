import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {applyGoogleImport} from './google-import.ts';
import {applyGoogleGradeChanges,readGoogleGrades} from './google-grades.ts';
import type {GoogleActivity,GoogleGrade,GoogleProfile,GoogleTask} from './google-integrations.ts';

export type GoogleConnection={id:string;generation:string;status:'connected'|'reconnect'|'error';updated_at:string;snapshot:Record<string,unknown>};
export type GoogleDiscovery={profile:GoogleProfile;activities:GoogleActivity[];subjects:string[];tasks:GoogleTask[];grades:GoogleGrade[]};
const list=(v:unknown)=>Array.isArray(v)?v.filter(isRecord):[];
const str=(v:unknown)=>typeof v==='string'?v:'';
const normal=(v:unknown)=>str(v).trim().toLowerCase();
const date=(v:unknown)=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v);
const time=(v:unknown)=>typeof v==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const account=(v:unknown)=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
function task(row:Readonly<Record<string,unknown>>):GoogleTask|null{
 if(!str(row.id)||str(row.id).length>500||!str(row.title)||str(row.title).length>160||!date(row.due)||!account(row.accountKey)||(row.provider!=='tasks'&&row.provider!=='classroom'))return null;
 return {id:str(row.id),title:str(row.title),due:str(row.due),source:str(row.source).slice(0,160),provider:row.provider,accountKey:str(row.accountKey)};
}
export function readGoogleConnections(value:unknown):GoogleConnection[]{
 if(!Array.isArray(value))return [];
 return value.slice(0,5).flatMap(row=>isRecord(row)&&typeof row.id==='string'&&typeof row.generation==='string'&&typeof row.updated_at==='string'&&Number.isFinite(Date.parse(row.updated_at))&&['connected','reconnect','error'].includes(str(row.status))&&isRecord(row.snapshot)?[{id:row.id,generation:row.generation,status:row.status as GoogleConnection['status'],updated_at:row.updated_at,snapshot:row.snapshot}]:[]);
}
export function googleDiscovery(connection:GoogleConnection):GoogleDiscovery{
 const raw=connection.snapshot,errors=Array.isArray(raw.errors)?raw.errors:[],ok=(name:string)=>connection.status==='connected'&&!errors.includes(name);
 const profile:GoogleProfile={};
 if(ok('profile')&&isRecord(raw.profile)){
  for(const field of ['firstName','lastName','dob'] as const){const value=raw.profile[field];if(typeof value==='string'&&value.length<=160&&(field!=='dob'||date(value)))profile[field]=value;}
 }
 const activities=ok('activities')?list(raw.activities).slice(0,200).flatMap(row=>{
  if(!str(row.id)||!str(row.series)||!str(row.title)||str(row.title).length>160||!date(row.date)||!time(row.start)||!time(row.end)||str(row.start)>=str(row.end))return [];
  return [{id:str(row.id),series:str(row.series),title:str(row.title),date:str(row.date),start:str(row.start),end:str(row.end)}];
 }):[];
 const classroom=ok('classroom')&&isRecord(raw.classroom)?raw.classroom:{};
 const subjects=Array.isArray(classroom.subjects)?classroom.subjects.filter((v):v is string=>typeof v==='string'&&!!v.trim()&&v.length<=160).slice(0,30):[];
 const tasks=[...list(classroom.tasks),...(ok('tasks')?list(raw.tasks):[])].slice(0,400).flatMap(row=>{const parsed=task(row);return parsed?[parsed]:[];});
 const grades=ok('grades')?list(raw.grades).slice(0,200).flatMap(row=>{
  if(!str(row.id)||str(row.id).length>500||!str(row.title)||str(row.title).length>160||!str(row.course)||str(row.course).length>160||!date(row.date)||typeof row.earned!=='number'||!Number.isFinite(row.earned)||row.earned<0||typeof row.maximum!=='number'||!Number.isFinite(row.maximum)||row.maximum<=0)return [];
  return [{id:str(row.id),title:str(row.title),course:str(row.course),date:str(row.date),earned:row.earned,maximum:row.maximum}];
 }):[];
 return {profile,activities,subjects,tasks,grades};
}
export function googleProfileDefaults(connections:readonly GoogleConnection[],existing:GoogleProfile):GoogleProfile{
 const next={...existing};
 for(const connection of connections){const profile=googleDiscovery(connection).profile;for(const field of ['firstName','lastName','dob'] as const)if(!next[field]&&profile[field])next[field]=profile[field];}
 return next;
}
export function googleTaskKey(task:GoogleTask){return JSON.stringify([task.provider,task.accountKey,task.id]);}
function linkedTask(snapshot:LegacyStudySnapshot,task:GoogleTask){
 return list(snapshot.tasks).some(row=>isRecord(row.googleSource)&&row.googleSource.provider===task.provider&&row.googleSource.id===task.id&&row.googleSource.accountKey===task.accountKey);
}
export function applyBackgroundGoogle(snapshot:LegacyStudySnapshot,connections:readonly GoogleConnection[],today=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Dublin'})){
 if(snapshot.settings.onboarded!==true||!connections.length)return {snapshot};
 const stored=snapshot.settings.googleBackgroundSeen;
 if(stored!==undefined&&(!Array.isArray(stored)||stored.some(item=>typeof item!=='string')))return {error:'Saved Google import history needs review.'} as const;
 const seen=new Set<string>(Array.isArray(stored)?stored:[]);
 const originalSize=seen.size;
 let next=snapshot;
 const subjects=list(snapshot.subjects).filter(row=>row.active!==false);
 const match=(name:string)=>{const matches=subjects.filter(row=>normal(row.name)===normal(name)&&typeof row.id==='string');return matches.length===1?str(matches[0]?.id):'';};
 for(const connection of connections){
  const data=googleDiscovery(connection);
  for(const task of data.tasks){
   if(task.due<today||task.provider==='classroom'&&!match(task.source))continue;
   const key='task:'+googleTaskKey(task),linked=linkedTask(next,task);
   if(!linked&&(seen.has(key)||seen.size>=5000))continue;
   const result=applyGoogleImport(next,{tasks:[task]});
   if('error' in result)continue; // a changed local title/deadline is never overwritten
   if(JSON.stringify((result.snapshot as LegacyStudySnapshot).tasks)!==JSON.stringify(next.tasks))next=result.snapshot;
   if(seen.size<5000)seen.add(key);
  }
  for(const grade of data.grades){
   const prior=readGoogleGrades(next).find(row=>row.id===grade.id),subjectId=prior?.subjectId||match(grade.course);
   const key='grade:'+grade.id;
   if(!subjectId||!prior&&(seen.has(key)||seen.size>=5000))continue;
   const item={...grade,subjectId};
   if(!prior||JSON.stringify(prior)!==JSON.stringify(item)){
    const result=applyGoogleGradeChanges(next,[item]);if('error' in result)continue;
    next=result.snapshot;
   }
   if(seen.size<5000)seen.add(key);
  }
 }
 if(seen.size!==originalSize)next={...next,settings:{...next.settings,googleBackgroundSeen:[...seen]}};
 return {snapshot:next};
}
