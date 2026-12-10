import {isRecord} from '../../data/legacy-snapshot.ts';

type SequencedQuestion={id:string;sourceRefs?:unknown;type?:unknown;dimension?:unknown};
const sourceKeys=(q:SequencedQuestion)=>Array.isArray(q.sourceRefs)?q.sourceRefs.flatMap(r=>isRecord(r)&&typeof r.deckId==='string'&&typeof r.cardId==='string'?[JSON.stringify([r.deckId,r.cardId])]:[]):[];
const overlaps=(a:SequencedQuestion,b:SequencedQuestion)=>{const keys=new Set(sourceKeys(a));return sourceKeys(b).some(key=>keys.has(key));};
/** One bounded interleaving pass, only inside an existing comparable priority
 * tier. Never omit questions, change eligibility or jump a different tier.
 * After two consecutive related questions, prefer an available unrelated one.
 * This is deterministic and falls back when the whole deck tests one source. */
export function interleaveComparable<T>(items:readonly T[],question:(item:T)=>SequencedQuestion){
 const remaining=[...items],output:T[]=[];
 while(remaining.length){
  let index=0;
  if(output.length>=2){
   const last=question(output[output.length-1]!),previous=question(output[output.length-2]!);
   if(overlaps(last,previous)&&overlaps(last,question(remaining[0]!))){
    const alternate=remaining.findIndex(item=>!overlaps(last,question(item))&&!overlaps(previous,question(item)));
    if(alternate>=0)index=alternate;
   }
  }
  output.push(remaining.splice(index,1)[0]!);
 }
 return output;
}
