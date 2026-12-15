import {useEffect,useRef,useState} from 'react';
import {NativeButton,NativeInput,NativeSelect} from '../../ui/native-controls';
import {fillTimetableAllocations,type TemplateEntry,type TemplateSlot} from './custom-study-template';
import type {PlannerData} from './planner-model';
import type {SavePlanner} from './PlannerWorkspace';
import {TimetableDialog} from './TimetableDialog';
import {timetableClock,timetableDuration} from './TimetablePickers';

const days=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const usedMinutes=(rows:readonly TemplateEntry[])=>rows.reduce((total,row)=>total+row.minutes,0);

export function LegacyCustomTimetable({data,save,close,onPendingChange}:{data:PlannerData;save:SavePlanner;close:()=>void;onPendingChange:(pending:boolean)=>void}){
 const [draft,setDraft]=useState<Record<string,TemplateEntry[]>>({});
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const pending=useRef(false);
 const slots=data.customTemplate??[],subjects=data.subjects;
 const examSubjects=subjects.filter(subject=>data.subjectProfiles?.find(profile=>profile.id===subject.id)?.examSubject!==false);
 const activeIds=new Set(subjects.map(subject=>subject.id));
 const edits=Object.entries(draft).flatMap(([key,entries])=>{
  const slot=slots.find(item=>item.key===key);
  return slot&&JSON.stringify(slot.entries)===JSON.stringify(entries)?[]:[{key,entries}];
 });
 const dirty=edits.length>0;
 useEffect(()=>{onPendingChange(dirty||busy);return ()=>onPendingChange(false);},[dirty,busy,onPendingChange]);
 function dismiss(){
  if(!pending.current&&(!dirty||window.confirm('Discard changes to your weekly study timetable?')))close();
 }
 function entries(slot:TemplateSlot){return draft[slot.key]??slot.entries??[];}
 function update(slot:TemplateSlot,rows:TemplateEntry[]){setDraft(old=>({...old,[slot.key]:rows}));setError('');}
 function add(slot:TemplateSlot){
  const rows=entries(slot),unused=subjects.find(subject=>!rows.some(row=>row.subjectId===subject.id));
  if(!unused)return;
  const left=slot.end-slot.start-usedMinutes(rows);
  update(slot,[...rows,{subjectId:unused.id,minutes:Math.max(5,Math.min(30,Math.floor(left/5)*5))}]);
 }
 function fill(){
  const allocations=fillTimetableAllocations(slots,draft,examSubjects.length?examSubjects:subjects);
  setDraft(old=>({...old,...allocations}));setError('');
 }
 function clear(){
  setDraft(Object.fromEntries(slots.filter(slot=>slot.entries!==null).map(slot=>[slot.key,[]])));
  setError('');
 }
 async function commit(){
  if(!dirty||pending.current)return;
  for(const {key,entries:rows} of edits){
   const slot=slots.find(item=>item.key===key);
   if(!slot||slot.entries===null||rows.some(item=>!activeIds.has(item.subjectId)||!Number.isInteger(item.minutes)||item.minutes<5)
    ||new Set(rows.map(item=>item.subjectId)).size!==rows.length){
    setError('Choose an active, unique subject and at least five minutes for each allocation.');return;
   }
   if(usedMinutes(rows)>slot.end-slot.start){
    setError(days[slot.day]+' '+timetableClock(slot.start)+': '+usedMinutes(rows)+' minutes planned for a '+(slot.end-slot.start)+'-minute session.');return;
   }
  }
  pending.current=true;setBusy(true);setError('');
  try{if(await save({kind:'save-custom-timetable',changes:edits}))close();else setError('The timetable could not be saved. Your allocations are still open.');}
  catch{setError('The save was not confirmed. Your allocations are still open.');}
  finally{pending.current=false;setBusy(false);}
 }
 const unavailable=data.customTemplate===null||!slots.length||!subjects.length;
 return <TimetableDialog label="My study timetable" close={dismiss} wide actions={unavailable?<NativeButton type="button" className="button" onClick={dismiss}>Close</NativeButton>:<>
  <NativeButton type="button" className="button ghost" disabled={busy} onClick={dismiss}>Cancel</NativeButton>
  <NativeButton type="button" className="button ghost" disabled={busy||!slots.some(slot=>slot.entries!==null&&!entries(slot).length)} onClick={fill}>Fill empty sessions evenly</NativeButton>
  <NativeButton type="button" className="button ghost danger" disabled={busy||!slots.some(slot=>entries(slot).length>0)} onClick={clear}>Clear all</NativeButton>
  <NativeButton type="button" className="button primary" disabled={!dirty||busy} onClick={()=>void commit()}>Save timetable</NativeButton>
 </>}>
  {data.customTemplate===null?<p role="status">The stored timetable needs recovery.</p>:!slots.length?<p className="empty">There are no study sessions on your weekly timetable yet. Add study sessions or choose your school in Settings.</p>
   :!subjects.length?<p className="empty">Add at least one subject first, then come back to plan your study sessions.</p>:<>
   <p className="small">Pick the subjects and how long to spend on each study session. This repeats every week. Sessions you leave empty stay empty.</p>
   <fieldset className="legacy-custom-week" disabled={busy}>
    {days.map((day,index)=>{
     const blocks=slots.filter(slot=>slot.day===index);
     if(!blocks.length)return null;
     return <section key={day} aria-label={day}><h3>{day}</h3>
      {blocks.map(slot=>{
       const rows=entries(slot),used=usedMinutes(rows),limit=slot.end-slot.start;
       return <section className="card section legacy-custom-block" key={slot.key} aria-label={timetableClock(slot.start)+' – '+timetableClock(slot.end)}>
        <div className="legacy-custom-block-head"><strong>{timetableClock(slot.start)} – {timetableClock(slot.end)} <span className="small">· {timetableDuration(limit)}</span></strong>
         <span className={'pill '+(used>limit?'bad':used?'good':'neutral')}>{used} / {limit} min planned</span></div>
        {slot.entries===null?<p role="status">This saved allocation needs recovery.</p>:<>
         {rows.map((entry,row)=><div className="legacy-custom-allocation" key={row}>
          <NativeSelect aria-label={'Subject '+(row+1)} value={entry.subjectId} onChange={event=>{
           const subjectId=event.currentTarget.value;update(slot,rows.map((item,i)=>i===row?{...item,subjectId}:item));
          }}>
           {!activeIds.has(entry.subjectId)&&<option value={entry.subjectId}>Previous subject</option>}
           {subjects.map(subject=><option key={subject.id} value={subject.id}>{subject.name}</option>)}
          </NativeSelect>
          <NativeInput aria-label={'Minutes '+(row+1)} type="number" min={5} max={limit} step={5} value={entry.minutes||''} onChange={event=>{
           const minutes=Number(event.currentTarget.value);update(slot,rows.map((item,i)=>i===row?{...item,minutes}:item));
          }}/>
          <span className="small">min</span><NativeButton type="button" className="button ghost danger icon" aria-label="Remove subject" onClick={()=>update(slot,rows.filter((_,i)=>i!==row))}>✕</NativeButton>
         </div>)}
         <NativeButton type="button" className="button ghost" disabled={rows.length>=subjects.length} onClick={()=>add(slot)}>+ Add a subject</NativeButton>
        </>}
       </section>;
      })}
     </section>;
    })}
   </fieldset>
  </>}
  {error&&<p role="status">{error}</p>}
 </TimetableDialog>;
}
