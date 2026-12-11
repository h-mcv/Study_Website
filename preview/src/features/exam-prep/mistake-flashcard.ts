import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {deckSyncStamp,editableFlashcardDecks} from '../flashcards/flashcard-commands.ts';

export function saveMistakeFlashcard(snapshot:LegacyStudySnapshot,mistakeId:string,subjectId:string,prompt:string,answer:string,now=Date.now()):{snapshot:LegacyStudySnapshot}|{error:string}{
 if(!mistakeId||!subjectId||!prompt.trim()||prompt.length>3000||!answer.trim()||answer.length>3000)return {error:'A complete question and correction are required.'};
 if(snapshot.flashcardDecks!==undefined&&!Array.isArray(snapshot.flashcardDecks)||snapshot.flashcardDeckTombstones!==undefined&&!isRecord(snapshot.flashcardDeckTombstones))return {error:'The flashcard library needs recovery.'};
 const decks=Array.isArray(snapshot.flashcardDecks)?snapshot.flashcardDecks:[];
 const candidates=decks.filter(deck=>isRecord(deck)&&deck.subjectId===subjectId&&deck.examPrepMistakes===true);
 if(candidates.length>1)return {error:'Multiple mistake decks need review before saving.'};
 if(!candidates.length){
  if(decks.some(deck=>isRecord(deck)&&deck.subjectId===subjectId&&typeof deck.topic==='string'&&deck.topic.trim().toLowerCase()==='exam mistake review'))return {error:'A deck already uses the mistake review name. Rename it before creating a dedicated deck.'};
  const deck={id:crypto.randomUUID(),subjectId,topic:'Exam mistake review',cards:[{id:crypto.randomUUID(),front:prompt,back:answer,examPrepMistakeId:mistakeId}],createdAt:now,isPrivate:true,examPrepMistakes:true,_syncUpdatedAt:now};
  return {snapshot:{...snapshot,flashcardDecks:[...decks,deck]}};
 }
 const deck=editableFlashcardDecks(snapshot).find(row=>row.raw===candidates[0]);
 if(!deck||deck.raw.isPrivate!==true||deck.cards.some(card=>card.status!=='identified')||deck.raw.communitySig||Array.isArray(snapshot.settings.communityPublishedIds)&&snapshot.settings.communityPublishedIds.includes(deck.raw.id))return {error:'The dedicated mistake deck is published or needs recovery.'};
 const matches=deck.cards.filter(card=>card.status==='identified'&&card.raw.examPrepMistakeId===mistakeId);
 if(matches.length>1)return {error:'Multiple cards reference this mistake. Review the deck first.'};
 const old=matches[0];
 if(old&&old.status!=='identified')return {error:'The linked card needs recovery.'};
 if(old&&old.raw.type!=null&&old.raw.type!=='term')return {error:'The linked flashcard has a different format. Edit it directly.'};
 if(old&&old.raw.front===prompt&&old.raw.back===answer)return {error:'This correction is already saved as a flashcard.'};
 const card={...old?.raw,id:old?.raw.id??crypto.randomUUID(),front:prompt,back:answer,examPrepMistakeId:mistakeId};
 const cards=Array.isArray(deck.raw.cards)?deck.raw.cards:[];
 const updated={...deck.raw,cards:old?cards.map(row=>row===old.raw?card:row):[...cards,card],_syncUpdatedAt:deckSyncStamp(deck.raw,now)};
 return {snapshot:{...snapshot,flashcardDecks:decks.map(row=>row===deck.raw?updated:row)}};
}
