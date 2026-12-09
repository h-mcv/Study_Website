import { useState } from 'react';
import { Button,SelectField,TextInput } from '../../ui/controls';
import { isRecord } from '../../data/legacy-snapshot';
import { LegacyBoardPreview } from '../flashcards/LegacyBoardPreview';
import { editableNoteShape,reviseNoteDrawing,noteBoardSize,type BoardRevision } from './note-board';

export function NoteBoardRevision({board,grid,actions,change,disabled=false}:{board:unknown;grid:number;actions:BoardRevision[];change:(actions:BoardRevision[])=>void;disabled?:boolean}){
 const [selected,setSelected]=useState(''),[text,setText]=useState('');
 const current=actions.length?reviseNoteDrawing(board,actions):board;
 const size=noteBoardSize(current);
 const rows=isRecord(current)&&Array.isArray(current.shapes)?current.shapes:[];
 const editable=rows.filter(editableNoteShape).filter(row=>rows.filter(other=>isRecord(other)&&other.id===row.id).length===1);
 const shape=editable.find(row=>row.id===selected),index=rows.indexOf(shape);
 function select(id:string){
  const next=editable.find(row=>row.id===id);setSelected(id);setText(typeof next?.text==='string'?next.text:'');
 }
 function stage(action:BoardRevision){
  const next=[...actions,action];
  if(!disabled&&reviseNoteDrawing(board,next))change(next);
 }
 const moves=[['Left',-20,0],['Right',20,0],['Up',0,-20],['Down',0,20]] as const;
 return <div className="sl-stack">
  {size&&<LegacyBoardPreview board={current} size={size} grid={grid}/>}
  <SelectField label="Drawing element" value={selected} options={[{id:'',label:'Choose an element'},...editable.map(row=>({id:row.id,label:'Element '+(rows.indexOf(row)+1)+' · '+row.t+(typeof row.text==='string'&&row.text?' · '+row.text.slice(0,70):'')}))]} onChange={select} disabled={disabled}/>
  {shape&&<>
   <div className="sl-row" role="group" aria-label="Move selected drawing element">{moves.map(([label,dx,dy])=><Button key={label} size="sm" variant="outline" disabled={disabled} onClick={()=>stage({kind:'move',id:shape.id,dx,dy})}>{label} 20 px</Button>)}</div>
   {['text','rect','oval','triangle','rhombus','blockarrow','image'].includes(shape.t)&&<div className="sl-row"><TextInput label="Element text" value={text} maxLength={1000} disabled={disabled} onChange={e=>setText(e.target.value)}/><Button size="sm" variant="outline" disabled={disabled||text===(shape.text??'')} onClick={()=>stage({kind:'text',id:shape.id,text})}>Update element text</Button></div>}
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
