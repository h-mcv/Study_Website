import {isRecord} from '../../data/legacy-snapshot.ts';

type SequencedQuestion={id:string;sourceRefs?:unknown;type?:unknown;dimension?:unknown};
const sourceKeys=(q:SequencedQuestion)=>new Set(Array.isArray(q.sourceRefs)?q.sourceRefs.flatMap(r=>isRecord(r)&&typeof r.deckId==='string'&&typeof r.cardId==='string'?[JSON.stringify([r.deckId,r.cardId])]:[]):[]);
const overlaps=(a:ReadonlySet<string>,b:ReadonlySet<string>)=>[...a].some(key=>b.has(key));
/** A bounded lookahead interleaving pass, only inside an existing comparable
 * priority tier. Never omit questions, change eligibility or jump a tier.
 * Preserve the order of deferred items and look at at most 24 alternatives.
 */
export function interleaveComparable<T>(items:readonly T[],question:(item:T)=>SequencedQuestion){
 const output:T[]=[],keys=items.map(item=>sourceKeys(question(item))),used=new Set<number>();
 let cursor=0,last:number|undefined,previous:number|undefined;
 while(cursor<items.length){
  let index=cursor;
  if(last!==undefined&&previous!==undefined&&overlaps(keys[last]!,keys[previous]!)&&overlaps(keys[last]!,keys[cursor]!)){
   for(let candidate=cursor+1;candidate<Math.min(items.length,cursor+25);candidate++){
    if(!used.has(candidate)&&!overlaps(keys[last]!,keys[candidate]!)&&!overlaps(keys[previous]!,keys[candidate]!)){index=candidate;break;}
   }
  }
  output.push(items[index]!);used.add(index);
  previous=last;last=index;
  while(used.has(cursor))cursor++;
 }
 return output;
}
