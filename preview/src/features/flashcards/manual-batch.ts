import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {applyFlashcardCommand,deckSyncStamp,editableFlashcardDecks} from './flashcard-commands.ts';
import {folderSubjects} from './folder-commands.ts';
import {buildStructuredCard,isBoardAddition,readCardFields,type CardFields} from './structured-card-editor.ts';
import {isOwnedRecording,type Recording} from './music-file.ts';
import type {BoardAddition} from './legacy-board.ts';
export const manualFormats=['term','list','timeline','info','graph','music-set-work','music-extract'] as const;
export type ManualFormat=typeof manualFormats[number];
export type ManualExtract={
 recording:Recording; piece:string; start:string; end:string; accepted:string; marking:string; uncertainties?:string[];
};
export type ManualRow={key:string;cardId?:string;format:ManualFormat;front:string;back:string;ordered:boolean;composer?:string;extract?:ManualExtract;sourceNotes?:string;additions?:BoardAddition[];boardShapes?:unknown[];sectionId?:string;subId?:string};
export const maximumManualRows=100;
const safe=(v:unknown,max:number):v is string=>typeof v==='string'&&v.length<=max;
function validExtract(value:unknown):value is ManualExtract{
 if(!isRecord(value)||!isRecord(value.recording))return false;
 const {audioPath,audioName,durationSeconds}=value.recording;
 return safe(audioPath,200)&&isOwnedRecording(audioPath,audioPath.split('/')[0]!)
  &&safe(audioName,200)&&typeof durationSeconds==='number'&&Number.isFinite(durationSeconds)&&durationSeconds>0
  &&safe(value.piece,180)&&safe(value.start,20)&&safe(value.end,20)&&safe(value.accepted,3000)&&safe(value.marking,3000)
  &&(value.uncertainties===undefined||Array.isArray(value.uncertainties)&&value.uncertainties.length<=8&&value.uncertainties.every(item=>safe(item,600)));
}
export function batchExtractFromCard(fields:CardFields,data:unknown,owner:string|undefined){
 if(!owner||!isRecord(data)||typeof data.audioPath!=='string'||!isOwnedRecording(data.audioPath,owner))return undefined;
 const value={
  recording:{audioPath:data.audioPath,audioName:data.audioName,durationSeconds:data.durationSeconds},
  piece:fields.piece,start:fields.start,end:fields.end,accepted:fields.accepted,marking:fields.marking,
  ...(Array.isArray(data.uncertainties)?{uncertainties:data.uncertainties}:{}),
 };
 return validExtract(value)?value:undefined;
}
export function readManualRows(raw:string):ManualRow[]|null{
 if(raw.length>1000000)return null;
 try{const rows:unknown=JSON.parse(raw);
  if(!Array.isArray(rows)||rows.length>maximumManualRows)return null;
  const keys=new Set<string>(),ids=new Set<string>(),result:ManualRow[]=[];
  for(const row of rows){
   if(!isRecord(row)||!safe(row.key,80)||!row.key||keys.has(row.key)||!manualFormats.includes(row.format as ManualFormat)||!safe(row.front,2000)||!safe(row.back,20000)||typeof row.ordered!=='boolean'||row.extract!==undefined&&(row.format!=='music-extract'||!validExtract(row.extract))||row.composer!==undefined&&!safe(row.composer,200)||row.sourceNotes!==undefined&&!safe(row.sourceNotes,6000)||row.additions!==undefined&&(!Array.isArray(row.additions)||row.format!=='graph'&&row.additions.length>0||row.additions.length>1000||!row.additions.every(isBoardAddition))||row.boardShapes!==undefined&&(row.format!=='graph'||!Array.isArray(row.boardShapes)||row.boardShapes.length>1000)||row.sectionId!==undefined&&!safe(row.sectionId,300)||row.subId!==undefined&&(!safe(row.subId,300)||Boolean(row.subId)&&!row.sectionId)||row.cardId!==undefined&&(!safe(row.cardId,300)||!row.cardId||ids.has(row.cardId)))return null;
   keys.add(row.key);if(typeof row.cardId==='string')ids.add(row.cardId);
   result.push({key:row.key,format:row.format as ManualFormat,front:row.front,back:row.back,ordered:row.ordered,...(typeof row.composer==='string'?{composer:row.composer}:{}),...(validExtract(row.extract)?{extract:row.extract}:{}),...(typeof row.sourceNotes==='string'?{sourceNotes:row.sourceNotes}:{}),...(Array.isArray(row.additions)?{additions:row.additions}:{}),...(Array.isArray(row.boardShapes)?{boardShapes:row.boardShapes}:{}),...(typeof row.sectionId==='string'?{sectionId:row.sectionId}:{}),...(typeof row.subId==='string'?{subId:row.subId}:{}),...(typeof row.cardId==='string'?{cardId:row.cardId}:{})});
  }return result;
 }catch{return null;}
}
export function manualFields(row:ManualRow):CardFields{return {...readCardFields()!,format:row.format,front:row.front,back:row.back,ordered:row.ordered,...(row.format==='music-set-work'?{piece:row.front,composer:row.composer??'',sourceNotes:row.sourceNotes??''}:{}),...row.extract,...(row.format==='music-extract'?{composer:row.composer??''}:{}),additions:row.additions??[],...(row.boardShapes===undefined?{}:{boardShapes:row.boardShapes})};}
export function manualRowError(row:ManualRow){if(row.format==='graph'&&row.cardId)return row.front.trim()?'':'Enter a card prompt.';const result=buildStructuredCard(manualFields(row));return 'error' in result?result.error:'';}
function unchangedExtract(row:ManualRow,raw:Readonly<Record<string,unknown>>,fields:CardFields,owner:string|undefined){
 const previous=batchExtractFromCard(fields,raw.data,owner);
 const current=row.extract;
 if(!current||!previous)return false;
 return row.front===fields.front&&row.back===fields.back&&row.composer===fields.composer
  &&current.piece===previous.piece&&current.start===previous.start&&current.end===previous.end
  &&current.accepted===previous.accepted&&current.marking===previous.marking
  &&current.recording.audioPath===previous.recording.audioPath&&current.recording.audioName===previous.recording.audioName
  &&current.recording.durationSeconds===previous.recording.durationSeconds
  &&JSON.stringify(current.uncertainties)===JSON.stringify(previous.uncertainties);
}
type Target={deckId:string}|{subjectId:string;topic:string};
export type ManualSection={id:string;name:string};
function validManualSections(rows:unknown):rows is ManualSection[]{
 if(!Array.isArray(rows)||rows.length>100)return false;
 const seen=new Set<string>();
 return rows.every(row=>{
  if(!isRecord(row)||!safe(row.id,80)||!row.id||seen.has(row.id)||!safe(row.name,100)||!row.name.trim())return false;
  seen.add(row.id);
  return true;
 });
}
export function readManualSections(raw:string):ManualSection[]|null{
 if(raw.length>20000)return null;
 try{const rows:unknown=JSON.parse(raw);return validManualSections(rows)?rows:null;}catch{return null;}
}
export type ManualDeckEdit={remove:readonly string[]; topic:string; subjectId:string};
export function applyManualBatch(snapshot:LegacyStudySnapshot,target:Target,rows:readonly ManualRow[],edit?:ManualDeckEdit,newSections:readonly ManualSection[]=[],owner?:string,ownedDesktop=false):{snapshot:LegacyStudySnapshot}|{error:string}{
 const editable=(state:LegacyStudySnapshot)=>editableFlashcardDecks(state,ownedDesktop);
 const apply=(state:LegacyStudySnapshot,command:Parameters<typeof applyFlashcardCommand>[1])=>applyFlashcardCommand(state,command,ownedDesktop);
 const checked=readManualRows(JSON.stringify(rows));
 if(!checked?.length)return {error:'Enter up to 100 complete card rows.'};
 for(const [index,row] of checked.entries()){
  if(row.format==='music-extract'&&(!owner||!row.extract||!isOwnedRecording(row.extract.recording.audioPath,owner)))
   return {error:'Choose a recording uploaded by this account.'};
  const error=manualRowError(row);if(error)return {error:'Row '+(index+1)+': '+error};}
 if(!validManualSections(newSections))
  return {error:'Choose unique, valid section names.'};
 let next=snapshot,deckId:string,remaining=checked;
 const order:string[]=[];
 let positions:Readonly<Record<string,unknown>>[]=[];
 let editedIds=new Set<string>();
 if('deckId' in target){
  deckId=target.deckId;
  const deck=editable(snapshot).find(d=>d.raw.id===deckId);
  if(!deck||(!ownedDesktop&&(deck.raw.communitySig||Array.isArray(snapshot.settings.communityPublishedIds)&&snapshot.settings.communityPublishedIds.includes(deckId)))||deck.cards.some(c=>c.status!=='identified'))return {error:'Choose an identified, unpublished private deck.'};
  if (edit) {
   positions=deck.cards.flatMap(card=>card.status==='identified'?[card.raw]:[]);
   const present=new Set(checked.flatMap(row=>row.cardId?[row.cardId]:[]));
   editedIds=new Set(positions.filter(raw=>{
    const format=readCardFields(raw)?.format as ManualFormat,id=String(raw.id);
    return manualFormats.includes(format)&&(!['graph','music-set-work','music-extract'].includes(format)||present.has(id)||edit.remove.includes(id));
   }).map(raw=>String(raw.id)));
   if (new Set(edit.remove).size!==edit.remove.length || edit.remove.some(id=>!editedIds.has(id)||present.has(id)) ||
    [...editedIds].some(id=>!present.has(id)&&!edit.remove.includes(id))) return {error:'The deck cards changed. Reopen the editor before saving.'};
   const renamed=apply(next,{kind:'rename-deck',deckId,topic:edit.topic});
   if('error' in renamed)return renamed;
   next=renamed.snapshot;
   if(edit.subjectId!==deck.raw.subjectId){
    const moved=apply(next,{kind:'move-deck-subject',deckId,subjectId:edit.subjectId});
    if('error' in moved)return moved;
    next=moved.snapshot;
   }
   for (const cardId of edit.remove) {
    const deleted=apply(next,{kind:'delete-card',deckId,cardId});
    if('error' in deleted)return deleted;
    next=deleted.snapshot;
   }
  }
  for(const row of checked){if(row.cardId){const card=deck.cards.find(c=>c.status==='identified'&&c.raw.id===row.cardId);if(!card||card.status!=='identified'||readCardFields(card.raw)?.format!==row.format)return {error:'An existing card changed or is not supported by this editor.'};}}
 }else{
  if(!folderSubjects(snapshot).some(s=>s.id===target.subjectId)||checked.some(r=>r.cardId))return {error:'Choose an active subject and new cards.'};
  const first=checked[0]!;
  const created=apply(snapshot,{kind:'create-deck',subjectId:target.subjectId,topic:target.topic,front:first.front,back:first.back,fields:manualFields(first)});
  if('error' in created)return created;
  next=created.snapshot;
  const decks=next.flashcardDecks;
  const newDeck=Array.isArray(decks)?decks.at(-1):null;
  if(!isRecord(newDeck)||typeof newDeck.id!=='string')return {error:'The new deck could not be identified.'};
  deckId=newDeck.id;remaining=checked.slice(1);
 }
 const newSectionIds=new Map<string,string>();
 for(const section of newSections){
  const added=apply(next,{kind:'save-section',deckId,name:section.name});
  if('error' in added)return added;
  next=added.snapshot;
  const deck=editable(next).find(entry=>entry.raw.id===deckId);
  const stored=Array.isArray(deck?.raw.sections)?deck.raw.sections.at(-1):undefined;
  if(!isRecord(stored)||typeof stored.id!=='string')return {error:'The added section could not be identified.'};
  newSectionIds.set(section.id,stored.id);
 }
 function place(cardId:string,row:ManualRow){
  if(row.sectionId===undefined)return null;
  const deck=editable(next).find(entry=>entry.raw.id===deckId);
  const card=deck?.cards.find(entry=>entry.status==='identified'&&entry.raw.id===cardId);
  const saved=card?.status==='identified'?card.raw:null;
  const sectionId=newSectionIds.get(row.sectionId)??row.sectionId;
  const currentSection=saved?.secId??'',currentSub=saved?.subId??'';
  // Older drafts had no subsection field. Keep the saved subsection while the parent remains the same.
  const subId=row.subId??(currentSection===sectionId&&typeof currentSub==='string'?currentSub:'');
  if(sectionId===currentSection&&subId===currentSub)return null;
  const result=apply(next,{kind:'place-card',deckId,cardId,placement:{sectionId,subId}});
  if('error' in result)return result;
  next=result.snapshot;
  return null;
 }
 if(!('deckId' in target)&&checked[0]?.sectionId){
  const card=editable(next).find(entry=>entry.raw.id===deckId)?.cards[0];
  if(card?.status!=='identified')return {error:'The first card could not be identified.'};
  const failed=place(card.raw.id,checked[0]);if(failed)return failed;
 }
 // Build all changes in memory. A failed row returns no snapshot; only the caller's single revision-guarded save persists the batch.
 for(const row of remaining){
  if(row.cardId){order.push(row.cardId);const old=editable(next).find(d=>d.raw.id===deckId)?.cards.find(c=>c.status==='identified'&&c.raw.id===row.cardId);const f=old?.status==='identified'?readCardFields(old.raw):null;if(f&&old?.status==='identified'&&row.format==='music-extract'&&unchangedExtract(row,old.raw,f,owner)){const failed=place(row.cardId,row);if(failed)return failed;continue;}if(f&&row.format!=='music-extract'&&(row.format==='music-set-work'?f.piece===row.front&&f.composer===(row.composer??'')&&(f.sourceNotes??'')===(row.sourceNotes??''):f.front===row.front)&&f.back===row.back&&f.ordered===row.ordered&&!row.additions?.length&&row.boardShapes===undefined){const failed=place(row.cardId,row);if(failed)return failed;continue;}}
  if(row.cardId){const old=editable(next).find(d=>d.raw.id===deckId)?.cards.find(c=>c.status==='identified'&&c.raw.id===row.cardId);const f=old?.status==='identified'?readCardFields(old.raw):null;if(f?.format==='term'&&(f.accepted||f.numericValue||f.algebraExpression||f.workingRows||f.mathTemplate))return {error:'Edit the answer-checking criteria of this card individually before changing its prompt or answer.'};}
  const result=apply(next,{kind:'save-card',deckId,front:row.front,back:row.back,fields:manualFields(row),...(row.cardId?{cardId:row.cardId}:{})});
  if('error' in result)return result;next=result.snapshot;
  if(row.cardId){const failed=place(row.cardId,row);if(failed)return failed;}
  if((edit||row.sectionId) && !row.cardId){
   const deck=editable(next).find(d=>d.raw.id===deckId);
   const added=deck?.cards.at(-1);
   if(added?.status!=='identified')return {error:'The inserted card could not be identified.'};
   order.push(added.raw.id);
   const failed=place(added.raw.id,row);if(failed)return failed;
  }
 }
 if(edit){
  const deck=editable(next).find(d=>d.raw.id===deckId);
  const collection=Array.isArray(next.flashcardDecks)?next.flashcardDecks:[];
  if(!deck)return {error:'The edited deck is unavailable.'};
  const cardsById=new Map(deck.cards.flatMap(card=>card.status==='identified'?[[card.raw.id,card.raw] as const]:[]));
  const pending=order.map(id=>cardsById.get(id));
  if(pending.some(card=>!card))return {error:'An edited card is unavailable.'};
  const arranged=positions.flatMap(raw=>{
   if(editedIds.has(String(raw.id))){const card=pending.shift();return card?[card]:[];}
   const preserved=cardsById.get(String(raw.id));return preserved?[preserved]:[];
  });
  const cards=[...arranged,...pending.filter(card=>!!card)];
  if(cards.length!==deck.cards.length)return {error:'The deck needs recovery before reordering.'};
  const updated={...deck.raw,cards,_syncUpdatedAt:deckSyncStamp(deck.raw,Date.now())};
  next={...next,flashcardDecks:collection.map(row=>row===deck.raw?updated:row)};
 }
 return {snapshot:next};
}
