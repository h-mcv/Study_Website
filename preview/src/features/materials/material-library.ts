import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {applyMaterialCommand,readStudyMaterials,type MaterialKind} from '../learning/study-materials.ts';

/** Where a material's PDF is kept. Stored beside the question library, not inside
 * it, so an older copy of the site passes it through untouched. */
export type MaterialFile={id:string;materialId:string;pages:number;bytes:number;cloud:boolean;addedAt:number};
export const materialFilesKey='studyMaterialFilesV1';
const text=(v:unknown,max:number):v is string=>typeof v==='string'&&!!v.trim()&&v.length<=max;
const whole=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=min&&v<=max;
export const validFileId=(v:unknown):v is string=>typeof v==='string'&&/^[a-zA-Z0-9-]{8,64}$/.test(v);

export function readMaterialFiles(snapshot:LegacyStudySnapshot):MaterialFile[]{
 const raw=snapshot.settings[materialFilesKey];
 if(!isRecord(raw)||raw.version!==1||!Array.isArray(raw.files))return [];
 return raw.files.flatMap(row=>isRecord(row)&&validFileId(row.id)&&text(row.materialId,200)&&whole(row.pages,1,60)&&whole(row.bytes,1,33_554_432)&&typeof row.cloud==='boolean'&&whole(row.addedAt,0,8640000000000000)
  ?[{id:row.id,materialId:row.materialId,pages:row.pages,bytes:row.bytes,cloud:row.cloud,addedAt:row.addedAt}]:[]);
}
function writeFiles(snapshot:LegacyStudySnapshot,files:MaterialFile[]):LegacyStudySnapshot{
 return {...snapshot,settings:{...snapshot.settings,[materialFilesKey]:{version:1,files}}};
}

export type ReviewQuestion={reference:string;prompt:string;solution:string;maxMarks:number|null;teacherMarks:number|null};
export type LibraryCommand=
 |{kind:'add-material-upload';subjectId:string;title:string;materialKind:MaterialKind;file:{id:string;pages:number;bytes:number;cloud:boolean}}
 |{kind:'delete-material';materialId:string}
 |{kind:'save-material-questions';materialId:string;questions:ReviewQuestion[]};
export type LibraryResult={snapshot:LegacyStudySnapshot;materialId?:string;saved?:number;skipped?:number}|{error:string};

export function applyLibraryCommand(snapshot:LegacyStudySnapshot,command:LibraryCommand,now=Date.now()):LibraryResult{
 const library=readStudyMaterials(snapshot);
 if(!library)return {error:'Your saved study materials need recovery before they can change.'};
 const files=readMaterialFiles(snapshot);
 if(command.kind==='add-material-upload'){
  const {file}=command;
  if(!validFileId(file.id)||!whole(file.pages,1,60)||!whole(file.bytes,1,33_554_432)||files.some(f=>f.id===file.id))return {error:'That file could not be added.'};
  if(library.materials.length>=100)return {error:'Your library is full (100 items). Delete something you no longer need.'};
  const added=applyMaterialCommand(snapshot,{kind:'add-study-material',subjectId:command.subjectId,title:command.title,materialKind:command.materialKind,edition:'',authorised:true},now);
  if('error' in added)return added;
  const materialId=readStudyMaterials(added.snapshot)!.materials.at(-1)!.id;
  return {snapshot:writeFiles(added.snapshot,[...files,{...file,materialId,addedAt:now}]),materialId};
 }
 const material=library.materials.find(m=>m.id===command.materialId);
 if(!material)return {error:'This material is no longer in your library.'};
 if(command.kind==='delete-material'){
  let next=snapshot;
  for(const question of library.questions.filter(q=>q.materialId===material.id)){
   const removed=applyMaterialCommand(next,{kind:'remove-material-question',questionId:question.id},now);
   if('error' in removed)return removed;
   next=removed.snapshot;
  }
  const removed=applyMaterialCommand(next,{kind:'remove-study-material',materialId:material.id},now);
  if('error' in removed)return removed;
  return {snapshot:writeFiles(removed.snapshot,files.filter(f=>f.materialId!==material.id))};
 }
 if(!command.questions.length||command.questions.length>60)return {error:'Choose between 1 and 60 questions.'};
 let next=snapshot,saved=0,skipped=0;
 for(const row of command.questions){
  const prompt=row.prompt.trim(),reference=row.reference.trim()||'Question '+(library.questions.filter(q=>q.materialId===material.id).length+saved+1);
  const lost=material.kind==='school-exam'&&row.maxMarks!==null&&row.teacherMarks!==null?row.maxMarks-row.teacherMarks:0;
  const added=applyMaterialCommand(next,{kind:'add-material-question',materialId:material.id,reference,prompt,solution:row.solution.trim(),sectionIds:[],minutes:Math.max(5,Math.min(30,Math.ceil((row.maxMarks??6)*1.2))),
   maxMarks:row.maxMarks,teacherMarks:material.kind==='school-exam'?row.teacherMarks:null,losses:lost>0?[{category:'unknown',marks:lost,description:'Marks lost in the school test'}]:[],reviewed:true},now);
  if('error' in added){
   // A repeat is skipped; anything else stops the whole batch so nothing is half saved.
   if(!added.error.startsWith('This question is already'))return added;
   if(!prompt)return {error:'Every question needs its wording.'};
   skipped++;continue;
  }
  next=added.snapshot;saved++;
 }
 return {snapshot:next,materialId:material.id,saved,skipped};
}

/** Split a page's text at its question numbers, without any AI. Sub-parts stay
 * with their question. */
export function splitNumberedQuestions(page:string):{reference:string;prompt:string}[]{
 const lines=page.replace(/\r/g,'').split('\n').map(l=>l.replace(/\s+/g,' ').trim());
 const start=/^(?:(?:Q(?:uestion)?\.?\s*)(\d{1,3})[.):]?|(\d{1,3})[.)])\s+(\S.*)?$/i;
 const found:{n:number;parts:string[]}[]=[];
 for(const line of lines){
  if(!line)continue;
  const match=start.exec(line),n=match?Number(match[1]??match[2]):NaN;
  const last=found.at(-1);
  // Numbers must climb, so a numbered list inside a question does not split it.
  if(match&&(!last||n===last.n+1))found.push({n,parts:match[3]?[match[3]]:[]});
  else last?.parts.push(line);
 }
 return found.map(q=>({reference:'Q'+q.n,prompt:q.parts.join('\n').slice(0,2000).trim()})).filter(q=>q.prompt.length>=8).slice(0,30);
}
