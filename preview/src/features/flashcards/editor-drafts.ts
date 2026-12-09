import {isRecord} from '../../data/legacy-snapshot.ts';
import {cardFormats,type CardFormat} from './structured-card-editor.ts';
import {readLegacyBoard,type BoardAddition} from './legacy-board.ts';
export type DraftEditor={kind:'new'|'rename'|'card'|'section'|'paste';revision:string;cardId?:string;sectionId?:string;parentId?:string};
export type EditorDraft={id:string;owner:string;deckId:string;editor:DraftEditor;savedAt:number;fields:Record<string,string>;format:CardFormat;additions:BoardAddition[];recordingPending:boolean};
type Store=Pick<Storage,'length'|'key'|'getItem'|'setItem'|'removeItem'>;
const names=new Set(['topic','subject','section','front','back','piece','composer','accepted','marking','start','end','ordered','name','paste']);
const str=(v:unknown):v is string=>typeof v==='string';
const token=(v:unknown):v is string=>str(v)&&v.length>0&&v.length<=200;
const validId=(v:unknown):v is string=>str(v)&&/^[a-zA-Z0-9-]{1,80}$/.test(v);
function decode(raw:string|null,owner:string):EditorDraft|null{
 try{
  if(!raw||raw.length>3_000_000)return null;
  const v:unknown=JSON.parse(raw);
  if(!isRecord(v)||v.owner!==owner||!validId(v.id)||!str(v.deckId)||v.deckId.length>200||!isRecord(v.editor)||!['new','rename','card','section','paste'].includes(String(v.editor.kind))||!token(v.editor.revision)||!['cardId','sectionId','parentId'].every(k=>v.editor&&isRecord(v.editor)&&(v.editor[k]===undefined||token(v.editor[k])))||typeof v.savedAt!=='number'||!Number.isFinite(v.savedAt)||!isRecord(v.fields)||!Object.entries(v.fields).every(([k,s])=>names.has(k)&&str(s)&&s.length<=200000)||!str(v.format)||!Object.hasOwn(cardFormats,v.format)||!Array.isArray(v.additions)||v.additions.length>1000||!v.additions.every(s=>isRecord(s)&&token(s.id)&&['line','pen','text','image'].includes(String(s.t))&&readLegacyBoard({shapes:[s]})?.shapes.length===1)||typeof v.recordingPending!=='boolean')return null;
  return v as unknown as EditorDraft;
 }catch{return null;}
}
export function createEditorDraftStore(storage:Store,owner:string){
 const prefix='studylc-react:card-draft:'+encodeURIComponent(owner)+':';
 const key=(id:string)=>prefix+id;
 return {
  list(){
   const drafts:{draft:EditorDraft;raw:string}[]=[];
   try{
    for(let i=0;i<storage.length;i++){
     const k=storage.key(i);if(!k?.startsWith(prefix))continue;
     const raw=storage.getItem(k),draft=decode(raw,owner);
     if(raw&&draft&&k===key(draft.id))drafts.push({draft,raw});
    }
    return {status:'ready' as const,drafts:drafts.sort((a,b)=>b.draft.savedAt-a.draft.savedAt)};
   }catch{return {status:'unavailable' as const,drafts:[]};}
  },
  put(draft:EditorDraft,expected:string|null){
   try{
    if(!validId(draft.id)||draft.owner!==owner)return null;
    const raw=JSON.stringify(draft);
    if(!decode(raw,owner)||storage.getItem(key(draft.id))!==expected)return null;
    storage.setItem(key(draft.id),raw);
    return storage.getItem(key(draft.id))===raw?raw:null;
   }catch{return null;}
  },
  remove(id:string,expected:string){
   try{
    if(!validId(id)||!decode(expected,owner)||storage.getItem(key(id))!==expected)return false;
    storage.removeItem(key(id));return true;
   }catch{return false;}
  }
 };
}
