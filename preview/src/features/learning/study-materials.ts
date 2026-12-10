import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {readClassCoverage,type ClassCoverage} from './class-coverage.ts';
import {type MistakeCategory} from './saved-practice.ts';

export type MaterialKind='textbook'|'solutions'|'worksheet'|'school-exam'|'notes'|'licensed';
export type Material={id:string;subjectId:string;title:string;kind:MaterialKind;edition:string;permission:'private-authorised';createdAt:number};
export type MarkLoss={category:MistakeCategory;marks:number;description:string};
export type SourceQuestion={id:string;materialId:string;reference:string;prompt:string;solution:string;originalWorkings?:string;sectionIds:string[];minutes:number;maxMarks:number|null;teacherMarks:number|null;losses:MarkLoss[];reviewedAt:number};
export type StudyMaterials={version:1;materials:Material[];questions:SourceQuestion[]};
export type MaterialCommand=
 | {kind:'add-study-material';subjectId:string;title:string;materialKind:MaterialKind;edition:string;authorised:boolean}
 | {kind:'add-material-question';materialId:string;reference:string;prompt:string;solution:string;sectionIds:string[];minutes:number;maxMarks:number|null;teacherMarks:number|null;losses:MarkLoss[];reviewed:boolean}
 | {kind:'remove-material-question';questionId:string}
 | {kind:'remove-study-material';materialId:string};

const id=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=200;
const txt=(v:unknown,max:number,empty=false):v is string=>typeof v==='string'&&v.length<=max&&(empty||!!v.trim());
const int=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=min&&v<=max;
const kinds:MaterialKind[]=['textbook','solutions','worksheet','school-exam','notes','licensed'];
const categories:MistakeCategory[]=['not-attempted','incorrect','forgotten','slip','unknown'];
const empty=():StudyMaterials=>({version:1,materials:[],questions:[]});
function decode(value:unknown):StudyMaterials|null{
 if(value===undefined)return empty();
 if(!isRecord(value)||value.version!==1||!Array.isArray(value.materials)||value.materials.length>100||!Array.isArray(value.questions)||value.questions.length>500)return null;
 const materials:Material[]=[],questions:SourceQuestion[]=[],ids=new Set<string>();
 for(const m of value.materials){
  if(!isRecord(m)||!id(m.id)||ids.has(m.id)||!id(m.subjectId)||!txt(m.title,200)||!kinds.includes(m.kind as MaterialKind)||!txt(m.edition,100,true)||m.permission!=='private-authorised'||!int(m.createdAt,0,8640000000000000))return null;
  ids.add(m.id);materials.push({id:m.id,subjectId:m.subjectId,title:m.title,kind:m.kind as MaterialKind,edition:m.edition,permission:m.permission,createdAt:m.createdAt});
 }
 const byId=new Map(materials.map(m=>[m.id,m]));
 let characters=0;
 for(const q of value.questions){
  if(!isRecord(q)||!id(q.id)||ids.has(q.id)||!id(q.materialId)||!byId.has(q.materialId)||!txt(q.reference,200)||!txt(q.prompt,6000)||!txt(q.solution,6000,true)||!(q.originalWorkings===undefined||txt(q.originalWorkings,6000,true))||!Array.isArray(q.sectionIds)||q.sectionIds.length>20||!q.sectionIds.every(id)||new Set(q.sectionIds).size!==q.sectionIds.length||!int(q.minutes,5,120)||!(q.maxMarks===null||int(q.maxMarks,1,1000))||!(q.teacherMarks===null||q.maxMarks!==null&&int(q.teacherMarks,0,q.maxMarks as number))||!Array.isArray(q.losses)||q.losses.length>50||!int(q.reviewedAt,0,8640000000000000))return null;
  const losses:MarkLoss[]=[];
  for(const l of q.losses){
   if(!isRecord(l)||!categories.includes(l.category as MistakeCategory)||!int(l.marks,1,1000)||!txt(l.description,500))return null;
   losses.push({category:l.category as MistakeCategory,marks:l.marks,description:l.description});
  }
  if(losses.length&&(q.teacherMarks===null||byId.get(q.materialId)?.kind!=='school-exam'||losses.reduce((n,l)=>n+l.marks,0)>(q.maxMarks as number)-(q.teacherMarks as number)))return null;
  if(q.teacherMarks!==null&&byId.get(q.materialId)?.kind!=='school-exam')return null;
  characters+=q.prompt.length+q.solution.length+(typeof q.originalWorkings==='string'?q.originalWorkings.length:0)+losses.reduce((n,l)=>n+l.description.length,0);
  if(characters>240000)return null;
  ids.add(q.id);questions.push({id:q.id,materialId:q.materialId,reference:q.reference,prompt:q.prompt,solution:q.solution,...(typeof q.originalWorkings==='string'?{originalWorkings:q.originalWorkings}:{}),sectionIds:[...q.sectionIds],minutes:q.minutes,maxMarks:q.maxMarks,teacherMarks:q.teacherMarks,losses,reviewedAt:q.reviewedAt});
 }
 return {version:1,materials,questions};
}
export function readStudyMaterials(snapshot:LegacyStudySnapshot){return decode(snapshot.settings.studyMaterialsV1);}
export function materialQuestionEligible(q:SourceQuestion,m:Material,coverage:ClassCoverage|null|undefined){
 if(!coverage||!q.sectionIds.length)return false;
 const sections=coverage.chapters.filter(c=>c.subjectId===m.subjectId).flatMap(c=>c.sections);
 return q.sectionIds.every(id=>sections.some(s=>s.id===id&&s.status==='covered'));
}
export function applyMaterialCommand(snapshot:LegacyStudySnapshot,command:MaterialCommand,now=Date.now()):{snapshot:LegacyStudySnapshot}|{error:string}{
 const prior=readStudyMaterials(snapshot);
 if(!prior)return {error:'Saved study materials need recovery.'};
 const active=(subjectId:string)=>Array.isArray(snapshot.subjects)&&snapshot.subjects.filter(s=>isRecord(s)&&s.id===subjectId).length===1&&snapshot.subjects.some(s=>isRecord(s)&&s.id===subjectId&&s.active!==false);
 let next=prior;
 if(command.kind==='add-study-material'){
  if(!active(command.subjectId)||!txt(command.title,200)||!txt(command.edition,100,true)||!kinds.includes(command.materialKind)||command.authorised!==true)return {error:'Choose a subject, title, source type and confirm private authorised use.'};
  next={...prior,materials:[...prior.materials,{id:crypto.randomUUID(),subjectId:command.subjectId,title:command.title.trim(),kind:command.materialKind,edition:command.edition.trim(),permission:'private-authorised',createdAt:now}]};
 }else if(command.kind==='add-material-question'){
  const material=prior.materials.find(m=>m.id===command.materialId);
  const coverage=readClassCoverage(snapshot);
  const sections=coverage?.chapters.filter(c=>c.subjectId===material?.subjectId).flatMap(c=>c.sections)??[];
  if(!material||!active(material.subjectId)||command.reviewed!==true||!Array.isArray(command.sectionIds)||command.sectionIds.some(id=>!sections.some(s=>s.id===id)))return {error:'Review the original question and choose only sections in the source subject.'};
  const q={id:crypto.randomUUID(),materialId:material.id,reference:command.reference,prompt:command.prompt,solution:command.solution,...(typeof command.originalWorkings==='string'?{originalWorkings:command.originalWorkings}:{}),sectionIds:command.sectionIds,minutes:command.minutes,maxMarks:command.maxMarks,teacherMarks:command.teacherMarks,losses:command.losses,reviewedAt:now};
  next={...prior,questions:[...prior.questions,q]};
 }else if(command.kind==='remove-material-question'){
  if(!prior.questions.some(q=>q.id===command.questionId))return {error:'Question unavailable.'};
  next={...prior,questions:prior.questions.filter(q=>q.id!==command.questionId)};
 }else if(command.kind==='remove-study-material'){
  if(!prior.materials.some(m=>m.id===command.materialId)||prior.questions.some(q=>q.materialId===command.materialId))return {error:'Remove the material’s reviewed questions first.'};
  next={...prior,materials:prior.materials.filter(m=>m.id!==command.materialId)};
 }else return {error:'Unknown study materials action.'};
 const verified=decode(next);
 if(!verified)return {error:'Check the question, marks, loss categories and private library size limits.'};
 return {snapshot:{...snapshot,settings:{...snapshot.settings,studyMaterialsV1:verified}}};
}
