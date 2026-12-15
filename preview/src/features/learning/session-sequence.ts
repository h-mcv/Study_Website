import {isRecord} from '../../data/legacy-snapshot.ts';

type SequencedQuestion={id:string;sourceRefs?:unknown;type?:unknown;dimension?:unknown};
const sourceKeys=(q:SequencedQuestion)=>new Set(Array.isArray(q.sourceRefs)?q.sourceRefs.flatMap(r=>isRecord(r)&&typeof r.deckId==='string'&&typeof r.cardId==='string'?[JSON.stringify([r.deckId,r.cardId])]:[]):[]);
const overlaps=(a:ReadonlySet<string>,b:ReadonlySet<string>)=>[...a].some(key=>b.has(key));
/** A bounded lookahead interleaving pass, only inside an existing comparable
 * priority tier. Never omit questions, change eligibility or jump a tier.
 * Preserve the order of deferred items and look at at most 24 alternatives.
 */
export function interleaveComparable<T>(items:readonly T[],question:(item:T)=>SequencedQuestion,history:readonly SequencedQuestion[]=[]){
 const output:T[]=[],keys=items.map(item=>sourceKeys(question(item))),used=new Set<number>();
 let cursor=0;
 let last=history.at(-1)?sourceKeys(history.at(-1)!):undefined,previous=history.at(-2)?sourceKeys(history.at(-2)!):undefined;
 while(cursor<items.length){
  let index=cursor;
  if(last!==undefined&&previous!==undefined&&overlaps(last,previous)&&overlaps(last,keys[cursor]!)){
   for(let candidate=cursor+1;candidate<Math.min(items.length,cursor+25);candidate++){
    if(!used.has(candidate)&&!overlaps(last,keys[candidate]!)&&!overlaps(previous,keys[candidate]!)){index=candidate;break;}
   }
  }
  output.push(items[index]!);used.add(index);
  previous=last;last=keys[index]!;
  while(used.has(cursor))cursor++;
 }
 return output;
}
