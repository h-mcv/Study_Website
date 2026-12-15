import {isRecord} from '../../data/legacy-snapshot.ts';
import {readArchive,type ArchiveSelection} from './exam-evidence.ts';
import type {Material,MarkLoss,SourceQuestion} from './study-materials.ts';
import {referenceOnlyPrompt} from './study-materials.ts';
import {archiveSubjectCompatible} from './archive-subject-scope.ts';
import type {SubjectProfile} from '../../data/subject-profile.ts';
import {privateImportIdentity,type PrivateImportIdentity} from './private-import-draft.ts';

export type QuestionDraft={reference:string;prompt:string;solution:string;workings:string;sections:string[];minutes:string;max:string;earned:string;losses:MarkLoss[];archive:ArchiveSelection|null;referenceOnly:boolean};
export type QuestionDraftRecord={version:1;owner:PrivateImportIdentity;draft:QuestionDraft};
export type QuestionDraftRead={status:'empty'|'unreadable'|'unavailable'}|{status:'ready';value:QuestionDraft};
const text=(v:unknown,n:number):v is string=>typeof v==='string'&&v.length<=n;
const norm=(s:string)=>s.trim().replace(/\s+/g,' ').toLowerCase();
export const questionDraftKey=(ownerKey:string,materialId:string)=>ownerKey+':question-import-v1:'+encodeURIComponent(materialId);
export const questionDraftIdentity=privateImportIdentity;
export function initialQuestionDraft():QuestionDraft{return {reference:'',prompt:'',solution:'',workings:'',sections:[],minutes:'15',max:'',earned:'',losses:[],archive:null,referenceOnly:false};}
export function questionDraftHasContent(d:QuestionDraft){return !!(d.reference||d.prompt||d.solution||d.workings||d.sections.length||d.minutes!=='15'||d.max||d.earned||d.losses.length||d.archive||d.referenceOnly);}
export function decodeQuestionDraft(value:unknown,owner:PrivateImportIdentity):QuestionDraft|null{
 if(!isRecord(value)||value.version!==1||!isRecord(value.owner)||value.owner.ownerKey!==owner.ownerKey||value.owner.materialId!==owner.materialId||value.owner.subjectId!==owner.subjectId||value.owner.kind!==owner.kind||value.owner.createdAt!==owner.createdAt||!isRecord(value.draft))return null;
 const d=value.draft;
 if(!text(d.reference,200)||!text(d.prompt,6000)||!text(d.solution,6000)||!text(d.workings,6000)||!text(d.minutes,16)||!text(d.max,16)||!text(d.earned,16)||!Array.isArray(d.sections)||d.sections.length>20||!d.sections.every(s=>text(s,200)&&!!s)||new Set(d.sections).size!==d.sections.length||!Array.isArray(d.losses)||d.losses.length>50||typeof d.referenceOnly!=='boolean')return null;
 const losses:MarkLoss[]=[];
 for(const l of d.losses){
  if(!isRecord(l)||!['not-attempted','incorrect','forgotten','slip','unknown'].includes(String(l.category))||typeof l.marks!=='number'||!Number.isSafeInteger(l.marks)||l.marks<1||l.marks>1000||!text(l.description,500))return null;
  losses.push({category:l.category as MarkLoss['category'],marks:l.marks,description:l.description});
 }
 const archive=isRecord(d.archive)&&typeof d.archive.subjectKey==='string'?readArchive(d.archive,d.archive.subjectKey):null;
 if(d.archive!==null&&!archive||archive&&owner.kind!=='sec-paper'||d.referenceOnly&&(!archive||d.prompt!==''||d.solution!==''||d.workings!==''||d.earned!==''||losses.length!==0)||owner.kind!=='school-exam'&&(d.workings!==''||d.earned!==''||losses.length!==0))return null;
 return {reference:d.reference,prompt:d.prompt,solution:d.solution,workings:d.workings,sections:[...d.sections],minutes:d.minutes,max:d.max,earned:d.earned,losses,archive,referenceOnly:d.referenceOnly};
}
export function inspectQuestionDraft(storage:Pick<Storage,'getItem'>,owner:PrivateImportIdentity):QuestionDraftRead{
 let raw:string|null;try{raw=storage.getItem(questionDraftKey(owner.ownerKey,owner.materialId));}catch{return {status:'unavailable'};}
 if(raw===null)return {status:'empty'};
 try{const value=raw.length<=60000?decodeQuestionDraft(JSON.parse(raw),owner):null;return value?{status:'ready',value}:{status:'unreadable'};}catch{return {status:'unreadable'};}
}
export function clearQuestionDraft(storage:Pick<Storage,'removeItem'>,owner:PrivateImportIdentity){try{storage.removeItem(questionDraftKey(owner.ownerKey,owner.materialId));return true;}catch{return false;}}
export function writeQuestionDraft(storage:Pick<Storage,'setItem'|'removeItem'>,owner:PrivateImportIdentity,draft:QuestionDraft){
 try{if(!questionDraftHasContent(draft))return clearQuestionDraft(storage,owner);const value=decodeQuestionDraft({version:1,owner,draft},owner);if(!value)return false;const raw=JSON.stringify({version:1,owner,draft:value});if(raw.length>60000)return false;storage.setItem(questionDraftKey(owner.ownerKey,owner.materialId),raw);return true;}catch{return false;}
}
export function checkQuestionDraft(draft:QuestionDraft,material:Material,existing:readonly SourceQuestion[],subjectName:string,profile?:Pick<SubjectProfile,'taxonomyId'>){
 if(draft.archive&&!archiveSubjectCompatible(draft.archive.subjectKey,subjectName,profile))return 'incompatible' as const;
 const prompt=draft.referenceOnly?referenceOnlyPrompt(draft.reference):draft.prompt;
 const key=draft.archive?.paperId??material.id;
 if(existing.some(q=>(q.archive?.paperId??q.materialId)===key&&norm(q.reference)===norm(draft.reference)&&(norm(q.prompt)===norm(prompt)||!!draft.archive&&(q.referenceOnly||draft.referenceOnly))))return 'already-saved' as const;
 return 'ready' as const;
}
