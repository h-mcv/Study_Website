import {isRecord} from '../../data/legacy-snapshot.ts';
import {cardFormats,isBoardAddition,type CardFormat} from './structured-card-editor.ts';
import type {BoardAddition} from './legacy-board.ts';

export type EditorIdentity={kind:'new'|'rename'|'card'|'section'|'import';revision:string;cardId?:string;sectionId?:string;parentId?:string;beforeCardId?:string};
export type EditorFormValues={fields:Record<string,string>;format:CardFormat;ordered:boolean;additions:BoardAddition[];requiresAudio:boolean};
export type SavedEditorDraft={version:1;id:string;owner:string;brand:'lc'|'jc';deckId:string;deckStamp:number|null;editor:EditorIdentity;values:EditorFormValues;savedAt:number};
const fields:Record<string,number>={topic:120,subject:300,section:8,front:2000,back:20000,piece:200,composer:200,accepted:3000,marking:3000,start:60,end:60,name:100,pairs:1000000};
const safeId=(value:unknown):value is string=>typeof value==='string'&&value.length<=300&&!Array.from(value).some(character=>character.charCodeAt(0)<32);
export const emptyEditorValues=():EditorFormValues=>({fields:{},format:'term',ordered:false,additions:[],requiresAudio:false});
export function captureEditorForm(form:HTMLFormElement,format:CardFormat='term',additions:BoardAddition[]=[],requiresAudio=false):EditorFormValues{
 const data=new FormData(form),values:Record<string,string>={};
 for(const [name,max] of Object.entries(fields)){
  const value=data.get(name);if(typeof value==='string')values[name]=value.slice(0,max);
 }
 return {fields:values,format,ordered:data.has('ordered'),additions,requiresAudio};
}
export function readEditorDraft(raw:string,owner:string,brand:'lc'|'jc'):SavedEditorDraft|null{
 if(raw.length>3800000)return null;
 try{
  const v:unknown=JSON.parse(raw);
  if(!isRecord(v)||v.version!==1||v.owner!==owner||v.brand!==brand||typeof v.id!=='string'||!/^[a-f0-9-]{36}$/.test(v.id)||
   !safeId(v.deckId)||!(v.deckStamp===null||typeof v.deckStamp==='number'&&Number.isFinite(v.deckStamp))||
   typeof v.savedAt!=='number'||!Number.isFinite(v.savedAt)||!isRecord(v.editor)||!isRecord(v.values))return null;
  const e=v.editor,p=v.values;
  if(!['new','rename','card','section','import'].includes(String(e.kind))||!safeId(e.revision)||!e.revision||
   ['cardId','sectionId','parentId','beforeCardId'].some(key=>e[key]!==undefined&&!safeId(e[key]))||
   (e.kind==='new'?v.deckId!=='':!v.deckId)||!isRecord(p.fields)||
   Object.entries(p.fields).some(([k,value])=>!Object.hasOwn(fields,k)||typeof value!=='string'||value.length>fields[k]!)||
   typeof p.format!=='string'||!Object.hasOwn(cardFormats,p.format)||typeof p.ordered!=='boolean'||typeof p.requiresAudio!=='boolean'||
   !Array.isArray(p.additions)||p.additions.length>1000||!p.additions.every(isBoardAddition))return null;
  return v as unknown as SavedEditorDraft;
 }catch{return null;}
}
type StoragePort=Pick<Storage,'length'|'key'|'getItem'|'setItem'|'removeItem'>;
export function createEditorDraftStore(storage:StoragePort,owner:string,brand:'lc'|'jc'){
 const prefix='study-react:flashcard-form:v1:'+brand+':'+encodeURIComponent(owner)+':';
 function key(id:string){return prefix+id;}
 return {
  list(){
   const records:{draft:SavedEditorDraft;raw:string}[]=[];
   try{
    for(let i=0;i<storage.length;i++){
     const k=storage.key(i);if(!k?.startsWith(prefix))continue;
     const raw=storage.getItem(k);if(raw===null)continue;
     const draft=readEditorDraft(raw,owner,brand);
     if(draft&&key(draft.id)===k)records.push({draft,raw});
    }
    return {records:records.sort((a,b)=>b.draft.savedAt-a.draft.savedAt),available:true};
   }catch{return {records:[],available:false};}
  },
  put(draft:SavedEditorDraft,expected:string|null){
   try{
    const raw=JSON.stringify(draft);
    if(!readEditorDraft(raw,owner,brand)||storage.getItem(key(draft.id))!==expected)return null;
    storage.setItem(key(draft.id),raw);
    return storage.getItem(key(draft.id))===raw?raw:null;
   }catch{return null;}
  },
  remove(draft:SavedEditorDraft,expected:string){
   try{
    if(readEditorDraft(expected,owner,brand)?.id!==draft.id||storage.getItem(key(draft.id))!==expected)return false;
    storage.removeItem(key(draft.id));return storage.getItem(key(draft.id))===null;
   }catch{return false;}
  }
 };
}
export function editorDeckStamp(deck:unknown){return isRecord(deck)&&typeof deck._syncUpdatedAt==='number'&&Number.isFinite(deck._syncUpdatedAt)?deck._syncUpdatedAt:null;}
