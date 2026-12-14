import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
type Raw=Readonly<Record<string,unknown>>;
/** A per-read snapshot index, never a global cache. Ambiguous identities,
 * deleted decks and missing card payloads fail closed. Callers must never
 * reuse it after a mutation or with a different snapshot. */
export function reviewedCardIndex(snapshot:LegacyStudySnapshot){
 const decks=new Map<string,Raw|null>(),cards=new Map<string,Raw|null>();
 for(const d of Array.isArray(snapshot.flashcardDecks)?snapshot.flashcardDecks:[]){
  if(!isRecord(d)||typeof d.id!=='string')continue;
  decks.set(d.id,decks.has(d.id)?null:d);
 }
 for(const [id,d] of decks){
  if(!d||d._flashcardCardsMissing||!Array.isArray(d.cards)||isRecord(snapshot.flashcardDeckTombstones)&&Object.hasOwn(snapshot.flashcardDeckTombstones,id))continue;
  for(const c of d.cards){
   if(!isRecord(c)||typeof c.id!=='string')continue;
   const key=JSON.stringify([id,c.id]);cards.set(key,cards.has(key)?null:c);
  }
 }
 return {snapshot,cards};
}
export type ReviewedCardIndex=ReturnType<typeof reviewedCardIndex>;
export function currentReviewedCard(snapshot:LegacyStudySnapshot,deckId:string,cardId:string,index?:ReviewedCardIndex){
 if(index?.snapshot===snapshot)return index.cards.get(JSON.stringify([deckId,cardId]))??null;
 const decks=Array.isArray(snapshot.flashcardDecks)?snapshot.flashcardDecks.filter(d=>isRecord(d)&&d.id===deckId):[],deck=decks[0];
 if(decks.length!==1||!isRecord(deck)||deck._flashcardCardsMissing||!Array.isArray(deck.cards)||isRecord(snapshot.flashcardDeckTombstones)&&Object.hasOwn(snapshot.flashcardDeckTombstones,deckId))return null;
 const cards=deck.cards.filter(c=>isRecord(c)&&c.id===cardId);
 return cards.length===1&&isRecord(cards[0])?cards[0]:null;
}
