import {NativeButton,NativeInput,NativeTextArea} from '../../ui/native-controls';
import {useEffect,useRef,useState,type PointerEvent,type RefObject,type CSSProperties} from 'react';
import {downloadStudyBackup} from '../account/download-study-backup';
import {isRecord} from '../../data/legacy-snapshot';
import {NotebookCanvasLayers} from './NotebookCanvasLayers';
import type {LegacyBlockReview} from './notebook-blocks';
import {editableNoteShape,hitNoteShape,noteShapeBounds,reviseNoteDrawing,restoreNoteShapes,type BoardRevision,type CanvasPoint,type CanvasShape} from './note-board';

const tools=[
 ['select','↖','Select / move (V)','v'],['rect','▭','Rectangle (R)','r'],['oval','◯','Oval (O)','o'],['rhombus','◇','Rhombus (D)','d'],
 ['triangle','△','Triangle (G)','g'],['blockarrow','⇨','Block arrow (B)','b'],['line','╱','Line (L)','l'],['arrow','↗','Arrow (A)','a'],
 ['elbow','↱','Elbow arrow (E)','e'],['curve','⌒','Curved line (C)','c'],['pen','✎','Freehand (P)','p'],['text','T','Text box (T)','t'],['erase','⌫','Erase a shape (X)','x']
] as const;
type Tool=typeof tools[number][0];
const colours=['#1f2937','#2563eb','#dc2626','#16a34a','#d97706','#7c3aed','#0891b2','#6b7280'];
const dashes=['solid','dashed','dotted'] as const;
const box=['rect','oval','rhombus','triangle','blockarrow'];
const line=['line','curve','elbow'];
type Style={color:string;sw:number;dash:typeof dashes[number];fill:0|1|2;fs:number};
type Drag={pointer:number;type:'pan'|'move'|'resize'|'create';start:CanvasPoint;last:CanvasPoint;client:CanvasPoint;points:CanvasPoint[];id:string;tool:Tool};
type TextEdit={id:string;origin:CanvasPoint;label:string;existing:boolean};

const getShapes=(board:unknown):unknown[]=>isRecord(board)&&Array.isArray(board.shapes)?board.shapes:[];
const clamp=(value:number,min:number,max:number)=>Math.max(min,Math.min(max,value));

export function NotebookDrawingSurface({board,size,grid,blocks,source,editable,busy,revise,restore,onTextPending,ask,status,blocked}:{
 board:unknown;size:{width:number;height:number};grid:number;blocks:LegacyBlockReview|null;source:RefObject<HTMLDivElement|null>;
 editable:boolean;busy:boolean;revise:(actions:BoardRevision[])=>Promise<boolean>;restore:(shapes:unknown[])=>Promise<boolean>;
 onTextPending:(pending:boolean)=>void;ask:(()=>void)|undefined;status:(message:string)=>void;blocked:boolean;
}){
 const stage=useRef<HTMLDivElement>(null),drag=useRef<Drag|null>(null),history=useRef<{undo:unknown[][];redo:unknown[][]}>({undo:[],redo:[]});
 const [tool,setTool]=useState<Tool>('select'),[selected,setSelected]=useState(''),[zoom,setZoom]=useState(1),[pan,setPan]=useState(false),[offset,setOffset]=useState<CanvasPoint>([0,0]),[snap,setSnap]=useState(true);
 const [style,setStyle]=useState<Style>({color:colours[0]!,sw:3,dash:'solid',fill:0,fs:20});
 const [preview,setPreview]=useState<BoardRevision|null>(null),[text,setText]=useState<TextEdit|null>(null),[optimistic,setOptimistic]=useState<{base:unknown;board:unknown}|null>(null);
 const [historySize,setHistorySize]=useState({undo:0,redo:0}),[saving,setSaving]=useState(false),[unconfirmed,setUnconfirmed]=useState<unknown>(null);
 const blockedEdit=!editable||busy||saving||blocked||Boolean(unconfirmed);
 const activeBoard=optimistic&&optimistic.base===board?optimistic.board:board;
 const shapes=getShapes(activeBoard),shape=shapes.find(row=>editableNoteShape(row)&&row.id===selected);
 const selectedShape=editableNoteShape(shape)?shape:null;
 const bounds=noteShapeBounds(selectedShape);
 const display=unconfirmed??(preview?reviseNoteDrawing(activeBoard,[preview])??activeBoard:activeBoard);
 useEffect(()=>{onTextPending(Boolean(text)||saving||Boolean(unconfirmed));return ()=>onTextPending(false);},[onTextPending,text,saving,unconfirmed]);
 useEffect(()=>{
  if(!stage.current)return;
  const node=stage.current;
  function wheel(event:WheelEvent){
   if(event.shiftKey)return;
   event.preventDefault();
   const rect=node.getBoundingClientRect(),anchor:[number,number]=[event.clientX-(rect.left+rect.width/2),event.clientY-(rect.top+rect.height/2)];
   setZoom(value=>{
    const next=clamp(value*(event.deltaY<0?1.12:1/1.12),.5,4);
    setOffset(([x,y])=>[anchor[0]-(anchor[0]-x)*next/value,anchor[1]-(anchor[1]-y)*next/value]);
    return next;
   });
  }
  node.addEventListener('wheel',wheel,{passive:false});
  return ()=>node.removeEventListener('wheel',wheel);
 },[]);
 function syncHistory(){setHistorySize({undo:history.current.undo.length,redo:history.current.redo.length});}
 async function apply(actions:BoardRevision[]){
  if(blockedEdit)return false;
  const next=reviseNoteDrawing(activeBoard,actions);
  if(!next){status('This drawing change could not be applied safely.');return false;}
  const before=shapes;
  setOptimistic({base:board,board:next});setSaving(true);
  try{
   if(!await revise(actions)){setUnconfirmed(next);return false;}
   history.current.undo=[...history.current.undo.slice(-59),before];history.current.redo=[];
   syncHistory();return true;
  }finally{setSaving(false);}
 }
 async function replay(direction:'undo'|'redo'){
  const source=history.current[direction],target=source.at(-1),other=direction==='undo'?'redo':'undo';
  if(!target||blockedEdit)return;
  const next=restoreNoteShapes(activeBoard,target);
  if(!next){status('This drawing history contains content that cannot be changed safely.');return;}
  setOptimistic({base:board,board:next});setSaving(true);
  try{
   if(!await restore(target)){setUnconfirmed(next);return;}
   history.current[direction]=source.slice(0,-1);
   history.current[other]=[...history.current[other].slice(-59),shapes];
   setSelected('');syncHistory();
  }finally{setSaving(false);}
 }
 function coordinate(event:Pick<PointerEvent,'clientX'|'clientY'>):CanvasPoint|null{
  const canvas=source.current?.querySelector('canvas'),rect=canvas?.getBoundingClientRect();
  if(!rect||rect.width<=0||rect.height<=0)return null;
  return [clamp(Math.round((event.clientX-rect.left)*size.width/rect.width),0,size.width),clamp(Math.round((event.clientY-rect.top)*size.height/rect.height),0,size.height)];
 }
 function snapped([x,y]:CanvasPoint):CanvasPoint{
  return snap?[clamp(Math.round(x/10)*10,0,size.width),clamp(Math.round(y/10)*10,0,size.height)]:[x,y];
 }
 function draftAction(state:Drag):BoardRevision|null{
  const {type,id,start,last,points,tool:active}=state;
  if(type==='pan')return null;
  if(type==='move'){
   const [ax,ay]=snapped(start),[bx,by]=snapped(last);
   return ax===bx&&ay===by?null:{kind:'move',id,dx:bx-ax,dy:by-ay};
  }
  if(type==='resize'&&bounds){
   const [ax,ay]=snapped(start),[bx,by]=snapped(last);
   return ax===bx&&ay===by?null:{kind:'resize',id,width:clamp(bounds.width+bx-ax,10,3000),height:clamp(bounds.height+by-ay,10,3000)};
  }
  if(active==='pen')return {kind:'place',id,shape:{...style,t:'pen',pts:points}};
  const [x1,y1]=snapped(start),[x2,y2]=snapped(last);
  if(x1===x2&&y1===y2)return null;
  let next:CanvasShape;
  if(active==='line'||active==='arrow'||active==='curve'||active==='elbow')next={...style,t:active==='arrow'?'line':active,x1,y1,x2,y2,h1:false,h2:active==='arrow'||active==='elbow'};
  else if(active==='rect'||active==='oval'||active==='rhombus'||active==='triangle'||active==='blockarrow'){
   if(x1===x2||y1===y2)return null;
   next={...style,t:active,x:Math.min(x1,x2),y:Math.min(y1,y2),w:Math.abs(x1-x2),h:Math.abs(y1-y2),text:''};
  }else return null;
  return {kind:'place',id,shape:next};
 }
 function start(event:PointerEvent<HTMLDivElement>){
  if(!event.isPrimary||event.button!==0&&event.button!==1||text)return;
  if(event.button===0&&!pan&&!(event.target instanceof HTMLCanvasElement)&&!(event.target instanceof HTMLSpanElement&&event.target.dataset.noteHandle))return;
  const point=coordinate(event);if(!point)return;
  const type=pan||event.button===1?'pan':tool==='select'?'move':'create';
  if(type!=='pan'&&blockedEdit)return;
  const depth=source.current?.querySelector('canvas')?.getBoundingClientRect().width??size.width;
  const hit=hitNoteShape(activeBoard,point,clamp(7*size.width/depth,4,50));
  if(event.target instanceof HTMLSpanElement&&event.target.dataset.noteHandle&&bounds&&selected){
   drag.current={pointer:event.pointerId,type:'resize',start:point,last:point,client:[event.clientX,event.clientY],points:[],id:selected,tool};
  }else if(type!=='pan'&&tool==='erase'){
   if(hit){void apply([{kind:'remove',id:hit}]);setSelected('');}
   return;
  }else if(type!=='pan'&&tool==='text'){
   event.preventDefault();
   setText({id:crypto.randomUUID(),origin:snapped(point),label:'',existing:false});setTool('select');
   return;
  }else{
   if(type==='move'){setSelected(hit??'');if(!hit)return;}
   const id=type==='move'?hit!:crypto.randomUUID();
   drag.current={pointer:event.pointerId,type,start:point,last:point,client:[event.clientX,event.clientY],points:[point],id,tool};
  }
  event.preventDefault();event.currentTarget.setPointerCapture(event.pointerId);
 }
 function move(event:PointerEvent<HTMLDivElement>){
  const current=drag.current;
  if(!current||current.pointer!==event.pointerId)return;
  if(current.type==='pan'){
   const [x,y]=current.client;
   setOffset(([dx,dy])=>[dx+event.clientX-x,dy+event.clientY-y]);current.client=[event.clientX,event.clientY];
  }else{
   const point=coordinate(event);if(!point)return;
   current.last=point;if(current.tool==='pen'&&current.points.length<1000)current.points.push(point);
   setPreview(draftAction(current));
  }
 }
 function finish(event:PointerEvent<HTMLDivElement>){
  const current=drag.current;
  if(!current||current.pointer!==event.pointerId)return;
  const point=coordinate(event);if(point)current.last=point;
  const action=draftAction(current);
  drag.current=null;setPreview(null);
  if(action){
   if(action.kind==='place')setSelected(action.id);
   void apply([action]);
  }
 }
 function textEdit(point:CanvasPoint){
  const id=hitNoteShape(activeBoard,point),target=shapes.find(row=>editableNoteShape(row)&&row.id===id);
  if(blockedEdit||!editableNoteShape(target)||!['text','image',...box].includes(target.t))return;
  const area=noteShapeBounds(target);if(!area)return;
  setText({id:target.id,origin:[area.x,area.y],label:typeof target.text==='string'?target.text:'',existing:true});
 }
 function saveText(cancel=false){
  if(!text)return;
  setText(null);
  if(cancel)return;
  const {id,origin,label,existing}=text;
  if(existing)void apply([{kind:'text',id,text:label}]);
  else if(label.trim()){
   setSelected(id);void apply([{kind:'place',id,shape:{...style,t:'text',x:origin[0],y:origin[1],text:label}}]);
  }
 }
 function setFormatting(next:Partial<Style>){
  let updated={...style,...next};
  if(selectedShape){
   const {id,t,color,sw,dash,fs,fill}=selectedShape;
   updated={color:typeof color==='string'&&/^#[a-f0-9]{6}$/i.test(color)?color:updated.color,sw:typeof sw==='number'?sw:updated.sw,dash:dash==='dashed'||dash==='dotted'?dash:'solid',fs:typeof fs==='number'?fs:updated.fs,fill:fill===1||fill===2?fill:0,...next};
   const changes:BoardRevision[]=[];
   if('fill' in next&&box.includes(t))changes.push({kind:'fill',id,fill:updated.fill});
   if('fs' in next&&['image','text',...box].includes(t))changes.push({kind:'font',id,size:updated.fs});
   if(('sw' in next||'dash' in next||'color' in next)&&t!=='image')changes.push({kind:'style',id,color:updated.color,stroke:updated.sw,dash:updated.dash});
   if(changes.length)void apply(changes);
  }
  setStyle(updated);
 }
 function axes(){
  const {width:w,height:h}=size,now=style;
  void apply([
   {kind:'place',id:crypto.randomUUID(),shape:{...now,t:'line',x1:w*.11,y1:h*.8,x2:w*.92,y2:h*.8,h1:false,h2:true}},
   {kind:'place',id:crypto.randomUUID(),shape:{...now,t:'line',x1:w*.11,y1:h*.8,x2:w*.11,y2:h*.1,h1:false,h2:true}}
  ]);
 }
 function fit(){
  const all=shapes.map(noteShapeBounds).filter(row=>row!==null);
  if(!all.length){setZoom(1);setOffset([0,0]);return;}
  const left=Math.min(...all.map(row=>row.x)),right=Math.max(...all.map(row=>row.x+row.width)),top=Math.min(...all.map(row=>row.y)),bottom=Math.max(...all.map(row=>row.y+row.height));
  const next=clamp(Math.min(size.width/(right-left+100),size.height/(bottom-top+100)),.5,4),rect=source.current?.getBoundingClientRect();
  setZoom(next);
  setOffset(rect?[(size.width/2-(right+left)/2)*rect.width/size.width*next/zoom,(size.height/2-(top+bottom)/2)*rect.height/size.height*next/zoom]:[0,0]);
 }
 function duplicate(){
  if(!selectedShape)return;
  const {t}=selectedShape,id=crypto.randomUUID();
  const next:Record<string,unknown>={...selectedShape,...style};
  if(typeof next.x==='number')next.x=Math.min(size.width,next.x+18);
  if(typeof next.y==='number')next.y=Math.min(size.height,next.y+18);
  if(t==='line'||t==='elbow'||t==='curve')for(const [key,max] of [['x1',size.width],['y1',size.height],['x2',size.width],['y2',size.height]] as const)if(typeof next[key]==='number')next[key]=Math.min(max,next[key]+18);
  if(t==='pen'&&Array.isArray(next.pts))next.pts=(next.pts as CanvasPoint[]).map(([x,y])=>[Math.min(size.width,x+18),Math.min(size.height,y+18)]);
  if(next.h1!==true)next.h1=false;if(next.h2!==true)next.h2=false;
  void apply([{kind:'place',id,shape:next as CanvasShape}]).then(ok=>{if(ok)setSelected(id);});
 }
 const remove=()=>{if(selectedShape)void apply([{kind:'remove',id:selectedShape.id}]).then(ok=>{if(ok)setSelected('');});};
 const mini=(label:string,action:()=>void,disabled=false,title?:string,active=false)=><NativeButton unstyled type="button" className={'wb-mini'+(active?' active':'')} aria-disabled={disabled||undefined} title={title} onClick={()=>{if(!disabled)action();}}>{label}</NativeButton>;
 const fill=selectedShape&&box.includes(selectedShape.t)?selectedShape.fill===1||selectedShape.fill===2?selectedShape.fill:0:style.fill;
 const selectedStyle={color:selectedShape?.color??style.color,stroke:Number(selectedShape?.sw)||style.sw,dash:selectedShape?.dash??style.dash,font:selectedShape?.fs??style.fs};
 return <div className="wb-overlay wb-notes-embedded" onKeyDown={event=>{
  if(event.target instanceof HTMLInputElement||event.target instanceof HTMLTextAreaElement||event.target instanceof HTMLSelectElement)return;
  const key=event.key.toLowerCase(),shortcut=tools.find(row=>row[3]===key);
  if(blockedEdit)return;
  if((event.ctrlKey||event.metaKey)&&key==='z'){event.preventDefault();void replay(event.shiftKey?'redo':'undo');}
  else if(!event.ctrlKey&&!event.metaKey&&shortcut){event.preventDefault();setTool(shortcut[0]);setPan(false);}
  else if(key==='delete'||key==='backspace'){event.preventDefault();remove();}
 }}>
  <div className="wb-top">
   <span className="wb-spacer"/>
   {mini('↶ Undo',()=>void replay('undo'),blockedEdit||!historySize.undo,'Undo (Ctrl+Z)')}
   {mini('↷ Redo',()=>void replay('redo'),blockedEdit||!historySize.redo,'Redo')}
   {mini('Clear',()=>{
    const actions=shapes.filter(editableNoteShape).map(row=>({kind:'remove' as const,id:row.id}));
    if(actions.length>100){status('Delete selected elements in smaller groups to preserve undo history.');return;}
    if(actions.length&&window.confirm('Clear the drawing layer?'))void apply(actions).then(ok=>{if(ok)setSelected('');});
   },blockedEdit)}
   <span className="wb-zoom-group">
    {mini('−',()=>setZoom(value=>Math.max(.5,value/1.25)),false,'Zoom out')}
    <span className="wb-zoom-label">{Math.round(zoom*100)}%</span>
    {mini('＋',()=>setZoom(value=>Math.min(4,value*1.25)),false,'Zoom in')}
    {mini('Fit',fit,false,'Fit drawing to screen')}
    {mini('Reset',()=>{setZoom(1);setOffset([0,0]);},false,'Reset zoom')}
    {mini('Pan',()=>setPan(value=>!value),false,'Toggle pan mode',pan)}
   </span>
   {ask&&mini('▣ Ask AI about area',ask,blocked||busy||saving||Boolean(text)||Boolean(unconfirmed)||Boolean(preview),'Select part of the screen and ask the Maths Helper')}
  </div>
  {Boolean(unconfirmed)&&<div className="notes-workspace-status" role="alert">
   <NativeButton unstyled type="button" className="notes-workspace-close" onClick={()=>downloadStudyBackup(JSON.stringify(unconfirmed,null,2),'study-drawing-unsaved.json')}>Download unsaved drawing</NativeButton>
   <NativeButton unstyled type="button" className="notes-workspace-close" onClick={()=>{setUnconfirmed(null);setOptimistic(null);}}>Discard preview</NativeButton>
  </div>}
  <div className="wb-main">
   <div className="wb-tools" role="toolbar" aria-label="Drawing tools">
    {tools.map(([id,icon,label])=><NativeButton unstyled type="button" key={id} className={'wb-tool'+(tool===id?' active':'')} disabled={blockedEdit} title={label} aria-label={label} aria-pressed={tool===id} onClick={()=>{setTool(id);setPan(false);stage.current?.focus();}}>{icon}</NativeButton>)}
   </div>
   <div className={'wb-stage'+(pan?' pan-mode':'')} ref={stage} tabIndex={0} aria-label="Drawing canvas" onPointerDown={start} onPointerMove={move} onPointerUp={finish} onPointerCancel={()=>{drag.current=null;setPreview(null);}} onDoubleClick={event=>{if(event.target instanceof HTMLCanvasElement){const point=coordinate(event);if(point)textEdit(point);}}}>
    <div className="notebook-board-frame" style={{'--board-ratio':size.width/size.height,aspectRatio:size.width+'/'+size.height,transform:'translate('+offset[0]+'px, '+offset[1]+'px) scale('+zoom+')'} as CSSProperties} ref={source}>
     <NotebookCanvasLayers board={display} size={size} blocks={blocks} grid={grid|| (snap?-20:0)}/>
     {bounds&&<div className="notebook-board-selection" style={{left:bounds.x/size.width*100+'%',top:bounds.y/size.height*100+'%',width:bounds.width/size.width*100+'%',height:bounds.height/size.height*100+'%'}}>{selectedShape&&['image',...box].includes(selectedShape.t)&&<span data-note-handle="resize"/>}</div>}
     {text&&<NativeTextArea unstyled className="wb-text" style={{left:Math.min(74,text.origin[0]/size.width*100)+'%',top:Math.min(90,text.origin[1]/size.height*100)+'%'}} aria-label="Shape text" placeholder="Type here…" rows={1} maxLength={1000} value={text.label}
      ref={element=>{if(element&&element!==document.activeElement)element.focus();}}
      onChange={event=>setText({...text,label:event.currentTarget.value})} onBlur={()=>saveText()}
      onKeyDown={event=>{event.stopPropagation();if(event.key==='Escape'||event.key==='Enter'&&!event.shiftKey){event.preventDefault();saveText(event.key==='Escape');}}}/>}
    </div>
   </div>
  </div>
  <div className="wb-style" role="toolbar" aria-label="Drawing styles">
   <div className="group" title="Colour">{colours.map(color=><NativeButton unstyled key={color} type="button" className={'wb-swatch'+(selectedStyle.color===color?' active':'')} style={{background:color}} aria-label={'Colour '+color} disabled={blockedEdit} onClick={()=>setFormatting({color})}/>)}</div>
   <div className="group">{mini('Fill: '+['none','tint','solid'][fill],()=>setFormatting({fill:fill===2?0:fill===1?2:1}),blockedEdit,'Cycle outline / tint / solid')}</div>
   <div className="group"><label className="small" htmlFor="notebook-stroke-width">Width</label><NativeInput unstyled id="notebook-stroke-width" type="range" min="1" max="10" value={selectedStyle.stroke} disabled={blockedEdit} onChange={event=>setFormatting({sw:Number(event.currentTarget.value)})}/></div>
   <div className="group">{dashes.map(dash=><NativeButton unstyled className={'wb-mini'+(selectedStyle.dash===dash?' active':'')} key={dash} type="button" disabled={blockedEdit} onClick={()=>setFormatting({dash})}>{dash[0]?.toUpperCase()+dash.slice(1)}</NativeButton>)}</div>
   <div className="group">
    {mini('◀ start',()=>{if(selectedShape)void apply([{kind:'arrows',id:selectedShape.id,start:selectedShape.h1!==true,end:selectedShape.h2===true}]);},blockedEdit||!selectedShape||!line.includes(selectedShape.t),'Arrowhead at the start',selectedShape?.h1===true)}
    {mini('end ▶',()=>{if(selectedShape)void apply([{kind:'arrows',id:selectedShape.id,start:selectedShape.h1===true,end:selectedShape.h2!==true}]);},blockedEdit||!selectedShape||!line.includes(selectedShape.t),'Arrowhead at the end',selectedShape?.h2===true)}
    {mini('⤾ bend',()=>{if(selectedShape)void apply([{kind:'bend',id:selectedShape.id}]);},blockedEdit||selectedShape?.t!=='elbow','Flip which way the elbow bends')}
   </div>
   <div className="group"><span className="small">Text</span>{([['S',14],['M',20],['L',30],['XL',44]] as const).map(([label,fs])=><NativeButton unstyled type="button" className={'wb-mini'+(selectedStyle.font===fs?' active':'')} key={label} disabled={blockedEdit} onClick={()=>setFormatting({fs})}>{label}</NativeButton>)}</div>
   <div className="group">{mini('＋ Axes',axes,blockedEdit,'Add x and y axes')}{mini(snap?'Snap: on':'Snap: off',()=>setSnap(value=>!value),false,'Snap to grid')}</div>
   <div className="group">
    {mini('Duplicate',duplicate,blockedEdit||!selectedShape||selectedShape.t==='image')}
    {mini('To front',()=>{if(selectedShape)void apply([{kind:'layer-edge',id:selectedShape.id,direction:'front'}]);},blockedEdit||!selectedShape)}
    {mini('To back',()=>{if(selectedShape)void apply([{kind:'layer-edge',id:selectedShape.id,direction:'back'}]);},blockedEdit||!selectedShape)}
    {mini('🗑 Delete',remove,blockedEdit||!selectedShape)}
   </div>
  </div>
 </div>;
}
