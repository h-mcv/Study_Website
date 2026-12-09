import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {mastery,recordAttempt,topicKey,mistakeTypes} from '../../../../study-prep/model.js';
import {deckSyncStamp,editableFlashcardDecks} from '../flashcards/flashcard-commands.ts';
import {topics} from '../../../../study-prep/content.js';
const str=(v:unknown)=>typeof v==='string'?v:'';
const finite=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v);
const yearValid=(v:unknown):v is number=>finite(v)&&Number.isInteger(v)&&v>=2026&&v<=2035;
type Attempt={subject:string;topic:string;score:number;source:string;at:number;year:number};
type Mistake={id:string;subject:string;topic:string;prompt:string;answer:string;type:string;at:number;count:number;resolved:boolean};
const validAttempt=(v:unknown):v is Attempt=>isRecord(v)&&!!str(v.subject)&&!!str(v.topic)&&finite(v.score)&&v.score>=0&&v.score<=1&&['flashcard','diagnostic','paper','marking','listening'].includes(str(v.source))&&finite(v.at)&&yearValid(v.year);
const validMistake=(v:unknown):v is Mistake=>isRecord(v)&&!!str(v.id)&&!!str(v.subject)&&!!str(v.topic)&&!!str(v.prompt)&&typeof v.answer==='string'&&Object.hasOwn(mistakeTypes,str(v.type))&&finite(v.at)&&finite(v.count)&&v.count>=1&&typeof v.resolved==='boolean';
const array=(v:unknown):unknown[]=>Array.isArray(v)?v:[];
export const evidenceTypes=Object.entries(mistakeTypes).map(([id,value])=>({id,label:value[0]??id,tip:value[1]??''}));
export function readEvidence(snapshot:LegacyStudySnapshot,year:number,now=Date.now()){
 const prep=isRecord(snapshot.examPrep)?snapshot.examPrep:{},rawAttempts=array(prep.attempts),rawMistakes=array(prep.mistakes);
 const attempts=rawAttempts.filter(validAttempt),mistakes=rawMistakes.filter(validMistake);
 const targets=isRecord(prep.targets)?prep.targets:{};
 const subjects=new Map<string,string>(),aliases=new Map<string,string>(),rows=new Map<string,Map<string,string>>();
 const add=(subject:string,topic:string)=>{if(!subject||!topicKey(topic))return;const group=rows.get(subject)??new Map<string,string>();group.set(topicKey(topic),topic);rows.set(subject,group);};
 for(const row of array(snapshot.subjects)){
  if(!isRecord(row)||!str(row.id))continue;
  const id=str(row.taxonomyId)||str(row.id);aliases.set(str(row.id),id);subjects.set(id,str(row.name)||id);
  if(row.active!==false&&Object.hasOwn(topics,id))for(const topic of topics[id as keyof typeof topics])add(id,topic);
 }
 for(const row of array(snapshot.classTopics))if(isRecord(row))add(aliases.get(str(row.subjectId))??str(row.subjectId),str(row.label));
 for(const attempt of attempts)if(attempt.year===year){add(attempt.subject,attempt.topic);if(!subjects.has(attempt.subject))subjects.set(attempt.subject,attempt.subject);}
 for(const mistake of mistakes)if(!subjects.has(mistake.subject))subjects.set(mistake.subject,mistake.subject);
 const syllabus=[...subjects].map(([subject,label])=>{
  const targetRaw=targets[year+':'+subject],target=finite(targetRaw)&&targetRaw>=0&&targetRaw<=100?targetRaw:80;
  const evidence=[...(rows.get(subject)?.values()??[])].map(topic=>({topic,...mastery(attempts,subject,topic,year,now)}));
  const practised=evidence.filter(e=>e.score!==null);
  return {subject,label,target,evidence,practised:practised.length,secure:practised.filter(e=>e.score!==null&&e.score>=target&&e.confidence!=='Limited').length,written:attempts.filter(a=>a.year===year&&a.subject===subject&&['paper','marking'].includes(a.source)).length,average:practised.length?Math.round(practised.reduce((sum,e)=>sum+(e.score??0),0)/practised.length):null};
 });
 return {syllabus,mistakes,skipped:rawAttempts.length-attempts.length+rawMistakes.length-mistakes.length};
}
export type EvidenceCommand={kind:'diagnostic';year:number;subject:string;topic:string;score:number;target?:number}|{kind:'mistake';year:number;subject:string;topic:string;prompt:string;answer:string;type:string}|{kind:'resolve';id:string;resolved:boolean}|{kind:'flashcard';id:string};
export function applyEvidenceCommand(snapshot:LegacyStudySnapshot,command:EvidenceCommand):{snapshot:LegacyStudySnapshot}|{error:string}{
 if(snapshot.examPrep!==undefined&&!isRecord(snapshot.examPrep))return {error:'Saved exam preparation needs review.'};
 const original=isRecord(snapshot.examPrep)?snapshot.examPrep:{};
 if(original.attempts!==undefined&&!Array.isArray(original.attempts)||original.mistakes!==undefined&&!Array.isArray(original.mistakes)||original.targets!==undefined&&!isRecord(original.targets))return {error:'Saved evidence needs review.'};
 const attempts=array(original.attempts),mistakes=array(original.mistakes);
 if(command.kind==='flashcard')return saveMistakeCard(snapshot,mistakes,command.id);
 if(command.kind==='resolve'){
  const matches=mistakes.filter(row=>isRecord(row)&&row.id===command.id);
  const match=matches[0];
  if(matches.length!==1||!validMistake(match))return {error:'Choose an existing readable mistake.'};
  return {snapshot:{...snapshot,examPrep:{...original,mistakes:mistakes.map(row=>row===match?{...match,resolved:command.resolved}:row)}}};
 }
 if(!attempts.every(validAttempt)||!mistakes.every(validMistake))return {error:'Unreadable evidence must be recovered before adding records.'};
 if(!yearValid(command.year)||!command.subject||command.subject.length>100||!command.topic.trim()||command.topic.length>150)return {error:'Choose a subject, exam year and topic.'};
 const data={...original,year:command.year,attempts:[...attempts],mistakes:[...mistakes],targets:{...(isRecord(original.targets)?original.targets:{})}};
 if(command.kind==='diagnostic'){
  if(!finite(command.score)||command.score<0||command.score>100||command.target!==undefined&&(!finite(command.target)||command.target<0||command.target>100))return {error:'Enter percentages from 0 to 100.'};
  recordAttempt(data,{subject:command.subject,topic:command.topic,score:command.score/100,source:'diagnostic',year:command.year});
  if(command.target!==undefined)data.targets[command.year+':'+command.subject]=command.target;
 }else{
  if(!command.prompt.trim()||command.prompt.length>3000||command.answer.length>3000||!Object.hasOwn(mistakeTypes,command.type))return {error:'Enter a question and a valid mistake type.'};
  recordAttempt(data,{subject:command.subject,topic:command.topic,score:0,source:'paper',year:command.year,mistake:{prompt:command.prompt,answer:command.answer,type:command.type}});
 }
 return {snapshot:{...snapshot,examPrep:data}};
}

function saveMistakeCard(snapshot:LegacyStudySnapshot,mistakes:unknown[],id:string):{snapshot:LegacyStudySnapshot}|{error:string}{
 const matches=mistakes.filter(row=>isRecord(row)&&row.id===id),mistake=matches[0];
 if(matches.length!==1||!validMistake(mistake)||!mistake.answer.trim()||mistake.prompt.length>3000||mistake.answer.length>3000)return {error:'Choose a readable mistake with a correction.'};
 const subjects=array(snapshot.subjects).filter(row=>isRecord(row)&&row.active!==false&&(str(row.taxonomyId)||str(row.id))===mistake.subject);
 const subject=subjects[0];
 if(subjects.length!==1||!isRecord(subject)||!str(subject.id))return {error:'Choose one active class subject before saving this flashcard.'};
 if(snapshot.flashcardDecks!==undefined&&!Array.isArray(snapshot.flashcardDecks)||snapshot.flashcardDeckTombstones!==undefined&&!isRecord(snapshot.flashcardDeckTombstones))return {error:'The flashcard library needs recovery.'};
 const decks=array(snapshot.flashcardDecks),candidates=decks.filter(d=>isRecord(d)&&d.subjectId===subject.id&&d.examPrepMistakes===true),now=Date.now();
 if(candidates.length>1)return {error:'Multiple mistake review decks need reconciliation.'};
 const card={id:crypto.randomUUID(),front:mistake.prompt,back:mistake.answer,examPrepMistakeId:mistake.id};
 if(!candidates.length){
  if(decks.some(d=>isRecord(d)&&d.subjectId===subject.id&&str(d.topic).trim().toLowerCase()==='exam mistake review'))return {error:'Review the existing deck with this name first.'};
  return {snapshot:{...snapshot,flashcardDecks:[...decks,{id:crypto.randomUUID(),subjectId:subject.id,topic:'Exam mistake review',isPrivate:true,examPrepMistakes:true,createdAt:now,_syncUpdatedAt:now,cards:[card]}]}};
 }
 const deck=editableFlashcardDecks(snapshot).find(d=>d.raw===candidates[0]);
 if(!deck||!Array.isArray(deck.raw.cards)||deck.cards.some(c=>c.status!=='identified'))return {error:'Recover the existing private mistake review deck before editing.'};
 const found=deck.cards.filter(c=>c.status==='identified'&&c.raw.examPrepMistakeId===id);
 if(found.length>1)return {error:'Duplicate mistake flashcards need review.'};
 const existing=found[0];
 if(existing?.status==='identified'&&existing.raw.type!=null&&existing.raw.type!=='term')return {error:'The existing flashcard has a different format. Edit it directly.'};
 const cards=existing?.status==='identified'?deck.raw.cards.map(c=>c===existing.raw?{...existing.raw,front:card.front,back:card.back}:c):[...deck.raw.cards,card];
 return {snapshot:{...snapshot,flashcardDecks:decks.map(d=>d===deck.raw?{...deck.raw,cards,_syncUpdatedAt:deckSyncStamp(deck.raw,now)}:d)}};
}
