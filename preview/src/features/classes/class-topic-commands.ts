import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { readDate } from '../planner/planner-model.ts';
import {applyPrerequisiteCommand,type PrerequisiteCommand} from '../learning/prerequisites.ts';

export type TopicCommand=
 | PrerequisiteCommand
 | {kind:'add';subjectId:string;label:string}
 | {kind:'rename';subjectId:string;id:string;label:string}
 | {kind:'status';subjectId:string;id:string;status:'learning'|'paused'|'done'}
 | {kind:'rating';subjectId:string;id:string;rating:'good'|'ok'|'bad'}
 | {kind:'delete';subjectId:string;id:string}
 | {kind:'difficulty';subjectId:string;id:string;rating:'easy'|'normal'|'challenging'};
type Result={snapshot:LegacyStudySnapshot}|{error:string};
const validLabel=(v:unknown)=>typeof v==='string'&&v.trim().length>0&&v.length<=160;
function dateKey(){return new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Dublin',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
export function invalidatePlans(plans:unknown,today:string){
 if(plans===undefined)return {value:undefined};
 if(!isRecord(plans))return {error:'Saved study plans need recovery before topic changes.'};
 const next:Record<string,unknown>={...plans};
 for(const [date,plan] of Object.entries(plans)){
  if(!readDate(date))return {error:'A study plan date is unreadable. Review it before editing topics.'};
  if(date<today)continue;
  if(!isRecord(plan)||!Array.isArray(plan.blocks))return {error:'A future study plan needs recovery.'};
  const blocks=[];
  for(const block of plan.blocks){
   if(!isRecord(block)||!Array.isArray(block.items)||block.items.some(i=>!isRecord(i)))return {error:'A future study block needs recovery.'};
   // The original invalidation retains already logged items. Reject unfamiliar
   // values instead of accidentally discarding data that cannot be interpreted.
   if(block.items.some(i=>isRecord(i)&&i.logged!==undefined&&typeof i.logged!=='boolean'))return {error:'A study item has an unreadable completion state.'};
   blocks.push({...block,items:block.items.filter(i=>isRecord(i)&&i.logged===true)});
  }
  next[date]={...plan,blocks};
 }
 return {value:next};
}
export function applyTopicCommand(snapshot:LegacyStudySnapshot,command:TopicCommand,today=dateKey()):Result{
 if(command.kind==='learning-prerequisite')return applyPrerequisiteCommand(snapshot,command);
 if(!readDate(today)||!Array.isArray(snapshot.subjects)||snapshot.subjects.filter(s=>isRecord(s)&&s.id===command.subjectId&&s.active!==false).length!==1
  ||snapshot.subjects.filter(s=>isRecord(s)&&s.id===command.subjectId).length!==1)return {error:'Choose an available subject.'};
 if(snapshot.classTopics!==undefined&&!Array.isArray(snapshot.classTopics))return {error:'Class topics need recovery before editing.'};
 const rows:unknown[]=Array.isArray(snapshot.classTopics)?snapshot.classTopics:[];
 let topics:unknown[];
 if(command.kind==='add'){
  if(!validLabel(command.label))return {error:'Enter a topic name of up to 160 characters.'};
  topics=[...rows,{id:crypto.randomUUID(),subjectId:command.subjectId,label:command.label.trim(),status:'learning',rating:null,createdDate:today,pausedDate:null,completedDate:null,lastStudied:null,difficultyRatings:[]}];
 }else{
  const matching=rows.filter(r=>isRecord(r)&&r.id===command.id);
  const old=matching.length===1&&isRecord(matching[0])?matching[0]:null;
  if(!old||old.subjectId!==command.subjectId||!['learning','paused','done'].includes(String(old.status)))return {error:'This topic is unavailable.'};
  if(command.kind==='difficulty'){
   if(!['easy','normal','challenging'].includes(command.rating))return {error:'Choose a valid difficulty.'};
   const prior=old.difficultyRatings;
   if(prior!==undefined&&(!Array.isArray(prior)||prior.some(item=>!isRecord(item)||!readDate(item.date)||!['easy','normal','challenging'].includes(String(item.rating)))))return {error:'Saved difficulty history needs recovery.'};
   const updated={...old,difficultyRatings:[...(Array.isArray(prior)?prior:[]),{date:today,rating:command.rating}]};
   // The original check-in only appends a personal rating. It does not
   // invalidate future study plans or change confidence/mastery.
   return {snapshot:{...snapshot,classTopics:rows.map(r=>r===old?updated:r)}};
  }
  if(command.kind==='delete')topics=rows.filter(r=>r!==old);
  else{
  let updated:Readonly<Record<string,unknown>>;
  if(command.kind==='rename'){
   if(!validLabel(command.label))return {error:'Enter a topic name of up to 160 characters.'};
   updated={...old,label:command.label.trim()};
  }else if(command.kind==='rating'){
   if(old.status!=='done'||!['good','ok','bad'].includes(command.rating))return {error:'Choose a completed topic and a valid rating.'};
   updated={...old,rating:command.rating};
  }else if(command.kind==='status'){
   if(command.status===old.status)return {error:'This topic already has that status.'};
   if(command.status==='done'&&old.status==='learning')updated={...old,status:'done',completedDate:today,rating:old.rating||'ok'};
   else if(command.status==='paused'&&old.status==='learning')updated={...old,status:'paused',pausedDate:today};
   else if(command.status==='learning'&&old.status==='paused')updated={...old,status:'learning',pausedDate:null};
   else if(command.status==='learning'&&old.status==='done')updated={...old,status:'learning',completedDate:null};
   else return {error:'This topic transition is unavailable.'};
  }else return {error:'Unsupported topic action.'};
  topics=rows.map(r=>r===old?updated:r);
  }
 }
 const plans=invalidatePlans(snapshot.studyPlans,today);
 if('error' in plans)return {error:plans.error??'Study plans need review.'};
 return {snapshot:{...snapshot,classTopics:topics,...(plans.value!==undefined?{studyPlans:plans.value}:{})}};
}
