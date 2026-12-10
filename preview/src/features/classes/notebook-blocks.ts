import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {editableNoteHtml} from './rich-note.ts';

export type LegacyCanvasBlock={id:string;html:string;x:number;y:number;width:number;height:number;editable:boolean};
export type LegacyBlockReview={raw:unknown[];blocks:LegacyCanvasBlock[];unsupported:number;imported:boolean};
export type LegacyBlockChange=
 |{kind:'add';id:string;html:string;x:number;y:number;width:number;height:number}
 |{kind:'edit';id:string;html:string}
 |{kind:'geometry';id:string;x:number;y:number;width:number;height:number}
 |{kind:'remove';id:string;confirmed:true};
const coordinate=(value:unknown):value is number=>typeof value==='number'&&Number.isFinite(value)&&Math.abs(value)<=100000;
const bounded=(value:unknown,fallback:number,min:number,max:number)=>coordinate(value)?Math.max(min,Math.min(max,value)):fallback;
const validId=(id:unknown):id is string=>typeof id==='string'&&id.length>0&&id.length<=120&&!Array.from(id).some(c=>c.charCodeAt(0)<32||c.charCodeAt(0)===127);
export function readLegacyCanvasBlocks(note:Readonly<Record<string,unknown>>):LegacyBlockReview|null{
 if(note.type!=='maths'&&note.type!=='whiteboard'||note.blocks!==undefined&&(!Array.isArray(note.blocks)||note.blocks.length>1000))return null;
 const raw=Array.isArray(note.blocks)?note.blocks as unknown[]:[],ids=new Map<string,number>(),blocks:LegacyCanvasBlock[]=[];
 for(const entry of raw)if(isRecord(entry)&&validId(entry.id))ids.set(entry.id,(ids.get(entry.id)??0)+1);
 for(const entry of raw){
  if(!isRecord(entry)||!validId(entry.id)||ids.get(entry.id)!==1||typeof entry.html!=='string')continue;
  const html=entry.html;
  blocks.push({id:entry.id,html,x:bounded(entry.x,100,0,100000),y:bounded(entry.y,100,0,100000),width:bounded(entry.w,440,140,3000),height:bounded(entry.h,170,85,3000),editable:editableNoteHtml(html)});
 }
 return {raw,blocks,unsupported:raw.length-blocks.length,imported:note.legacyBlocksImported===true};
}
export function lookupNotebookNote(snapshot:LegacyStudySnapshot|undefined,subjectId:string,noteId:string){
 if(!snapshot||!Array.isArray(snapshot.subjectNotes)||!Array.isArray(snapshot.subjects))return null;
 const subjects=snapshot.subjects.filter(s=>isRecord(s)&&s.id===subjectId);
 if(subjects.length!==1||subjects[0]?.active===false)return null;
 const notes=snapshot.subjectNotes.filter(n=>isRecord(n)&&n.id===noteId);
 if(notes.length!==1||!isRecord(notes[0])||notes[0].subjectId!==subjectId)return null;
 return notes[0];
}
export function lookupNotebookBlocks(snapshot:LegacyStudySnapshot|undefined,subjectId:string,noteId:string){
 const note=lookupNotebookNote(snapshot,subjectId,noteId);return note?readLegacyCanvasBlocks(note):null;
}
/** Edit the original, not-yet-imported block array without flattening rich
 * content. Imported blocks are retained as historical originals, not duplicated
 * or edited independently of the already-migrated board. */
export function applyLegacyBlockChange(note:Readonly<Record<string,unknown>>,expected:unknown,change:LegacyBlockChange){
 const review=readLegacyCanvasBlocks(note);
 if(!review||review.imported||JSON.stringify(review.raw)!==JSON.stringify(expected)||!isRecord(change)||!validId(change.id))return null;
 const geometry=(x:unknown,y:unknown,width:unknown,height:unknown)=>{
  const rawBoard=isRecord(note.board)?note.board:null;
  const maxWidth=typeof rawBoard?.canvasWidth==='number'&&Number.isFinite(rawBoard.canvasWidth)?Math.min(2200,rawBoard.canvasWidth):2200;
  const maxHeight=typeof rawBoard?.canvasHeight==='number'&&Number.isFinite(rawBoard.canvasHeight)?Math.min(1600,rawBoard.canvasHeight):note.type==='maths'?1600:1450;
  return coordinate(x)&&coordinate(y)&&coordinate(width)&&coordinate(height)&&x>=0&&y>=0&&width>=140&&height>=85&&x+width<=maxWidth&&y+height<=maxHeight;
 };
 if(change.kind==='add'){
  if(!isRecord(note.board)||note.board.canvasWidth!==2200||![1450,1600].includes(Number(note.board.canvasHeight))||review.raw.length>=1000||review.unsupported||review.blocks.some(block=>!block.editable)||review.raw.some(entry=>isRecord(entry)&&entry.id===change.id)||!/^[A-Za-z0-9_-]{1,120}$/.test(change.id)||!editableNoteHtml(change.html)||!geometry(change.x,change.y,change.width,change.height))return null;
  return [...review.raw,{id:change.id,html:change.html,x:change.x,y:change.y,w:change.width,h:change.height}];
 }
 const matches=review.raw.flatMap((entry,index)=>isRecord(entry)&&entry.id===change.id?[index]:[]);
 if(matches.length!==1)return null;
 const index=matches[0]!,old=review.raw[index];
 if(!isRecord(old)||typeof old.html!=='string'||!editableNoteHtml(old.html))return null;
 const next=review.raw.slice();
 if(change.kind==='edit'){
  if(!editableNoteHtml(change.html))return null;
  next[index]={...old,html:change.html};
 }else if(change.kind==='geometry'){
  const {x,y,width,height}=change;
  if(!geometry(x,y,width,height))return null;
  next[index]={...old,x,y,w:width,h:height};
 }else if(change.kind==='remove'&&change.confirmed===true)next.splice(index,1);
 else return null;
 return next;
}
