import {fullyCoveredIndexedSuggestion} from './indexed-section-suggestions.ts';
import type {ClassCoverage} from './class-coverage.ts';
import {EXAM_QUESTION_INDEX,indexedQuestionDraft,type IndexedExamQuestion} from './exam-question-index.ts';
import {type PaperDocument} from '../papers/paper-catalogue.ts';
import type {ArchiveImportDraft} from './archive-material.ts';
import {referenceOnlyPrompt,type ReviewedQuestionInput,type SourceQuestion} from './study-materials.ts';
export const MAX_INDEXED_BATCH=24;
export type IndexedBatchDraft={entry:IndexedExamQuestion;source:ArchiveImportDraft;sectionIds:string[];reviewed:boolean;referenceOnly?:true|undefined};
const norm=(s:string)=>s.trim().replace(/\s+/g,' ').toLowerCase();
export function indexedAlreadySaved(entry:IndexedExamQuestion,questions:readonly SourceQuestion[]){
 return questions.some(q=>q.archive?.paperId===entry.paperId&&norm(q.reference)===norm(entry.reference));
}
/** A bounded, atomic draft selection. Only exact catalogue-compatible,
 * not-yet-imported indexed identities can become drafts. */
export function prepareIndexedBatch(ids:readonly string[],docs:readonly PaperDocument[],questions:readonly SourceQuestion[],subjectKeys:readonly string[]|undefined):IndexedBatchDraft[]|null{
 if(!ids.length||ids.length>MAX_INDEXED_BATCH||new Set(ids).size!==ids.length)return null;
 const drafts:IndexedBatchDraft[]=[];
 for(const id of ids){
  const entry=EXAM_QUESTION_INDEX.find(q=>q.id===id);
  if(!entry||indexedAlreadySaved(entry,questions))return null;
  const source=indexedQuestionDraft(entry,docs);
  if(!source||subjectKeys&&!subjectKeys.includes(source.archive.subjectKey))return null;
  drafts.push({entry,source,sectionIds:[],reviewed:false});
 }
 return drafts;
}
export function reviewedIndexedBatch(drafts:readonly IndexedBatchDraft[],materialId:string,availableIds:readonly string[],existing:readonly SourceQuestion[]):ReviewedQuestionInput[]|null{
 const selected=drafts.filter(d=>d.reviewed);
 if(!materialId||!selected.length||selected.length>MAX_INDEXED_BATCH||new Set(selected.map(d=>d.entry.id)).size!==selected.length)return null;
 const available=new Set(availableIds),result:ReviewedQuestionInput[]=[];
 for(const d of selected){
  const {row,archive,minutes}=d.source,e=d.entry;
  if(d.referenceOnly&&(row.prompt!==referenceOnlyPrompt(row.reference)||row.solution!=='')||indexedAlreadySaved(e,existing)||archive.paperId!==e.paperId||archive.schemeId!==e.schemeId||archive.paperPage!==e.paperPage||archive.paperEndPage!==e.paperEndPage||archive.schemePage!==e.schemePage||archive.schemeEndPage!==e.schemeEndPage||row.reference!==e.reference||!row.prompt.trim()||row.prompt.length>6000||row.solution.length>6000||!Number.isInteger(minutes)||minutes!<5||minutes!>120||!Number.isInteger(row.maxMarks)||row.maxMarks!<1||row.maxMarks!>1000||row.teacherMarks!==null||d.sectionIds.length>20||new Set(d.sectionIds).size!==d.sectionIds.length||!d.sectionIds.every(id=>available.has(id)))return null;
  result.push({materialId,reference:row.reference,prompt:row.prompt,solution:row.solution,archive,...(d.referenceOnly?{referenceOnly:true as const}:{}),sectionIds:[...d.sectionIds],minutes:minutes!,maxMarks:row.maxMarks,teacherMarks:null,losses:[],reviewed:true});
 }
 return result;
}

/** Prepare original-paper reference drafts without transcribing questions.
 * No draft is approved, no coverage is inferred, and no data is saved here. */
export function prepareCoveredIndexedBatch(ids:readonly string[],docs:readonly PaperDocument[],questions:readonly SourceQuestion[],subjectKeys:readonly string[]|undefined,coverage:ClassCoverage|null|undefined,subjectId:string):IndexedBatchDraft[]|null{
 if(!subjectKeys?.length)return null;
 const drafts=prepareIndexedBatch(ids,docs,questions,subjectKeys);
 if(!drafts)return null;
 const result:IndexedBatchDraft[]=[];
 for(const d of drafts){
  const sections=fullyCoveredIndexedSuggestion(d.entry,coverage,subjectId);
  if(!sections)return null;
  result.push({...d,sectionIds:sections,referenceOnly:true,reviewed:false,source:{...d.source,row:{...d.source.row,prompt:referenceOnlyPrompt(d.entry.reference),solution:''}}});
 }
 return result;
}
