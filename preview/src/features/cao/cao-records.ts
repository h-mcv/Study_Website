import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { readLegacyInsights } from '../insights/legacy-insights.ts';
export type Course={id:string;code:string;name:string;lastYearPoints:number|null;notes:string;order:number};
export type CourseCommand={kind:'save';id?:string;code:string;name:string;lastYearPoints:number|null;notes:string}|{kind:'move';id:string;direction:-1|1;targetId?:string}|{kind:'delete';id:string}|{kind:'favourite';code:string;selected:boolean};
const str=(v:unknown)=>typeof v==='string'?v:'';
function validPoints(v:unknown):v is number{return typeof v==='number'&&Number.isInteger(v)&&v>=0&&v<=625;}
export function readCourses(snapshot:LegacyStudySnapshot){
 const rows=Array.isArray(snapshot.caoCourses)?snapshot.caoCourses:[];
 const count=new Map<string,number>();for(const row of rows)if(isRecord(row)&&typeof row.id==='string')count.set(row.id,(count.get(row.id)??0)+1);
 return rows.flatMap((row,index)=>isRecord(row)&&str(row.id)&&count.get(str(row.id))===1&&str(row.code)&&str(row.name)?[{id:str(row.id),code:str(row.code),name:str(row.name),lastYearPoints:validPoints(row.lastYearPoints)?row.lastYearPoints:null,notes:str(row.notes),order:typeof row.order==='number'&&Number.isFinite(row.order)?row.order:index}]:[]).sort((a,b)=>a.order-b.order);
}
const validCode=(code:unknown):code is string=>typeof code==='string'&&/^[A-Z]{2}\d{3}$/.test(code);
export function readFavourites(snapshot:LegacyStudySnapshot):string[]{return Array.isArray(snapshot.caoFavourites)?[...new Set(snapshot.caoFavourites.filter(validCode))]:[];}
export function readCaoPlan(snapshot:LegacyStudySnapshot){
 const results=readLegacyInsights(snapshot).cao;const last=results[results.length-1]??null;
 const prefs=isRecord(snapshot.settings.studyPreferences)?snapshot.settings.studyPreferences:{};
 return {courses:readCourses(snapshot),result:last,target:validPoints(prefs.pointsTarget)?prefs.pointsTarget:null};
}
export function applyCourseCommand(snapshot:LegacyStudySnapshot,command:CourseCommand):{snapshot:LegacyStudySnapshot}|{error:string}{
 if(command.kind==='favourite'){
  if(!validCode(command.code)||typeof command.selected!=='boolean')return {error:'Invalid course favourite.'};
  if(snapshot.caoFavourites!==undefined&&(!Array.isArray(snapshot.caoFavourites)||snapshot.caoFavourites.some(c=>!validCode(c))))return {error:'Saved favourites need recovery.'};
  const current=readFavourites(snapshot);
  return {snapshot:{...snapshot,caoFavourites:command.selected?[...new Set([...current,command.code])]:current.filter(c=>c!==command.code)}};
 }
 if(snapshot.caoCourses!==undefined&&!Array.isArray(snapshot.caoCourses))return {error:'Saved course choices need recovery.'};
 const rows:unknown[]=Array.isArray(snapshot.caoCourses)?snapshot.caoCourses:[];
 const courses=readCourses(snapshot);
 if(courses.length!==rows.length)return {error:'Some saved course choices need recovery before editing.'};
 const prior=command.id?rows.find(r=>isRecord(r)&&r.id===command.id):null;
 if(command.id&&!isRecord(prior))return {error:'This course is unavailable.'};
 if(command.kind==='save'){
  if(!command.code.trim()||command.code.length>20||!command.name.trim()||command.name.length>200||command.notes.length>3000||command.lastYearPoints!==null&&!validPoints(command.lastYearPoints))return {error:'Enter valid course details.'};
  const code=command.code.trim().toUpperCase();
  if(courses.some(c=>c.id!==command.id&&c.code.trim().toUpperCase()===code))return {error:'This course code is already on the list.'};
  const next={...(isRecord(prior)?prior:{}),id:command.id??crypto.randomUUID(),code,name:command.name.trim(),lastYearPoints:command.lastYearPoints,notes:command.notes.trim(),order:isRecord(prior)?prior.order:Math.max(-1,...courses.map(c=>c.order))+1};
  return {snapshot:{...snapshot,caoCourses:prior?rows.map(r=>r===prior?next:r):[...rows,next]}};
 }
 if(command.kind==='delete'){
  if(!prior)return {error:'This course is unavailable.'};
  return {snapshot:{...snapshot,caoCourses:rows.filter(row=>row!==prior)}};
 }
 if(command.direction!==-1&&command.direction!==1)return {error:'Invalid direction.'};
 const i=courses.findIndex(c=>c.id===command.id),j=command.targetId===undefined?i+command.direction:courses.findIndex(c=>c.id===command.targetId);
 if(i<0||j<0||j>=courses.length||Math.sign(j-i)!==command.direction)return {error:'This choice cannot move further.'};
 const ids=courses.map(c=>c.id);[ids[i],ids[j]]=[ids[j]!,ids[i]!];
 return {snapshot:{...snapshot,caoCourses:rows.map(r=>isRecord(r)?{...r,order:ids.indexOf(str(r.id))}:r)}};
}
