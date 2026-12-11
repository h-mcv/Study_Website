// Native typed port of openkrillion/backend.js. Legacy storage and seeded daily
// selection remain byte/behaviour compatible. No network or shared ranking.
import {TIERS,matchAnswer,etDate,resetAt,ROUND_MS,PREVIEW_MS,type DiveTier,type BankPrompt} from './krillion-rules.ts';
import {BANK} from './krillion-bank.ts';
export type DiveMode='daily'|'practice';
export type DiveRound={round:number;rawAnswer:string|null;answer:string|null;tier:DiveTier|null;score:number;quip:string|null};
type StoredRun={id:string;date:string;mode:DiveMode;prompts:number[];round_start:number|null;next_round:number;completed:boolean;paused_at:number|null;answers:DiveRound[];created:number};
type RunMap=Record<string,StoredRun>;
type Puzzle={date:string;dayNumber:number;sample:false;source:string;resetsAt:number;prompts:{id:string;text:string}[]};
export type DiveRun=Puzzle&{runId:string;mode:DiveMode;round:number;roundStart:number|null;pausedAt:number|null;serverNow:number;completed:boolean;results:DiveRound[];score:number};
export type DiveAnswerReply={state:DiveRun;alreadyScored:true}|{rejected:true;message:string}|{correction:string;original:string}|{result:DiveRound&{promptText:string};state:DiveRun};
export type DiveReview={prompts:{id:string;text:string;answers:{answer:string;tier:DiveTier;aliases:readonly string[];quip?:string|null;score:number}[]}[];population:number;betterThan:null;dist:number[]};
type Input={practice?:boolean;runId?:string;paused?:boolean;round?:number;answer?:unknown;timeout?:boolean;confirm?:boolean;previewCorrection?:boolean;text?:unknown;kind?:unknown};
const object=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value);
const finite=(value:unknown):value is number=>typeof value==='number'&&Number.isFinite(value);
const integer=(value:unknown):value is number=>finite(value)&&Number.isInteger(value);
const nullableTime=(value:unknown)=>value===null||finite(value);
const tier=(value:unknown):value is DiveTier=>typeof value==='string'&&Object.hasOwn(TIERS,value);
const validDate=(value:unknown)=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(Date.parse(value)).toISOString().slice(0,10)===value;
const maxRuns=60;
function validRound(value:unknown,index:number):value is DiveRound{
 return object(value)&&value.round===index&&integer(value.score)&&value.score>=0&&value.score<=100&&(value.tier===null||tier(value.tier))&&(value.answer===null||typeof value.answer==='string')&&(value.rawAnswer===null||typeof value.rawAnswer==='string')&&(value.quip===undefined||value.quip===null||typeof value.quip==='string');
}
function validRun(value:unknown,id:string):value is StoredRun{
 return object(value)&&value.id===id&&validDate(value.date)&&(value.mode==='daily'||value.mode==='practice')&&Array.isArray(value.prompts)&&value.prompts.length===7&&value.prompts.every(i=>integer(i)&&i>=0&&i<BANK.length)&&new Set(value.prompts).size===7&&integer(value.next_round)&&value.next_round>=0&&value.next_round<=7&&value.completed===(value.next_round===7)&&finite(value.created)&&nullableTime(value.round_start)&&nullableTime(value.paused_at)&&Array.isArray(value.answers)&&value.answers.length===value.next_round&&value.answers.every(validRound)&&!(value.completed&&value.round_start!==null)&&!(value.paused_at!==null&&value.round_start===null);
}
function decodeRuns(raw:string|null):RunMap{
 const value:unknown=raw===null?null:JSON.parse(raw);
 if(value===null)return Object.create(null) as RunMap;
 if(!object(value)||Object.keys(value).length>maxRuns||!Object.entries(value).every(([id,row])=>validRun(row,id)))throw Error('Saved dives need review.');
 // Null prototype also protects writes from a damaged legacy key named __proto__.
 return Object.assign(Object.create(null) as RunMap,value);
}
function hash(str:string){let h=2166136261;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
function rng(seed:number){let s=seed>>>0;return ()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};}
function pick(rand:()=>number){const idx=BANK.map((_,i)=>i);for(let i=idx.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[idx[i],idx[j]]=[idx[j]!,idx[i]!];}return idx.slice(0,7);}
const dayNumber=(date:string)=>Math.floor((Date.parse(date)-Date.parse('2026-07-16'))/86400000)+1;
const fail=(message:string,status=400)=>Object.assign(Error(message),{status});
const promptsOf=(run:Pick<StoredRun,'prompts'>):BankPrompt[]=>run.prompts.map(i=>{const prompt=BANK[i];if(!prompt)throw Error('The saved prompt is unavailable.');return prompt;});
function dto(run:Pick<StoredRun,'date'|'prompts'>):Puzzle{return {date:run.date,dayNumber:dayNumber(run.date),sample:false,source:'Built-in question bank',resetsAt:resetAt(run.date),prompts:promptsOf(run).map(({id,text})=>({id,text}))};}
export function createLocalGameApi(storage:Pick<Storage,'getItem'|'setItem'>,prefix='ok:',now=()=>Date.now()){
 const store=prefix+'local-runs',feedback=prefix+'local-feedback';
 const runs=()=>decodeRuns(storage.getItem(store));
 function save(key:string,value:unknown){const json=JSON.stringify(value);storage.setItem(key,json);if(storage.getItem(key)!==json)throw Error('The saved dive could not be verified.');}
 function putRun(run:StoredRun){
  const all=runs();all[run.id]=run;const ids=Object.keys(all);
  if(ids.length>maxRuns)ids.sort((a,b)=>all[a]!.created-all[b]!.created).slice(0,ids.length-maxRuns).forEach(id=>delete all[id]);
  save(store,all);return run;
 }
 function state(run:StoredRun):DiveRun{
  const results=run.answers.map(a=>({round:a.round,rawAnswer:a.rawAnswer,answer:a.answer,tier:a.tier,score:a.score,quip:a.quip||null}));
  return {...dto(run),runId:run.id,mode:run.mode,round:run.next_round,roundStart:run.round_start,pausedAt:run.paused_at??null,serverNow:now(),completed:run.completed,results,score:results.reduce((s,r)=>s+r.score,0)};
 }
 function own(id:string|null|undefined){const all=runs();const r=id&&Object.hasOwn(all,id)?all[id]:null;if(!r)throw fail('Dive not found on this browser.',404);return r;}
 const dailyRun=(date:string)=>Object.values(runs()).find(r=>r.mode==='daily'&&r.date===date);
 function newRun(mode:DiveMode,date:string){
  const prompts=pick(mode==='daily'?rng(hash('openkrillion:'+date)):Math.random);
  const id=typeof crypto.randomUUID==='function'?crypto.randomUUID():'r'+now().toString(36)+Math.random().toString(36).slice(2,10);
  return putRun({id,date,mode,prompts,round_start:now()+PREVIEW_MS,next_round:0,completed:false,paused_at:null,answers:[],created:now()});
 }
 async function api(path:'resume'):Promise<DiveRun|null>;
 async function api(path:'today'):Promise<Puzzle>;
 async function api(path:`state?run=${string}`):Promise<DiveRun>;
 async function api(path:`review?run=${string}`):Promise<DiveReview>;
 async function api(path:'start'|'pause'|'next',data:Input):Promise<DiveRun>;
 async function api(path:'answer',data:Input):Promise<DiveAnswerReply>;
 async function api(path:'feedback',data:Input):Promise<{ok:true}>;
 async function api(path:string,data?:Input):Promise<DiveRun|Puzzle|DiveReview|DiveAnswerReply|{ok:true}|null>{
  const [name,query='']=path.split('?'),params=new URLSearchParams(query),date=etDate(now());
  if(data===undefined){
   if(name==='resume'){const run=dailyRun(date);return run?state(run):null;}
   if(name==='today')return dto({date,prompts:pick(rng(hash('openkrillion:'+date)))});
   if(name==='state')return state(own(params.get('run')));
   if(name==='review'){
    const run=own(params.get('run'));if(!run.completed)throw fail('Finish your dive before opening the answer sheet.',403);
    return {prompts:promptsOf(run).map(p=>({...p,answers:p.answers.map(a=>({...a,score:TIERS[a.tier].score})).sort((a,b)=>b.score-a.score||a.answer.localeCompare(b.answer))})),population:0,betterThan:null,dist:Array.from({length:71},()=>0)};
   }
   throw fail('Unknown endpoint.',404);
  }
  if(name==='start'){const practice=data.practice===true;return state((!practice&&dailyRun(date))||newRun(practice?'practice':'daily',date));}
  if(name==='pause'){
   const run=own(data.runId);
   if(data.paused===true&&!run.completed&&run.round_start!==null&&run.paused_at===null&&now()<=run.round_start+ROUND_MS)run.paused_at=now();
   else if(data.paused===false&&run.paused_at!==null&&run.round_start!==null){run.round_start+=now()-run.paused_at;run.paused_at=null;}
   return state(putRun(run));
  }
  if(name==='next'){
   const run=own(data.runId);if(run.paused_at!==null)throw fail('Close the menu to resume your dive.',409);
   if(!run.completed&&run.round_start===null)run.round_start=now()+PREVIEW_MS;
   return state(putRun(run));
  }
  if(name==='answer'){
   const run=own(data.runId);if(run.paused_at!==null)throw fail('Close the menu to resume your dive.',409);
   if(run.completed||run.round_start===null||data.round!==run.next_round)return {state:state(run),alreadyScored:true};
   if(now()<run.round_start)throw fail('The answer window has not opened yet.',409);
   const prompt=promptsOf(run)[run.next_round];if(!prompt)throw Error('The saved prompt is unavailable.');
   const raw=typeof data.answer==='string'?data.answer.trim().slice(0,256):'';
   const late=now()>run.round_start+ROUND_MS,timely=!late||(data.timeout===true&&now()<=run.round_start+ROUND_MS+1500);
   const match=raw&&timely?matchAnswer(raw,prompt.answers):null;
   if(!match&&raw&&!late&&!data.timeout)return {rejected:true,message:`“${raw}”: no echo. try again`};
   if(match?.correction&&data.confirm!==true&&!late&&!data.timeout&&data.previewCorrection!==false)return {correction:match.answer,original:raw};
   const result:DiveRound={round:run.next_round,rawAnswer:raw||null,answer:match?.answer||null,tier:match?.tier||null,score:match?TIERS[match.tier].score:0,quip:match?.quip||null};
   run.answers.push(result);run.next_round=result.round+1;run.round_start=null;run.completed=result.round===6;
   putRun(run);return {result:{...result,promptText:prompt.text},state:state(run)};
  }
  if(name==='feedback'){
   const text=String(data.text||'').trim().slice(0,1000);if(!text)throw fail('Please enter a message.');
   const raw=storage.getItem(feedback),value:unknown=raw===null?[]:JSON.parse(raw);
   if(!Array.isArray(value))throw Error('Existing feedback needs review.');
   save(feedback,[...value,{date,kind:data.kind,text}].slice(-50));return {ok:true};
  }
  throw fail('Unknown endpoint.',404);
 }
 return api;
}
/** Preview countdown is separate; a paused answer clock cannot drift or exceed
 * the original round length. */
export function remainingDiveSeconds(run:Pick<DiveRun,'roundStart'|'pausedAt'>|null,now:number){
 if(!run||run.roundStart===null)return ROUND_MS/1000;
 return Math.max(0,Math.min(ROUND_MS/1000,Math.ceil((run.roundStart+ROUND_MS-(run.pausedAt??now))/1000)));
}
