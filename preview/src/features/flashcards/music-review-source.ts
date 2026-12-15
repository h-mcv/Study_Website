import { isRecord } from '../../data/legacy-snapshot.ts';
import { type StudyDeck } from './backup-decks.ts';
import { type StoredQuestion } from './stored-study-question.ts';

export type ReviewRecording={kind:'ready';path:string;start:number;end:number};
export function reviewRecording(question:StoredQuestion,decks:readonly StudyDeck[],cards?:ReadonlyMap<string,StudyDeck['cards'][number]>):ReviewRecording|{kind:'none'|'unavailable'}{
 if(!Array.isArray(question.sourceRefs))return {kind:'none'};
 const extracts:ReviewRecording[]=[];
 for(const ref of question.sourceRefs){
  if(!isRecord(ref)||typeof ref.deckId!=='string'||typeof ref.cardId!=='string')return {kind:'unavailable'};
  const card=cards?cards.get(JSON.stringify([ref.deckId,ref.cardId])):decks.find(deck=>deck.id===ref.deckId)?.cards.find(card=>card.id===ref.cardId);
  if(!card)return {kind:'unavailable'};
  if(card.answer.kind==='music'&&card.answer.extract){
   const {audioPath,start,end}=card.answer;
   if(!audioPath||end===null||!Number.isFinite(start)||!Number.isFinite(end)||start<0||end<=start)return {kind:'unavailable'};
   extracts.push({kind:'ready',path:audioPath,start,end});
  }
 }
 if(!extracts.length)return {kind:'none'};
 return extracts.length===1&&question.sourceRefs.length===1?extracts[0]!:{kind:'unavailable'};
}
