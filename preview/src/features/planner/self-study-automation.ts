import {isPracticeOnly} from '../learning/activity-history.ts';
import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {distinctRecords} from './backup-planner.ts';
import {calendarSegments,holidayOn} from './planner-calendar.ts';
import {freeIntervals} from './planner-availability.ts';
import {addDays,readDate,readTime,timeLabel,weekday,type PlannerData,type PlannerEvent} from './planner-model.ts';
import {due,examUrgency,readPlanningMode,weakResult} from './study-plan-generation.ts';

type Row=Readonly<Record<string,unknown>>;
type Subject=Row&{id:string};
const rows=(v:unknown):Row[]=>Array.isArray(v)?v.filter(isRecord):[];
const text=(v:unknown)=>typeof v==='string'?v:'';
const dayGap=(from:string,to:string)=>Math.round((Date.parse(to+'T00:00:00Z')-Date.parse(from+'T00:00:00Z'))/86400000);
const weekOf=(date:string)=>addDays(date,-weekday(date));
const weekDays=(week:string)=>Array.from({length:7},(_,i)=>addDays(week,i));
const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
const finite=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)?v:0;
const quarter=(v:number)=>Math.round(v/15)*15;

export type SelfStudyChange={
 kind:'add'|'extend'|'remove';subjectId:string;subject:string;date:string;start:number;end:number;
 minutes:number;eventId?:string;slotId?:string;
};
export type SelfStudyProposal={
 date:string;cutoffMinute:number;week:string;coreMinutes:number;stretchMinutes:number;currentMinutes:number;
 notes:string[];changes:SelfStudyChange[];pressureReasons?:string[];
 futureWeeks?:{week:string;currentMinutes:number;coreMinutes:number;stretchMinutes:number;addedMinutes:number}[];
};
export type SelfStudyPreview=SelfStudyProposal|{error:string};

const dublinClock=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Dublin',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
export function plannerClock(now=new Date()){
 const parts=dublinClock.formatToParts(now),get=(key:string)=>parts.find(p=>p.type===key)?.value??'';
 return {date:get('year')+'-'+get('month')+'-'+get('day'),minute:Number(get('hour'))*60+Number(get('minute'))};
}

function nightlySleep(data:PlannerData,date:string){
 const current=calendarSegments(data,date,true).filter(s=>s.event.type==='sleep');
 const next=calendarSegments(data,addDays(date,1),true).filter(s=>s.event.type==='sleep');
 const evening=current.find(s=>s.end===1440),morning=next.find(s=>s.start===0);
 if(evening&&morning)return 1440-evening.start+morning.end;
 const same=current.filter(s=>s.start>0&&s.end<1440);
 return same.length?same.reduce((n,s)=>n+s.end-s.start,0):null;
}
function completionRatio(data:PlannerData,week:string,today:string){
 let total=0,logged=0;
 for(const day of data.studyDays??[]){
  if(!day.readable||day.date>=today||day.date<addDays(week,-14)||day.date>=week)continue;
  for(const block of day.blocks){
   const event=data.events.find(e=>e.id===block.eventId);
   if(!event||event.type!=='study'||event.supervised)continue;
   for(const item of block.items){total+=item.minutes;if(item.logged)logged+=item.minutes;}
  }
 }
 return total>=60?logged/total:null;
}
/** Legacy check-in: two independent signals must agree. These are scheduling
 * indicators, not a medical assessment, and never trigger a write. */
export function studyPressureSignals(snapshot:LegacyStudySnapshot,data:PlannerData,today:string){
 if(!readDate(today))return [];
 const week=weekOf(today),reasons:string[]=[];
 const nights=weekDays(week).map(d=>nightlySleep(data,d)).filter((v):v is number=>v!==null);
 if(nights.length&&nights.reduce((n,v)=>n+v,0)/nights.length/60<6.5)reasons.push('Scheduled sleep averages less than 6.5 hours.');
 const history=rows(snapshot.studySessionLog).filter(s=>!isPracticeOnly(s)).filter(s=>{const date=readDate(s.date);return !!date&&date<=today&&dayGap(date,today)<=14;});
 if(history.length>=3&&history.filter(s=>s.overallRating==='bad').length/history.length>0.5)reasons.push('More than half of recent guided study sessions were rated tough.');
 const ratio=completionRatio(data,week,today);
 if(ratio!==null&&ratio<0.4)reasons.push('Less than 40% of tracked recent self-study time was logged.');
 return reasons.length>=2?reasons:[];
}
function pointsTarget(value:unknown){
 const target=text(value);
 if(target.toLowerCase().startsWith('under'))return 250;
 if(target.startsWith('600'))return 620;
 const match=target.match(/(\d+)\D+(\d+)/);
 return match?(Number(match[1])+Number(match[2]))/2:null;
}
function latestCao(snapshot:LegacyStudySnapshot,subjects:Subject[],today:string){
 const points:Record<string,number>={H1:100,H2:88,H3:77,H4:66,H5:56,H6:46,H7:37,H8:0,O1:56,O2:46,O3:37,O4:28,O5:20,O6:12,O7:0,O8:0};
 for(const exam of rows(snapshot.exams).filter(e=>['lc','mock'].includes(text(e.kind))&&!!readDate(e.end)&&text(e.end)<=today).sort((a,b)=>text(b.end).localeCompare(text(a.end)))){
  const sittings=rows(exam.sittings);
  if(!sittings.length||sittings.some(s=>!isRecord(s.result)))continue;
  const grades=sittings.flatMap(s=>{
   const r=s.result;if(!isRecord(r)||r.markingType!=='lc')return [];
   const grade=text(r.level)+String(r.band);
   if(!Object.hasOwn(points,grade))return [];
   const bonus=r.level==='H'&&finite(r.band)<=6&&subjects.find(sub=>sub.id===s.subjectId)?.taxonomyId==='maths'?25:0;
   return [{id:text(s.subjectId),points:points[grade]!+bonus}];
  });
  // A multi-paper subject cannot count twice toward six subjects.
  if(!grades.length||grades.length!==sittings.length||grades.some(g=>!g.id)||new Set(grades.map(g=>g.id)).size!==grades.length)continue;
  return grades.map(g=>g.points).sort((a,b)=>b-a).slice(0,6).reduce((a,b)=>a+b,0);
 }
 return null;
}
function recentSubjectResult(snapshot:LegacyStudySnapshot,subjectId:string,date:string){
 const candidates:{date:string;result:Row}[]=[];
 for(const exam of rows(snapshot.exams)){
  const d=readDate(exam.end);if(!d||d>date)continue;
  for(const sitting of rows(exam.sittings))if(sitting.subjectId===subjectId&&isRecord(sitting.result))candidates.push({date:d,result:sitting.result});
 }
 for(const paper of rows(snapshot.pastPapers)){
  if(paper.subjectId!==subjectId||!isRecord(paper.result))continue;
  const d=readDate(paper.result.recordedDate)??readDate(String(paper.year)+'-06-30');
  if(d&&d<=date)candidates.push({date:d,result:paper.result});
 }
 return candidates.sort((a,b)=>b.date.localeCompare(a.date))[0]?.result;
}
function weeklyMinutes(data:PlannerData,week:string,subjectId?:string,selfOnly=false){
 return weekDays(week).reduce((sum,date)=>sum+calendarSegments(data,date).filter(s=>s.event.type==='study'&&(!selfOnly||!s.event.supervised)&&(!subjectId||s.event.subjectId===subjectId)).reduce((n,s)=>n+s.end-s.start,0),0);
}
function target(snapshot:LegacyStudySnapshot,data:PlannerData,subjects:Subject[],today:string,week:string,prefs:Row){
 const notes:string[]=[];
 const base=({light:240,moderate:480,intense:750} as Record<string,number>)[text(prefs.intensity)]??480;
 if(!['light','moderate','intense'].includes(text(prefs.intensity)))notes.push('Using the default moderate study intensity.');
 const ratio=completionRatio(data,week,today);
 const goal=pointsTarget(prefs.pointsTarget),current=['5th','6th'].includes(text(snapshot.settings.yearGroup))?latestCao(snapshot,subjects,today):null;
 const caoFactor=goal!==null&&current!==null?clamp((goal-current)/500,-0.2,0.4):0;
 if(goal!==null&&current!==null)notes.push('Recorded CAO trajectory: '+current+' points against a '+Math.round(goal)+' point target.');
 const upcoming=data.exams.flatMap(e=>e.sittings).filter(s=>s.date>=week).map(s=>Math.round(dayGap(week,s.date)/7));
 const weeksOut=upcoming.length?Math.min(...upcoming):null;
 const examFactor=(ratio===null||ratio>=0.9)&&weeksOut!==null&&weeksOut<=3?0.15*(1-weeksOut/3):0;
 if(examFactor>0)notes.push('Upcoming exam proximity increases the target modestly.');
 const boost=!!readDate(prefs.temporaryBoostUntil)&&text(prefs.temporaryBoostUntil)>=week;
 if(boost)notes.push('Temporary study boost is active.');
 let minutes=base*(1+clamp(caoFactor+examFactor,-0.2,0.4+(boost?0.15:0)));
 if(ratio!==null&&ratio<0.9){minutes*=Math.max(0.5,ratio);notes.push('Recent recorded self-study completion was '+Math.round(ratio*100)+'%; target adjusted to that history.');}
 const nights=weekDays(week).map(d=>nightlySleep(data,d)).filter((v):v is number=>v!==null);
 if(nights.length&&nights.reduce((n,v)=>n+v,0)/nights.length/60<7){minutes*=0.75;notes.push('Scheduled sleep is below seven hours on average; study target reduced.');}
 const start=readDate(snapshot.settings.termStart);
 if(start&&weekOf(start)===week){minutes*=0.5;notes.push('First week of term: reduced study target.');}
 const stretchMinutes=Math.max(120,quarter(minutes));
 return {stretchMinutes,coreMinutes:Math.max(90,quarter(stretchMinutes*0.7)),notes};
}
export function needShares(snapshot:LegacyStudySnapshot,data:PlannerData,subjects:Subject[],date:string,week:string){
 const result=subjects.filter(s=>s.examSubject!==false).map(subject=>{
  const exam=examUrgency(snapshot,subject.id,date),examNorm=Math.min(1,exam.score/exam.ramp);
  const topics=rows(snapshot.classTopics).filter(t=>t.subjectId===subject.id&&t.status!=='paused');
  const struggling=topics.filter(t=>t.status==='done'&&(t.rating==='bad'||due(t,date,0))).length;
  const density=topics.length?struggling/topics.length:0;
  const shortfall=clamp((finite(subject.target)-weeklyMinutes(data,week,subject.id))/180,0,1);
  const recent=recentSubjectResult(snapshot,subject.id,date);
  const headroom=recent?.markingType==='lc'?clamp((finite(recent.band)-1)/7,0,1):0;
  const need=examNorm*1.4+(weakResult(snapshot,subject.id,date)?2:0)+density*2.5+shortfall*0.6+headroom*1.2;
  return {subject,need,share:0};
 });
 const total=result.reduce((n,r)=>n+r.need,0);
 for(const row of result)row.share=total>0?row.need/total:1/result.length;
 return result.sort((a,b)=>b.need-a.need);
}
export function readableSources(snapshot:LegacyStudySnapshot,data:PlannerData){
 for(const field of ['events','subjects','holidays','exams','classTopics','pastPapers','reminders']){
  if(snapshot[field]!==undefined&&(!Array.isArray(snapshot[field])||rows(snapshot[field]).length!==(snapshot[field] as unknown[]).length))return false;
 }
 if(data.studyDays===null||data.studyDays?.some(d=>!d.readable))return false;
 if(snapshot.settings.studyPreferences!==undefined&&!isRecord(snapshot.settings.studyPreferences))return false;
 if(rows(snapshot.events).length!==data.events.length||rows(snapshot.holidays).length!==data.holidays.length||rows(snapshot.exams).length!==data.exams.length)return false;
 if(!rows(snapshot.exams).every(e=>{
  if(e.sittings!==undefined&&!Array.isArray(e.sittings)||Array.isArray(e.sittings)&&e.sittings.length!==data.exams.find(row=>row.id===e.id)?.sittings.length)return false;
  return rows(e.sittings).every(s=>{
   const hasStart=s.time!==undefined&&s.time!==null&&s.time!=='';
   const hasEnd=s.end!==undefined&&s.end!==null&&s.end!=='';
   if(!hasStart)return !hasEnd; // genuine untimed sittings are valid
   const start=readTime(s.time),end=hasEnd?readTime(s.end):null;
   return start!==null&&start<1440&&(!hasEnd||end!==null&&end>start);
  });
 }))return false;
 const termStart=snapshot.settings.termStart,termEnd=snapshot.settings.termEnd;
 if(termStart&&!readDate(termStart)||termEnd&&!readDate(termEnd)||termStart&&termEnd&&String(termStart)>String(termEnd))return false;
 return rows(snapshot.events).every(e=>{
  if(!Array.isArray(e.slots)||e.slots.length!==data.events.find(row=>row.id===e.id)?.slots.length)return false;
  if(e.skipDates!==undefined&&(!Array.isArray(e.skipDates)||e.skipDates.some(d=>!readDate(d))))return false;
  const slots=rows(e.slots),ids=slots.flatMap(s=>text(s.id)?[text(s.id)]:[]);
  if(new Set(ids).size!==ids.length)return false;
  return slots.every(s=>(!!e.date&&s.days===undefined||Array.isArray(s.days)&&s.days.every(d=>typeof d==='number'&&Number.isInteger(d)&&d>=0&&d<=6))
   &&(!!e.date||Array.isArray(s.days)&&s.days.length>0));
 });
}

/** Reviewable weekly gap engine, with a bounded 14-day fallback. Future-week
 * allocations have their own budget and never count as current-week progress. */
export function previewSelfStudy(snapshot:LegacyStudySnapshot,data:PlannerData,date:string,cutoffMinute:number):SelfStudyPreview{
 if(!readDate(date)||!Number.isInteger(cutoffMinute)||cutoffMinute<0||cutoffMinute>1440)return {error:'Choose a valid date and time.'};
 if(!readableSources(snapshot,data))return {error:'Planner source needs review before automatic scheduling.'};
 const mode=readPlanningMode(snapshot.settings);
 if(mode!=='topics'&&mode!=='subject')return {error:'Weekly automation is available in automatic topic or subject mode.'};
 const week=weekOf(date),prefs=isRecord(snapshot.settings.studyPreferences)?snapshot.settings.studyPreferences:{};
 const subjects=distinctRecords(snapshot.subjects).filter(s=>s.active!==false&&text(s.name).trim());
 const summary:SelfStudyProposal={date,cutoffMinute,week,...target(snapshot,data,subjects,date,week,prefs),currentMinutes:weeklyMinutes(data,week,undefined,true),changes:[]};
 const pressure=studyPressureSignals(snapshot,data,date);
 if(pressure.length)summary.pressureReasons=pressure;
 const gap=summary.stretchMinutes-summary.currentMinutes;
 if(summary.currentMinutes>=summary.coreMinutes&&gap>-30){summary.notes.push('Core goal met. No automatic changes are needed.');return summary;}
 const shares=needShares(snapshot,data,subjects,date,week);
 if(!shares.length){summary.notes.push('Add an active exam subject before automatic scheduling.');return summary;}
 const end=addDays(week,6),dates=weekDays(week).filter(d=>d>=date&&holidayOn(data,d)?.kind!=='holiday'&&(!readDate(snapshot.settings.dob)||text(snapshot.settings.dob).slice(5)!==d.slice(5)));
 const rawEvents=rows(snapshot.events),eligible=data.events.filter(e=>{
  const raw=rawEvents.find(r=>r.id===e.id);
  if(e.type!=='study'||!raw||raw.autoGenerated!==true||raw.studyKind!=='self'||raw.skippable===false||raw.locked===true||raw.pinned===true||raw.examId||raw.replacesEventId||raw.replacesDate||rawEvents.some(other=>other.replacesEventId===e.id)||e.supervised||e.inSchool||e.examPeriodId||!e.date||!dates.includes(e.date)||e.slots.length!==1||e.skipDates.includes(e.date))return false;
  const slot=e.slots[0]!;
  return !!slot.id&&slot.start<slot.end&&(e.date!==date||slot.start>=cutoffMinute)&&!data.studyDays?.some(d=>d.blocks.some(b=>b.eventId===e.id))&&!rows(snapshot.reminders).some(r=>r.eventId===e.id);
 });
 if(gap<=-30){
  let excess=-gap;
  for(const row of [...shares].reverse())for(const e of eligible.filter(e=>e.subjectId===row.subject.id)){
   const slot=e.slots[0]!,duration=slot.end-slot.start;
   if(duration>excess||excess<15||summary.currentMinutes-(-gap-excess)-duration<summary.coreMinutes)continue;
   summary.changes.push({kind:'remove',subjectId:e.subjectId,subject:text(row.subject.name),date:e.date!,start:slot.start,end:slot.end,minutes:duration,eventId:e.id,slotId:slot.id!});excess-=duration;
  }
  summary.notes.push(summary.changes.length?'Trim only untouched, future, auto-generated self-study.':'No safely removable automatic blocks; manual or recorded study stays unchanged.');
  return summary;
 }
 const long=prefs.sessionLength==='long',cap=long?180:90;
 const working:PlannerData={...data,events:[...data.events]},usedDates=new Set<string>(),usedEvents=new Set<string>();
 const lookahead=Array.from({length:14},(_,i)=>addDays(date,i)).filter(d=>d>end&&holidayOn(data,d)?.kind!=='holiday'&&(!readDate(snapshot.settings.dob)||text(snapshot.settings.dob).slice(5)!==d.slice(5)));
 const futureWeeks=[...new Set(lookahead.map(weekOf))].map(w=>{const t=target(snapshot,data,subjects,date,w,prefs);return {week:w,currentMinutes:weeklyMinutes(data,w,undefined,true),coreMinutes:t.coreMinutes,stretchMinutes:t.stretchMinutes,addedMinutes:0};});
 let remaining=gap;
 function preferred(length:number,days:string[],fallback=false){
  const candidates=days.flatMap(d=>{
   const future=fallback?futureWeeks.find(w=>w.week===weekOf(d)):undefined;
   if(fallback&&(!future||future.currentMinutes>=future.coreMinutes))return [];
   const size=future?Math.min(length,future.stretchMinutes-future.currentMinutes-future.addedMinutes):length;
   if(size<15)return [];
   return freeIntervals(working,d).flatMap(([a,b])=>{
    const earliest=Math.max(a,d===date?cutoffMinute:0);
    if(b-earliest<size)return [];
    const lower=prefs.timeOfDay==='afternoon'?720:prefs.timeOfDay==='evening'?1020:0;
    const upper=prefs.timeOfDay==='morning'?720:prefs.timeOfDay==='afternoon'?1020:1440;
    const preferredStart=Math.max(earliest,lower);
    const matches=preferredStart<upper&&preferredStart+size<=b;
    const start=matches?preferredStart:earliest;
    const weekend=weekday(d)>=5;
    return [{date:d,start,end:start+size,length:size,weekend,score:(matches?2:0)-dayGap(date,d)*0.1}];
   });
  }).filter(c=>!usedDates.has(c.date)).sort((a,b)=>b.score-a.score||a.start-b.start);
  const matching=candidates.filter(c=>prefs.weekendBalance==='weekend'?c.weekend:prefs.weekendBalance==='weekday'?!c.weekend:true);
  return matching[0]??candidates[0];
 }
 function place(subject:Subject,amount:number){
  if(remaining<15)return;
  const length=Math.min(remaining,amount,cap);
  const prior=eligible.find(e=>!usedEvents.has(e.id)&&(long?!usedDates.has(e.date!):e.subjectId===subject.id));
  if(prior){
   const slot=prior.slots[0]!,free=freeIntervals(working,prior.date!).find(([a,b])=>a<=slot.end&&b>slot.end);
   const extend=Math.min(length,cap-(slot.end-slot.start),(free?.[1]??slot.end)-slot.end);
   if(extend>=15){
    summary.changes.push({kind:'extend',subjectId:prior.subjectId,subject:text(subjects.find(s=>s.id===prior.subjectId)?.name)||prior.title,date:prior.date!,start:slot.start,end:slot.end+extend,minutes:extend,eventId:prior.id,slotId:slot.id!});
    working.events=working.events.map(e=>e.id===prior.id?{...e,slots:[{...slot,end:slot.end+extend}]}:e);
    usedEvents.add(prior.id);usedDates.add(prior.date!);remaining-=extend;return;
   }
  }
  const picked=preferred(length,dates)??preferred(length,lookahead,true);if(!picked)return;
  const id='self-study-proposal:'+summary.changes.length;
  const event:PlannerEvent={id,title:text(subject.name)+' self study',type:'study',kind:'Self study',location:'',notes:'',subjectId:subject.id,date:picked.date,examPeriodId:'',inSchool:false,supervised:false,skipDates:[],slots:[{id,index:0,start:picked.start,end:picked.end,days:[]}]};
  working.events=[...working.events,event];
  summary.changes.push({kind:'add',subjectId:subject.id,subject:text(subject.name),date:picked.date,start:picked.start,end:picked.end,minutes:picked.length});
  const future=futureWeeks.find(w=>w.week===weekOf(picked.date));if(future)future.addedMinutes+=picked.length;
  usedDates.add(picked.date);remaining-=picked.length;
 }
 if(long){for(let i=0;i<2&&remaining>=15;i++)place(shares[0]!.subject,remaining);}
 else for(const row of shares)if(remaining>=15)place(row.subject,Math.max(15,quarter(gap*row.share)));
 const futureAdded=futureWeeks.filter(w=>w.addedMinutes>0);
 if(futureAdded.length)summary.futureWeeks=futureAdded;
 const currentAdded=summary.changes.filter(c=>c.date<=end).reduce((n,c)=>n+c.minutes,0);
 summary.notes.push(summary.changes.length?'Proposed changes use available time over the next 14 days.':'No sufficiently long eligible free window was found within 14 days.');
 if(gap-currentAdded>=15&&summary.changes.length)summary.notes.push((gap-currentAdded)+' minutes of this week’s stretch gap remain unallocated. Future-week bookings count only toward their own week.');
 return summary;
}
export function selfStudyFingerprint(proposal:SelfStudyProposal){
 return JSON.stringify([proposal.date,proposal.cutoffMinute,proposal.coreMinutes,proposal.stretchMinutes,proposal.currentMinutes,proposal.futureWeeks??[],proposal.changes]);
}
function studyMethod(subject:Row){
 return ({stem:'Work timed past-paper problems and check the marking scheme.',language:'Mix vocabulary and grammar recall with a listening or speaking drill.',humanities:'Retrieve key content, then write a timed answer.',practical:'Make steady progress on coursework or practical work.'} as Record<string,string>)[text(subject.category)]??'Practise active recall.';
}
export function applySelfStudyPreview(snapshot:LegacyStudySnapshot,data:PlannerData,command:{date:string;cutoffMinute:number;fingerprint:string},today:string,nowMinute:number):{snapshot:LegacyStudySnapshot}|{error:string}{
 if(command.date!==today||!Number.isInteger(nowMinute)||nowMinute<0||nowMinute>1440||command.cutoffMinute>Math.min(1440,nowMinute+5)||typeof command.fingerprint!=='string'||command.fingerprint.length>30000)return {error:'Review a current weekly proposal before saving.'};
 const proposal=previewSelfStudy(snapshot,data,command.date,command.cutoffMinute);
 if('error' in proposal||!proposal.changes.length||selfStudyFingerprint(proposal)!==command.fingerprint)return {error:'The proposed study plan changed. Reload and review it again.'};
 if(proposal.changes.some(c=>c.date===today&&c.start<nowMinute))return {error:'A proposed session has already started. Reload and review the plan.'};
 let events=rows(snapshot.events);
 for(const change of proposal.changes){
  if(change.kind==='remove'){events=events.filter(e=>e.id!==change.eventId);continue;}
  if(change.kind==='extend'){
   events=events.map(e=>e.id===change.eventId?{...e,slots:rows(e.slots).map(s=>s.id===change.slotId?{...s,end:timeLabel(change.end)}:s)}:e);
   continue;
  }
  const subject=distinctRecords(snapshot.subjects).find(s=>s.id===change.subjectId);
  if(!subject)return {error:'A proposed subject is no longer available.'};
  events=[...events,{id:crypto.randomUUID(),type:'study',studyKind:'self',skippable:true,autoGenerated:true,name:change.subject+' self study',subjectId:change.subjectId,color:'#2D9B6C',inSchool:false,details:'At '+timeLabel(change.start)+', at your usual study spot: '+studyMethod(subject),date:change.date,skipDates:[],slots:[{id:crypto.randomUUID(),days:[],start:timeLabel(change.start),end:timeLabel(change.end)}]}];
 }
 return {snapshot:{...snapshot,events}};
}
