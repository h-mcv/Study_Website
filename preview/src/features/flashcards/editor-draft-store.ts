import {isRecord} from '../../data/legacy-snapshot.ts';
import {readQuizletOptions,readReviewedPairs} from './quizlet-import.ts';
import {readManualRows,readManualSections} from './manual-batch.ts';
import {readDiagramDraft} from './deck-diagram.ts';
import {cardFormats,isBoardAddition,type CardFormat} from './structured-card-editor.ts';
import type {BoardAddition} from './legacy-board.ts';

export type EditorIdentity={kind:'new'|'rename'|'card'|'section'|'import'|'import-new'|'diagram'|'quizlet'|'quizlet-new'|'move-deck'|'manual'|'manual-new';revision:string;cardId?:string;sectionId?:string;parentId?:string;beforeCardId?:string;manualMode?:'create'|'edit'};
export function isNewDeckEditor(kind:EditorIdentity['kind']){
 return kind==='new'||kind==='quizlet-new'||kind==='manual-new'||kind==='import-new';
}
export type EditorFormValues={fields:Record<string,string>;format:CardFormat;ordered:boolean;additions:BoardAddition[];requiresAudio:boolean};
export type SavedEditorDraft={version:1;id:string;owner:string;brand:'lc'|'jc';deckId:string;deckStamp:number|null;editor:EditorIdentity;values:EditorFormValues;savedAt:number};
const fields:Record<string,number>={topic:120,subject:300,section:8,front:2000,back:20000,piece:200,composer:200,accepted:3000,numericValue:160,numericTolerance:160,numericUnits:500,algebraVariable:1,algebraExpression:300,algebraMode:16,workingRows:3000,mathTemplate:40,marking:3000,sourceNotes:6000,start:60,end:60,name:100,pairs:1000000,diagram:3700000,diagramX:60,diagramY:60,diagramLabel:500,diagramSelected:300,quizletOptions:1000,quizletReview:1030000,quizletNotice:1000,quizletTab:5,quizletSwap:5,graphShapes:2500000,manualRows:1000000,removedCards:32000,manualSections:20000};
const safeId=(value:unknown):value is string=>typeof value==='string'&&value.length<=300&&!Array.from(value).some(character=>character.charCodeAt(0)<32);
export const emptyEditorValues=():EditorFormValues=>({fields:{},format:'term',ordered:false,additions:[],requiresAudio:false});
export function readGraphShapesDraft(raw:string):unknown[]|null{
 if(raw.length>2500000)return null;
 try{const parsed:unknown=JSON.parse(raw);return Array.isArray(parsed)&&parsed.length<=1000?parsed:null;}catch{return null;}
}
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
  if(!['new','rename','card','section','import','import-new','diagram','quizlet','quizlet-new','move-deck','manual','manual-new'].includes(String(e.kind))||!safeId(e.revision)||!e.revision||
   ['cardId','sectionId','parentId','beforeCardId'].some(key=>e[key]!==undefined&&!safeId(e[key]))||
   (e.manualMode!==undefined&&!(
    e.manualMode==='create'&&(e.kind==='manual'||e.kind==='manual-new')||e.manualMode==='edit'&&e.kind==='manual'
   ))||(isNewDeckEditor(e.kind as EditorIdentity['kind'])?v.deckId!=='':!v.deckId)||!isRecord(p.fields)||
   Object.entries(p.fields).some(([k,value])=>!Object.hasOwn(fields,k)||typeof value!=='string'||value.length>fields[k]!)||
   (p.fields.graphShapes!==undefined&&(typeof p.fields.graphShapes!=='string'||!readGraphShapesDraft(p.fields.graphShapes)))||
   ((e.kind==='manual'||e.kind==='manual-new')&&(
     typeof p.fields.manualRows==='string'&&!readManualRows(p.fields.manualRows)||
     typeof p.fields.manualSections==='string'&&!readManualSections(p.fields.manualSections)
   ))||
   (e.kind==='diagram'&&typeof p.fields.diagram==='string'&&!readDiagramDraft(p.fields.diagram))||
   ((e.kind==='quizlet'||e.kind==='quizlet-new')&&(typeof p.fields.quizletReview==='string'&&!readReviewedPairs(p.fields.quizletReview)||typeof p.fields.quizletOptions==='string'&&!readQuizletOptions(p.fields.quizletOptions)))||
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

// Read the earlier main-branch React form format only on explicit owner review.
// Its keys did not carry a site brand or a deck stamp; never silently migrate,
// delete, or adopt an unscoped record as the current form.
export type PriorEditorDraft={id:string;owner:string;deckId:string;editor:Omit<EditorIdentity,'kind'> & {kind:'new'|'rename'|'card'|'section'|'paste'};savedAt:number;fields:Record<string,string>;format:CardFormat;additions:unknown[];recordingPending:boolean};
const priorNames=new Set(['topic','subject','section','front','back','piece','composer','accepted','marking','start','end','ordered','name','paste']);
const priorPrefix=(owner:string)=>'studylc-react:card-draft:'+encodeURIComponent(owner)+':';
export function readPriorEditorDraft(raw:string,owner:string):PriorEditorDraft|null{
 if(raw.length>3000000)return null;
 try{
  const v:unknown=JSON.parse(raw);
  if(!isRecord(v)||v.owner!==owner||typeof v.id!=='string'||!(/^[a-zA-Z0-9-]{1,80}$/).test(v.id)||!safeId(v.deckId)||!isRecord(v.editor)||
   !['new','rename','card','section','paste'].includes(String(v.editor.kind))||!safeId(v.editor.revision)||!v.editor.revision||
   ['cardId','sectionId','parentId'].some(key=>isRecord(v.editor)&&v.editor[key]!==undefined&&!safeId(v.editor[key]))||
   typeof v.savedAt!=='number'||!Number.isFinite(v.savedAt)||!isRecord(v.fields)||Object.entries(v.fields).some(([k,s])=>!priorNames.has(k)||typeof s!=='string'||s.length>200000)||
   typeof v.format!=='string'||!Object.hasOwn(cardFormats,v.format)||!Array.isArray(v.additions)||v.additions.length>1000||!v.additions.every(isRecord)||typeof v.recordingPending!=='boolean')return null;
  return v as unknown as PriorEditorDraft;
 }catch{return null;}
}
export function listPriorEditorDrafts(storage:StoragePort,owner:string){
 const prefix=priorPrefix(owner),records:{draft:PriorEditorDraft;raw:string}[]=[];
 try{
  for(let i=0;i<storage.length;i++){
   const k=storage.key(i);if(!k?.startsWith(prefix))continue;
   const raw=storage.getItem(k);if(raw===null)continue;
   const draft=readPriorEditorDraft(raw,owner);
   if(draft&&k===prefix+draft.id)records.push({draft,raw});
  }
  return {available:true,records:records.sort((a,b)=>b.draft.savedAt-a.draft.savedAt)};
 }catch{return {available:false,records:[]};}
}
export function copyPriorEditorDraft(raw:string,owner:string,brand:'lc'|'jc',revision:string,deckStamp:number|null,newId:string,now=Date.now()):SavedEditorDraft|null{
 const old=readPriorEditorDraft(raw,owner);
 if(!old||old.editor.revision!==revision||!old.additions.every(isBoardAddition))return null;
 const {paste,ordered,...rest}=old.fields;
 const values:EditorFormValues={fields:{...rest,...(paste!==undefined?{pairs:paste}:{})},format:old.format,ordered:ordered!==undefined,additions:old.additions,requiresAudio:old.recordingPending};
 const editor:EditorIdentity={...old.editor,kind:old.editor.kind==='paste'?'import':old.editor.kind};
 const draft:SavedEditorDraft={version:1,id:newId,owner,brand,deckId:old.editor.kind==='new'?'':old.deckId,deckStamp:old.editor.kind==='new'?null:deckStamp,editor,values,savedAt:now};
 return readEditorDraft(JSON.stringify(draft),owner,brand);
}
