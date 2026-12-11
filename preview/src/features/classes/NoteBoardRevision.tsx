import { useState,useRef,type PointerEvent } from 'react';
import { Button,SelectField,TextInput,Checkbox,Segmented } from '../../ui/controls';
import { isRecord } from '../../data/legacy-snapshot';
import { NotebookCanvasLayers } from './NotebookCanvasLayers';
import type {LegacyBlockReview} from './notebook-blocks';
import { editableNoteShape,reviseNoteDrawing,noteBoardSize,hitNoteShape,noteShapeBounds,notebookShapeTypes,type NotebookShapeType,type BoardRevision } from './note-board';

export function NoteBoardRevision({board,grid,actions,change,disabled=false,blocks}:{board:unknown;grid:number;actions:BoardRevision[];change:(actions:BoardRevision[])=>void;disabled?:boolean;blocks?:LegacyBlockReview|null|undefined}){
 const [selected,setSelected]=useState(''),[text,setText]=useState('');
 const [tool,setTool]=useState<NotebookShapeType>('rect'),[color,setColor]=useState('#2356a8'),[stroke,setStroke]=useState('4'),[dash,setDash]=useState<'solid'|'dashed'|'dotted'>('solid'),[width,setWidth]=useState('200'),[height,setHeight]=useState('120');
 const [zoom,setZoom]=useState('100'),[mode,setMode]=useState('move'),[preview,setPreview]=useState<BoardRevision|null>(null);
 const drag=useRef<{pointer:number;id:string;x:number;y:number;width:number;height:number;mode:'move'|'resize'}|null>(null);
 const current=actions.length?reviseNoteDrawing(board,actions):board;
 const displayed=preview?reviseNoteDrawing(board,[...actions,preview])??current:current;
 const size=noteBoardSize(current);
 const rows=isRecord(current)&&Array.isArray(current.shapes)?current.shapes:[];
 const editable=rows.filter(editableNoteShape).filter(row=>rows.filter(other=>isRecord(other)&&other.id===row.id).length===1);
 const shape=editable.find(row=>row.id===selected),index=rows.indexOf(shape);
 const selectedBounds=noteShapeBounds(isRecord(displayed)&&Array.isArray(displayed.shapes)?displayed.shapes.find(row=>isRecord(row)&&row.id===selected):null);
 function select(id:string){
  const next=editable.find(row=>row.id===id);setSelected(id);setText(typeof next?.text==='string'?next.text:'');if(next){setColor(typeof next.color==='string'&&/^#[0-9a-f]{6}$/i.test(next.color)?next.color:'#2356a8');setStroke(String(typeof next.sw==='number'?next.sw:4));setDash(next.dash==='dashed'||next.dash==='dotted'?next.dash:'solid');setWidth(String(typeof next.w==='number'?next.w:200));setHeight(String(typeof next.h==='number'?next.h:120));}
 }
 function stage(action:BoardRevision){
  const next=[...actions,action];
  if(!disabled&&reviseNoteDrawing(board,next)){change(next);return true;}return false;
 }
 function coordinate(event:PointerEvent<HTMLDivElement>){
  const canvas=event.currentTarget.querySelector('canvas'),rect=canvas?.getBoundingClientRect();
  if(!rect||!size||rect.width<=0||rect.height<=0)return null;
  return {x:Math.round((event.clientX-rect.left)*size.width/rect.width),y:Math.round((event.clientY-rect.top)*size.height/rect.height),tolerance:Math.min(100,Math.max(8,12*size.width/rect.width))};
 }
 function pointerStart(event:PointerEvent<HTMLDivElement>){
  if(disabled||event.button!==0||!event.isPrimary||!(event.target instanceof HTMLCanvasElement))return;
  const point=coordinate(event);if(!point)return;
  const resize=mode==='resize'&&shape&&selectedBounds&&['rect','oval','triangle','rhombus','blockarrow','image'].includes(shape.t)&&Math.hypot(point.x-selectedBounds.x-selectedBounds.width,point.y-selectedBounds.y-selectedBounds.height)<=point.tolerance*2;
  const id=resize?shape.id:hitNoteShape(current,[point.x,point.y],point.tolerance);
  if(!id){select('');return;}select(id);
  if(mode==='erase'){stage({kind:'remove',id});setSelected('');return;}
  if(mode==='resize'&&!resize)return;
  event.preventDefault();event.currentTarget.setPointerCapture(event.pointerId);
  drag.current={pointer:event.pointerId,id,x:point.x,y:point.y,width:selectedBounds?.width??0,height:selectedBounds?.height??0,mode:resize?'resize':'move'};
 }
 function dragAction(event:PointerEvent<HTMLDivElement>):BoardRevision|null{
  const active=drag.current,p=coordinate(event);if(!active||active.pointer!==event.pointerId||!p)return null;
  const dx=p.x-active.x,dy=p.y-active.y;if(Math.abs(dx)+Math.abs(dy)<2)return null;
  return active.mode==='resize'?{kind:'resize',id:active.id,width:Math.max(10,Math.min(3000,active.width+dx)),height:Math.max(10,Math.min(3000,active.height+dy))}:{kind:'move',id:active.id,dx,dy};
 }
 const boundedSize=Number(width)>=10&&Number(height)>=10&&Number(width)<=3000&&Number(height)<=3000;
 const validStroke=Number(stroke)>=1&&Number(stroke)<=32;
 const moves=[['Left',-20,0],['Right',20,0],['Up',0,-20],['Down',0,20]] as const;
 return <div className="sl-stack">
  <Segmented label="Drawing interaction" value={mode} options={[{id:'move',label:'Select / move'},{id:'resize',label:'Resize'},{id:'erase',label:'Erase element'}]} onChange={v=>{drag.current=null;setPreview(null);setMode(v);}}/>
  <Segmented label="Drawing zoom" value={zoom} options={[{id:'100',label:'Fit'},{id:'150',label:'150%'},{id:'200',label:'200%'}]} onChange={setZoom}/>
  {size&&<div style={{overflow:'auto',maxWidth:'100%'}}><div style={{width:zoom+'%',touchAction:zoom==='100'?'none':'pan-x pan-y',position:'relative'}} onPointerDown={pointerStart} onPointerMove={event=>{const action=dragAction(event);if(action)setPreview(action);}} onPointerUp={event=>{const action=dragAction(event);if(action)stage(action);drag.current=null;setPreview(null);}} onPointerCancel={()=>{drag.current=null;setPreview(null);}}><NotebookCanvasLayers board={displayed} size={size} grid={grid} blocks={blocks}/></div></div>}
  {selectedBounds&&<p className="sl-help">Selected element at ({Math.round(selectedBounds.x)}, {Math.round(selectedBounds.y)}) · {Math.round(selectedBounds.width)} × {Math.round(selectedBounds.height)}. In resize mode, drag near its bottom-right corner.</p>}
  <div className="sl-card sl-stack"><h4>Add shape</h4><SelectField label="Shape tool" value={tool} options={notebookShapeTypes.map(id=>({id,label:({rect:'Rectangle',oval:'Oval',triangle:'Triangle',rhombus:'Diamond',blockarrow:'Block arrow',line:'Straight line',curve:'Curve',elbow:'Elbow connector'})[id]}))} onChange={v=>{if(notebookShapeTypes.includes(v as NotebookShapeType))setTool(v as NotebookShapeType);}} disabled={disabled}/><div className="sl-row"><TextInput label="Shape width" type="number" min={10} max={3000} value={width} onChange={e=>setWidth(e.target.value)} disabled={disabled}/><TextInput label="Shape height" type="number" min={10} max={3000} value={height} onChange={e=>setHeight(e.target.value)} disabled={disabled}/></div><div className="sl-row"><TextInput label="Drawing colour" type="color" value={color} onChange={e=>setColor(e.target.value)} disabled={disabled}/><TextInput label="Stroke width" type="number" min={1} max={32} value={stroke} onChange={e=>setStroke(e.target.value)} disabled={disabled}/></div><Button size="sm" disabled={disabled||!size||!boundedSize||!validStroke||Number(width)>size.width||Number(height)>size.height} onClick={()=>{if(!size)return;const id=crypto.randomUUID();stage({kind:'add-shape',id,shape:tool,x:Math.round((size.width-Number(width))/2),y:Math.round((size.height-Number(height))/2),width:Number(width),height:Number(height),color,stroke:Number(stroke),arrow:['line','curve','elbow'].includes(tool)});setSelected(id);}}>Add selected shape</Button></div>
  <SelectField label="Drawing element" value={selected} options={[{id:'',label:'Choose an element'},...editable.map(row=>({id:row.id,label:'Element '+(rows.indexOf(row)+1)+' · '+row.t+(typeof row.text==='string'&&row.text?' · '+row.text.slice(0,70):'')}))]} onChange={select} disabled={disabled}/>
  {shape&&<>
   <div className="sl-row" role="group" aria-label="Move selected drawing element">{moves.map(([label,dx,dy])=><Button key={label} size="sm" variant="outline" disabled={disabled} onClick={()=>stage({kind:'move',id:shape.id,dx,dy})}>{label} 20 px</Button>)}</div>
   {['text','rect','oval','triangle','rhombus','blockarrow','image'].includes(shape.t)&&<div className="sl-row"><TextInput label="Element text" value={text} maxLength={1000} disabled={disabled} onChange={e=>setText(e.target.value)}/><Button size="sm" variant="outline" disabled={disabled||text===(shape.text??'')} onClick={()=>stage({kind:'text',id:shape.id,text})}>Update element text</Button></div>}
   {['rect','oval','triangle','rhombus','blockarrow','image'].includes(shape.t)&&<Button size="sm" variant="outline" disabled={disabled||!boundedSize} onClick={()=>stage({kind:'resize',id:shape.id,width:Number(width),height:Number(height)})}>Resize to entered width and height</Button>}
   {shape.t!=='image'&&<div className="sl-row"><SelectField label="Stroke pattern" value={dash} options={['solid','dashed','dotted'].map(id=>({id,label:id}))} onChange={v=>{if(v==='solid'||v==='dashed'||v==='dotted')setDash(v);}} disabled={disabled}/><Button size="sm" variant="outline" disabled={disabled||!validStroke} onClick={()=>stage({kind:'style',id:shape.id,color,stroke:Number(stroke),dash})}>Apply colour and stroke</Button></div>}
   {['rect','oval','triangle','rhombus','blockarrow'].includes(shape.t)&&<SelectField label="Shape fill" value={String(shape.fill===1||shape.fill===2?shape.fill:0)} options={[{id:'0',label:'Outline'},{id:'1',label:'Translucent'},{id:'2',label:'Solid'}]} disabled={disabled} onChange={v=>{const fill=Number(v);if(fill===0||fill===1||fill===2)stage({kind:'fill',id:shape.id,fill});}}/>}
   {['line','curve','elbow'].includes(shape.t)&&<div className="sl-row"><Checkbox label="Start arrow" checked={shape.h1===true} disabled={disabled} onChange={start=>stage({kind:'arrows',id:shape.id,start,end:shape.h2===true})}/><Checkbox label="End arrow" checked={shape.h2===true} disabled={disabled} onChange={end=>stage({kind:'arrows',id:shape.id,start:shape.h1===true,end})}/></div>}
   <div className="sl-row">
    <Button size="sm" variant="outline" disabled={disabled||index===0} onClick={()=>stage({kind:'layer',id:shape.id,direction:'backward'})}>Send backward</Button>
    <Button size="sm" variant="outline" disabled={disabled||index===rows.length-1} onClick={()=>stage({kind:'layer',id:shape.id,direction:'forward'})}>Bring forward</Button>
    <Button size="sm" variant="danger" disabled={disabled} onClick={()=>{stage({kind:'remove',id:shape.id});setSelected('');}}>Remove selected element</Button>
   </div>
  </>}
  <div className="sl-row"><Button size="sm" variant="outline" disabled={disabled||!actions.length} onClick={()=>{change(actions.slice(0,-1));setSelected('');}}>Undo drawing edit</Button><span role="status">{actions.length} unsaved {actions.length===1?'edit':'edits'}</span></div>
  <p className="sl-help">Changes only affect the preview until Save is pressed. Cancel preserves the original drawing. Unrecognised legacy elements cannot be selected or modified.</p>
 </div>;
}
