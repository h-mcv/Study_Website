import { createLocalGameApi } from '../../../../openkrillion/backend.js';
import { ROUND_MS, TIERS } from '../../../../openkrillion/rules.js';
type Tier=keyof typeof TIERS;
export type DailyState={date:string;dayNumber:number;runId:string;round:number;roundStart:number|null;pausedAt:number|null;completed:boolean;results:{round:number;answer:string|null;tier:Tier|null;score:number}[];score:number;prompts:{id:string;text:string}[]};
export type Review={prompts:{id:string;text:string;answers:{answer:string;tier:Tier;score:number}[]}[]};
type Reply={state?:DailyState;correction?:string;rejected?:boolean;message?:string};
export function dailyPrefix(origin:string,variant:string){
 return (variant==='lc'&&origin==='https://studylc.vercel.app'||variant==='jc'&&origin==='https://studyjc.vercel.app')?'ok:':'studylc-react-preview:'+variant+':ok:';
}
export function dailyGame(storage:Pick<Storage,'getItem'|'setItem'>,prefix:string,now=()=>Date.now()){
 const api=createLocalGameApi(storage,prefix,true,now) as (path:string,data?:Record<string,unknown>)=>Promise<unknown>;
 return {resume:()=>api('resume') as Promise<DailyState|null>,start:()=>api('start',{practice:false}) as Promise<DailyState>,
 pause:(run:DailyState,paused:boolean)=>api('pause',{runId:run.runId,paused}) as Promise<DailyState>,
 next:(run:DailyState)=>api('next',{runId:run.runId}) as Promise<DailyState>,
 answer:(run:DailyState,answer:string,timeout=false,confirm=false)=>api('answer',{runId:run.runId,round:run.round,answer,timeout,confirm}) as Promise<Reply>,
 review:(run:DailyState)=>api('review?run='+encodeURIComponent(run.runId)) as Promise<Review>};
}
export function dailyPhase(run:DailyState,now:number){
 if(run.completed)return 'done';if(run.roundStart===null)return 'landed';if(run.pausedAt!==null)return 'paused';
 return now<run.roundStart?'preview':now>=run.roundStart+ROUND_MS?'expired':'answer';
}
export function dailyRemaining(run:DailyState,now:number){return run.roundStart===null?0:Math.min(25,Math.max(0,Math.ceil((run.roundStart+ROUND_MS-(run.pausedAt??now))/1000)));}
export function dailyShare(run:DailyState,origin:string){return 'OpenKrillion #'+run.dayNumber+' 🦐\n'+run.score+'/700 · '+run.score*10+'m\n'+run.results.map(r=>r.tier?TIERS[r.tier].emoji:'⬛').join('')+'\n'+origin+'/openkrillion/';}
