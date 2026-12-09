import { useState } from 'react';
import { Button,SelectField,TextInput } from '../../ui/controls';
import { isRecord } from '../../data/legacy-snapshot';
import { LegacyBoardPreview } from '../flashcards/LegacyBoardPreview';
import { editableNoteShape,reviseNoteDrawing,noteBoardSize,notebookShapeTypes,type NotebookShapeType,type BoardRevision } from './note-board';

export function NoteBoardRevision({board,grid,actions,change,disabled=false}:{board:unknown;grid:number;actions:BoardRevision[];change:(actions:BoardRevision[])=>void;disabled?:boolean}){
 const [selected,setSelected]=useState(''),[text,setText]=useState('');
 const [tool,setTool]=useState<NotebookShapeType>('rect'),[color,setColor]=useState('#2356a8'),[stroke,setStroke]=useState('4'),[dash,setDash]=useState<'solid'|'dashed'|'dotted'>('solid'),[width,setWidth]=useState('200'),[height,setHeight]=useState('120');
 const current=actions.length?reviseNoteDrawing(board,actions):board;
 const size=noteBoardSize(current);
 const rows=isRecord(current)&&Array.isArray(current.shapes)?current.shapes:[];
 const editable=rows.filter(editableNoteShape).filter(row=>rows.filter(other=>isRecord(other)&&other.id===row.id).length===1);
 const shape=editable.find(row=>row.id===selected),index=rows.indexOf(shape);
 function select(id:string){
  const next=editable.find(row=>row.id===id);setSelected(id);setText(typeof next?.text==='string'?next.text:'');if(next){setColor(typeof next.color==='string'&&/^#[0-9a-f]{6}$/i.test(next.color)?next.color:'#2356a8');setStroke(String(typeof next.sw==='number'?next.sw:4));setDash(next.dash==='dashed'||next.dash==='dotted'?next.dash:'solid');setWidth(String(typeof next.w==='number'?next.w:200));setHeight(String(typeof next.h==='number'?next.h:120));}
 }
 function stage(action:BoardRevision){
  const next=[...actions,action];
  if(!disabled&&reviseNoteDrawing(board,next))change(next);
 }
 const boundedSize=Number(width)>=10&&Number(height)>=10&&Number(width)<=3000&&Number(height)<=3000;
 const validStroke=Number(stroke)>=1&&Number(stroke)<=32;
 const moves=[['Left',-20,0],['Right',20,0],['Up',0,-20],['Down',0,20]] as const;
 return <div className="sl-stack">
  {size&&<LegacyBoardPreview board={current} size={size} grid={grid}/>}
  <div className="sl-card sl-stack"><h4>Add shape</h4><SelectField label="Shape tool" value={tool} options={notebookShapeTypes.map(id=>({id,label:({rect:'Rectangle',oval:'Oval',triangle:'Triangle',rhombus:'Diamond',blockarrow:'Block arrow',line:'Straight line',curve:'Curve',elbow:'Elbow connector'})[id]}))} onChange={v=>{if(notebookShapeTypes.includes(v as NotebookShapeType))setTool(v as NotebookShapeType);}} disabled={disabled}/><div className="sl-row"><TextInput label="Shape width" type="number" min={10} max={3000} value={width} onChange={e=>setWidth(e.target.value)} disabled={disabled}/><TextInput label="Shape height" type="number" min={10} max={3000} value={height} onChange={e=>setHeight(e.target.value)} disabled={disabled}/></div><div className="sl-row"><TextInput label="Drawing colour" type="color" value={color} onChange={e=>setColor(e.target.value)} disabled={disabled}/><TextInput label="Stroke width" type="number" min={1} max={32} value={stroke} onChange={e=>setStroke(e.target.value)} disabled={disabled}/></div><Button size="sm" disabled={disabled||!size||!boundedSize||!validStroke||Number(width)>size.width||Number(height)>size.height} onClick={()=>{if(!size)return;const id=crypto.randomUUID();stage({kind:'add-shape',id,shape:tool,x:Math.round((size.width-Number(width))/2),y:Math.round((size.height-Number(height))/2),width:Number(width),height:Number(height),color,stroke:Number(stroke),arrow:['line','curve','elbow'].includes(tool)});setSelected(id);}}>Add selected shape</Button></div>
  <SelectField label="Drawing element" value={selected} options={[{id:'',label:'Choose an element'},...editable.map(row=>({id:row.id,label:'Element '+(rows.indexOf(row)+1)+' · '+row.t+(typeof row.text==='string'&&row.text?' · '+row.text.slice(0,70):'')}))]} onChange={select} disabled={disabled}/>
  {shape&&<>
   <div className="sl-row" role="group" aria-label="Move selected drawing element">{moves.map(([label,dx,dy])=><Button key={label} size="sm" variant="outline" disabled={disabled} onClick={()=>stage({kind:'move',id:shape.id,dx,dy})}>{label} 20 px</Button>)}</div>
   {['text','rect','oval','triangle','rhombus','blockarrow','image'].includes(shape.t)&&<div className="sl-row"><TextInput label="Element text" value={text} maxLength={1000} disabled={disabled} onChange={e=>setText(e.target.value)}/><Button size="sm" variant="outline" disabled={disabled||text===(shape.text??'')} onClick={()=>stage({kind:'text',id:shape.id,text})}>Update element text</Button></div>}
   {['rect','oval','triangle','rhombus','blockarrow','image'].includes(shape.t)&&<Button size="sm" variant="outline" disabled={disabled||!boundedSize} onClick={()=>stage({kind:'resize',id:shape.id,width:Number(width),height:Number(height)})}>Resize to entered width and height</Button>}
   {shape.t!=='image'&&<div className="sl-row"><SelectField label="Stroke pattern" value={dash} options={['solid','dashed','dotted'].map(id=>({id,label:id}))} onChange={v=>{if(v==='solid'||v==='dashed'||v==='dotted')setDash(v);}} disabled={disabled}/><Button size="sm" variant="outline" disabled={disabled||!validStroke} onClick={()=>stage({kind:'style',id:shape.id,color,stroke:Number(stroke),dash})}>Apply colour and stroke</Button></div>}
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
