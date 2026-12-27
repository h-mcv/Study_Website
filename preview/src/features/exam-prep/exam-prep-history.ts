import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {topicKey,mastery,makeStudyPlan,dateKey,daysTo} from './prep-model.ts';
import {topics as defaultTopics,officialExams} from './reference-content.ts';
import {decodeMarkResponse,type MarkFeedback} from '../papers/practice-marking.ts';
import {createExamMarkEvidence,readExamMarkEvidence,type MarkCapture,type ExamMarkEvidence} from '../learning/exam-evidence.ts';
import {saveMistakeFlashcard} from './mistake-flashcard.ts';
import {buildQuestionIndex} from '../flashcards/legacy-review-sessions.ts';
import type {Flashcard,QuestionResult} from '../papers/paper-marking.ts';
import {followUpDue,scheduleFollowUp,withoutSchedule} from './follow-up.ts';
import {maxMarkedPapers,storedResult} from './paper-marks.ts';
export type ExamPrepCommand={kind:'record-mark';subjectId:string;topic:string;year:number;question:string;feedback:MarkFeedback;capture?:MarkCapture}|{kind:'review-mistake';id:string;resolved:boolean}|{kind:'mistake-card';id:string}|{kind:'record-paper-marks';subjectId:string;year:number;keepResults?:boolean;paper:{id:string;label:string};results:{result:QuestionResult;question:string}[]}|{kind:'follow-up';id:string;got:boolean}|{kind:'suggested-cards';subjectId:string;source:string;cards:Flashcard[]}|{kind:'add-mistake';subjectId:string;topic:string;prompt:string;answer:string;type:typeof types[number];year:number}|{kind:'diagnostic';subjectId:string;topic:string;percent:number;year:number;target?:number}|{kind:'build-prep-plan';year:number;cycle:'lc'|'jc';minutes:number;carry?:boolean}|{kind:'complete-prep-block';year:number;id:string};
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
function readableAttempt(row:unknown){
 return isRecord(row)&&!!text(row.subject)&&!!topicKey(row.topic)&&typeof row.score==='number'&&Number.isFinite(row.score)&&row.score>=0&&row.score<=1&&sources.includes(row.source as typeof sources[number])&&validTime(row.at)&&validYear(row.year);
}
function readableMistake(row:unknown){
 return isRecord(row)&&!!text(row.id)&&!!text(row.subject)&&!!topicKey(row.topic)&&!!text(row.prompt)&&typeof row.answer==='string'&&validTime(row.at)&&types.includes(row.type as typeof types[number])&&typeof row.resolved==='boolean'&&typeof row.count==='number'&&Number.isSafeInteger(row.count)&&row.count>=1;
}
/** History remains readable even with damaged rows, but appending would
 * eventually trim them from the bounded legacy collections. Stop before that. */
function writableEvidence(prep:NonNullable<ReturnType<typeof readPrep>>){
 return prep.attempts.every(readableAttempt)&&prep.mistakes.every(readableMistake)&&new Set(prep.mistakes.map(row=>isRecord(row)?row.id:null)).size===prep.mistakes.length;
}
export function applyExamPrepCommand(snapshot:LegacyStudySnapshot,command:ExamPrepCommand,now=Date.now()):{snapshot:LegacyStudySnapshot}|{error:string}{
 const prep=readPrep(snapshot);if(!prep)return {error:'Saved exam preparation records need recovery.'};
 if(command.kind==='build-prep-plan'||command.kind==='complete-prep-block')return applyPrepPlan(snapshot,command,now);
 if(command.kind==='mistake-card'){
  const rows=prep.mistakes.filter(row=>isRecord(row)&&row.id===command.id);
  if(rows.length!==1||!isRecord(rows[0]))return {error:'The saved mistake is unavailable or ambiguous.'};
  const row=rows[0],subjects=prepSubjects(snapshot).filter(subject=>subject.key===row.subject);
  if(subjects.length!==1)return {error:'Choose an unambiguous active subject before saving the correction.'};
  return saveMistakeFlashcard(snapshot,command.id,subjects[0]!.id,text(row.prompt),text(row.answer),now);
 }
 if(command.kind==='record-paper-marks')return recordPaperMarks(snapshot,command,now);
 if(command.kind==='follow-up'){
  if(!writableEvidence(prep))return {error:'Unreadable practice evidence needs recovery before adding records.'};
  const rows=prep.mistakes.filter(row=>isRecord(row)&&row.id===command.id);
  const row=rows[0];
  if(rows.length!==1||!isRecord(row)||row.resolved!==false||typeof row.at!=='number'||typeof command.got!=='boolean'||!validTime(now))return {error:'The saved mistake is unavailable or ambiguous.'};
  const today=dateKey(new Date(now));
  // Retrying early is practice, but it does not stretch the spacing.
  if(command.got&&followUpDue({due:row.due,at:row.at})>today)return {error:'This follow-up is not due yet.'};
  const year=defaultPrepYear(snapshot);
  const attempt={subject:text(row.subject),topic:text(row.topic),score:command.got?1:0,source:'flashcard',at:now,year};
  const next={...row,...scheduleFollowUp(row,command.got,today),...(command.got?{}:{count:(typeof row.count==='number'?row.count:1)+1})};
  return {snapshot:{...snapshot,examPrep:{...prep,attempts:[...prep.attempts,attempt].slice(-1500),mistakes:prep.mistakes.map(item=>item===row?next:item)}}};
 }
 if(command.kind==='suggested-cards'){
  const subject=prepSubjects(snapshot).find(row=>row.id===command.subjectId);
  if(!subject||!command.source||command.source.length>400||!Array.isArray(command.cards)||!command.cards.length||command.cards.length>60)return {error:'Choose flashcards for an active subject.'};
  let next=snapshot,added=0;
  for(const card of command.cards){
   const front=text(card.front).trim().slice(0,300),back=text(card.back).trim().slice(0,500);
   // Keyed by the question side, so adding twice never duplicates a card.
   const saved=saveMistakeFlashcard(next,command.source+':'+topicKey(front).slice(0,120),subject.id,front,back,now);
   if('snapshot' in saved){next=saved.snapshot;added++;}
   else if(!saved.error.includes('already saved'))return saved;
  }
  return added?{snapshot:next}:{error:'These cards are already in your flashcards.'};
 }
 if(command.kind==='add-mistake'||command.kind==='diagnostic'){
  if(!writableEvidence(prep))return {error:'Unreadable practice evidence needs recovery before adding records.'};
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
  return {snapshot:{...snapshot,examPrep:{...prep,mistakes:prep.mistakes.map(row=>row===rows[0]?{...rows[0],resolved:command.resolved,...(command.resolved?{}:{step:0,due:dateKey(new Date(now))})}:row)}}};
 }
 const subject=prepSubjects(snapshot).find(s=>s.id===command.subjectId);
 const topic=text(command.topic).trim(),question=text(command.question).trim();
 if(!subject||!topic||topic.length>150||!topicKey(topic)||!question||question.length>2200||!validYear(command.year)||!validTime(now))return {error:'Choose an active subject, exam year, topic and question.'};
 const decoded=decodeMarkResponse(command.feedback,command.feedback.max);
 if(!decoded||!('feedback' in decoded)||decoded.feedback.earned!==command.feedback.earned)return {error:'The mark breakdown is inconsistent.'};
 const result=decoded.feedback,score=result.earned/result.max;
 if(!Number.isFinite(score)||score<0||score>1)return {error:'The estimated mark is invalid.'};
 const learningMark=command.capture===undefined?null:createExamMarkEvidence(command.capture,result,subject.key);
 if(command.capture!==undefined&&!learningMark)return {error:'The practice marking provenance is inconsistent.'};
 return recordPrepEvidence(snapshot,{subject:subject.key,topic,score,source:'marking',year:command.year,prompt:question,answer:result.workedAnswer.slice(0,3000),type:result.mistakeType,maxMarks:result.max,...(learningMark?{learningMark}:{})},now);
}
/** Save checked question results. Saving the same work twice changes nothing,
 * and marking a question again on the same day replaces that day's evidence. */
function recordPaperMarks(snapshot:LegacyStudySnapshot,command:Extract<ExamPrepCommand,{kind:'record-paper-marks'}>,now:number):{snapshot:LegacyStudySnapshot}|{error:string}{
 const prep=readPrep(snapshot) as (ReturnType<typeof readPrep>&Record<string,unknown>)|null;
 if(!prep)return {error:'Saved exam preparation records need recovery.'};
 if(!writableEvidence(prep))return {error:'Unreadable practice evidence needs recovery before adding records.'};
 if(prep.markings!==undefined&&!isRecord(prep.markings))return {error:'Saved paper marking needs recovery.'};
 const subject=prepSubjects(snapshot).find(row=>row.id===command.subjectId);
 const id=text(command.paper?.id),label=text(command.paper?.label).trim().slice(0,200);
 if(!subject||!id||id.length>300||!label||!validYear(command.year)||!validTime(now)||!Array.isArray(command.results)||!command.results.length||command.results.length>60)return {error:'Choose an active subject, exam year and marked questions.'};
 // Topic bank marks count as evidence without taking a marked-paper slot.
 const keep=command.keepResults!==false;
 const markings=isRecord(prep.markings)?prep.markings:{};
 const old=Object.hasOwn(markings,id)?markings[id]:undefined;
 if(old!==undefined&&(!isRecord(old)||!isRecord(old.results)))return {error:'Saved marking for this paper needs recovery.'};
 const results:Record<string,unknown>={...(isRecord(old)&&isRecord(old.results)?old.results:{})};
 let attempts=prep.attempts,mistakes=prep.mistakes,changed=false;
 for(const entry of command.results){
  const result=storedResult(entry.result);
  if(!result)return {error:'A mark breakdown is inconsistent.'};
  const before=storedResult(results[result.key]);
  const markKey='paper:'+id+'#'+result.key;
  if(keep?before&&before.at===result.at&&before.hash===result.hash:attempts.some(row=>isRecord(row)&&row.markKey===markKey&&row.at===result.at))continue;
  changed=true;results[result.key]=result;
  const day=dateKey(new Date(result.at)),score=result.earned/result.max;
  const topic=(result.topic||subject.name+' paper questions').slice(0,150);
  const sameDay=(row:unknown)=>isRecord(row)&&row.markKey===markKey&&validTime(row.at)&&dateKey(new Date(row.at))===day;
  attempts=[...attempts.filter(row=>!sameDay(row)),{subject:subject.key,topic,score,source:'marking',at:result.at,year:command.year,markKey}].slice(-1500);
  const previous=mistakes.find(row=>isRecord(row)&&row.markKey===markKey&&row.subject===subject.key);
  const lost=result.points.filter(point=>point.awarded<point.available);
  if(score<.8&&lost.length){
   const row={...(isRecord(previous)?withoutSchedule(previous):{}),id:isRecord(previous)?previous.id:crypto.randomUUID(),subject:subject.key,topic,
    prompt:(label+', '+result.label+(entry.question?': '+text(entry.question).trim():'')).slice(0,1400),
    answer:('To gain the lost marks:\n'+lost.map(point=>'- '+point.criterion+': '+point.feedback).join('\n')).slice(0,1500),
    type:result.mistakeType,source:'marking',smartQuestionId:null,maxMarks:Number.isInteger(result.max)?result.max:null,at:result.at,
    count:isRecord(previous)&&typeof previous.count==='number'?previous.count+(sameDay(previous)?0:1):1,resolved:false,markKey};
   mistakes=[row,...mistakes.filter(item=>item!==previous)].slice(0,600);
  }else if(isRecord(previous)&&previous.resolved===false&&!sameDay(previous)&&score>=.8){
   // A later attempt that now earns the marks counts as a successful retry.
   mistakes=mistakes.map(item=>item===previous?{...previous,...scheduleFollowUp(previous,true,day),at:result.at}:item);
  }
 }
 if(!changed)return {error:'These results are already saved.'};
 const papers=Object.entries({...markings,[id]:{label,subject:subject.key,at:now,results}})
  .sort(([,a],[,b])=>(isRecord(b)&&typeof b.at==='number'?b.at:0)-(isRecord(a)&&typeof a.at==='number'?a.at:0)).slice(0,maxMarkedPapers);
 return {snapshot:{...snapshot,examPrep:{...prep,year:command.year,attempts,mistakes,...(keep?{markings:Object.fromEntries(papers)}:{})}}};
}
export type PrepEvidence={subject:string;topic:string;score:number;source:'marking'|'paper'|'diagnostic'|'listening'|'flashcard';year:number;prompt:string;answer:string;type:typeof types[number];mistake?:boolean;smartQuestionId?:string;maxMarks?:number;learningMark?:ExamMarkEvidence};
export function recordPrepEvidence(snapshot:LegacyStudySnapshot,evidence:PrepEvidence,now=Date.now()):{snapshot:LegacyStudySnapshot}|{error:string}{
 const prep=readPrep(snapshot);if(!prep)return {error:'Saved exam preparation records need recovery.'};
 if(!writableEvidence(prep))return {error:'Unreadable practice evidence needs recovery before adding records.'};
 const {subject,topic,score,source,year,prompt,answer,type}=evidence;
 if(!subject||subject.length>100||!topic.trim()||topic.length>150||!topicKey(topic)||!Number.isFinite(score)||score<0||score>1||!sources.includes(source)||!validYear(year)||!validTime(now)||!types.includes(type)||!prompt.trim()||prompt.length>3000||answer.length>3000)return {error:'Invalid practice evidence.'};
 const learningMark=evidence.learningMark===undefined?null:readExamMarkEvidence(evidence.learningMark,subject);
 if(evidence.learningMark!==undefined&&(!learningMark||source!=='marking'||Math.abs(learningMark.earned/learningMark.max-score)>1e-8))return {error:'The practice marking evidence is inconsistent.'};
 if(learningMark&&prep.attempts.some(row=>isRecord(row)&&isRecord(row.learningMark)&&row.learningMark.attemptId===learningMark.attemptId))return {error:'This marking result has already been saved.'};
 const attempts=[...prep.attempts,{subject,topic,score,source,at:now,year,...(learningMark?{learningMark}:{})}].slice(-1500);
 let mistakes=prep.mistakes;
 if(evidence.mistake??score<1){
  const matches=mistakes.filter(row=>isRecord(row)&&row.subject===subject&&topicKey(row.prompt)===topicKey(prompt));
  if(matches.length>1)return {error:'Multiple matching saved mistakes need review before recording.'};
  const old=matches[0];
  if(old!==undefined&&(!isRecord(old)||typeof old.id!=='string'||!old.id||typeof old.count!=='number'||!Number.isSafeInteger(old.count)||old.count<1||old.count>=Number.MAX_SAFE_INTEGER||mistakes.filter(row=>isRecord(row)&&row.id===old.id).length!==1))return {error:'The matching saved mistake needs recovery.'};
  const row={...(isRecord(old)?withoutSchedule(old):{}),id:isRecord(old)?old.id:crypto.randomUUID(),subject,topic,prompt,answer:answer.slice(0,3000),type,source,smartQuestionId:source==='flashcard'?evidence.smartQuestionId??null:null,maxMarks:learningMark?.max??(typeof evidence.maxMarks==='number'&&Number.isInteger(evidence.maxMarks)&&evidence.maxMarks>0&&evidence.maxMarks<=400?evidence.maxMarks:null),at:now,count:isRecord(old)&&typeof old.count==='number'?old.count+1:1,resolved:false};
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
  return [{id:text(row.id),subject:text(row.subject),topic:text(row.topic),prompt:text(row.prompt),answer:text(row.answer),at:row.at,type:text(row.type),count:row.count,resolved:row.resolved,due:followUpDue({due:row.due,at:row.at})}];
 }).sort((a,b)=>b.at-a.at);
 const active=prepSubjects(snapshot);
 const coverage=new Map<string,Map<string,string>>();
 function add(subject:string,topic:string){const key=topicKey(topic);if(!subject||!key)return;let group=coverage.get(subject);if(!group){group=new Map();coverage.set(subject,group);}group.set(key,topic);}
 for(const row of active){coverage.set(row.key,coverage.get(row.key)??new Map());if(Object.hasOwn(defaultTopics,row.key))for(const topic of defaultTopics[row.key as keyof typeof defaultTopics])add(row.key,topic);}
 for(const row of Array.isArray(snapshot.classTopics)?snapshot.classTopics:[]){if(!isRecord(row))continue;const subject=active.find(item=>item.id===row.subjectId);if(subject&&typeof row.label==='string')add(subject.key,row.label);}
 for(const row of matching)add(row.subject,row.topic);
 const targets=isRecord(prep.targets)?prep.targets:{};
 const readiness=[...coverage].map(([subject,group])=>{const value=targets[year+':'+subject];const target=typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=100?value:80;const rows=[...group.values()].map(topic=>({topic,...mastery(matching,subject,topic,year)}));const practised=rows.filter(row=>row.score!==null);return {subject,target,total:rows.length,practised:practised.length,secure:practised.filter(row=>row.score!==null&&row.score>=target&&row.confidence!=='Limited').length,written:matching.filter(row=>row.subject===subject&&(row.source==='paper'||row.source==='marking')).length,average:practised.length?Math.round(practised.reduce((sum,row)=>sum+(row.score??0),0)/practised.length):null,nextTopic:rows.slice().sort((a,b)=>(a.score??35)-(b.score??35))[0]?.topic??null};});
 return {attempts:matching.sort((a,b)=>b.at-a.at),estimates,mistakes,readiness,coverage:[...coverage].flatMap(([subject,group])=>[...group.values()].map(topic=>({subject,topic}))),ignored:prep.attempts.length-attempts.length+prep.mistakes.length-mistakes.length};
}

type PrepBlock={id:string;label:string;kind:string;minutes:number;href?:string;deck?:string};
type PrepPlan={year?:number;minutes:number;blocks:PrepBlock[];completed:string[]};
function planRow(value:unknown):value is PrepPlan{
 return isRecord(value)&&(value.year===undefined||validYear(value.year))&&typeof value.minutes==='number'&&Number.isInteger(value.minutes)&&value.minutes>=5&&value.minutes<=480&&Array.isArray(value.blocks)&&value.blocks.every(row=>isRecord(row)&&typeof row.id==='string'&&!!row.id&&typeof row.label==='string'&&typeof row.kind==='string'&&typeof row.minutes==='number'&&Number.isInteger(row.minutes)&&row.minutes>=1&&row.minutes<=480)&&new Set(value.blocks.map(row=>row.id)).size===value.blocks.length&&Array.isArray(value.completed)&&value.completed.every(id=>typeof id==='string');
}
export function readDailyPrepPlan(snapshot:LegacyStudySnapshot,now=Date.now()):PrepPlan|null{
 const prep=readPrep(snapshot);const plans=prep&&isRecord(prep.plans)?prep.plans:{};
 const row=plans[dateKey(new Date(now))];return planRow(row)?row:null;
}
export function prepBlockHref(block:PrepBlock):string|null{
 if(block.kind==='Break')return '/tools/pomodoro-timer';
 if(block.kind==='Due flashcards')return '/flashcards';
 if(block.kind==='Coursework')return '/tests-and-exams?section=coursework';
 if(block.kind==='Mistake practice')return '/study?section=mistakes';
 if(block.kind==='Topic practice'&&typeof block.href==='string'&&block.href.startsWith('/past-papers?section=questions&'))return block.href;
 return null;
}
function applyPrepPlan(snapshot:LegacyStudySnapshot,command:Extract<ExamPrepCommand,{kind:'build-prep-plan'|'complete-prep-block'}>,now:number):{snapshot:LegacyStudySnapshot}|{error:string}{
 const prep=readPrep(snapshot);
 if(!prep||!validYear(command.year)||!validTime(now))return {error:'Saved revision plan needs recovery.'};
 const today=dateKey(new Date(now));const plans=isRecord(prep.plans)?prep.plans:{};
 const raw=plans[today];const existing=planRow(raw)?raw:undefined;
 if(raw!==undefined&&!existing)return {error:'Today’s saved plan needs recovery.'};
 if(existing?.year!==undefined&&existing.year!==command.year)return {error:'Today’s plan belongs to a different exam year. Select that year before changing it.'};
 if(command.kind==='complete-prep-block'){
  if(!existing||!existing.blocks.some(block=>block.id===command.id)||existing.completed.includes(command.id))return {error:'This plan block is unavailable or already complete.'};
  return {snapshot:{...snapshot,examPrep:{...prep,plans:{...plans,[today]:{...existing,completed:[...existing.completed,command.id]}}}}};
 }
 if(!['lc','jc'].includes(command.cycle)||command.carry!==undefined&&typeof command.carry!=='boolean'||!Number.isInteger(command.minutes)||command.minutes<5||command.minutes>480||command.minutes%5!==0)return {error:'Choose 5–480 available minutes in five-minute steps.'};
 const history=readExamPrepHistory(snapshot,command.year);if(!history)return {error:'Practice history needs recovery.'};
 const subjects=prepSubjects(snapshot);
 const dates:Record<string,unknown>[]=[...officialExams(command.cycle,command.year),...(Array.isArray(prep.exams)?prep.exams.filter(isRecord).filter(row=>row.cycle===command.cycle):[])];
 for(const period of Array.isArray(snapshot.exams)?snapshot.exams:[]){if(!isRecord(period)||!Array.isArray(period.sittings))continue;for(const sitting of period.sittings){if(!isRecord(sitting))continue;const subject=subjects.find(row=>row.id===sitting.subjectId);if(subject&&typeof sitting.date==='string')dates.push({subject:subject.key,date:sitting.date});}}
 type Candidate=PrepBlock&{days?:number;score?:number|null;target?:number;due?:number;carry?:boolean};
 const candidates:Candidate[]=history.coverage.map(({subject,topic})=>{
  const days=dates.filter(row=>isRecord(row)&&row.subject===subject&&typeof row.date==='string').map(row=>daysTo(String(row.date),today)).filter(n=>Number.isFinite(n)&&n>=0);
  return {id:subject+'/'+topicKey(topic),label:(subjects.find(row=>row.key===subject)?.name??subject)+' · '+topic,kind:'Topic practice',minutes:25,score:mastery(history.attempts,subject,topic,command.year,now).score,target:history.readiness.find(row=>row.subject===subject)?.target??80,...(days.length?{days:Math.min(...days)}:{}),href:'/past-papers?section=questions&subject='+encodeURIComponent(subject)+'&topic='+encodeURIComponent(topic)};
 });
 const counts=new Map<string,number>();
 const index=buildQuestionIndex(snapshot);
 for(const question of index.questions.values()){if(!question||typeof question.dueAt!=='number'||question.dueAt<=0||question.dueAt>now||!Array.isArray(question.sourceRefs))continue;for(const id of new Set(question.sourceRefs.flatMap(ref=>isRecord(ref)&&typeof ref.deckId==='string'?[ref.deckId]:[])))counts.set(id,(counts.get(id)??0)+1);}
 for(const deck of Array.isArray(snapshot.flashcardDecks)?snapshot.flashcardDecks:[]){if(!isRecord(deck)||typeof deck.id!=='string'||!counts.has(deck.id))continue;candidates.push({id:'deck/'+deck.id,deck:deck.id,label:text(deck.name)||text(deck.topic)||'Flashcards',kind:'Due flashcards',due:counts.get(deck.id)!,minutes:15,href:'/flashcards'});}
 for(const project of Array.isArray(prep.projects)?prep.projects:[]){if(!isRecord(project)||typeof project.id!=='string'||typeof project.deadline!=='string'||typeof project.title!=='string'||!Array.isArray(project.stages)||!(project.deadline.startsWith(String(command.year))||command.year===2027&&project.deadline.startsWith('2026-')))continue;const i=project.stages.findIndex(row=>isRecord(row)&&row.done===false);const stage=project.stages[i];if(i<0||!isRecord(stage)||typeof stage.name!=='string')continue;const day=typeof stage.date==='string'?daysTo(stage.date,today):daysTo(project.deadline,today);candidates.push({id:'project/'+project.id+'/'+i,label:project.title+' · '+stage.name,kind:'Coursework',minutes:25,...(Number.isFinite(day)?{days:Math.max(0,day)}:{}),href:'/tests-and-exams?section=coursework'});}
 // Only mistakes whose retry has come round.
 const unresolved=history.mistakes.filter(row=>!row.resolved&&row.due<=today).length;if(unresolved)candidates.push({id:'mistakes',label:'Retry saved mistakes',kind:'Mistake practice',minutes:15,due:unresolved});
 const unique=[...new Map(candidates.map(row=>[row.id,row])).values()];
 const prior=Object.entries(plans).filter(([date,row])=>date<today&&planRow(row)).sort(([a],[b])=>b.localeCompare(a))[0];
 const carry=new Set<string>();
 if(command.carry!==false&&prior&&daysTo(today,prior[0])<=7&&planRow(prior[1])&&(prior[1].year===undefined||prior[1].year===command.year))for(const block of prior[1].blocks)if(!prior[1].completed.includes(block.id))carry.add(block.id);
 const completed=existing?.completed??[];
 const done=(existing?.blocks??[]).filter(block=>completed.includes(block.id));
 const remaining=command.minutes-done.reduce((sum,row)=>sum+row.minutes,0);
 if(remaining<0)return {error:'Available minutes cannot be less than completed work.'};
 const rest=command.minutes>=60&&remaining>=45&&!completed.includes('break')?10:0;
 const upcoming:Candidate[]=makeStudyPlan(unique.map(row=>({...row,carry:carry.has(row.id)})),remaining-rest,completed);
 if(rest&&upcoming.length>1)upcoming.splice(1,0,{id:'break',label:'Rest away from your screen',kind:'Break',minutes:rest,href:'/tools/pomodoro-timer'});
 const next={...existing,year:command.year,minutes:command.minutes,completed,blocks:[...done,...upcoming]};
 return {snapshot:{...snapshot,examPrep:{...prep,year:command.year,plans:{...plans,[today]:next}}}};
}
