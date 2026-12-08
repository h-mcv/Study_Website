import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {readDate} from '../planner/planner-model.ts';
type Row=Readonly<Record<string,unknown>>;
type Result={snapshot:LegacyStudySnapshot}|{error:string};
export type CourseworkCommand=
 |{kind:'save';id?:string;subjectId:string;title:string;dueDate:string;notes:string}
 |{kind:'complete';id:string;done:boolean}
 |{kind:'delete';id:string}
 |{kind:'add-milestone';id:string;label:string;dueDate:string}
 |{kind:'complete-milestone';id:string;milestoneId:string;done:boolean}
 |{kind:'delete-milestone';id:string;milestoneId:string};
const str=(v:unknown)=>typeof v==='string'?v:'';
const rows=(v:unknown):unknown[]=>Array.isArray(v)?v:[];
const validLabel=(v:unknown,max=160):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
const ongoing=new Set(['art','home-economics','history','economics','politics-society','engineering','construction-studies','computer-science','biology','chemistry','physics','religious-education']);
function unique(list:unknown[],id:string):Row|null{
 const found=list.filter(r=>isRecord(r)&&r.id===id);
 return id&&found.length===1&&isRecord(found[0])?found[0]:null;
}
export function courseworkSubjects(snapshot:LegacyStudySnapshot){
 const list=rows(snapshot.subjects);
 return list.flatMap(s=>isRecord(s)&&str(s.id)&&str(s.name)&&s.active!==false&&unique(list,str(s.id))===s?[{id:str(s.id),label:str(s.name)}]:[]).sort((a,b)=>a.label.localeCompare(b.label));
}
export function readCoursework(snapshot:LegacyStudySnapshot){
 const list=rows(snapshot.examTasks),subjects=new Map(courseworkSubjects(snapshot).map(s=>[s.id,s.label]));
 return list.flatMap((r,index)=>{
  if(!isRecord(r))return [];
  const id=str(r.id),subjectId=str(r.subjectId),milestones=rows(r.milestones);
  return [{key:String(index),id,subjectId,subject:subjects.get(subjectId)??'Unknown subject',title:str(r.title)||'Coursework',dueDate:readDate(r.dueDate),notes:str(r.notes),done:r.done===true,editable:unique(list,id)===r&&(r.milestones===undefined||Array.isArray(r.milestones)),milestones:milestones.flatMap((m,i)=>isRecord(m)?[{key:String(i),id:str(m.id),label:str(m.label)||str(m.title)||'Milestone',dueDate:readDate(m.dueDate),done:m.done===true,editable:unique(milestones,str(m.id))===m}]:[])}];
 });
}
// A linked task must resolve uniquely and belong to this coursework subject.
// Shared references and unreadable collections must not trigger destructive edits.
function linkedTask(snapshot:LegacyStudySnapshot,course:Row,milestone:Row):{row:Row|null}|{error:string}{
 if(milestone.taskId===undefined||milestone.taskId===null||milestone.taskId==='')return {row:null};
 if(typeof milestone.taskId!=='string'||!Array.isArray(snapshot.tasks))return {error:'Linked planner tasks need recovery.'};
 const task=unique(snapshot.tasks,milestone.taskId);
 if(!task||task.type!=='project'||task.subjectId!==course.subjectId)return {error:'The linked planner task is missing or ambiguous.'};
 let references=0;
 for(const entry of rows(snapshot.examTasks)){
  if(!isRecord(entry)||entry.milestones!==undefined&&!Array.isArray(entry.milestones))return {error:'Coursework links need recovery.'};
  for(const m of rows(entry.milestones)){
   if(!isRecord(m))return {error:'Coursework links need recovery.'};
   if(m.taskId===milestone.taskId)references++;
  }
 }
 if(references!==1)return {error:'This planner task is shared by multiple milestones.'};
 return {row:task};
}
export function applyCourseworkCommand(snapshot:LegacyStudySnapshot,command:CourseworkCommand):Result{
 if(snapshot.examTasks!==undefined&&!Array.isArray(snapshot.examTasks))return {error:'Coursework needs recovery.'};
 const list=rows(snapshot.examTasks);
 const old=command.id?unique(list,command.id):null;
 if(command.id&&!old)return {error:'Coursework is missing or ambiguous.'};
 if(command.kind==='save'){
  const subject=unique(rows(snapshot.subjects),command.subjectId);
  if(!subject||subject.active===false||!validLabel(command.title)||typeof command.notes!=='string'||command.notes.length>5000||typeof command.dueDate!=='string'||command.dueDate!==''&&!readDate(command.dueDate))return {error:'Choose a subject, title and valid deadline.'};
  if(old&&old.milestones!==undefined&&!Array.isArray(old.milestones))return {error:'Milestones need recovery.'};
  if(old&&old.subjectId!==command.subjectId&&rows(old.milestones).length)return {error:'Keep the original subject while milestones exist.'};
  const taxonomyId=str(subject.taxonomyId);
  const updated={...(old??{id:crypto.randomUUID(),milestones:[],done:false}),subjectId:command.subjectId,taxonomyId,type:ongoing.has(taxonomyId)?'ongoing':'single-date',title:command.title.trim(),dueDate:command.dueDate,notes:command.notes.trim()};
  return {snapshot:{...snapshot,examTasks:old?list.map(r=>r===old?updated:r):[...list,updated]}};
 }
 if(!old)return {error:'Coursework is unavailable.'};
 const save=(updated:Row,taskRows?:unknown[]):Result=>({snapshot:{...snapshot,examTasks:list.map(r=>r===old?updated:r),...(taskRows===undefined?{}:{tasks:taskRows})}});
 if(command.kind==='complete'){
  if(typeof command.done!=='boolean')return {error:'Choose a valid completion state.'};
  return save({...old,done:command.done});
 }
 if(old.milestones!==undefined&&!Array.isArray(old.milestones))return {error:'Milestones need recovery.'};
 const milestones=rows(old.milestones),tasks=rows(snapshot.tasks);
 if(command.kind==='add-milestone'){
  if(!validLabel(command.label)||!readDate(command.dueDate)||!unique(rows(snapshot.subjects),str(old.subjectId))||!validLabel(old.title)||snapshot.tasks!==undefined&&!Array.isArray(snapshot.tasks))return {error:'Choose a valid milestone and deadline.'};
  if(milestones.some(m=>!isRecord(m)))return {error:'Milestones need recovery.'};
  const taskId=crypto.randomUUID(),id=crypto.randomUUID(),label=command.label.trim();
  const task={id:taskId,title:str(old.title)+': '+label,type:'project',subjectId:old.subjectId,due:command.dueDate,minutes:45,online:false,important:false,details:'',done:false};
  return save({...old,milestones:[...milestones,{id,label,dueDate:command.dueDate,done:false,taskId}]},[...tasks,task]);
 }
 if(command.kind==='delete'){
  const linked=new Set<Row>();
  for(const m of milestones){
   if(!isRecord(m)||unique(milestones,str(m.id))!==m)return {error:'Milestones need recovery before deleting coursework.'};
   const result=linkedTask(snapshot,old,m);
   if('error' in result)return result;
   if(result.row)linked.add(result.row);
  }
  return {snapshot:{...snapshot,examTasks:list.filter(r=>r!==old),...(linked.size?{tasks:tasks.filter(r=>!linked.has(r as Row))}:{})}};
 }
 const milestone=unique(milestones,command.milestoneId);
 if(!milestone)return {error:'Milestone is missing or ambiguous.'};
 const link=linkedTask(snapshot,old,milestone);
 if('error' in link)return link;
 if(command.kind==='complete-milestone'){
  if(typeof command.done!=='boolean')return {error:'Choose a valid completion state.'};
  return save({...old,milestones:milestones.map(m=>m===milestone?{...milestone,done:command.done}:m)},link.row?tasks.map(t=>t===link.row?{...link.row,done:command.done}:t):undefined);
 }
 if(command.kind==='delete-milestone')return save({...old,milestones:milestones.filter(m=>m!==milestone)},link.row?tasks.filter(t=>t!==link.row):undefined);
 return {error:'Unsupported coursework action.'};
}
