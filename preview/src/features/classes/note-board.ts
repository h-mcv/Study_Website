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
export function appendNoteDrawing(board:unknown,additions:unknown,expectedCount:number){
 if(!isRecord(board)||!Array.isArray(board.shapes)||!noteBoardSize(board)||board.shapes.length!==expectedCount||
 !Array.isArray(additions)||!additions.length||board.shapes.length+additions.length>1000)return null;
 const ids=new Set(board.shapes.filter(isRecord).map(s=>s.id));
 let bytes=0;
 const clean:BoardAddition[]=[];
 for(const raw of additions as unknown[]){
  if(!isRecord(raw)||typeof raw.id!=='string'||!/^[A-Za-z0-9_-]{1,120}$/.test(raw.id)||ids.has(raw.id)||!['pen','line','text','image'].includes(String(raw.t)))return null;
  const shape=readLegacyBoard({shapes:[raw]})?.shapes[0];
  if(!shape)return null;
  if(raw.t!=='image'&&(typeof raw.color!=='string'||!/^#[0-9a-f]{6}$/i.test(raw.color)))return null;
  if((raw.t==='line'||raw.t==='pen')&&(typeof raw.sw!=='number'||!Number.isFinite(raw.sw)||raw.sw<1||raw.sw>32))return null;
  if(raw.t==='text'&&(typeof raw.fs!=='number'||!Number.isFinite(raw.fs)||raw.fs<1||raw.fs>96))return null;
  ids.add(raw.id);
  if(raw.t==='image'&&shape.kind==='image'){
   bytes+=shape.url.length;if(bytes>2_500_000)return null;
   clean.push({id:raw.id,t:'image',src:shape.url,x:shape.at[0],y:shape.at[1],w:shape.size[0],h:shape.size[1]});
  }else if(raw.t==='line'&&shape.kind==='stroke'){
   const [a,b]=shape.points;if(!a||!b)return null;
   clean.push({id:raw.id,t:'line',x1:a[0],y1:a[1],x2:b[0],y2:b[1],color:shape.color,sw:shape.width});
  }else if(raw.t==='text'&&shape.kind==='text'){
   if(typeof raw.text!=='string'||raw.text.length>1000)return null;
   clean.push({id:raw.id,t:'text',x:shape.at[0],y:shape.at[1],text:shape.text,color:shape.color,fs:shape.font});
  }else if(raw.t==='pen'&&shape.kind==='stroke'){
   if(shape.points.length>1000)return null;
   clean.push({id:raw.id,t:'pen',pts:shape.points,color:shape.color,sw:shape.width});
  }else return null;
 }
 return {...board,shapes:[...board.shapes,...clean]};
}
