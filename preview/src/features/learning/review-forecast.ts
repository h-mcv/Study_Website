import {DAY} from './engine.ts';
import {REVIEW_HORIZON_DAYS,REVIEW_RESERVE_FRACTION} from './review-workload.ts';
import {fsrsReview,fsrsRetrievability,fsrsProposedDue,FSRS_VERSION,type FsrsMemory,type FsrsRating} from './fsrs-memory.ts';
import {type MemoryPreview} from './memory-preview.ts';
export type ForecastItem={id:string;memory:FsrsMemory;dueAt:number;minutes:number};
export type ForecastDay={day:number;expectedMinutes:number;successfulMinutes:number;expectedReviews:number;newReviews:number};
const HORIZON=REVIEW_HORIZON_DAYS,TRIALS=12,MAX_ITEMS=2000;
function seeded(id:string,trial:number){
 let state=2166136261;
 for(const c of id+':'+trial)state=Math.imul(state^c.charCodeAt(0),16777619)>>>0;
 return ()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
}
function valid(item:ForecastItem,now:number){
 const m=item.memory;
 return !!item.id&&item.id.length<=500&&m.version===FSRS_VERSION&&Number.isSafeInteger(m.reviews)&&m.reviews>=1&&[1,2,3,4].includes(m.lastRating)&&Number.isFinite(item.minutes)&&item.minutes>0&&item.minutes<=120&&Number.isSafeInteger(item.dueAt)&&item.dueAt>=0&&Number.isSafeInteger(m.lastReviewAt)&&m.lastReviewAt>=0&&m.lastReviewAt<=now&&m.stability>=.001&&m.stability<=36500&&m.difficulty>=1&&m.difficulty<=10;
}
/** Forecast is a scenario under the experimental FSRS schedule and assumes
 * every scheduled review is attempted. It is not a validated grade or actual
 * future workload; no unclassified items, missed days or exam tasks are inferred.
 * Failed recall includes one corrective attempt cost, but does not count
 * that exposed retry as an independent successful review. */
export function forecastReviews(items:readonly ForecastItem[],now:number,dailyBudget:number,newCount=0){
 if(!Number.isSafeInteger(now)||now<1||!Number.isFinite(dailyBudget)||dailyBudget<=0||dailyBudget>480||!Number.isSafeInteger(newCount)||newCount<0||newCount>100||items.length>MAX_ITEMS||new Set(items.map(i=>i.id)).size!==items.length||items.some(i=>!valid(i,now)))return null;
 const days:ForecastDay[]=Array.from({length:HORIZON},(_,day)=>({day,expectedMinutes:0,successfulMinutes:0,expectedReviews:0,newReviews:0}));
 function simulate(item:ForecastItem,successOnly:boolean,trial:number,isNew:boolean){
  let memory=item.memory,due=item.dueAt;
  const rand=seeded(item.id,trial);
  // One independent observation per day; corrective practice time is separate.
  for(let day=0;day<HORIZON;day++){
   const at=Math.max(now+day*DAY,due,memory.lastReviewAt+1);
   if(at>=now+(day+1)*DAY)continue;
   const r=fsrsRetrievability(memory.stability,(at-memory.lastReviewAt)/DAY);
   const rating:FsrsRating=successOnly||rand()<r?3:1;
   const row=days[day]!,minutes=item.minutes*(rating===1?2:1);
   if(successOnly)row.successfulMinutes+=minutes;
   else{row.expectedMinutes+=minutes/TRIALS;row.expectedReviews+=(rating===1?2:1)/TRIALS;if(isNew)row.newReviews+=(rating===1?2:1)/TRIALS;}
   memory=fsrsReview(memory,rating,at);
   due=Math.max(fsrsProposedDue(memory),now+(day+1)*DAY);
  }
 }
 for(const item of items){simulate(item,true,0,false);for(let t=0;t<TRIALS;t++)simulate(item,false,t,false);}
 // Hypothetical admission scenario: one 2-minute first recall today for each
 // new question, followed by default FSRS Good state. Not an automatic write.
 for(let i=0;i<newCount;i++){
  const memory=fsrsReview(null,3,now),item={id:'new:'+i,memory,dueAt:fsrsProposedDue(memory),minutes:2};
  days[0]!.expectedMinutes+=2;days[0]!.successfulMinutes+=2;days[0]!.expectedReviews++;days[0]!.newReviews++;
  simulate(item,true,0,true);for(let t=0;t<TRIALS;t++)simulate(item,false,t,true);
 }
 const total=days.reduce((n,d)=>n+d.expectedMinutes,0),budget=dailyBudget*HORIZON;
 return {days,modelled:items.length,newCount,total,budget,overBudgetDays:days.filter(d=>d.expectedMinutes>dailyBudget).length,fitsReserve:total<=REVIEW_RESERVE_FRACTION*budget,forecastComplete:false as const};
}
export function forecastFromMemory(rows:readonly MemoryPreview[],now:number,dailyBudget:number,newCount:number){
 if(rows.length>MAX_ITEMS)return null;
 return forecastReviews(rows.map(row=>({id:row.id,memory:row.memory,dueAt:row.proposedDue,minutes:row.minutes??2})),now,dailyBudget,newCount);
}
