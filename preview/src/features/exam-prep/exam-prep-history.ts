import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {topicKey,mastery} from '../../../../study-prep/model.js';
import {topics as defaultTopics} from '../../../../study-prep/content.js';
import {decodeMarkResponse,type MarkFeedback} from '../papers/practice-marking.ts';
import {saveMistakeFlashcard} from './mistake-flashcard.ts';
export type ExamPrepCommand={kind:'record-mark';subjectId:string;topic:string;year:number;question:string;feedback:MarkFeedback}|{kind:'review-mistake';id:string;resolved:boolean}|{kind:'mistake-card';id:string}|{kind:'add-mistake';subjectId:string;topic:string;prompt:string;answer:string;type:typeof types[number];year:number}|{kind:'diagnostic';subjectId:string;topic:string;percent:number;year:number;target?:number};
export type ExamPrepSave=(command:ExamPrepCommand)=>Promise<boolean>;
const sources=['flashcard','diagnostic','paper','marking','listening'] as const;
const types=['recall','formula','calculation','reading','analysis','timing','other'] as const;
const text=(value:unknown)=>typeof value==='string'?value:'';
const validYear=(value:unknown):value is number=>typeof value==='number'&&Number.isInteger(value)&&value>=2026&&value<=2035;
const validTime=(value:unknown):value is number=>typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=8640000000000000;
export function defaultPrepYear(snapshot:LegacyStudySnapshot){
 const saved=isRecord(snapshot.examPrep)?snapshot.examPrep.year:undefined;
 return validYear(saved)?saved:Math.min(2035,Math.max(2027,Number(new Intl.DateTimeFormat('en-IE',{year:'numeric',timeZone:'Europe/Dublin'}).format(new Date()))));
}
export function prepSubjects(snapshot:LegacyStudySnapshot){
 const rows=Array.isArray(snapshot.subjects)?snapshot.subjects.filter(isRecord):[];
 return rows.flatMap(row=>{
  const id=text(row.id),key=text(row.taxonomyId)||id,name=text(row.name);
  return id&&key.length<=100&&name&&row.active!==false&&rows.filter(r=>r.id===id).length===1?[{id,key,name}]:[];
 }).sort((a,b)=>a.name.localeCompare(b.name));
}
function readPrep(snapshot:LegacyStudySnapshot){
 if(snapshot.examPrep!==undefined&&!isRecord(snapshot.examPrep))return null;
 const prep=isRecord(snapshot.examPrep)?snapshot.examPrep:{};
 for(const key of ['attempts','mistakes','projects','exams'])if(prep[key]!==undefined&&!Array.isArray(prep[key]))return null;
 for(const key of ['plans','targets'])if(prep[key]!==undefined&&!isRecord(prep[key]))return null;
 return {...prep,attempts:Array.isArray(prep.attempts)?prep.attempts:[],mistakes:Array.isArray(prep.mistakes)?prep.mistakes:[],projects:prep.projects??[],exams:prep.exams??[],plans:prep.plans??{},targets:prep.targets??{}};
}
export function applyExamPrepCommand(snapshot:LegacyStudySnapshot,command:ExamPrepCommand,now=Date.now()):{snapshot:LegacyStudySnapshot}|{error:string}{
 const prep=readPrep(snapshot);if(!prep)return {error:'Saved exam preparation records need recovery.'};
 if(command.kind==='mistake-card'){
  const rows=prep.mistakes.filter(row=>isRecord(row)&&row.id===command.id);
  if(rows.length!==1||!isRecord(rows[0]))return {error:'The saved mistake is unavailable or ambiguous.'};
  const row=rows[0],subjects=prepSubjects(snapshot).filter(subject=>subject.key===row.subject);
  if(subjects.length!==1)return {error:'Choose an unambiguous active subject before saving the correction.'};
  return saveMistakeFlashcard(snapshot,command.id,subjects[0]!.id,text(row.prompt),text(row.answer),now);
 }
 if(command.kind==='add-mistake'||command.kind==='diagnostic'){
  const subject=prepSubjects(snapshot).find(row=>row.id===command.subjectId);
  const topic=text(command.topic).trim();
  if(!subject||!topic||topic.length>150||!topicKey(topic)||!validYear(command.year))return {error:'Choose an active subject, exam year and topic.'};
  if(command.kind==='diagnostic'){
   if(!Number.isFinite(command.percent)||command.percent<0||command.percent>100||!validTime(now)||(command.target!==undefined&&(!Number.isFinite(command.target)||command.target<0||command.target>100)))return {error:'Enter a valid diagnostic result from 0 to 100 percent.'};
   return {snapshot:{...snapshot,examPrep:{...prep,year:command.year,attempts:[...prep.attempts,{subject:subject.key,topic,score:command.percent/100,source:'diagnostic',at:now,year:command.year}].slice(-1500),...(command.target===undefined?{}:{targets:{...(isRecord(prep.targets)?prep.targets:{}),[command.year+':'+subject.key]:command.target}})}}};
  }
  const prompt=text(command.prompt).trim(),answer=text(command.answer).trim();
  if(!prompt||prompt.length>1500||answer.length>1500||!types.includes(command.type))return {error:'Enter a valid mistake question and correction.'};
  return recordPrepEvidence(snapshot,{subject:subject.key,topic,score:0,source:'paper',year:command.year,prompt,answer,type:command.type},now);
 }
 if(command.kind==='review-mistake'){
  if(!command.id||typeof command.resolved!=='boolean')return {error:'Choose a valid mistake.'};
  const rows=prep.mistakes.filter(row=>isRecord(row)&&row.id===command.id);
  if(rows.length!==1||!isRecord(rows[0])||typeof rows[0].resolved!=='boolean')return {error:'The saved mistake is unavailable or ambiguous.'};
  return {snapshot:{...snapshot,examPrep:{...prep,mistakes:prep.mistakes.map(row=>row===rows[0]?{...rows[0],resolved:command.resolved}:row)}}};
 }
 const subject=prepSubjects(snapshot).find(s=>s.id===command.subjectId);
 const topic=text(command.topic).trim(),question=text(command.question).trim();
 if(!subject||!topic||topic.length>150||!topicKey(topic)||!question||question.length>2200||!validYear(command.year)||!validTime(now))return {error:'Choose an active subject, exam year, topic and question.'};
 const decoded=decodeMarkResponse(command.feedback,command.feedback.max);
 if(!decoded||!('feedback' in decoded)||decoded.feedback.earned!==command.feedback.earned)return {error:'The mark breakdown is inconsistent.'};
 const result=decoded.feedback,score=result.earned/result.max;
 if(!Number.isFinite(score)||score<0||score>1)return {error:'The estimated mark is invalid.'};
 return recordPrepEvidence(snapshot,{subject:subject.key,topic,score,source:'marking',year:command.year,prompt:question,answer:result.workedAnswer.slice(0,3000),type:result.mistakeType},now);
}
export type PrepEvidence={subject:string;topic:string;score:number;source:'marking'|'paper'|'diagnostic'|'listening'|'flashcard';year:number;prompt:string;answer:string;type:typeof types[number];mistake?:boolean};
export function recordPrepEvidence(snapshot:LegacyStudySnapshot,evidence:PrepEvidence,now=Date.now()):{snapshot:LegacyStudySnapshot}|{error:string}{
 const prep=readPrep(snapshot);if(!prep)return {error:'Saved exam preparation records need recovery.'};
 const {subject,topic,score,source,year,prompt,answer,type}=evidence;
 if(!subject||subject.length>100||!topic.trim()||topic.length>150||!topicKey(topic)||!Number.isFinite(score)||score<0||score>1||!sources.includes(source)||!validYear(year)||!validTime(now)||!types.includes(type)||!prompt.trim()||prompt.length>3000||answer.length>3000)return {error:'Invalid practice evidence.'};
 const attempts=[...prep.attempts,{subject,topic,score,source,at:now,year}].slice(-1500);
 let mistakes=prep.mistakes;
 if(evidence.mistake??score<1){
  const matches=mistakes.filter(row=>isRecord(row)&&row.subject===subject&&topicKey(row.prompt)===topicKey(prompt));
  if(matches.length>1)return {error:'Multiple matching saved mistakes need review before recording.'};
  const old=matches[0];
  if(old!==undefined&&(!isRecord(old)||typeof old.id!=='string'||!old.id||typeof old.count!=='number'||!Number.isSafeInteger(old.count)||old.count<1||old.count>=Number.MAX_SAFE_INTEGER||mistakes.filter(row=>isRecord(row)&&row.id===old.id).length!==1))return {error:'The matching saved mistake needs recovery.'};
  const row={...(isRecord(old)?old:{}),id:isRecord(old)?old.id:crypto.randomUUID(),subject,topic,prompt,answer:answer.slice(0,3000),type,at:now,count:isRecord(old)&&typeof old.count==='number'?old.count+1:1,resolved:false};
  mistakes=[row,...mistakes.filter(item=>item!==old)].slice(0,600);
 }
 return {snapshot:{...snapshot,examPrep:{...prep,year,attempts,mistakes}}};
}
export function readExamPrepHistory(snapshot:LegacyStudySnapshot,year:number){
 const prep=readPrep(snapshot);if(!prep)return null;
 const attempts=prep.attempts.flatMap(row=>{
  if(!isRecord(row)||!text(row.subject)||!text(row.topic)||typeof row.score!=='number'||!Number.isFinite(row.score)||row.score<0||row.score>1||!sources.includes(row.source as typeof sources[number])||!validTime(row.at)||!validYear(row.year))return [];
  return [{subject:text(row.subject),topic:text(row.topic),score:row.score,source:row.source as typeof sources[number],at:row.at,year:row.year}];
 });
 const matching=attempts.filter(row=>row.year===year);
 const pairs=new Map(matching.map(row=>[JSON.stringify([row.subject,topicKey(row.topic)]),{subject:row.subject,topic:row.topic}]));
 const estimates=[...pairs.values()].map(row=>({...row,...mastery(matching,row.subject,row.topic,year)})).sort((a,b)=>a.subject.localeCompare(b.subject)||a.topic.localeCompare(b.topic));
 const mistakes=prep.mistakes.flatMap(row=>{
  if(!isRecord(row)||!text(row.id)||!text(row.subject)||!text(row.topic)||!text(row.prompt)||!validTime(row.at)||!types.includes(row.type as typeof types[number])||typeof row.resolved!=='boolean'||typeof row.count!=='number'||!Number.isSafeInteger(row.count)||row.count<1||prep.mistakes.filter(r=>isRecord(r)&&r.id===row.id).length!==1)return [];
  return [{id:text(row.id),subject:text(row.subject),topic:text(row.topic),prompt:text(row.prompt),answer:text(row.answer),at:row.at,type:text(row.type),count:row.count,resolved:row.resolved}];
 }).sort((a,b)=>b.at-a.at);
 const active=prepSubjects(snapshot);
 const coverage=new Map<string,Map<string,string>>();
 function add(subject:string,topic:string){const key=topicKey(topic);if(!subject||!key)return;let group=coverage.get(subject);if(!group){group=new Map();coverage.set(subject,group);}group.set(key,topic);}
 for(const row of active){coverage.set(row.key,coverage.get(row.key)??new Map());if(Object.hasOwn(defaultTopics,row.key))for(const topic of defaultTopics[row.key as keyof typeof defaultTopics])add(row.key,topic);}
 for(const row of Array.isArray(snapshot.classTopics)?snapshot.classTopics:[]){if(!isRecord(row))continue;const subject=active.find(item=>item.id===row.subjectId);if(subject&&typeof row.label==='string')add(subject.key,row.label);}
 for(const row of matching)add(row.subject,row.topic);
 const targets=isRecord(prep.targets)?prep.targets:{};
 const readiness=[...coverage].map(([subject,group])=>{const value=targets[year+':'+subject];const target=typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=100?value:80;const rows=[...group.values()].map(topic=>({topic,...mastery(matching,subject,topic,year)}));const practised=rows.filter(row=>row.score!==null);return {subject,target,total:rows.length,practised:practised.length,secure:practised.filter(row=>row.score!==null&&row.score>=target&&row.confidence!=='Limited').length,written:matching.filter(row=>row.subject===subject&&(row.source==='paper'||row.source==='marking')).length,average:practised.length?Math.round(practised.reduce((sum,row)=>sum+(row.score??0),0)/practised.length):null,nextTopic:rows.slice().sort((a,b)=>(a.score??35)-(b.score??35))[0]?.topic??null};});
 return {attempts:matching.sort((a,b)=>b.at-a.at),estimates,mistakes,readiness,ignored:prep.attempts.length-attempts.length+prep.mistakes.length-mistakes.length};
}
