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


export type BoardRevision=
 |{kind:'move';id:string;dx:number;dy:number}
 |{kind:'text';id:string;text:string}
 |{kind:'layer';id:string;direction:'forward'|'backward'}
 |{kind:'remove';id:string};

export function editableNoteShape(raw:unknown):raw is Record<string,unknown>&{id:string;t:string}{
 return isRecord(raw)&&typeof raw.id==='string'&&raw.id.length>0&&raw.id.length<=120&&typeof raw.t==='string'&&!!readLegacyBoard({shapes:[raw]})?.shapes.length;
}

/** Preserve every untouched shape and every unknown property of changed shapes.
 * A whole-board precondition is enforced by the command, not the editor.
 */
export function reviseNoteDrawing(board:unknown,actions:unknown){
 if(!isRecord(board)||!Array.isArray(board.shapes)||!noteBoardSize(board)||board.shapes.length>1000||!Array.isArray(actions)||!actions.length||actions.length>100)return null;
 const shapes:unknown[]=board.shapes.slice();
 for(const action of actions as unknown[]){
  if(!isRecord(action)||typeof action.id!=='string')return null;
  const matches=shapes.flatMap((shape,i)=>isRecord(shape)&&shape.id===action.id?[i]:[]);
  if(matches.length!==1)return null;
  const index=matches[0]!,old=shapes[index];
  if(!editableNoteShape(old))return null;
  if(action.kind==='remove'){shapes.splice(index,1);continue;}
  if(action.kind==='layer'){
   const next=index+(action.direction==='forward'?1:action.direction==='backward'?-1:0);
   if(next===index||next<0||next>=shapes.length)return null;
   [shapes[index],shapes[next]]=[shapes[next],shapes[index]];continue;
  }
  if(action.kind==='text'){
   if(!['text','rect','oval','triangle','rhombus','blockarrow','image'].includes(old.t)||typeof action.text!=='string'||action.text.length>1000||Array.from(action.text).some(c=>{const n=c.charCodeAt(0);return n===127||n<32&&n!==9&&n!==10&&n!==13;}))return null;
   shapes[index]={...old,text:action.text};continue;
  }
  if(action.kind!=='move'||typeof action.dx!=='number'||typeof action.dy!=='number'||!Number.isFinite(action.dx)||!Number.isFinite(action.dy)||Math.abs(action.dx)>3000||Math.abs(action.dy)>3000)return null;
  const dx=action.dx,dy=action.dy,next={...old};
  const move=(value:unknown,delta:number)=>typeof value==='number'&&Number.isFinite(value)&&Math.abs(value+delta)<=100000?value+delta:null;
  if(old.t==='pen'){
   if(!Array.isArray(old.pts))return null;
   const points:unknown[]=[];
   for(const p of old.pts as unknown[]){
    if(!Array.isArray(p))return null;
    const x=move(p[0],dx),y=move(p[1],dy);if(x===null||y===null)return null;
    points.push([x,y,...p.slice(2)]);
   }
   next.pts=points;
  }else if(['line','elbow','curve'].includes(old.t)){
   for(const [key,delta] of [['x1',dx],['x2',dx],['y1',dy],['y2',dy]] as const){const v=move(old[key],delta);if(v===null)return null;next[key]=v;}
   for(const [key,delta] of [['cx',dx],['cy',dy]] as const){if(old[key]!==undefined){const v=move(old[key],delta);if(v===null)return null;next[key]=v;}}
  }else{
   const x=move(old.x,dx),y=move(old.y,dy);if(x===null||y===null)return null;
   next.x=x;next.y=y;
  }
  if(!editableNoteShape(next))return null;
  shapes[index]=next;
 }
 return {...board,shapes};
}
