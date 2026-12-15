import {isRecord} from '../../data/legacy-snapshot.ts';
import type {ExtractedQuestion} from './material-extraction.ts';
import type {Material,SourceQuestion} from './study-materials.ts';
export const MAX_PRIVATE_IMPORT_DRAFTS=144;
export const MAX_PRIVATE_IMPORT_BYTES=3_200_000;
export type PrivateImportIdentity={ownerKey:string;materialId:string;subjectId:string;kind:Material['kind'];createdAt:number};
export type PrivateImportRow={id:string;page:number;row:ExtractedQuestion;sectionIds:string[];minutes:number};
export type PrivateImportRecord={version:1;owner:PrivateImportIdentity;rows:PrivateImportRow[]};
export type PrivateImportRead={status:'empty'|'unreadable'|'unavailable'}|{status:'ready';value:PrivateImportRecord};
const bounded=(v:unknown,n:number):v is string=>typeof v==='string'&&v.length<=n;
const integer=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=min&&v<=max;
const mark=(v:unknown)=>v===null||integer(v,0,1000);
const norm=(s:string)=>s.trim().replace(/\s+/g,' ').toLowerCase();
export const privateImportKey=(ownerKey:string,materialId:string)=>ownerKey+':private-import-v1:'+encodeURIComponent(materialId);
export function privateImportIdentity(ownerKey:string,material:Material):PrivateImportIdentity{
 return {ownerKey,materialId:material.id,subjectId:material.subjectId,kind:material.kind,createdAt:material.createdAt};
}
function validOwner(v:unknown):v is PrivateImportIdentity{
 return isRecord(v)&&bounded(v.ownerKey,600)&&!!v.ownerKey&&bounded(v.materialId,200)&&!!v.materialId&&bounded(v.subjectId,200)&&!!v.subjectId&&['textbook','solutions','worksheet','school-exam','notes','licensed'].includes(String(v.kind))&&integer(v.createdAt,0,Number.MAX_SAFE_INTEGER);
}
/** Draft validation deliberately accepts unfinished marks and empty wording.
 * The reviewed library writer still requires fully valid final records. */
export function decodePrivateImport(value:unknown,owner:PrivateImportIdentity):PrivateImportRecord|null{
 if(!validOwner(owner)||!isRecord(value)||value.version!==1||!validOwner(value.owner)||value.owner.ownerKey!==owner.ownerKey||value.owner.materialId!==owner.materialId||value.owner.subjectId!==owner.subjectId||value.owner.kind!==owner.kind||value.owner.createdAt!==owner.createdAt||!Array.isArray(value.rows)||value.rows.length>MAX_PRIVATE_IMPORT_DRAFTS)return null;
 const rows:PrivateImportRow[]=[],seen=new Set<string>();
 for(const d of value.rows){
  if(!isRecord(d)||!bounded(d.id,100)||!d.id||seen.has(d.id)||!integer(d.page,1,1000)||!integer(d.minutes,0,120)||!Array.isArray(d.sectionIds)||d.sectionIds.length>20||!d.sectionIds.every(s=>bounded(s,200)&&!!s)||new Set(d.sectionIds).size!==d.sectionIds.length||!isRecord(d.row))return null;
  const r=d.row;
  if(!bounded(r.reference,200)||!bounded(r.prompt,6000)||!bounded(r.workings,6000)||!bounded(r.solution,6000)||!bounded(r.notes,500)||typeof r.uncertain!=='boolean'||!mark(r.maxMarks)||!mark(r.teacherMarks)||owner.kind!=='school-exam'&&(r.workings!==''||r.teacherMarks!==null))return null;
  seen.add(d.id);rows.push({id:d.id,page:d.page,minutes:d.minutes,sectionIds:[...d.sectionIds],row:{reference:r.reference,prompt:r.prompt,workings:r.workings,solution:r.solution,notes:r.notes,uncertain:r.uncertain,maxMarks:r.maxMarks as number|null,teacherMarks:r.teacherMarks as number|null}});
 }
 return {version:1,owner:{...owner},rows};
}
export function inspectPrivateImport(storage:Pick<Storage,'getItem'>,owner:PrivateImportIdentity):PrivateImportRead{
 let raw:string|null;try{raw=storage.getItem(privateImportKey(owner.ownerKey,owner.materialId));}catch{return {status:'unavailable'};}
 if(raw===null)return {status:'empty'};
 try{const value=raw.length<=MAX_PRIVATE_IMPORT_BYTES?decodePrivateImport(JSON.parse(raw),owner):null;return value?{status:'ready',value}:{status:'unreadable'};}catch{return {status:'unreadable'};}
}
export function writePrivateImport(storage:Pick<Storage,'setItem'|'removeItem'>,owner:PrivateImportIdentity,rows:readonly PrivateImportRow[]){
 try{const key=privateImportKey(owner.ownerKey,owner.materialId);if(!rows.length){storage.removeItem(key);return true;}
 const value=decodePrivateImport({version:1,owner,rows},owner);if(!value)return false;const raw=JSON.stringify(value);if(raw.length>MAX_PRIVATE_IMPORT_BYTES)return false;storage.setItem(key,raw);return true;}catch{return false;}
}
export function clearPrivateImport(storage:Pick<Storage,'removeItem'>,owner:PrivateImportIdentity){try{storage.removeItem(privateImportKey(owner.ownerKey,owner.materialId));return true;}catch{return false;}}
export function restorePrivateImport(record:PrivateImportRecord,existing:readonly SourceQuestion[]){
 const saved=new Set(existing.filter(q=>q.materialId===record.owner.materialId&&!q.archive).map(q=>JSON.stringify([norm(q.reference),norm(q.prompt)])));
 const rows=record.rows.filter(d=>!saved.has(JSON.stringify([norm(d.row.reference),norm(d.row.prompt)])));
 // Keep obsolete section IDs visible; require their explicit removal rather
 // than silently shortening the question's scope.
 return {drafts:rows.map(d=>({...d,row:{...d.row},sectionIds:[...d.sectionIds],reviewed:false})),alreadySaved:record.rows.length-rows.length};
}
