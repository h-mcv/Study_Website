import type { ReviewSummary } from '../flashcards/review-summary.ts';
import { workloadEstimate } from '../learning/review-workload.ts';
import { daysTo } from '../exam-prep/prep-model.ts';
import { studyToday, topSuggestions } from '../exam-prep/study-signals.ts';
import { planStudy, type StudyCandidate } from '../../../design-system/subject-models/study-plan.ts';
import { freeIntervals } from './planner-availability.ts';
import { holidayOn } from './planner-calendar.ts';
import { readDate, type PlannerData } from './planner-model.ts';

type Candidate = StudyCandidate & { title:string; subjectId:string; actualMinutes:number; source:'task'|'exam'|'review'|'evidence'; date:string|null; dueCount?:number; why?:string[] };
export type DailyStudyOptions={date:string;nowMinute:number;start:number;end:number;minutes:number;blockMinutes:number;breakMinutes:number;prioritySubject:string;includeExamRevision:boolean;includeDueReview?:boolean};
function integer(n:number,min:number,max:number){return Number.isSafeInteger(n)&&n>=min&&n<=max;}
export function dailyStudyWindows(data:PlannerData,date:string,nowMinute:number){
 if(!readDate(date)||!integer(nowMinute,0,1440))throw Error('Choose a valid date and time.');
 if(holidayOn(data,date)?.kind==='holiday')return [];
 return freeIntervals(data,date).map(([start,end])=>({start:Math.max(nowMinute,start),end})).filter(w=>w.end-w.start>=5);
}
export function recommendDailyStudy(data:PlannerData,options:DailyStudyOptions,review?:ReviewSummary){
 const {date,nowMinute,start,end,minutes,blockMinutes,breakMinutes,prioritySubject,includeExamRevision}=options;
 if(!integer(start,0,1439)||!integer(end,1,1440)||end<=start||!integer(minutes,5,480)||!integer(blockMinutes,5,90)||!integer(breakMinutes,0,30))throw Error('Choose a valid study window, duration and breaks.');
 if(!dailyStudyWindows(data,date,nowMinute).some(window=>start>=window.start&&end<=window.end))throw Error('The selected window is no longer available.');
 const candidates:Candidate[]=[];
 const unestimated:string[]=[];
 const seen=new Set<string>();
 const priority=(id:string)=>prioritySubject!==''&&id===prioritySubject?1:.5;
 for(const task of data.tasks){
  if(task.done||task.type==='test')continue;
  if(seen.has(task.id))throw Error('Duplicate task identities need review before recommendations.');
  seen.add(task.id);
  if(task.minutes===null||!Number.isFinite(task.minutes)||task.minutes<=0){unestimated.push(task.title);continue;}
  const actualMinutes=Math.ceil(task.minutes);
  const deadline=task.due?daysTo(task.due,date):null;
  const daysUntilDeadline=deadline===null?null:Math.max(-3650,Math.min(3650,deadline));
  candidates.push({id:'task:'+task.id,title:task.title,subjectId:task.subjectId,subject:task.subject||'Unassigned subject',kind:task.type==='project'?'coursework':'assigned-task',minutes:Math.min(720,actualMinutes),actualMinutes,source:'task',date:task.due,priority:priority(task.subjectId),essential:deadline!==null&&deadline<=1,daysUntilDeadline,evidenceNeed:0});
 }
 if(includeExamRevision){
  const upcoming=data.exams.flatMap(period=>period.sittings.map(sitting=>({period,sitting})))
   .filter(({sitting})=>sitting.date>date&&daysTo(sitting.date,date)<=14)
   .sort((a,b)=>a.sitting.date.localeCompare(b.sitting.date)||a.period.id.localeCompare(b.period.id)||a.sitting.id.localeCompare(b.sitting.id));
  const subjects=new Set<string>();
  for(const {period,sitting} of upcoming){
   const key=sitting.subjectId||sitting.subject;
   if(!key||subjects.has(key))continue;
   subjects.add(key);
   candidates.push({id:'exam:'+JSON.stringify([period.id,sitting.id]),subjectId:sitting.subjectId??'',title:'Revise for '+sitting.subject+' · '+period.name,subject:sitting.subject||'Exam revision',kind:'exam-practice',minutes:25,actualMinutes:25,source:'exam',date:sitting.date,priority:priority(sitting.subjectId??''),essential:false,daysUntilDeadline:daysTo(sitting.date,date),evidenceNeed:0});
  }
 }
 if(options.includeDueReview&&review?.status==='ready'){
  for(const deck of review.decks.filter(d=>(d.playableDue??d.due)>0)){
   const subjectIds=data.subjects.filter(s=>s.name===deck.subject);
   const subjectId=deck.planning?.subjectId&&data.subjects.some(s=>s.id===deck.planning?.subjectId)?deck.planning.subjectId:subjectIds.length===1?subjectIds[0]!.id:'';
   const allowance=deck.planning?Math.max(1,Math.ceil(deck.planning.dueMinutes)):Math.min(25,Math.max(5,deck.due*2));
   candidates.push({id:'review:'+deck.deckId,subjectId,title:'Review '+deck.topic,subject:deck.subject||'Flashcards',kind:'recall',
    minutes:Math.min(720,allowance),actualMinutes:allowance,source:'review',date:null,dueCount:deck.playableDue??deck.due,
    priority:Math.max(.7,priority(subjectId)),essential:false,daysUntilDeadline:null,evidenceNeed:deck.planning?.evidenceNeed??0});
  }
 }
 // Marked answers and ticked topics: follow-ups first, then weak areas.
 if(data.studySignals){
  const active=new Set(data.subjects.map(s=>s.id));
  for(const item of topSuggestions(studyToday(data.studySignals,date,active).filter(s=>s.kind!=='exam'),6)){
   const weight=item.kind==='follow-up'?.9:item.kind==='weak'?.8:.45;
   candidates.push({id:'evidence:'+item.id,title:item.title,subjectId:item.subjectId,subject:item.subject,kind:item.kind==='follow-up'?'mistake-review':item.kind==='weak'?'exam-practice':'diagnostic',
    minutes:item.minutes,actualMinutes:item.minutes,source:'evidence',date:null,priority:Math.max(weight,priority(item.subjectId)),essential:false,daysUntilDeadline:item.days,evidenceNeed:weight,why:item.reasons});
  }
 }
 if(candidates.length>1000)throw Error('Too many activities for this preview. Review the open tasks first.');
 const limit=Math.min(minutes,end-start);
 const ranked=planStudy({minutes:limit,candidates,maxBlockMinutes:blockMinutes});
 const byId=new Map(candidates.map(c=>[c.id,c]));
 const allocated=new Map<string,number>();
 const blocks:{id:string;title:string;subjectId:string;subject:string;source:Candidate['source'];start:number;end:number;minutes:number;reasons:string[]}[]=[];
 let cursor=start;
 for(const item of ranked.blocks){
  const candidate=byId.get(item.activityId);
  if(!candidate)continue;
  const length=Math.min(item.minutes,start+limit-cursor);
  if(length<=0)break;
  const reasons=candidate.why?[...candidate.why]:[...item.reasons,candidate.source==='task'?'Existing task time estimate':candidate.source==='review'?candidate.dueCount+' playable due questions in the saved schedule; '+candidate.actualMinutes+' minutes of estimated review work':'Upcoming personal exam; suggested 25-minute revision allowance'];
  blocks.push({id:item.activityId,title:candidate.title,subjectId:candidate.subjectId,subject:item.subject,source:candidate.source,start:cursor,end:cursor+length,minutes:length,reasons});
  allocated.set(item.activityId,(allocated.get(item.activityId)??0)+length);
  cursor+=length+breakMinutes;
 }
 const unfinished=candidates.map(c=>({id:c.id,title:c.title,minutes:c.actualMinutes-(allocated.get(c.id)??0),essential:c.essential,source:c.source})).filter(c=>c.minutes>0);
 const studyMinutes=blocks.reduce((sum,b)=>sum+b.minutes,0);
 const elapsed=blocks.length?blocks[blocks.length-1]!.end-start:0;
 const reviewMinutes=blocks.filter(b=>b.source==='review').reduce((n,b)=>n+b.minutes,0);
 const reviewWorkload=options.includeDueReview&&review?.status==='ready'?workloadEstimate(review.decks,Math.max(1,reviewMinutes)):null;
 return {blocks,unfinished,unestimated,studyMinutes,breakMinutes:elapsed-studyMinutes,availableMinutes:limit,unusedMinutes:limit-elapsed,essentialMinutesUnscheduled:unfinished.filter(c=>c.essential).reduce((sum,c)=>sum+c.minutes,0),reviewMinutes,reviewWorkload};
}

export function dailyStudyFingerprint(plan:ReturnType<typeof recommendDailyStudy>){
 return JSON.stringify([plan.blocks,plan.unfinished,plan.unestimated,plan.availableMinutes,plan.essentialMinutesUnscheduled]);
}
