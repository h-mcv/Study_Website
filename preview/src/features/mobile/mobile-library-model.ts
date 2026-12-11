import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import type { StudyDeck } from '../flashcards/backup-decks.ts';

export type MobileSubject={id:string;name:string};
export type MobileDeckFolder={id:string;name:string;subjectId:string;decks:StudyDeck[]};
export type MobileLibrary={subjects:MobileSubject[];subjectId:string;folders:MobileDeckFolder[];ungrouped:StudyDeck[];count:number};
type FolderRecord={id:string;name:string;subjectId:string;deckIds:Set<string>};
const nonblank=(value:unknown):value is string=>typeof value==='string'&&value.trim().length>0;
const text=(value:string)=>value.toLowerCase();

/** Mobile-only read projection. Shared StudyDeck parsing remains authoritative.
 * Never mutate cards, folders, recovery entries, review dates or source IDs.
 */
export function mobileDeckLibrary(
 snapshot:LegacyStudySnapshot,decks:readonly StudyDeck[],
 filter:{subjectId:string;search:string;dueIds?:ReadonlySet<string>}
):MobileLibrary{
 const rawSubjects=Array.isArray(snapshot.subjects)?snapshot.subjects:[];
 const knownSubjects=new Map<string,MobileSubject|null>();
 const activeDeckSubjects=new Set(decks.map(deck=>deck.subjectId).filter(nonblank));
 for(const item of rawSubjects){
  if(!isRecord(item)||!nonblank(item.id))continue;
  const valid=nonblank(item.name)&&item.active!==false&&activeDeckSubjects.has(item.id)&&!knownSubjects.has(item.id);
  knownSubjects.set(item.id,valid?{id:item.id,name:item.name as string}:null);
 }
 const subjects=[...knownSubjects.values()].filter((item):item is MobileSubject=>item!==null);
 const subjectId=subjects.some(item=>item.id===filter.subjectId)?filter.subjectId:'';
 const query=filter.search.trim().toLowerCase();
 const dates=new Map<string,number>();
 for(const raw of Array.isArray(snapshot.flashcardDecks)?snapshot.flashcardDecks:[]){
  if(isRecord(raw)&&nonblank(raw.id)&&typeof raw.createdAt==='number'&&Number.isFinite(raw.createdAt))dates.set(raw.id,raw.createdAt);
 }
 const shown=decks.filter(deck=>(!subjectId||deck.subjectId===subjectId)
  &&(!filter.dueIds||filter.dueIds.has(deck.id))
  &&(!query||text(deck.topic+' '+deck.subject).includes(query)
   ||deck.cards.some(card=>text(card.front).includes(query)||text(card.back).includes(query))))
  .slice().sort((a,b)=>(dates.get(b.id)??0)-(dates.get(a.id)??0));
 const parsed=new Map<string,FolderRecord|null>();
 for(const raw of Array.isArray(snapshot.flashcardFolders)?snapshot.flashcardFolders:[]){
  if(!isRecord(raw)||!nonblank(raw.id))continue;
  if(parsed.has(raw.id)||!nonblank(raw.name)||!nonblank(raw.subjectId)||!Array.isArray(raw.deckIds)){
   parsed.set(raw.id,null);continue;
  }
  parsed.set(raw.id,{id:raw.id,name:raw.name,subjectId:raw.subjectId,deckIds:new Set(raw.deckIds.filter(nonblank))});
 }
 const validFolders=[...parsed.values()].filter((item):item is FolderRecord=>item!==null);
 const assigned=new Map<string,string|null>();
 // Ambiguous or cross-subject membership must not hide a readable deck.
 for(const folder of validFolders){
  for(const deck of shown){
   if(deck.subjectId===folder.subjectId&&folder.deckIds.has(deck.id)){
    assigned.set(deck.id,assigned.has(deck.id)?null:folder.id);
   }
  }
 }
 const folders=validFolders.filter(folder=>!subjectId||folder.subjectId===subjectId).map(folder=>({
  id:folder.id,name:folder.name,subjectId:folder.subjectId,decks:shown.filter(deck=>assigned.get(deck.id)===folder.id)
 })).filter(folder=>folder.decks.length>0||(!query&&!filter.dueIds));
 const ungrouped=shown.filter(deck=>!assigned.get(deck.id));
 return {subjects,subjectId,folders,ungrouped,count:shown.length};
}
