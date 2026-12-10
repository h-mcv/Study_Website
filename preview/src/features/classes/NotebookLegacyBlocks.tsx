import {useEffect,useState} from 'react';
import {Button,Checkbox,SelectField,TextInput} from '../../ui/controls';
import {RichNoteEditor,RichNoteView} from './RichNoteEditor';
import {applyLegacyBlockChange,type LegacyBlockReview,type LegacyBlockChange} from './notebook-blocks';
import {type NoteCommand} from './note-commands';

type Save=(command:NoteCommand)=>Promise<boolean>;
type Draft={kind:'add';id:string;html:string;x:string;y:string;width:string;height:string}|{kind:'edit';id:string;html:string;initial:string}|{kind:'geometry';id:string;x:string;y:string;width:string;height:string}|{kind:'remove';id:string;confirmed:boolean};
export function NotebookLegacyBlocks({review,subjectId,noteId,noteType,board,allowAdd,save,onPendingChange}:{review:LegacyBlockReview;subjectId:string;noteId:string;noteType:string;board:unknown;allowAdd:boolean;save?:Save|undefined;onPendingChange?:((pending:boolean)=>void)|undefined}){
 const [selected,setSelected]=useState(''),[draft,setDraft]=useState<Draft|null>(null),[busy,setBusy]=useState(false),[uncertain,setUncertain]=useState(false),[message,setMessage]=useState('');
 const [baseline,setBaseline]=useState<unknown[]|null>(null);
 const pending=!!draft||busy;
 useEffect(()=>{onPendingChange?.(pending);return()=>onPendingChange?.(false);},[pending,onPendingChange]);
 const block=review.blocks.find(item=>item.id===selected),editable=!!save&&!review.imported&&!review.unsupported;
 const canAdd=allowAdd&&editable&&review.raw.length<1000&&review.blocks.every(item=>item.editable);
 function start(next:Draft){setBaseline(review.raw);setDraft(next);setMessage('');setUncertain(false);}
 const change:LegacyBlockChange|null=!draft?null:draft.kind==='add'?[draft.x,draft.y,draft.width,draft.height].every(value=>value.trim()&&Number.isFinite(Number(value)))?{kind:'add',id:draft.id,html:draft.html,x:Number(draft.x),y:Number(draft.y),width:Number(draft.width),height:Number(draft.height)}:null:draft.kind==='edit'?{kind:'edit',id:draft.id,html:draft.html}:draft.kind==='geometry'?[draft.x,draft.y,draft.width,draft.height].every(value=>value.trim()&&Number.isFinite(Number(value)))?{kind:'geometry',id:draft.id,x:Number(draft.x),y:Number(draft.y),width:Number(draft.width),height:Number(draft.height)}:null:draft.confirmed?{kind:'remove',id:draft.id,confirmed:true}:null;
 const valid=!!change&&!!baseline&&!!applyLegacyBlockChange({type:noteType,board,blocks:review.raw,legacyBlocksImported:review.imported},baseline,change);
 async function commit(){
  if(!draft||!save||busy||uncertain||!baseline||!editable||!change||!valid)return;
  setBusy(true);setMessage('');
  try{
   if(await save({kind:'edit-legacy-block',subjectId,id:noteId,expectedBlocks:baseline,change})){
    if(change.kind==='remove')setSelected('');else if(change.kind==='add')setSelected(change.id);
    setDraft(null);setBaseline(null);setMessage('Legacy block saved.');
   }else{setUncertain(true);setMessage('Save not confirmed. Review the current notebook before retrying.');}
  }catch{setUncertain(true);setMessage('Save not confirmed. Review the current notebook before retrying.');}
  finally{setBusy(false);}
 }
 if(!review.raw.length&&!canAdd)return null;
 return <section className="sl-card sl-stack" aria-label="Original canvas text and media">
  <h4>Canvas rich text and media</h4>
  <p className="sl-help">{review.imported?'These original blocks have already been imported into the drawing. They remain available for reference and are not edited separately.':'Review and edit compatible original rich blocks in place, without flattening equations, tables, formatting or images. Blocks remain in the original saved array.'}</p>
  {!!review.unsupported&&<p role="status">{review.unsupported} ambiguous or unsupported block records are preserved but cannot be edited.</p>}
  {canAdd&&!draft&&<Button size="sm" variant="outline" onClick={()=>start({kind:'add',id:crypto.randomUUID(),html:'',x:'100',y:'90',width:'620',height:'200'})}>Add rich canvas block</Button>}
  <SelectField label="Original canvas block" value={selected} options={[{id:'',label:'Choose a block'},...review.blocks.map((item,index)=>({id:item.id,label:'Block '+(index+1)+' · ('+Math.round(item.x)+', '+Math.round(item.y)+')'}))]} disabled={pending} onChange={value=>{setSelected(value);setMessage('');}}/>
  {block&&<><p>{Math.round(block.width)} × {Math.round(block.height)} · x {Math.round(block.x)}, y {Math.round(block.y)}</p>{block.editable?<RichNoteView html={block.html}/>:<details><summary>View preserved source (unsupported formatting)</summary><pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{block.html}</pre></details>}
   {editable&&block.editable&&!draft&&<div className="sl-row"><Button size="sm" onClick={()=>start({kind:'edit',id:block.id,html:block.html,initial:block.html})}>Edit rich block</Button><Button size="sm" variant="outline" onClick={()=>start({kind:'geometry',id:block.id,x:String(block.x),y:String(block.y),width:String(block.width),height:String(block.height)})}>Move or resize block</Button><Button size="sm" variant="danger" onClick={()=>start({kind:'remove',id:block.id,confirmed:false})}>Delete block</Button></div>}
  </>}
  {draft&&<div className="sl-stack">
   {draft.kind==='add'?<><div className="sl-row">{(['x','y','width','height'] as const).map(field=><TextInput key={field} label={'Block '+field} type="number" min={0} max={2200} value={draft[field]} onChange={event=>setDraft({...draft,[field]:event.target.value})} disabled={busy||uncertain}/>)}</div><RichNoteEditor key={draft.id} label="New rich canvas block" initial="" change={html=>setDraft({...draft,html})} disabled={busy||uncertain}/></>:draft.kind==='edit'?<RichNoteEditor key={draft.id} label="Rich canvas block" initial={draft.initial} change={html=>setDraft({...draft,html})} disabled={busy||uncertain}/>:draft.kind==='geometry'?<div className="sl-row">{(['x','y','width','height'] as const).map(field=><TextInput key={field} label={'Block '+field} type="number" min={0} max={2200} value={draft[field]} onChange={event=>setDraft({...draft,[field]:event.target.value})} disabled={busy||uncertain}/>)}</div>:<Checkbox label="I confirm permanent deletion of this original block" checked={draft.confirmed} onChange={confirmed=>setDraft({...draft,confirmed})} disabled={busy||uncertain}/>}
   {baseline&&JSON.stringify(baseline)!==JSON.stringify(review.raw)&&<p role="alert">The original blocks changed. Cancel and review them before editing again.</p>}
   <div className="sl-row"><Button disabled={busy||uncertain||!editable||!valid} onClick={()=>void commit()}>{busy?'Saving…':'Save block'}</Button><Button variant="ghost" disabled={busy} onClick={()=>{setDraft(null);setBaseline(null);setMessage('');}}>Cancel block edit</Button></div>
  </div>}
  {message&&<p role="status">{message}</p>}
 </section>;
}
