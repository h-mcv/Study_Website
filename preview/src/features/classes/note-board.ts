import { isRecord } from '../../data/legacy-snapshot.ts';
import { boardSize, readLegacyBoard, type BoardAddition } from '../flashcards/legacy-board.ts';

export function noteBoardSize(board:unknown):typeof boardSize|null{
 if(!isRecord(board)||!Array.isArray(board.shapes))return null;
 if(board.canvasWidth===undefined&&board.canvasHeight===undefined)return boardSize;
 const width=board.canvasWidth,height=board.canvasHeight;
 if(typeof width!=='number'||typeof height!=='number'||!Number.isInteger(width)||!Number.isInteger(height)||width<200||height<200||width>3000||height>3000)return null;
 return {width,height};
}
export function legacyCanvasPending(note:Readonly<Record<string,unknown>>){
 return (note.blocks!==undefined&&(!Array.isArray(note.blocks)||(note.blocks.length>0&&note.legacyBlocksImported!==true)))||
  (note.ink!==undefined&&(!Array.isArray(note.ink)||(note.ink.length>0&&note.legacyInkImported!==true)));
}
export function appendNoteDrawing(board:unknown,additions:readonly BoardAddition[],expectedCount:number){
 if(!isRecord(board)||!Array.isArray(board.shapes)||!noteBoardSize(board)||board.shapes.length!==expectedCount||
 !Array.isArray(additions)||!additions.length||board.shapes.length+additions.length>1000)return null;
 const ids=new Set(board.shapes.filter(isRecord).map(s=>s.id));
 let bytes=0;
 const clean:BoardAddition[]=[];
 for(const raw of additions){
  if(!isRecord(raw)||typeof raw.id!=='string'||!/^[A-Za-z0-9_-]{1,120}$/.test(raw.id)||ids.has(raw.id)||!['pen','line','text','image'].includes(String(raw.t))||readLegacyBoard({shapes:[raw]})?.shapes.length!==1)return null;
  if(raw.t!=='image'&&(typeof raw.color!=='string'||!/^#[0-9a-f]{6}$/i.test(raw.color)))return null;
  if((raw.t==='line'||raw.t==='pen')&&(!Number.isFinite(raw.sw)||raw.sw<1||raw.sw>32))return null;
  if(raw.t==='text'&&(!Number.isFinite(raw.fs)||raw.fs<1||raw.fs>96))return null;
  ids.add(raw.id);
  if(raw.t==='image'){
   if(typeof raw.src!=='string')return null;
   bytes+=raw.src.length;if(bytes>2_500_000)return null;
   clean.push({id:raw.id,t:'image',src:raw.src,x:raw.x,y:raw.y,w:raw.w,h:raw.h});
  }else if(raw.t==='line')clean.push({id:raw.id,t:'line',x1:raw.x1,y1:raw.y1,x2:raw.x2,y2:raw.y2,color:raw.color,sw:raw.sw});
  else if(raw.t==='text'){
   if(typeof raw.text!=='string'||raw.text.length>1000)return null;
   clean.push({id:raw.id,t:'text',x:raw.x,y:raw.y,text:raw.text,color:raw.color,fs:raw.fs});
  }else if(raw.t==='pen'){
   if(!Array.isArray(raw.pts)||raw.pts.length>1000)return null;
   clean.push({id:raw.id,t:'pen',pts:raw.pts.map(p=>[p[0],p[1]]),color:raw.color,sw:raw.sw});
  }
 }
 return {...board,shapes:[...board.shapes,...clean]};
}
