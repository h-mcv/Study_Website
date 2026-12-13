import {isRecord} from '../../data/legacy-snapshot.ts';
import {editableNoteHtml} from './rich-note.ts';
import {noteBoardSize} from './note-board.ts';
export type NotebookType='document'|'maths'|'whiteboard';
export const notebookTypes:readonly NotebookType[]=['document','whiteboard','maths'];
export function notebookType(value:unknown):value is NotebookType{return notebookTypes.includes(value as NotebookType);}
export function changeNotebookType(note:Readonly<Record<string,unknown>>,target:NotebookType,expectedType:NotebookType,expectedUpdatedAt:number,blockId:string){
 if(!notebookType(target)||!notebookType(expectedType)||target===expectedType||note.type!==expectedType||!Number.isSafeInteger(expectedUpdatedAt)||expectedUpdatedAt<0||note.updatedAt!==expectedUpdatedAt)return null;
 // Unknown board/ink/block records must not be dropped or replaced.
 if(note.board!==undefined&&!noteBoardSize(note.board)||note.blocks!==undefined&&!Array.isArray(note.blocks)||note.ink!==undefined&&!Array.isArray(note.ink))return null;
 const patch:Record<string,unknown>={type:target};
 if(target==='document'){
  // Keep the entire board, original blocks and ink. A document layer is
  // separate; switching back reveals the same original drawing again.
  if(note.html!==undefined&&!editableNoteHtml(note.html))return null;
  if(note.html===undefined)patch.html='';
  return patch;
 }
 if(note.board===undefined)patch.board={shapes:[],canvasWidth:2200,canvasHeight:target==='maths'?1600:1450};
 else if(expectedType==='document'&&isRecord(note.board)&&Array.isArray(note.board.shapes)&&!note.board.shapes.length&&note.board.canvasWidth===undefined&&note.board.canvasHeight===undefined){patch.board={...note.board,canvasWidth:2200,canvasHeight:target==='maths'?1600:1450};patch.canvasVersion=2;}
 if(expectedType==='document'){
  const html=note.html??'';
  if(!editableNoteHtml(html))return null;
  if(html.trim()){
   const blocks=Array.isArray(note.blocks)?note.blocks:[];
   if(blocks.length>=1000||blocks.length>0&&note.legacyBlocksImported===true||typeof blockId!=='string'||!/^[A-Za-z0-9_-]{1,120}$/.test(blockId)||blocks.some(item=>isRecord(item)&&item.id===blockId))return null;
   // Match the legacy document-to-canvas workflow, but keep the exact rich
   // HTML rather than automatically reducing it to a plain text shape.
   patch.blocks=[...blocks,{id:blockId,x:100,y:90,w:620,h:200,html}];
   patch.legacyBlocksImported=false;
   patch.html='';
  }
 }
 return patch;
}

export const noteTypes=[
 ['document','▤','Document','Untitled document'],
 ['whiteboard','▧','Whiteboard','Whiteboard notes'],
 ['maths','∑','Maths page','Maths notes'],
] as const;
export function noteTypeDetails(type:string){return noteTypes.find(row=>row[0]===type)??noteTypes[0];}
