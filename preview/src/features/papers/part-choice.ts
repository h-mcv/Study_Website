// Which single part study mode asks next.
import {partTopics,type Part,type Question,type Subject} from './topic-data.ts';

export type Candidate={q:Question;part:Part};
/** Parts that make sense alone: no recording, separate material or earlier answer. */
export function candidates(data:Subject,level:string,topic:string):Candidate[]{
 return data.questions.filter(q=>q.level===level).flatMap(q=>q.parts
  .filter(part=>!part.audio&&!part.needs&&partTopics(data,part).includes(topic)).map(part=>({q,part})));
}
/** Unseen parts come first, spread across questions. After those, the lowest
 * saved score, and among equals the one seen longest ago. `ratio` is a saved
 * mark from 0 to 1. `seen` lists part IDs, oldest first. */
export function nextPart(list:readonly Candidate[],seen:readonly string[],ratio:(id:string)=>number|undefined,current?:string){
 const asked=new Set(seen);
 const visited=new Set(list.filter(c=>asked.has(c.part.id)).map(c=>c.q.id));
 const rank=({q,part}:Candidate):[number,number,number]=>{
  const score=ratio(part.id);
  if(score===undefined&&!asked.has(part.id))return [0,visited.has(q.id)?1:0,-q.year];
  return [1,score??.5,seen.indexOf(part.id)];
 };
 const order=(a:Candidate,b:Candidate)=>{const x=rank(a),y=rank(b);return x[0]-y[0]||x[1]-y[1]||x[2]-y[2];};
 const others=list.filter(c=>c.part.id!==current);
 return [...(others.length?others:list)].sort(order)[0];
}
