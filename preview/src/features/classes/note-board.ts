import { readLegacyCanvasBlocks } from './notebook-blocks.ts';
import { readLegacyImageBlock } from './rich-note.ts';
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
/** Unimported rich blocks can remain a separate native layer on an already
 * compatible full-size board. Never permit edits on ambiguous geometry or
 * ink that still requires coordinate migration. */
export function canEditNotebookDrawing(note:Readonly<Record<string,unknown>>){
 if(note.type!=='maths'&&note.type!=='whiteboard')return false;
 const size=noteBoardSize(note.board);if(!size)return false;
 if(!legacyCanvasPending(note))return true;
 if(note.ink!==undefined&&(!Array.isArray(note.ink)||note.ink.length>0&&note.legacyInkImported!==true))return false;
 const review=readLegacyCanvasBlocks(note);
 if(!review||review.imported||review.unsupported||size.width!==2200||![1450,1600].includes(size.height))return false;
 return review.blocks.every(block=>block.editable&&block.x>=0&&block.y>=0&&block.x+block.width<=size.width&&block.y+block.height<=size.height)&&review.raw.every(item=>isRecord(item)&&[['x',0,2200],['y',0,1600],['w',140,2200],['h',85,1600]].every(([key,min,max])=>{const value=item[String(key)];return value===undefined||typeof value==='number'&&Number.isFinite(value)&&value>=Number(min)&&value<=Number(max);}));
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


export type NotebookShapeType='rect'|'oval'|'triangle'|'rhombus'|'blockarrow'|'line'|'curve'|'elbow';
export const notebookShapeTypes:readonly NotebookShapeType[]=['rect','oval','triangle','rhombus','blockarrow','line','curve','elbow'];
export type BoardRevision=
 |{kind:'add-shape';id:string;shape:NotebookShapeType;x:number;y:number;width:number;height:number;color:string;stroke:number;arrow:boolean}
 |{kind:'place';id:string;shape:CanvasShape}
 |{kind:'resize';id:string;width:number;height:number}
 |{kind:'font';id:string;size:number}
 |{kind:'bend';id:string}
 |{kind:'layer-edge';id:string;direction:'front'|'back'}
 |{kind:'style';id:string;color:string;stroke:number;dash:'solid'|'dashed'|'dotted'}
 |{kind:'fill';id:string;fill:0|1|2}
 |{kind:'arrows';id:string;start:boolean;end:boolean}
 |{kind:'move';id:string;dx:number;dy:number}
 |{kind:'text';id:string;text:string}
 |{kind:'layer';id:string;direction:'forward'|'backward'}
 |{kind:'remove';id:string};

type CanvasStyle={color:string;sw:number;dash:'solid'|'dashed'|'dotted'};
export type CanvasPoint=[number,number];
export type CanvasShape=CanvasStyle&(
 {t:'pen';pts:CanvasPoint[]}|
 {t:'line'|'curve'|'elbow';x1:number;y1:number;x2:number;y2:number;h1:boolean;h2:boolean;v?:boolean}|
 {t:'rect'|'oval'|'triangle'|'rhombus'|'blockarrow';x:number;y:number;w:number;h:number;fill:0|1|2;fs:number;text:string}|
 {t:'text';x:number;y:number;text:string;fs:number}
);

function placedShape(raw:unknown,id:string,size:typeof boardSize){
 if(!isRecord(raw)||!editableNoteShape({...raw,id})||typeof raw.color!=='string'||!/^#[0-9a-f]{6}$/i.test(raw.color)||typeof raw.sw!=='number'||!Number.isFinite(raw.sw)||raw.sw<1||raw.sw>32||!['solid','dashed','dotted'].includes(String(raw.dash)))return null;
 const {t,color,sw,dash}=raw,base={id,t,color,sw,dash};
 const number=(value:unknown,max:number):value is number=>typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=max;
 if(raw.t==='pen'){
  if(!Array.isArray(raw.pts)||raw.pts.length>1000||raw.pts.some(p=>!Array.isArray(p)||p.length!==2||!number(p[0],size.width)||!number(p[1],size.height)))return null;
  return {...base,pts:raw.pts};
 }
 if(raw.t==='line'||raw.t==='curve'||raw.t==='elbow'){
  const {x1,y1,x2,y2,h1,h2,v}=raw;
  if(!number(x1,size.width)||!number(y1,size.height)||!number(x2,size.width)||!number(y2,size.height)||typeof h1!=='boolean'||typeof h2!=='boolean'||v!==undefined&&typeof v!=='boolean')return null;
  return {...base,x1,y1,x2,y2,h1,h2,...(raw.t==='elbow'?{v:v===true}:{})};
 }
 const {x,y,text,fs}=raw;
 if(!number(x,size.width)||!number(y,size.height)||!number(fs,96)||fs<1||!validShapeText(text))return null;
 if(raw.t==='text')return {...base,x,y,text,fs};
 if(raw.t==='image')return null;
 const {w,h,fill}=raw;
 if(!number(w,size.width-x)||!number(h,size.height-y)||w<1||h<1||fill!==0&&fill!==1&&fill!==2)return null;
 return {...base,x,y,w,h,fill,text,fs};
}
function validShapeText(text:unknown):text is string{
 return typeof text==='string'&&text.length<=1000&&!Array.from(text).some(c=>{const code=c.charCodeAt(0);return code===127||code<32&&code!==9&&code!==10&&code!==13;});
}

const editableShapeFields=new Set(['id','t','color','sw','dash','x','y','w','h','x1','y1','x2','y2','cx','cy','fs','h1','h2','fill','v','src','text','pts']);
/** Canvas history restores one reviewed shape list against the exact saved
 * board. Unrecognised elements and fields cannot be added, altered or lost. */
export function restoreNoteShapes(board:unknown,target:unknown){
 if(!isRecord(board)||!Array.isArray(board.shapes)||!noteBoardSize(board)||!Array.isArray(target)||target.length>1000)return null;
 const old=board.shapes as unknown[];
 const next=target as unknown[];
 const unique=new Map<string,Record<string,unknown>>();
 const unchanged=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
 const extras=(shape:Record<string,unknown>)=>Object.entries(shape).filter(([key])=>!editableShapeFields.has(key));
 for(const row of old){
  if(!editableNoteShape(row))continue;
  if(unique.has(row.id))return null;
  unique.set(row.id,row);
 }
 if(!unchanged(old.filter(row=>!editableNoteShape(row)),next.filter(row=>!editableNoteShape(row))))return null;
 const ids=new Set<string>();
 for(const row of next){
  if(!editableNoteShape(row))continue;
  if(ids.has(row.id))return null;
  ids.add(row.id);
  const current=unique.get(row.id);
  if(unchanged(current,row))continue;
  if(!/^[A-Za-z0-9_-]{1,120}$/.test(row.id)||current&&current.t!==row.t||!unchanged(current?extras(current):[],extras(row)))return null;
  if(typeof row.color!=='string'||!/^#[0-9a-f]{6}$/i.test(row.color)||row.sw!==undefined&&(typeof row.sw!=='number'||!Number.isFinite(row.sw)||row.sw<1||row.sw>32)||row.dash!==undefined&&!['solid','dashed','dotted'].includes(String(row.dash))||row.text!==undefined&&!validShapeText(row.text)||row.fs!==undefined&&(typeof row.fs!=='number'||!Number.isFinite(row.fs)||row.fs<1||row.fs>96))return null;
  if(row.t!=='image'&&row.src!==undefined)return null;
  const geometry=['x','y','w','h','x1','y1','x2','y2','cx','cy'];
  if(geometry.some(key=>{const value=row[key];return value!==undefined&&(typeof value!=='number'||!Number.isFinite(value)||Math.abs(value)>100_000);}))return null;
  if(row.pts!==undefined&&(row.t!=='pen'||!Array.isArray(row.pts)||row.pts.some(point=>!Array.isArray(point)||point.length<2||point.length>3||point.some(value=>typeof value!=='number'||!Number.isFinite(value)||Math.abs(value)>100_000))))return null;
  if(row.fill!==undefined&&row.fill!==0&&row.fill!==1&&row.fill!==2||['v','h1','h2'].some(key=>row[key]!==undefined&&typeof row[key]!=='boolean'))return null;
 }
 if([...unique].some(([id,row])=>!ids.has(id)&&extras(row).length))return null;
 if(JSON.stringify(next).length>3_000_000)return null;
 return {...board,shapes:next};
}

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
  if(action.kind==='place'){
   const {id}=action;
   if(shapes.length>=1000||!/^[A-Za-z0-9_-]{1,120}$/.test(id)||shapes.some(row=>isRecord(row)&&row.id===id))return null;
   const shape=placedShape(action.shape,id,noteBoardSize(board)!);
   if(!shape)return null;
   shapes.push(shape);continue;
  }
  if(action.kind==='add-shape'){
   const {id,shape,x,y,width,height,color,stroke,arrow}=action;
   if(shapes.length>=1000||!/^[A-Za-z0-9_-]{1,120}$/.test(id)||shapes.some(row=>isRecord(row)&&row.id===id)||!notebookShapeTypes.includes(shape as NotebookShapeType)||
    typeof x!=='number'||typeof y!=='number'||typeof width!=='number'||typeof height!=='number'||![x,y,width,height].every(Number.isFinite)||x<0||y<0||width<10||height<10||width>3000||height>3000||
    typeof color!=='string'||!/^#[0-9a-f]{6}$/i.test(color)||typeof stroke!=='number'||!Number.isFinite(stroke)||stroke<1||stroke>32||typeof arrow!=='boolean')return null;
   const size=noteBoardSize(board)!;
   if(x+width>size.width||y+height>size.height)return null;
   const created=['line','curve','elbow'].includes(String(shape))?{id,t:shape,x1:x,y1:y,x2:x+width,y2:y+height,color,sw:stroke,h2:arrow,...(shape==='curve'?{cx:x+width*.5,cy:y}:{}),...(shape==='elbow'?{v:false}:{})}:{id,t:shape,x,y,w:width,h:height,color,sw:stroke,fill:0,text:'',fs:24};
   if(!editableNoteShape(created))return null;
   shapes.push(created);continue;
  }
  const matches=shapes.flatMap((shape,i)=>isRecord(shape)&&shape.id===action.id?[i]:[]);
  if(matches.length!==1)return null;
  const index=matches[0]!,old=shapes[index];
  if(!editableNoteShape(old))return null;
  if(action.kind==='remove'){shapes.splice(index,1);continue;}
  if(action.kind==='resize'){
   if(!['rect','oval','triangle','rhombus','blockarrow','image'].includes(old.t)||typeof action.width!=='number'||typeof action.height!=='number'||![action.width,action.height].every(Number.isFinite)||action.width<10||action.height<10||action.width>3000||action.height>3000)return null;
   const next={...old,w:action.width,h:action.height};if(!editableNoteShape(next))return null;shapes[index]=next;continue;
  }
  if(action.kind==='style'){
   if(old.t==='image'||typeof action.color!=='string'||!/^#[0-9a-f]{6}$/i.test(action.color)||typeof action.stroke!=='number'||!Number.isFinite(action.stroke)||action.stroke<1||action.stroke>32||!['solid','dashed','dotted'].includes(String(action.dash)))return null;
   shapes[index]={...old,color:action.color,sw:action.stroke,dash:action.dash};continue;
  }
  if(action.kind==='fill'){
   if(!['rect','oval','triangle','rhombus','blockarrow'].includes(old.t)||![0,1,2].includes(action.fill as number))return null;
   shapes[index]={...old,fill:action.fill};continue;
  }
  if(action.kind==='arrows'){
   if(!['line','curve','elbow'].includes(old.t)||typeof action.start!=='boolean'||typeof action.end!=='boolean')return null;
   shapes[index]={...old,h1:action.start,h2:action.end};continue;
  }
  if(action.kind==='font'){
   if(!['text','rect','oval','triangle','rhombus','blockarrow','image'].includes(old.t)||typeof action.size!=='number'||!Number.isInteger(action.size)||action.size<1||action.size>96)return null;
   shapes[index]={...old,fs:action.size};continue;
  }
  if(action.kind==='bend'){
   if(old.t!=='elbow')return null;
   shapes[index]={...old,v:old.v!==true};continue;
  }
  if(action.kind==='layer-edge'){
   if(action.direction!=='front'&&action.direction!=='back')return null;
   shapes.splice(index,1);
   if(action.direction==='front')shapes.push(old);else shapes.unshift(old);
   continue;
  }
  if(action.kind==='layer'){
   const next=index+(action.direction==='forward'?1:action.direction==='backward'?-1:0);
   if(next===index||next<0||next>=shapes.length)return null;
   [shapes[index],shapes[next]]=[shapes[next],shapes[index]];continue;
  }
  if(action.kind==='text'){
   if(!['text','rect','oval','triangle','rhombus','blockarrow','image'].includes(old.t)||!validShapeText(action.text))return null;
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

type BoardPoint=[number,number];
export type NoteBounds={x:number;y:number;width:number;height:number};
function shapePoints(shape:NonNullable<ReturnType<typeof readLegacyBoard>>['shapes'][number]):BoardPoint[]{
 if(shape.kind!=='stroke')return [];
 if(!shape.control)return shape.points;
 const start=shape.points[0],end=shape.points.at(-1),control=shape.control;
 if(!start||!end)return [];
 return Array.from({length:25},(_,i)=>{const t=i/24,s=1-t;return [s*s*start[0]+2*s*t*control[0]+t*t*end[0],s*s*start[1]+2*s*t*control[1]+t*t*end[1]];});
}
export function noteShapeBounds(raw:unknown):NoteBounds|null{
 if(!editableNoteShape(raw))return null;
 const shape=readLegacyBoard({shapes:[raw]})?.shapes[0];if(!shape)return null;
 if(shape.kind==='box'||shape.kind==='image')return {x:shape.at[0],y:shape.at[1],width:shape.size[0],height:shape.size[1]};
 if(shape.kind==='text'){const lines=shape.text.split('\n');return {x:shape.at[0],y:shape.at[1],width:Math.max(shape.font,Math.max(...lines.map(line=>line.length))*shape.font*.65+14),height:lines.length*shape.font*1.3+8};}
 const points=shapePoints(shape);if(!points.length)return null;
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),x=Math.min(...xs),y=Math.min(...ys);
 return {x,y,width:Math.max(...xs)-x,height:Math.max(...ys)-y};
}
function distanceToSegment(p:BoardPoint,a:BoardPoint,b:BoardPoint){
 const dx=b[0]-a[0],dy=b[1]-a[1],length=dx*dx+dy*dy;
 const t=length?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/length)):0;
 return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);
}
/** Select topmost known unique element only; use stroke distance instead of
 * the rectangular extent for ink/lines, including sampled quadratic curves. */
export function hitNoteShape(board:unknown,p:BoardPoint,tolerance=15):string|null{
 if(!noteBoardSize(board)||!isRecord(board)||!Array.isArray(board.shapes)||board.shapes.length>1000||!p.every(Number.isFinite)||!Number.isFinite(tolerance)||tolerance<0||tolerance>100)return null;
 const ids=new Map<string,number>();for(const row of board.shapes){if(isRecord(row)&&typeof row.id==='string')ids.set(row.id,(ids.get(row.id)??0)+1);}
 for(let i=board.shapes.length-1;i>=0;i--){
  const raw=board.shapes[i];if(!editableNoteShape(raw)||ids.get(raw.id)!==1)continue;
  const shape=readLegacyBoard({shapes:[raw]})?.shapes[0];if(!shape)continue;
  if(shape.kind==='stroke'){
   const points=shapePoints(shape),limit=tolerance+shape.width/2;
   if(points.some((point,j)=>distanceToSegment(p,point,points[j-1]??point)<=limit))return raw.id;
  }else{
   const bounds=noteShapeBounds(raw);if(bounds&&p[0]>=bounds.x-tolerance&&p[0]<=bounds.x+bounds.width+tolerance&&p[1]>=bounds.y-tolerance&&p[1]<=bounds.y+bounds.height+tolerance)return raw.id;
  }
 }
 return null;
}

/** Explicit, all-or-nothing recovery of old canvas ink and lossless plain
 * blocks. Original source arrays are never cleared. Rich or malformed blocks
 * and ambiguous geometry are refused rather than marked as imported. */
export function recoverNoteCanvas(note:Readonly<Record<string,unknown>>,readPlain:(html:unknown)=>string|null):Record<string,unknown>|null{
 if(!['maths','whiteboard'].includes(String(note.type))||!legacyCanvasPending(note))return null;
 const source=note.board===undefined?{shapes:[]}:note.board;
 const oldSize=noteBoardSize(source);
 if(!oldSize||!isRecord(source)||!Array.isArray(source.shapes)||source.shapes.length>1000)return null;
 const width=2200,height=note.type==='maths'?1600:1450,sx=width/oldSize.width,sy=height/oldSize.height;
 const shapes:unknown[]=source.shapes.slice();
 const ids=new Set<string>();
 for(const raw of shapes){
  if(!isRecord(raw)||typeof raw.id!=='string'||!raw.id||ids.has(raw.id))return null;
  ids.add(raw.id);
 }
 if(sx!==1||sy!==1){
  for(let i=0;i<shapes.length;i++){
   const raw=shapes[i];
   if(!editableNoteShape(raw))return null;
   const shapeRecord=raw,next={...raw};
   const scale=(value:unknown,factor:number)=>typeof value==='number'&&Number.isFinite(value)&&Math.abs(value*factor)<=100000?value*factor:null;
   function field(key:string,factor:number,required=false){
    if(shapeRecord[key]===undefined&&!required)return true;
    const value=scale(shapeRecord[key],factor);if(value===null)return false;next[key]=value;return true;
   }
   if(raw.t==='pen'){
    if(!Array.isArray(raw.pts))return null;
    const points:unknown[]=[];
    for(const point of raw.pts){
     if(!Array.isArray(point))return null;
     const x=scale(point[0],sx),y=scale(point[1],sy);
     if(x===null||y===null)return null;points.push([x,y,...point.slice(2)]);
    }
    next.pts=points;
   }else if(['line','elbow','curve'].includes(raw.t)){
    if(!field('x1',sx,true)||!field('x2',sx,true)||!field('y1',sy,true)||!field('y2',sy,true)||!field('cx',sx)||!field('cy',sy))return null;
   }else if(raw.t==='image'){
    // Legacy conversion left image coordinates unscaled; preserve that behaviour.
   }else if(!field('x',sx,true)||!field('y',sy,true)||!field('w',sx)||!field('h',sy)||!field('fs',sx))return null;
   if(!editableNoteShape(next))return null;shapes[i]=next;
  }
 }
 const patch:Record<string,unknown>={};
 function allocate(prefix:string,index:number){
  let id=prefix+'-'+index,suffix=1;
  while(ids.has(id))id=prefix+'-'+index+'-'+suffix++;
  ids.add(id);return id;
 }
 if(note.ink!==undefined&&!Array.isArray(note.ink))return null;
 if(Array.isArray(note.ink)&&note.ink.length&&note.legacyInkImported!==true){
  if(note.type!=='maths'||note.ink.length>1000)return null;
  for(const [index,stroke] of note.ink.entries()){
   if(!isRecord(stroke)||!Array.isArray(stroke.points)||!stroke.points.length||stroke.points.length>10000)return null;
   const points:unknown[]=[];
   for(const p of stroke.points){
    if(!Array.isArray(p)||typeof p[0]!=='number'||typeof p[1]!=='number'||!Number.isFinite(p[0])||!Number.isFinite(p[1])||Math.abs(p[0])>100000||Math.abs(p[1])>100000)return null;
    points.push([...p]);
   }
   const color=stroke.color??'#202235',sw=stroke.width??3;
   if(typeof color!=='string'||!/^#[0-9a-f]{6}$/i.test(color)||typeof sw!=='number'||!Number.isFinite(sw)||sw<=0||sw>32)return null;
   const shape={id:allocate('legacy-ink',index),t:'pen',pts:points,color,sw,dash:'solid'};
   if(!editableNoteShape(shape))return null;shapes.push(shape);
  }
  patch.legacyInkImported=true;
 }
 if(note.blocks!==undefined&&!Array.isArray(note.blocks))return null;
 if(Array.isArray(note.blocks)&&note.blocks.length&&note.legacyBlocksImported!==true){
  if(note.blocks.length>1000)return null;
  let imageBytes=0;
  for(const [index,block] of note.blocks.entries()){
   if(!isRecord(block))return null;
   const content=readPlain(block.html??'');
   const images=content===null?readLegacyImageBlock(block.html):null;
   if(content===null&&!images||content!==null&&content.length>1000)return null;
   if(content!==null&&!content.trim())continue;
   const x=block.x??100,y=block.y??100;
   if(typeof x!=='number'||typeof y!=='number'||!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x)>100000||Math.abs(y)>100000)return null;
   if(images){for(const [i,image] of images.entries()){
    imageBytes+=image.src.length;if(imageBytes>2500000)return null;
    const shape={id:allocate('legacy-block-image-'+index,i),t:'image',src:image.src,x:Math.max(20,x),y:Math.max(30,y)+i*24,w:image.width,h:image.height,color:'#ffffff',fill:0};
    if(!editableNoteShape(shape))return null;shapes.push(shape);
   }}else{const shape={id:allocate('legacy-block',index),t:'text',x:Math.max(20,x),y:Math.max(30,y),text:content,color:'#202235',fs:26};
   if(!editableNoteShape(shape))return null;shapes.push(shape);}
  }
  patch.legacyBlocksImported=true;
 }
 if(!Object.keys(patch).length||shapes.length>1000)return null;
 return {...patch,board:{...source,shapes,canvasWidth:width,canvasHeight:height},canvasVersion:2};
}
