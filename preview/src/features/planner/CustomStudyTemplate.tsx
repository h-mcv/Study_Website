import {useState} from 'react';
import {Button,SelectField,TextInput} from '../../ui/controls';
import {timeLabel,weekdays,type PlannerData} from './planner-model';
import {type TemplateEntry,type TemplateSlot} from './custom-study-template';
import {type SavePlanner} from './PlannerWorkspace';

function Editor({slot,data,save,close}:{slot:TemplateSlot;data:PlannerData;save:SavePlanner;close:()=>void}){
 const [rows,setRows]=useState<TemplateEntry[]>(()=>slot.entries?.map(r=>({...r}))??[]);
 const [busy,setBusy]=useState(false);
 const used=rows.reduce((n,r)=>n+r.minutes,0),limit=slot.end-slot.start;
 const valid=rows.every(r=>data.subjects.some(s=>s.id===r.subjectId)&&Number.isInteger(r.minutes)&&r.minutes>=5)&&new Set(rows.map(r=>r.subjectId)).size===rows.length&&used<=limit;
 function patch(i:number,change:Partial<TemplateEntry>){setRows(old=>old.map((row,index)=>index===i?{...row,...change}:row));}
 async function commit(){if(busy||!valid)return;setBusy(true);try{if(await save({kind:'save-custom-template',key:slot.key,entries:rows}))close();}finally{setBusy(false);}}
 return <div className="sl-stack"><p>{used} / {limit} minutes allocated</p>
 {rows.map((row,i)=><div className="sl-card sl-stack" key={i}><SelectField label={'Subject '+(i+1)} options={[{id:'',label:'Choose subject'},...data.subjects.map(s=>({id:s.id,label:s.name}))]} value={row.subjectId} onChange={subjectId=>patch(i,{subjectId})}/><TextInput label={'Minutes '+(i+1)} type="number" min={5} max={limit} value={row.minutes} onChange={event=>patch(i,{minutes:Number(event.target.value)})}/><Button variant="outline" onClick={()=>setRows(old=>old.filter((_,index)=>index!==i))}>Remove allocation {i+1}</Button></div>)}
 <div className="sl-row"><Button variant="outline" disabled={busy||limit-used<5||rows.length>=data.subjects.length} onClick={()=>setRows(old=>[...old,{subjectId:'',minutes:Math.min(30,limit-used)}])}>Add allocation</Button><Button disabled={busy||!valid} onClick={()=>void commit()}>Save weekly block</Button><Button variant="outline" disabled={busy} onClick={close}>Cancel</Button></div>
 {!valid&&<p role="status">Choose unique subjects and keep allocations within the block length.</p>}
 </div>;
}
export function CustomStudyTemplate({data,save}:{data:PlannerData;save:SavePlanner}){
 const [editing,setEditing]=useState(''),[bulkBusy,setBulkBusy]=useState(false);
 async function bulk(action:'fill-empty'|'clear'){
  if(bulkBusy||editing)return;
  if(action==='clear'&&!window.confirm('Clear allocations in all recurring study blocks? Existing study plans and logged work stay unchanged.'))return;
  setBulkBusy(true);try{await save({kind:'update-custom-template',action});}finally{setBulkBusy(false);}
 }
 const slots=data.customTemplate;
 return <details className="sl-card sl-disclosure"><summary>Edit my weekly study timetable</summary><div className="sl-stack"><p className="sl-help">Allocate subjects within each recurring study block. Changes affect later generation, not already saved plans or logs.</p>
 {slots?.length&&slots.every(slot=>slot.entries!==null)?<div className="sl-row"><Button variant="outline" disabled={bulkBusy||!!editing||!slots.some(slot=>slot.entries?.length===0)} onClick={()=>void bulk('fill-empty')}>Fill empty sessions evenly</Button><Button variant="outline" disabled={bulkBusy||!!editing||!slots.some(slot=>!!slot.entries?.length)} onClick={()=>void bulk('clear')}>Clear recurring allocations</Button></div>:null}
 {slots===null?<p role="status">The stored timetable needs recovery.</p>:!slots?.length?<p>No compatible recurring study blocks. Add study sessions to your weekly timetable first.</p>:slots.map(slot=><section className="sl-card sl-stack" key={slot.key}><h4>{weekdays[slot.day]} · {timeLabel(slot.start)}–{timeLabel(slot.end)}</h4><p>{slot.title}</p>{slot.entries===null?<p role="status">This saved allocation needs recovery.</p>:editing===slot.key?<Editor key={slot.key} slot={slot} data={data} save={save} close={()=>setEditing('')}/>:<><p>{slot.entries.map(e=>(data.subjects.find(s=>s.id===e.subjectId)?.name??'Previous subject')+' · '+e.minutes+' min').join(' / ')||'No allocation saved'}</p><Button variant="outline" disabled={bulkBusy||!!editing} onClick={()=>setEditing(slot.key)}>Edit weekly block</Button></>}</section>)}
 </div></details>;
}
