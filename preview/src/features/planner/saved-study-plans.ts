import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {readPlannerData} from './backup-planner.ts';
import {calendarSegments} from './planner-calendar.ts';
import {addDays,readDate} from './planner-model.ts';

type Row=Readonly<Record<string,unknown>>;
export type SavedStudyItem={id:string;subjectId:string;label:string;minutes:number;logged:boolean;loggedLabel:string;linked?:boolean;classTopicId?:string;examName?:string;learningActivityId?:string};
export type SavedStudyBlock={eventId:string;slotId:string;start:number;end:number;items:SavedStudyItem[]};
export type SavedStudyDay={date:string;blocks:SavedStudyBlock[];readable:boolean};
export type StudyPlanCommand={kind:'log-study-item';date:string;eventId:string;slotId:string;itemId:string;actualLabel:string;projected?:boolean}|{kind:'add-study-item';date:string;eventId:string;slotId:string;subjectId:string;label:string;minutes:number}|{kind:'remove-study-item';date:string;eventId:string;slotId:string;itemId:string}|{kind:'edit-study-item';date:string;eventId:string;slotId:string;itemId:string;label:string;minutes:number};
const str=(v:unknown)=>typeof v==='string'?v:'';
const label=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=500&&!Array.from(v).some(c=>c.charCodeAt(0)<32||c.charCodeAt(0)===127);
const integer=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&Number.isInteger(v)&&v>=min&&v<=max;
const unique=(rows:unknown,id:string)=>{if(!Array.isArray(rows)||!id)return null;const matches=rows.filter(r=>isRecord(r)&&r.id===id);return matches.length===1&&isRecord(matches[0])?matches[0]:null;};
function decodeDay(value:unknown,date:string):SavedStudyDay{
 const invalid={date,blocks:[],readable:false};
 if(!isRecord(value)||!Array.isArray(value.blocks)||value.blocks.length>100)return invalid;
 const blocks:SavedStudyBlock[]=[],blockKeys=new Set<string>(),itemKeys=new Set<string>();
 for(const raw of value.blocks){
  if(!isRecord(raw)||!str(raw.blockEventId)||!str(raw.blockSlotId)||!integer(raw.start,0,1439)||!integer(raw.end,1,1440)||raw.end<=raw.start||!Array.isArray(raw.items)||raw.items.length>200)return invalid;
  const eventId=str(raw.blockEventId),slotId=str(raw.blockSlotId),key=JSON.stringify([eventId,slotId]);
  if(blockKeys.has(key))return invalid;blockKeys.add(key);
  const items:SavedStudyItem[]=[];
  for(const item of raw.items){
   if(!isRecord(item)||!str(item.id)||!str(item.subjectId)||!label(item.label)||!integer(item.minutes,1,1440)||typeof item.logged!=='boolean'||item.logged===true&&!label(item.loggedLabel)||itemKeys.has(str(item.id)))return invalid;
   itemKeys.add(str(item.id));items.push({id:str(item.id),subjectId:str(item.subjectId),label:item.label,minutes:item.minutes,logged:item.logged,loggedLabel:str(item.loggedLabel),linked:!!(item.taskId||item.topicId||item.classTopicId),...(typeof item.classTopicId==='string'&&item.classTopicId?{classTopicId:item.classTopicId}:{}),...(typeof item.examName==='string'&&item.examName?{examName:item.examName}:{}),...(typeof item.learningActivityId==='string'&&item.learningActivityId.length<=500?{learningActivityId:item.learningActivityId}:{})});
  }
  blocks.push({eventId,slotId,start:raw.start,end:raw.end,items});
 }
 return {date,blocks,readable:true};
}
export function readSavedStudyPlans(value:unknown):SavedStudyDay[]|null{
 if(value===undefined)return [];
 if(!isRecord(value))return null;
 return Object.entries(value).filter(([date])=>readDate(date)).map(([date,day])=>decodeDay(day,date)).sort((a,b)=>a.date.localeCompare(b.date));
}
export function applyStudyLog(snapshot:LegacyStudySnapshot,command:Extract<StudyPlanCommand,{kind:'log-study-item'}>,today:string):{snapshot:LegacyStudySnapshot}|{error:string}{
 const date=command.date;
 if(!readDate(date)||!readDate(today)||date>today||typeof command.actualLabel!=='string'||command.actualLabel.length>500)return {error:'Choose a valid past or current study item.'};
 const plans=snapshot.studyPlans;
 if(!isRecord(plans)||!Object.hasOwn(plans,date))return {error:'The saved study plan is unavailable.'};
 const day=decodeDay(plans[date],date);
 if(!day.readable)return {error:'The saved study day needs recovery.'};
 const block=day.blocks.find(b=>b.eventId===command.eventId&&b.slotId===command.slotId);
 const item=block?.items.find(i=>i.id===command.itemId);
 if(!block||!item||item.logged)return {error:'The study item is unavailable or has already been logged.'};
 const rawDay=plans[date] as Row,rawBlocks=rawDay.blocks as Row[];
 const rawBlock=rawBlocks.find(b=>b.blockEventId===block.eventId&&b.blockSlotId===block.slotId)!;
 const rawItems=rawBlock.items as Row[],rawItem=rawItems.find(i=>i.id===item.id)!;
 const actual=command.actualLabel.trim()||item.label.replace(/^(Prep: |Homework: |Project: |Review: |Quick review: )/,'').trim();
 if(!label(actual))return {error:'Enter what you actually studied.'};
 const subject=unique(snapshot.subjects,item.subjectId);
 if(!subject)return {error:'The original subject is unavailable or ambiguous.'};
 const classTopicId=rawItem.classTopicId;
 let topicPatch:Record<string,unknown>={};
 if(classTopicId!==undefined&&typeof classTopicId!=='string')return {error:'The saved topic link needs recovery.'};
 if(classTopicId){
  const ct=unique(snapshot.classTopics,String(classTopicId));
  if(!ct||ct.subjectId!==item.subjectId)return {error:'The linked class topic is unavailable.'};
  // Historical logs must never move a more recent review date backwards.
  const prior=readDate(ct.lastStudied);
  topicPatch={classTopics:(snapshot.classTopics as unknown[]).map(r=>r===ct?{...ct,lastStudied:prior&&prior>date?prior:date}:r)};
 }else if(typeof rawItem.learningActivityId!=='string'){
  if(snapshot.topics!==undefined&&!Array.isArray(snapshot.topics))return {error:'Saved review topics need recovery.'};
  const topics=Array.isArray(snapshot.topics)?snapshot.topics:[];
  const matches=topics.filter(r=>isRecord(r)&&r.subjectId===item.subjectId&&typeof r.label==='string'&&r.label.trim().toLowerCase()===actual.toLowerCase());
  if(matches.length>1)return {error:'The matching review topic is ambiguous.'};
  const old=matches[0];
  if(isRecord(old)){
   const last=readDate(old.lastStudied);
   if(old.lastStudied&&!last||old.interval!==undefined&&!integer(old.interval,1,3650))return {error:'The existing review schedule needs recovery.'};
   if(!last||last<date){
    const interval=Math.min(30,Math.max(3,Math.round((typeof old.interval==='number'?old.interval:3)*2)));
    topicPatch={topics:topics.map(r=>r===old?{...old,label:actual,lastStudied:date,interval,nextReview:addDays(date,interval)}:r)};
   }
  }else topicPatch={topics:[...topics,{id:crypto.randomUUID(),subjectId:item.subjectId,label:actual,lastStudied:date,interval:3,nextReview:addDays(date,3)}]};
 }
 const balance=snapshot.coins===undefined?0:snapshot.coins;
 const earned=Math.round(item.minutes/60*10);
 if(!integer(balance,0,Number.MAX_SAFE_INTEGER-earned))return {error:'The saved coin balance needs recovery.'};
 const priorReview=readDate(subject.lastReview);
 const nextItem={...rawItem,logged:true,loggedLabel:actual};
 return {snapshot:{...snapshot,...topicPatch,coins:balance+earned,subjects:(snapshot.subjects as unknown[]).map(r=>r===subject?{...subject,lastReview:priorReview&&priorReview>date?priorReview:date}:r),studyPlans:{...plans,[date]:{...rawDay,blocks:rawBlocks.map(b=>b===rawBlock?{...rawBlock,items:rawItems.map(i=>i===rawItem?nextItem:i)}:b)}}}};
}

/** Edit one exact scheduled block. Never reconstruct or discard existing days. */
export function editStudyPlan(snapshot:LegacyStudySnapshot,command:Exclude<StudyPlanCommand,{kind:'log-study-item'}>,today:string):{snapshot:LegacyStudySnapshot}|{error:string}{
 const date=command.date;
 if(!readDate(date)||!readDate(today)||date<today)return {error:'Only current or future plans can be edited.'};
 if(snapshot.studyPlans!==undefined&&!isRecord(snapshot.studyPlans))return {error:'Saved plans need recovery.'};
 const plans=isRecord(snapshot.studyPlans)?snapshot.studyPlans:{};
 const original=Object.hasOwn(plans,date)?plans[date]:{blocks:[]};
 const day=decodeDay(original,date);
 if(!day.readable)return {error:'The saved study day needs recovery.'};
 const rawDay=original as Row,rawBlocks=rawDay.blocks as Row[];
 const prior=rawBlocks.find(b=>b.blockEventId===command.eventId&&b.blockSlotId===command.slotId);
 const selected=day.blocks.find(b=>b.eventId===command.eventId&&b.slotId===command.slotId);
 if(command.kind==='remove-study-item'){
  const item=selected?.items.find(i=>i.id===command.itemId);
  if(!prior||!item||item.logged)return {error:'Only an unlogged saved item can be removed.'};
  const items=(prior.items as Row[]).filter(i=>i.id!==item.id);
  return {snapshot:{...snapshot,studyPlans:{...plans,[date]:{...rawDay,blocks:rawBlocks.map(b=>b===prior?{...b,items}:b)}}}};
 }
 const data=readPlannerData(snapshot);
 const matches=calendarSegments(data,date).filter(s=>s.sourceDate===date&&s.event.type==='study'&&s.eventId===command.eventId&&s.event.slots.find(slot=>slot.index===s.slotIndex)?.id===command.slotId);
 const segment=matches.length===1?matches[0]:undefined;
 if(command.kind==='edit-study-item'){
  const existing=selected?.items.find(i=>i.id===command.itemId);
  if(!segment||!prior||!selected||!existing||existing.logged||selected.start!==segment.start||selected.end!==segment.end)return {error:'Choose an unlogged item in an unchanged scheduled study block.'};
  if(!label(command.label)||!integer(command.minutes,1,1440)||existing.linked&&command.label.trim()!==existing.label)return {error:'Enter valid minutes and keep linked activity labels unchanged.'};
  if(selected.items.reduce((sum,i)=>sum+i.minutes,0)-existing.minutes+command.minutes>segment.end-segment.start)return {error:'This item does not fit the remaining block time.'};
  const items=(prior.items as Row[]).map(i=>i.id===existing.id?{...i,label:command.label.trim(),minutes:command.minutes}:i);
  return {snapshot:{...snapshot,studyPlans:{...plans,[date]:{...rawDay,blocks:rawBlocks.map(b=>b===prior?{...b,items}:b)}}}};
 }
 const subject=unique(snapshot.subjects,command.subjectId);
 if(!segment||!subject||subject.active===false||!label(command.label)||!integer(command.minutes,1,1440))return {error:'Choose a valid scheduled study block, subject and time.'};
 if(selected&&(selected.start!==segment.start||selected.end!==segment.end))return {error:'The saved block no longer matches the timetable. Keep its history and review the schedule before editing.'};
 const used=selected?.items.reduce((sum,item)=>sum+item.minutes,0)??0;
 if(used+command.minutes>segment.end-segment.start)return {error:'This item does not fit the remaining block time.'};
 const item={id:crypto.randomUUID(),subjectId:command.subjectId,label:command.label.trim(),minutes:command.minutes,kind:'balance',taskId:'',topicId:'',classTopicId:'',logged:false,loggedLabel:'',examName:''};
 const next:Row={...(prior??{blockEventId:command.eventId,blockSlotId:command.slotId,start:segment.start,end:segment.end}),items:[...(prior?prior.items as Row[]:[]),item]};
 const blocks=prior?rawBlocks.map(b=>b===prior?next:b):[...rawBlocks,next].sort((a,b)=>Number(a.start)-Number(b.start));
 return {snapshot:{...snapshot,studyPlans:{...plans,[date]:{...rawDay,blocks}}}};
}
