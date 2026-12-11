import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {applyFlashcardCommand,editableFlashcardDecks} from './flashcard-commands.ts';
import {folderSubjects} from './folder-commands.ts';
import {buildStructuredCard,readCardFields,type CardFields} from './structured-card-editor.ts';
export const manualFormats=['term','list','timeline','info'] as const;
export type ManualFormat=typeof manualFormats[number];
export type ManualRow={key:string;cardId?:string;format:ManualFormat;front:string;back:string;ordered:boolean};
export const maximumManualRows=100;
const safe=(v:unknown,max:number):v is string=>typeof v==='string'&&v.length<=max;
export function readManualRows(raw:string):ManualRow[]|null{
 if(raw.length>1000000)return null;
 try{const rows:unknown=JSON.parse(raw);
  if(!Array.isArray(rows)||rows.length>maximumManualRows)return null;
  const keys=new Set<string>(),ids=new Set<string>(),result:ManualRow[]=[];
  for(const row of rows){
   if(!isRecord(row)||!safe(row.key,80)||!row.key||keys.has(row.key)||!manualFormats.includes(row.format as ManualFormat)||!safe(row.front,2000)||!safe(row.back,20000)||typeof row.ordered!=='boolean'||row.cardId!==undefined&&(!safe(row.cardId,300)||!row.cardId||ids.has(row.cardId)))return null;
   keys.add(row.key);if(typeof row.cardId==='string')ids.add(row.cardId);
   result.push({key:row.key,format:row.format as ManualFormat,front:row.front,back:row.back,ordered:row.ordered,...(typeof row.cardId==='string'?{cardId:row.cardId}:{})});
  }return result;
 }catch{return null;}
}
export function manualFields(row:ManualRow):CardFields{return {...readCardFields()!,format:row.format,front:row.front,back:row.back,ordered:row.ordered};}
export function manualRowError(row:ManualRow){const result=buildStructuredCard(manualFields(row));return 'error' in result?result.error:'';}
type Target={deckId:string}|{subjectId:string;topic:string};
export function applyManualBatch(snapshot:LegacyStudySnapshot,target:Target,rows:readonly ManualRow[]):{snapshot:LegacyStudySnapshot}|{error:string}{
 const checked=readManualRows(JSON.stringify(rows));
 if(!checked?.length)return {error:'Enter up to 100 complete card rows.'};
 for(const [index,row] of checked.entries()){const error=manualRowError(row);if(error)return {error:'Row '+(index+1)+': '+error};}
 let next=snapshot,deckId:string,remaining=checked;
 if('deckId' in target){
  deckId=target.deckId;
  const deck=editableFlashcardDecks(snapshot).find(d=>d.raw.id===deckId);
  if(!deck||deck.raw.communitySig||Array.isArray(snapshot.settings.communityPublishedIds)&&snapshot.settings.communityPublishedIds.includes(deckId)||deck.cards.some(c=>c.status!=='identified'))return {error:'Choose an identified, unpublished private deck.'};
  for(const row of checked){if(row.cardId){const card=deck.cards.find(c=>c.status==='identified'&&c.raw.id===row.cardId);if(!card||card.status!=='identified'||readCardFields(card.raw)?.format!==row.format)return {error:'An existing card changed or is not supported by this editor.'};}}
 }else{
  if(!folderSubjects(snapshot).some(s=>s.id===target.subjectId)||checked.some(r=>r.cardId))return {error:'Choose an active subject and new cards.'};
  const first=checked[0]!;
  const created=applyFlashcardCommand(snapshot,{kind:'create-deck',subjectId:target.subjectId,topic:target.topic,front:first.front,back:first.back,fields:manualFields(first)});
  if('error' in created)return created;
  next=created.snapshot;
  const decks=next.flashcardDecks;
  const newDeck=Array.isArray(decks)?decks.at(-1):null;
  if(!isRecord(newDeck)||typeof newDeck.id!=='string')return {error:'The new deck could not be identified.'};
  deckId=newDeck.id;remaining=checked.slice(1);
 }
 // Build all changes in memory. A failed row returns no snapshot; only the caller's single revision-guarded save persists the batch.
 for(const row of remaining){
  if(row.cardId){const old=editableFlashcardDecks(next).find(d=>d.raw.id===deckId)?.cards.find(c=>c.status==='identified'&&c.raw.id===row.cardId);const f=old?.status==='identified'?readCardFields(old.raw):null;if(f&&f.front===row.front&&f.back===row.back&&f.ordered===row.ordered)continue;}
  const result=applyFlashcardCommand(next,{kind:'save-card',deckId,front:row.front,back:row.back,fields:manualFields(row),...(row.cardId?{cardId:row.cardId}:{})});
  if('error' in result)return result;next=result.snapshot;
 }
 return {snapshot:next};
}
