import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {readLegacyFlashcardLibrary} from './legacy-library.ts';
type Folder=Record<string,unknown>&{id:string;subjectId:string;name:string;deckIds:string[]};
export type FolderCommand={kind:'save-folder';id?:string;subjectId:string;name:string}|{kind:'delete-folder';id:string}|{kind:'assign-folder';deckId:string;folderId:string};
const nameOk=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=120;
const idOk=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=200;
export function readFolders(snapshot:LegacyStudySnapshot):Folder[]|null{
 if(snapshot.flashcardFolders===undefined)return [];
 if(!Array.isArray(snapshot.flashcardFolders))return null;
 const rows:Folder[]=[];
 for(const raw of snapshot.flashcardFolders){
  if(!isRecord(raw)||!idOk(raw.id)||!idOk(raw.subjectId)||!nameOk(raw.name)||!Array.isArray(raw.deckIds)||raw.deckIds.some(id=>!idOk(id))||rows.some(row=>row.id===raw.id))return null;
  rows.push(raw as Folder);
 }
 return rows;
}
export function folderSubjects(snapshot:LegacyStudySnapshot){
 const rows=Array.isArray(snapshot.subjects)?snapshot.subjects.filter(isRecord):[];
 return rows.flatMap(row=>idOk(row.id)&&nameOk(row.name)&&row.active!==false&&rows.filter(s=>s.id===row.id).length===1?[{id:row.id,name:row.name}]:[]);
}
export function applyFolderCommand(snapshot:LegacyStudySnapshot,command:FolderCommand):{snapshot:LegacyStudySnapshot}|{error:string}{
 const folders=readFolders(snapshot);if(!folders)return {error:'Saved folders need recovery before editing.'};
 const write=(rows:Folder[])=>({snapshot:{...snapshot,flashcardFolders:rows}});
 if(command.kind==='delete-folder'){
  if(!folders.some(row=>row.id===command.id))return {error:'Choose an available folder.'};
  return write(folders.filter(row=>row.id!==command.id));
 }
 if(command.kind==='save-folder'){
  const prior=command.id?folders.find(row=>row.id===command.id):undefined;
  if(command.id&&!prior||prior&&prior.subjectId!==command.subjectId||!folderSubjects(snapshot).some(row=>row.id===command.subjectId)||!nameOk(command.name))return {error:'Choose an active subject and a folder name.'};
  const name=command.name.trim();
  if(folders.some(row=>row!==prior&&row.subjectId===command.subjectId&&row.name.trim().toLowerCase()===name.toLowerCase()))return {error:'This subject already has a folder with that name.'};
  const row:Folder={...prior,id:prior?.id??crypto.randomUUID(),subjectId:command.subjectId,name,deckIds:prior?.deckIds??[]};
  return write(prior?folders.map(old=>old===prior?row:old):[...folders,row]);
 }
 const library=readLegacyFlashcardLibrary(snapshot);
 if(library.status!=='ready')return {error:'The deck library needs recovery.'};
 const deck=library.decks.find(row=>row.status==='identified'&&row.raw.id===command.deckId);
 if(!deck||deck.status!=='identified'||isRecord(snapshot.flashcardDeckTombstones)&&Object.hasOwn(snapshot.flashcardDeckTombstones,deck.raw.id))return {error:'Choose an available deck.'};
 const target=command.folderId?folders.find(row=>row.id===command.folderId):undefined;
 if(command.folderId&&(!target||target.subjectId!==deck.raw.subjectId))return {error:'Choose a folder for the same subject.'};
 return write(folders.map(row=>{
  const deckIds=row.deckIds.filter(id=>id!==command.deckId);
  if(row===target)deckIds.push(command.deckId);
  return {...row,deckIds};
 }));
}
