import {DAY,MINUTE} from './engine.ts';

/** Pinned FSRS-6 default DSR parameters (July 2025). See:
 * https://github.com/open-spaced-repetition/awesome-fsrs/wiki/The-Algorithm/5bf70e459e45152d40988c670fa7c4625b5e8577
 * This is a deterministic implementation of the memory equations, not an Anki
 * scheduler clone. StudyLC's rating translation and review steps are separate.
 */
export const FSRS_VERSION='fsrs-6-default-2025-07' as const;
export const FSRS_WEIGHTS=Object.freeze([.212,1.2931,2.3065,8.2956,6.4133,.8334,3.0194,.001,1.8722,.1666,.796,1.4835,.0614,.2629,1.6483,.6014,1.8729,.5425,.0912,.0658,.1542] as const);
const w=FSRS_WEIGHTS;
const decay=-w[20],factor=.9**(1/decay)-1;
const clamp=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,n));
export type FsrsRating=1|2|3|4;
export type FsrsMemory={version:typeof FSRS_VERSION;stability:number;difficulty:number;lastReviewAt:number;reviews:number;lastRating:FsrsRating};
const finite=(n:number)=>{if(!Number.isFinite(n))throw new RangeError('Non-finite FSRS input');return n;};
const initialDifficulty=(rating:FsrsRating)=>w[4]-Math.exp(w[5]*(rating-1))+1;
export function fsrsRetrievability(stability:number,days:number){
 if(finite(stability)<=0||finite(days)<0)throw new RangeError('Invalid FSRS stability or elapsed days');
 return (1+factor*days/stability)**decay;
}
export function fsrsInterval(stability:number,retention=.9){
 if(finite(stability)<=0||finite(retention)<=0||retention>=1)throw new RangeError('Invalid FSRS retention or stability');
 return stability/factor*(retention**(1/decay)-1);
}
export function fsrsReview(previous:FsrsMemory|null,rating:FsrsRating,at:number):FsrsMemory{
 if(![1,2,3,4].includes(rating)||!Number.isSafeInteger(at)||at<0)throw new RangeError('Invalid FSRS review');
 if(!previous)return {version:FSRS_VERSION,stability:w[rating-1]!,difficulty:clamp(initialDifficulty(rating),1,10),lastReviewAt:at,reviews:1,lastRating:rating};
 if(previous.version!==FSRS_VERSION||!Number.isSafeInteger(previous.lastReviewAt)||at<=previous.lastReviewAt||finite(previous.stability)<.001||finite(previous.difficulty)<1||previous.difficulty>10||!Number.isSafeInteger(previous.reviews)||previous.reviews<1)throw new RangeError('Invalid FSRS history');
 const s=previous.stability,d=previous.difficulty,elapsed=(at-previous.lastReviewAt)/DAY;
 const r=fsrsRetrievability(s,elapsed);
 let next:number;
 if(elapsed<1){
  const increase=Math.exp(w[17]*(rating-3+w[18]))*s**(-w[19]);
  next=s*(rating>=3?Math.max(1,increase):increase);
 }else if(rating===1){
  next=Math.min(w[11]*d**(-w[12])*((s+1)**w[13]-1)*Math.exp(w[14]*(1-r)),s/Math.exp(w[17]*w[18]));
 }else{
  next=s*(1+Math.exp(w[8])*(11-d)*s**(-w[9])*Math.expm1(w[10]*(1-r))*(rating===2?w[15]:1)*(rating===4?w[16]:1));
 }
 const difficulty=clamp(w[7]*initialDifficulty(4)+(1-w[7])*(d-w[6]*(rating-3)*(10-d)/9),1,10);
 return {version:FSRS_VERSION,stability:clamp(finite(next),.001,36500),difficulty,lastReviewAt:at,reviews:previous.reviews+1,lastRating:rating};
}
/** StudyLC adapter: a failed answer is Again, never Hard. Do not invent Easy
 * or confidence from marks. These thresholds need local empirical validation. */
export function scoreToFsrsRating(score:number):FsrsRating{
 if(finite(score)<0||score>1)throw new RangeError('Invalid answer score');
 return score<.85?1:score<.97?2:3;
}
export function fsrsProposedDue(memory:FsrsMemory,retention=.9){
 const interval=fsrsInterval(memory.stability,retention);
 // Local learning/relearning policy, not part of the FSRS memory equations.
 return memory.lastReviewAt+(memory.lastRating===1?10*MINUTE:Math.max(1,Math.min(365,Math.round(interval)))*DAY);
}
