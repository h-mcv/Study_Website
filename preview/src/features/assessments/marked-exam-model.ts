import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {applyClassCoverage,readClassCoverage} from '../learning/class-coverage.ts';
import {applyMaterialCommand,readStudyMaterials} from '../learning/study-materials.ts';
import type {MistakeCategory} from '../learning/saved-practice.ts';

export const markedExamCategories:{id:MistakeCategory;label:string}[]=[{id:'unknown',label:'Not sure'},{id:'not-attempted',label:'Not attempted'},{id:'incorrect',label:'Incorrect / did not know'},{id:'forgotten',label:'Forgotten knowledge'},{id:'slip',label:'Slip-up'}];
export type MarkedExamQuestion={reference:string;prompt:string;workings:string;solution:string;topic:string;maxMarks:number|null;teacherMarks:number|null;category:MistakeCategory;notes:string;uncertain:boolean;sectionIds:string[];covered:boolean};
export type MarkedExamInput={subjectId:string;title:string;examId?:string;authorised:boolean;reviewed:boolean;questions:MarkedExamQuestion[]};
const text=(v:unknown,max:number):v is string=>typeof v==='string'&&v.length<=max;
const mark=(v:unknown,min:number):v is number=>typeof v==='number'&&Number.isInteger(v)&&v>=min&&v<=1000;
const category=(v:unknown):v is MistakeCategory=>markedExamCategories.some(c=>c.id===v);
export function decodeMarkedExamPage(value:unknown):MarkedExamQuestion[]|undefined{
 if(!isRecord(value)||!Array.isArray(value.questions)||value.questions.length>16)return;
 const result:MarkedExamQuestion[]=[];
 for(const q of value.questions){
  if(!isRecord(q))return;
  // Optional unknown values are often omitted or null in model replies. Never
  // infer marks; preserve actual question text and flag incomplete rows for review.
  const reference=q.reference??'',prompt=q.prompt??'',workings=q.workings??'',solution=q.solution??'',topic=q.topic??'',notes=q.notes??'',maxMarks=q.maxMarks??null,teacherMarks=q.teacherMarks??null,reason=q.category??'unknown';
  const uncertain=q.uncertain??true;
  if(!text(reference,160)||!text(prompt,6000)||!text(workings,6000)||!text(solution,6000)||!text(topic,180)||!text(notes,500)||typeof uncertain!=='boolean'||!category(reason)||!(maxMarks===null||mark(maxMarks,1))||!(teacherMarks===null||mark(teacherMarks,0)&&typeof maxMarks==='number'&&teacherMarks<=maxMarks))return;
  result.push({reference,prompt,workings,solution,topic,maxMarks,teacherMarks,category:reason,notes,uncertain:uncertain||!reference.trim()||!prompt.trim()||maxMarks===null,sectionIds:[],covered:false});
 }
 return result;
}
const key=(s:string)=>s.trim().replace(/\s+/g,' ').toLowerCase();
/** One mutation: either every reviewed question and mapping is saved, or none.
 * Never equate exam coverage with mastery or invent teacher marks. */
export function applyMarkedExamImport(snapshot:LegacyStudySnapshot,input:MarkedExamInput):{snapshot:LegacyStudySnapshot}|{error:string}{
 if(!input.authorised||!input.reviewed||!text(input.title,200)||!input.title.trim()||!Array.isArray(input.questions)||!input.questions.length||input.questions.length>200)return {error:'Review and confirm one to 200 questions.'};
 if(input.examId!==undefined){const matches=Array.isArray(snapshot.exams)?snapshot.exams.filter(e=>isRecord(e)&&e.id===input.examId):[];const exam=matches[0];if(typeof input.examId!=='string'||input.examId.length>89||matches.length!==1||!isRecord(exam)||!Array.isArray(exam.sittings)||exam.sittings.filter(s=>isRecord(s)&&s.subjectId===input.subjectId).length!==1)return {error:'The assessment or subject is no longer available.'};}
 const prior=readStudyMaterials(snapshot),coverage=readClassCoverage(snapshot);
 if(!prior||!coverage)return {error:'Study materials or class coverage need recovery first.'};
 if(prior.materials.some(m=>m.subjectId===input.subjectId&&m.kind==='school-exam'&&(input.examId?m.edition==='assessment:'+input.examId:key(m.title)===key(input.title))))return {error:'An exam with this title already exists. Use a distinct title or review the saved exam in study materials.'};
 let staged=snapshot;
 const known=coverage.chapters.filter(c=>c.subjectId===input.subjectId).flatMap(c=>c.sections);
 const newTopics=new Map<string,string>();
 for(const q of input.questions){
  if(!q||!text(q.reference,200)||!q.reference.trim()||!text(q.prompt,6000)||!q.prompt.trim()||!text(q.workings,6000)||!text(q.solution,6000)||!text(q.topic,180)||!text(q.notes,500)||!category(q.category)||typeof q.covered!=='boolean'||!Array.isArray(q.sectionIds)||q.sectionIds.length>20||q.sectionIds.some(id=>!known.some(s=>s.id===id&&s.status==='covered'))||!(q.maxMarks===null||mark(q.maxMarks,1))||!(q.teacherMarks===null||mark(q.teacherMarks,0)&&typeof q.maxMarks==='number'&&q.teacherMarks<=q.maxMarks))return {error:'Check every included question, marks and covered topic.'};
  if(q.covered&&!q.sectionIds.length&&q.topic.trim()){
   const matches=known.filter(s=>key(s.title)===key(q.topic));
   if(matches.length&&!(matches.length===1&&matches[0]?.status==='covered'))return {error:'A matching topic has ambiguous or unconfirmed coverage. Select a covered section or save without automatic practice.'};
   if(!matches.length)newTopics.set(key(q.topic),q.topic.trim());
  }
 }
 if(newTopics.size>80)return {error:'At most 80 new covered topics can be confirmed per exam.'};
 if(newTopics.size){
  const created=applyClassCoverage(staged,{kind:'add-learning-chapter',subjectId:input.subjectId,book:'Reviewed school examinations',edition:'',title:input.title.trim(),sections:[...newTopics.values()]});
  if('error' in created)return created;
  staged=created.snapshot;
  const chapter=readClassCoverage(staged)?.chapters.at(-1);
  if(!chapter)return {error:'Could not create covered topics.'};
  for(const s of chapter.sections){const done=applyClassCoverage(staged,{kind:'set-learning-section',chapterId:chapter.id,sectionId:s.id,status:'covered'});if('error' in done)return done;staged=done.snapshot;}
 }
 const added=applyMaterialCommand(staged,{kind:'add-study-material',subjectId:input.subjectId,title:input.title,materialKind:'school-exam',edition:input.examId?'assessment:'+input.examId:'',authorised:true});
 if('error' in added)return added;
 staged=added.snapshot;
 const material=readStudyMaterials(staged)?.materials.at(-1);
 if(!material)return {error:'Could not create the exam source.'};
 const all=readClassCoverage(staged)?.chapters.filter(c=>c.subjectId===input.subjectId).flatMap(c=>c.sections)??[];
 for(const q of input.questions){
  const matching=all.filter(s=>s.status==='covered'&&key(s.title)===key(q.topic));
  const sectionIds=q.sectionIds.length?q.sectionIds:q.covered&&matching.length===1?[matching[0]!.id]:[];
  const lost=q.teacherMarks!==null&&q.maxMarks!==null?q.maxMarks-q.teacherMarks:0;
  const result=applyMaterialCommand(staged,{kind:'add-material-question',materialId:material.id,reference:q.reference,prompt:q.prompt,solution:q.solution,originalWorkings:q.workings,sectionIds,minutes:Math.max(5,Math.min(120,Math.ceil((q.maxMarks??10)*1.5))),maxMarks:q.maxMarks,teacherMarks:q.teacherMarks,losses:lost>0?[{category:q.category,marks:lost,description:q.notes.trim()||'Reviewed exam mark loss; reason may be unknown.'}]:[],reviewed:true});
  if('error' in result)return result;
  staged=result.snapshot;
 }
 return {snapshot:staged};
}
