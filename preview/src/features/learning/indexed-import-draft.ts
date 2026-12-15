import {isRecord} from '../../data/legacy-snapshot.ts';
import {EXAM_QUESTION_INDEX,indexedQuestionDraft} from './exam-question-index.ts';
import {indexedAlreadySaved,MAX_INDEXED_BATCH,type IndexedBatchDraft} from './indexed-batch.ts';
import {referenceOnlyPrompt,type SourceQuestion} from './study-materials.ts';
import type {PaperDocument,ExamCycle} from '../papers/paper-catalogue.ts';
export type BatchDraftIdentity={ownerKey:string;materialId:string;subjectId:string};
const bounded=(v:unknown,n:number):v is string=>typeof v==='string'&&v.length<=n;
const integer=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&Number.isInteger(v)&&v>=min&&v<=max;
export function indexedDraftKey(ownerKey:string,materialId:string){return ownerKey+':indexed-import-v1:'+encodeURIComponent(materialId);}
export type StoredIndexedDraft={id:string;identity:string;prompt:string;solution:string;marks:number|null;minutes:number;sectionIds:string[];referenceOnly:boolean};
export type StoredIndexedBatch={version:1;owner:BatchDraftIdentity;cycle:ExamCycle;rows:StoredIndexedDraft[]};
function entryIdentity(e:typeof EXAM_QUESTION_INDEX[number]){return JSON.stringify([e.id,e.paperId,e.schemeId,e.reference,e.paperPage,e.paperEndPage??null,e.schemePage,e.schemeEndPage??null,e.marks]);}
function validOwner(v:unknown):v is BatchDraftIdentity{return isRecord(v)&&bounded(v.ownerKey,600)&&!!v.ownerKey&&bounded(v.materialId,200)&&!!v.materialId&&bounded(v.subjectId,200)&&!!v.subjectId;}
export function decodeIndexedDraft(raw:unknown,owner:BatchDraftIdentity):StoredIndexedBatch|null{
 if(!validOwner(owner)||!isRecord(raw)||raw.version!==1||!validOwner(raw.owner)||raw.owner.ownerKey!==owner.ownerKey||raw.owner.materialId!==owner.materialId||raw.owner.subjectId!==owner.subjectId||!(raw.cycle==='lc'||raw.cycle==='jc')||!Array.isArray(raw.rows)||raw.rows.length>MAX_INDEXED_BATCH)return null;
 const rows:StoredIndexedDraft[]=[],seen=new Set<string>();
 for(const r of raw.rows){
  if(!isRecord(r)||!bounded(r.id,200)||seen.has(r.id)||!bounded(r.identity,2500)||!bounded(r.prompt,6000)||!bounded(r.solution,6000)||!(r.marks===null||integer(r.marks,1,1000))||!integer(r.minutes,0,120)||!Array.isArray(r.sectionIds)||r.sectionIds.length>20||!r.sectionIds.every(s=>bounded(s,200)&&!!s)||new Set(r.sectionIds).size!==r.sectionIds.length||typeof r.referenceOnly!=='boolean')return null;
  const entry=EXAM_QUESTION_INDEX.find(e=>e.id===r.id);
  if(!entry||entryIdentity(entry)!==r.identity||!entry.paperId.startsWith(raw.cycle+'/')||r.referenceOnly&&(r.prompt!==referenceOnlyPrompt(entry.reference)||r.solution!==''))return null;
  seen.add(r.id);rows.push({id:r.id,identity:r.identity,prompt:r.prompt,solution:r.solution,marks:r.marks,minutes:r.minutes,sectionIds:[...r.sectionIds],referenceOnly:r.referenceOnly});
 }
 return {version:1,owner:{...owner},cycle:raw.cycle,rows};
}
export function encodeIndexedDraft(owner:BatchDraftIdentity,cycle:ExamCycle,drafts:readonly IndexedBatchDraft[]){
 const rows=drafts.map(d=>({id:d.entry.id,identity:entryIdentity(d.entry),prompt:d.source.row.prompt,solution:d.source.row.solution,marks:d.source.row.maxMarks,minutes:d.source.minutes??15,sectionIds:d.sectionIds,referenceOnly:!!d.referenceOnly}));
 return decodeIndexedDraft({version:1,owner,cycle,rows},owner);
}
export type IndexedDraftRead={status:'empty'|'unreadable'|'unavailable'}|{status:'ready';value:StoredIndexedBatch};
export function inspectIndexedDraft(storage:Pick<Storage,'getItem'>,owner:BatchDraftIdentity):IndexedDraftRead{
 let raw:string|null;
 try{raw=storage.getItem(indexedDraftKey(owner.ownerKey,owner.materialId));}catch{return {status:'unavailable'};}
 if(raw===null)return {status:'empty'};
 try{const value=raw.length<=400000?decodeIndexedDraft(JSON.parse(raw),owner):null;return value?{status:'ready',value}:{status:'unreadable'};}catch{return {status:'unreadable'};}
}
export function readIndexedDraft(storage:Pick<Storage,'getItem'>,owner:BatchDraftIdentity){const result=inspectIndexedDraft(storage,owner);return result.status==='ready'?result.value:null;}
export function writeIndexedDraft(storage:Pick<Storage,'setItem'|'removeItem'>,owner:BatchDraftIdentity,cycle:ExamCycle,drafts:readonly IndexedBatchDraft[]){
 try{const key=indexedDraftKey(owner.ownerKey,owner.materialId);if(!drafts.length){storage.removeItem(key);return true;}const value=encodeIndexedDraft(owner,cycle,drafts);if(!value)return false;const raw=JSON.stringify(value);if(raw.length>400000)return false;storage.setItem(key,raw);return true;}catch{return false;}
}
/** Restore only after resolving current catalogue identities. Never restore
 * a review checkbox, and never resurrect a successfully saved question.
 * Retain obsolete section IDs for explicit scope repair rather than silently
 * reducing the list of required sections. */
export function restoreIndexedDraft(stored:StoredIndexedBatch,docs:readonly PaperDocument[],existing:readonly SourceQuestion[],subjectKeys:readonly string[]|undefined,_availableIds:readonly string[]){
 const drafts:IndexedBatchDraft[]=[],unavailable:StoredIndexedDraft[]=[];let alreadySaved=0;
 for(const r of stored.rows){
  const entry=EXAM_QUESTION_INDEX.find(e=>e.id===r.id&&entryIdentity(e)===r.identity);
  if(!entry){unavailable.push(r);continue;}
  if(indexedAlreadySaved(entry,existing)){alreadySaved++;continue;}
  const source=indexedQuestionDraft(entry,docs);
  if(!source||subjectKeys&&!subjectKeys.includes(source.archive.subjectKey)){unavailable.push(r);continue;}
  drafts.push({entry,source:{...source,minutes:r.minutes,row:{...source.row,prompt:r.prompt,solution:r.solution,maxMarks:r.marks}},sectionIds:[...r.sectionIds],reviewed:false,...(r.referenceOnly?{referenceOnly:true as const}:{})});
 }
 return {drafts,unavailable,alreadySaved};
}
