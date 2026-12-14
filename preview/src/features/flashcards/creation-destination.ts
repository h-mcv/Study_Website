import {createContext} from 'react';
import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {editableFlashcardDecks} from './flashcard-commands.ts';
import {folderSubjects} from './folder-commands.ts';

export type DeckDestination={subjectId:string;topic:string};
export const CreationDestination=createContext<(DeckDestination&{setSubject:(value:string)=>void;setTopic:(value:string)=>void})|null>(null);

export function privateCreationDeck(snapshot:LegacyStudySnapshot,{subjectId,topic}:DeckDestination){
 const name=topic.trim().toLowerCase();
 if(!name||!folderSubjects(snapshot).some(subject=>subject.id===subjectId))return {};
 const decks=Array.isArray(snapshot.flashcardDecks)?snapshot.flashcardDecks:[];
 const matching=decks.filter(deck=>isRecord(deck)&&deck.subjectId===subjectId&&typeof deck.topic==='string'&&deck.topic.trim().toLowerCase()===name);
 if(!matching.length)return {};
 if(matching.length!==1)return {error:'More than one deck has this name. Open the intended deck to add cards.'};
 const deck=editableFlashcardDecks(snapshot).find(item=>item.raw===matching[0]);
 if(!deck||deck.cards.some(card=>card.status!=='identified')||deck.raw.communitySig||Array.isArray(snapshot.settings.communityPublishedIds)&&snapshot.settings.communityPublishedIds.includes(deck.raw.id))
  return {error:'Open a writable private deck or choose a new deck name.'};
 return {deck};
}
