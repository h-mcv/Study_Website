import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { inspectCommunitySnapshot } from './community-model.ts';
import { readLegacyFlashcardLibrary } from './legacy-library.ts';
import { deckSyncStamp } from './flashcard-commands.ts';

type Row=Readonly<Record<string,unknown>>;
const normalized=(value:string)=>value.trim().toLowerCase().replace(/\s+/g,' ');

/** Append only complete, unambiguously missing cards to an identified private deck.
 * Conflicting or duplicate prompts, deleted decks, damaged libraries and published
 * decks are never changed by this operation. Existing review history is retained.
 */
export function planMissingSharedCards(account:LegacyStudySnapshot,deckId:string|null,source:unknown){
 if(!deckId||!Array.isArray(account.flashcardDecks)||account.flashcardDeckTombstones!==undefined&&!isRecord(account.flashcardDeckTombstones)
   ||isRecord(account.flashcardDeckTombstones)&&Object.hasOwn(account.flashcardDeckTombstones,deckId)
   ||!isRecord(source)||!Array.isArray(source.cards)||source.cards.some(c=>!isRecord(c)||c.backHtml!=null))return null;
 const published=account.settings.communityPublishedIds;
 if(published!==undefined&&(!Array.isArray(published)||published.some(id=>typeof id!=='string')||published.includes(deckId)))return null;
 const library=readLegacyFlashcardLibrary(account);
 if(library.status!=='ready')return null;
 const matches=library.decks.filter(d=>isRecord(d.raw)&&d.raw.id===deckId);
 const deck=matches.length===1?matches[0]:null;
 if(!deck||deck.status!=='identified'||deck.raw.isPrivate!==true||deck.raw.communitySig||deck.raw._flashcardCardsMissing)return null;
 const verified=inspectCommunitySnapshot(source)?.snapshot;
 if(!verified)return null;
 const ids=new Set<string>(),prompts=new Set<string>();
 for(const card of deck.cards){
   if(card.status!=='identified'||typeof card.raw.front!=='string'||!card.raw.front.trim())return null;
   ids.add(card.raw.id);prompts.add(normalized(card.raw.front));
 }
 const counts=new Map<string,number>(),sourceIds=new Map<string,number>();
 for(const card of source.cards){
   if(!isRecord(card)||typeof card.front!=='string')return null;
   const prompt=normalized(card.front);
   counts.set(prompt,(counts.get(prompt)??0)+1);
   if(typeof card.id==='string')sourceIds.set(card.id,(sourceIds.get(card.id)??0)+1);
 }
 const additions:Row[]=[];
 for(let i=0;i<verified.cards.length;i++){
   const card=verified.cards[i],raw=source.cards[i];
   if(!card||typeof card.front!=='string'||!isRecord(raw))return null;
   const prompt=normalized(card.front);
   if(prompts.has(prompt)||counts.get(prompt)!==1||typeof raw.id==='string'&&(ids.has(raw.id)||sourceIds.get(raw.id)!==1))continue;
   // Restore content, not links to a possibly renamed/deleted section.
   const {secId,subId,...content}=card;void secId;void subId;
   additions.push(content);
 }
 return {deckId,additions};
}

export function appendMissingSharedCards(account:LegacyStudySnapshot,deckId:string|null,source:unknown,now=Date.now()){
 const plan=planMissingSharedCards(account,deckId,source);
 if(!plan||!plan.additions.length||!Array.isArray(account.flashcardDecks))return {error:'No unambiguous missing cards can be restored to this private deck.'} as const;
 return {snapshot:{...account,flashcardDecks:account.flashcardDecks.map(deck=>{
  if(!isRecord(deck)||deck.id!==plan.deckId||!Array.isArray(deck.cards))return deck;
  return {...deck,cards:[...deck.cards,...plan.additions.map(card=>({...card,id:crypto.randomUUID()}))],_syncUpdatedAt:deckSyncStamp(deck,now)};
 })}};
}
