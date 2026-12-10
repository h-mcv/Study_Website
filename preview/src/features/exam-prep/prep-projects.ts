import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {projectStages,dateKey,topicKey} from './prep-model.ts';
import {examCalendar} from './calendar-export.ts';
import {readDate} from '../planner/planner-model.ts';
import {prepSubjects} from './exam-prep-history.ts';

type Row=Record<string,unknown>;
type Stage=Row&{name:string;done:boolean;date?:string};
type Note=Row&{date:string;text:string;source:string};
export type PrepProject=Row&{id:string;subject:string;title:string;deadline:string;brief:string;stages:Stage[];notes:Note[]};
type Fields={title:string;deadline:string;brief:string;criteria:string};
export type PrepProjectCommand=({kind:'create';subjectId:string}&Fields)|({kind:'edit';id:string}&Fields)|{kind:'stage';id:string;index:number;done:boolean}|{kind:'note';id:string;text:string;source:string};
export type PrepProjectSave=(command:PrepProjectCommand)=>Promise<boolean>;
const txt=(value:unknown,max:number):value is string=>typeof value==='string'&&value.length<=max;
export function prepProjectUrl(value:unknown){
 if(!txt(value,500))return null;
 if(!value.trim())return '';
 try{const url=new URL(value.trim());return ['http:','https:'].includes(url.protocol)&&!url.username&&!url.password?url.href.length<=500?url.href:null:null;}catch{return null;}
}
function projectOf(row:unknown):PrepProject|null{
 if(!isRecord(row)||!txt(row.id,200)||!row.id||!txt(row.subject,100)||!row.subject||!txt(row.title,120)||!row.title.trim()||typeof row.deadline!=='string'||!readDate(row.deadline)||!txt(row.brief,500)||!Array.isArray(row.stages)||!Array.isArray(row.notes)||row.stages.length>45||row.stages.some(stage=>!isRecord(stage)||!txt(stage.name,1800)||!stage.name.trim()||typeof stage.done!=='boolean'||stage.date!==undefined&&(typeof stage.date!=='string'||!readDate(stage.date)))||row.notes.some(note=>!isRecord(note)||typeof note.date!=='string'||!readDate(note.date)||!txt(note.text,1200)||!txt(note.source,500)))return null;
 return row as PrepProject;
}
function rawProjects(snapshot:LegacyStudySnapshot){
 if(snapshot.examPrep!==undefined&&!isRecord(snapshot.examPrep))return null;
 const prep=isRecord(snapshot.examPrep)?snapshot.examPrep:{};
 if(prep.projects!==undefined&&!Array.isArray(prep.projects))return null;
 return {prep,rows:Array.isArray(prep.projects)?prep.projects:[]};
}
export function readPrepProjects(snapshot:LegacyStudySnapshot){
 const raw=rawProjects(snapshot);if(!raw)return null;
 const projects=raw.rows.flatMap(row=>{const parsed=projectOf(row);return parsed&&raw.rows.filter(other=>isRecord(other)&&other.id===parsed.id).length===1?[parsed]:[];});
 return {projects,ignored:raw.rows.length-projects.length};
}
export function applyPrepProjectCommand(snapshot:LegacyStudySnapshot,command:PrepProjectCommand,now=Date.now()):{snapshot:LegacyStudySnapshot}|{error:string}{
 const raw=rawProjects(snapshot);if(!raw||!Number.isFinite(now))return {error:'Saved coursework projects need recovery.'};
 const today=dateKey(new Date(now));
 const target=command.kind==='create'?null:readPrepProjects(snapshot)?.projects.find(row=>row.id===command.id);
 if(command.kind!=='create'&&!target)return {error:'Choose an identified coursework project.'};
 const write=(project:PrepProject)=>({snapshot:{...snapshot,examPrep:{...raw.prep,projects:target?raw.rows.map(row=>row===target?project:row):[...raw.rows,project]}}});
 if(command.kind==='stage'){
  if(!target||!Number.isInteger(command.index)||command.index<0||command.index>=target.stages.length||typeof command.done!=='boolean')return {error:'Choose a valid checklist item.'};
  return write({...target,stages:target.stages.map((row,index)=>index===command.index?{...row,done:command.done}:row)});
 }
 if(command.kind==='note'){
  const source=prepProjectUrl(command.source);
  if(!target||!txt(command.text,1200)||source===null||!command.text.trim()&&!source||target.notes.length>=1000)return {error:'Enter a research note or a valid web URL (up to 1,000 entries).'};
  return write({...target,notes:[...target.notes,{date:today,text:command.text.trim(),source}]});
 }
 const {title,deadline,criteria}=command,brief=prepProjectUrl(command.brief);
 if(!txt(title,120)||!title.trim()||!readDate(deadline)||(!target||deadline!==target.deadline)&&deadline<today||brief===null||!txt(criteria,1800))return {error:'Enter a project title, valid deadline, optional web link and criteria.'};
 const criteriaRows=criteria.split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
 if(criteriaRows.length>25)return {error:'Add at most 25 criteria per edit.'};
 const suggested=projectStages(deadline,today) as Stage[];
 const stages=target?target.stages.map((stage,index)=>deadline!==target.deadline&&!stage.done&&stage.date&&suggested[index]?.name===stage.name&&suggested[index]?.date?{...stage,date:suggested[index]!.date!}:stage):suggested;
 const keys=new Set(stages.map(stage=>topicKey(stage.name)));
 for(const name of criteriaRows){const key=topicKey(name);if(!key||keys.has(key))continue;keys.add(key);stages.push({name,done:false});}
 if(stages.length>45)return {error:'The checklist can contain up to 45 items. Existing items were kept.'};
 if(target)return write({...target,title:title.trim(),deadline,brief,stages});
 if(command.kind!=='create')return {error:'Choose an available project.'};
 const subject=prepSubjects(snapshot).find(row=>row.id===command.subjectId);
 if(!subject)return {error:'Choose an active subject.'};
 return write({id:crypto.randomUUID(),subject:subject.key,title:title.trim(),deadline,brief,stages,notes:[]});
}
export function exportPrepProjectDeadlines(projects:readonly PrepProject[]){
 return examCalendar(projects.map(row=>({id:row.id,title:row.title,date:row.deadline})));
}
