import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {readDate} from '../planner/planner-model.ts';
import {readExamCalendar,type Cycle} from '../assessments/official-exam-calendar.ts';
import {readReviewSummary} from '../flashcards/review-summary.ts';
import {readEvidence} from './exam-evidence.ts';
import {dateKey,daysTo,makeStudyPlan,topicKey} from '../../../../study-prep/model.js';
const str=(v:unknown)=>typeof v==='string'?v:'';
const arr=(v:unknown):unknown[]=>Array.isArray(v)?v:[];
const number=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v);
type Block={id:string;label:string;kind:string;minutes:number;href:string;deck?:string;days?:number|null;score?:number|null;target?:number;due?:number;carry?:boolean;priority?:number};
type Plan={blocks:Block[];minutes:number;completed:string[];year:number};
const routes=new Set(['/past-papers','/flashcards','/tests-and-exams','/study','/tools/pomodoro-timer']);
function safeHref(href:string){if(!href.startsWith('/')||href.startsWith('//')||href.includes('\\'))return false;return routes.has(href.split('?')[0]??'');}
function blockValid(v:unknown):v is Block{return isRecord(v)&&!!str(v.id)&&!!str(v.label)&&!!str(v.kind)&&number(v.minutes)&&v.minutes>0&&v.minutes<=480&&safeHref(str(v.href));}
function planValid(v:unknown):v is Plan{return isRecord(v)&&Array.isArray(v.blocks)&&v.blocks.every(blockValid)&&new Set(v.blocks.map(b=>b.id)).size===v.blocks.length&&Array.isArray(v.completed)&&v.completed.every(x=>typeof x==='string')&&number(v.minutes)&&v.minutes>=5&&v.minutes<=480&&(v.year===undefined||number(v.year));}
export function readRevisionPlan(snapshot:LegacyStudySnapshot,today=dateKey()){
 const prep=isRecord(snapshot.examPrep)?snapshot.examPrep:{},plans=isRecord(prep.plans)?prep.plans:{};
 const current=plans[today];
 if(current!==undefined&&!planValid(current))return {status:'unavailable'} as const;
 const latest=Object.entries(plans).filter(([date])=>!!readDate(date)&&date<today&&daysTo(today,date)<=7).sort(([a],[b])=>b.localeCompare(a))[0];
 return {status:'ready',current:current??null,previous:latest&&planValid(latest[1])?latest[1]:null} as const;
}
export function revisionCandidates(snapshot:LegacyStudySnapshot,cycle:Cycle,year:number,today:string,now:number):Block[]{
 const evidence=readEvidence(snapshot,year,now),calendar=readExamCalendar(snapshot,cycle,year).rows.map(e=>({subject:e.subject,date:e.date}));
 const aliases=new Map(arr(snapshot.subjects).flatMap(s=>isRecord(s)&&str(s.id)?[[str(s.id),str(s.taxonomyId)||str(s.id)] as const]:[]));
 for(const exam of arr(snapshot.exams))if(isRecord(exam))for(const sitting of arr(exam.sittings))if(isRecord(sitting)&&readDate(sitting.date)&&str(sitting.subjectId))calendar.push({subject:aliases.get(str(sitting.subjectId))??str(sitting.subjectId),date:str(sitting.date)});
 const candidates:Block[]=evidence.syllabus.flatMap(s=>s.evidence.map(t=>{
  const dates=calendar.filter(e=>e.subject===s.subject).map(e=>daysTo(e.date,today)).filter(d=>Number.isFinite(d)&&d>=0);
  return {id:s.subject+'/'+topicKey(t.topic),label:s.label+' · '+t.topic,kind:'Topic practice',days:dates.length?Math.min(...dates):null,score:t.score,target:s.target,minutes:25,href:'/past-papers?section=questions&subject='+encodeURIComponent(s.subject)+'&topic='+encodeURIComponent(t.topic)};
 }));
 const review=readReviewSummary(snapshot,now);
 if(review.status==='ready')for(const deck of review.decks)if(deck.due>0)candidates.push({id:'deck/'+deck.deckId,deck:deck.deckId,label:deck.topic,kind:'Due flashcards',due:deck.due,minutes:15,href:'/flashcards'});
 const prep=isRecord(snapshot.examPrep)?snapshot.examPrep:{};
 for(const project of arr(prep.projects)){
  if(!isRecord(project)||!str(project.id)||!str(project.title)||!readDate(project.deadline)||!(str(project.deadline).startsWith(String(year))||year===2027&&str(project.deadline).startsWith('2026-')))continue;
  const stages=arr(project.stages),index=stages.findIndex(stage=>isRecord(stage)&&stage.done!==true);
  const stage=stages[index];if(index<0||!isRecord(stage)||!str(stage.name)||!readDate(stage.date))continue;
  candidates.push({id:'project/'+project.id+'/'+index,label:project.title+' · '+stage.name,kind:'Coursework',days:Math.max(0,daysTo(stage.date,today)),minutes:25,href:'/tests-and-exams?section=coursework'});
 }
 const mistakes=evidence.mistakes.filter(m=>!m.resolved);
 if(mistakes.length)candidates.push({id:'mistakes',label:'Retry saved mistakes',kind:'Mistake practice',minutes:15,due:mistakes.length,href:'/study?section=mistakes'});
 return [...new Map(candidates.map(b=>[b.id,b])).values()];
}
export type RevisionPlanCommand={kind:'build';cycle:Cycle;year:number;minutes:number;carry:boolean}|{kind:'complete';id:string};
export function applyRevisionPlan(snapshot:LegacyStudySnapshot,command:RevisionPlanCommand,now=Date.now()):{snapshot:LegacyStudySnapshot}|{error:string}{
 const today=dateKey(new Date(now)),read=readRevisionPlan(snapshot,today);
 if(snapshot.examPrep!==undefined&&!isRecord(snapshot.examPrep)||read.status!=='ready')return {error:'Saved revision plan needs review.'};
 const prep=isRecord(snapshot.examPrep)?snapshot.examPrep:{};
 if(prep.plans!==undefined&&!isRecord(prep.plans))return {error:'Saved revision plans need review.'};
 const plans=isRecord(prep.plans)?prep.plans:{};
 let plan:Plan;
 if(command.kind==='complete'){
  const current=read.current;if(!current||!current.blocks.some(b=>b.id===command.id))return {error:'Choose an existing revision block.'};
  plan={...current,completed:[...new Set([...current.completed,command.id])]};
 }else{
  if(!['lc','jc'].includes(command.cycle)||!Number.isInteger(command.year)||command.year<2026||command.year>2035||!Number.isInteger(command.minutes)||command.minutes<5||command.minutes>480)return {error:'Choose a valid exam year and between 5 and 480 minutes.'};
  const existing=read.current,completed=existing?.completed??[],done=(existing?.blocks??[]).filter(b=>completed.includes(b.id)&&b.id!=='break');
  const previous=read.previous;
  const carry=new Set(command.carry&&previous&&(!previous.year||previous.year===command.year)?previous.blocks.filter(b=>!previous.completed.includes(b.id)).map(b=>b.id):[]);
  const remaining=Math.max(0,command.minutes-done.reduce((sum,b)=>sum+b.minutes,0));
  const rest=command.minutes>=60&&remaining>=45&&!completed.includes('break')?10:0;
  const candidates=revisionCandidates(snapshot,command.cycle,command.year,today,now).map(b=>({...b,carry:carry.has(b.id)}));
  const upcoming:Block[]=makeStudyPlan(candidates,remaining-rest,completed);
  if(rest&&upcoming.length>1)upcoming.splice(1,0,{id:'break',label:'Rest away from your screen',kind:'Break',minutes:rest,href:'/tools/pomodoro-timer'});
  plan={blocks:[...done,...upcoming],minutes:command.minutes,completed,year:command.year};
 }
 return {snapshot:{...snapshot,examPrep:{...prep,year:plan.year,plans:{...plans,[today]:plan}}}};
}
