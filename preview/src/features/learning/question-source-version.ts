import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {questionVersion,sourceRefsKey} from './evidence-contract.ts';
import {readLegacyFlashcardLibrary} from '../flashcards/legacy-library.ts';

/** Use the same bounded canonical content hash as question provenance. Include
 * structured answer data (including graphs and audio references), but not
 * scheduling, card order, deck names or folders. */
export function cardContentVersion(card:Readonly<Record<string,unknown>>){
 return questionVersion({id:'source',question:'source card',answer:card.back??null,taskData:[card.front??null,card.type??'term',card.data??null],sourceRefs:[{deckId:'source',cardId:'source'}]});
}
export function sourceContentIndex(snapshot:LegacyStudySnapshot){
 const library=readLegacyFlashcardLibrary(snapshot),versions=new Map<string,string|null>();
 if(library.status==='ready')for(const deck of library.decks){
  if(deck.status!=='identified'||deck.raw._flashcardCardsMissing||isRecord(snapshot.flashcardDeckTombstones)&&Object.hasOwn(snapshot.flashcardDeckTombstones,deck.raw.id))continue;
  for(const card of deck.cards){
   if(card.status!=='identified')continue;
   const key=JSON.stringify([deck.raw.id,card.raw.id]);
   versions.set(key,versions.has(key)?null:cardContentVersion(card.raw));
  }
 }
 return versions;
}
export function questionSourceVersion(question:Readonly<Record<string,unknown>>,versions:ReadonlyMap<string,string|null>){
 const key=sourceRefsKey(question.sourceRefs);
 if(!key||!Array.isArray(question.sourceRefs))return null;
 const rows:string[][]=[];
 for(const ref of question.sourceRefs){
  if(!isRecord(ref))return null;
  const id=JSON.stringify([ref.deckId,ref.cardId]),version=versions.get(id);
  if(!version)return null;
  rows.push([id,version]);
 }
 return JSON.stringify(rows.sort((a,b)=>a[0]!.localeCompare(b[0]!)));
}
/** Older unversioned questions remain compatible until a known source edit.
 * Never silently bless old generated content as being based on the new card. */
export function questionSourceCurrent(question:Readonly<Record<string,unknown>>,versions:ReadonlyMap<string,string|null>){
 return question.learningSourceRetired===undefined&&(question.learningSourceVersion===undefined||typeof question.learningSourceVersion==='string'&&question.learningSourceVersion===questionSourceVersion(question,versions));
}
/** Retire every question citing an edited card, even when stored in another
 * deck. Preserve original IDs, answers, due dates and history for recovery.
 * Apply only on a semantic content change, not reorder or scheduling writes. */
export function retireEditedCardQuestions(before:LegacyStudySnapshot,after:LegacyStudySnapshot,deckId:string,cardId:string):LegacyStudySnapshot{
 const key=JSON.stringify([deckId,cardId]),old=sourceContentIndex(before).get(key),next=sourceContentIndex(after).get(key);
 if(old&&next&&old===next||!Array.isArray(after.flashcardDecks))return after;
 return {...after,flashcardDecks:after.flashcardDecks.map(deck=>{
  if(!isRecord(deck)||!isRecord(deck.aiQuiz)||!Array.isArray(deck.aiQuiz.questions))return deck;
  let changed=false;
  const questions=deck.aiQuiz.questions.map(q=>{
   if(!isRecord(q)||q.learningSourceRetired===true||!Array.isArray(q.sourceRefs)||!q.sourceRefs.some(r=>isRecord(r)&&r.deckId===deckId&&r.cardId===cardId))return q;
   changed=true;return {...q,learningSourceRetired:true};
  });
  const previous=typeof deck._syncUpdatedAt==='number'&&Number.isSafeInteger(deck._syncUpdatedAt)&&deck._syncUpdatedAt<Number.MAX_SAFE_INTEGER?deck._syncUpdatedAt:0;
  return changed?{...deck,_syncUpdatedAt:Math.max(Date.now(),previous+1),aiQuiz:{...deck.aiQuiz,questions}}:deck;
 })};
}
