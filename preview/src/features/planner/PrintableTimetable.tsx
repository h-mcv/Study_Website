import { useId, useRef, useState, type FormEvent } from 'react';
import { dateKey } from '../../../../study-prep/model.js';
import { Button, Checkbox, SelectField, TextInput } from '../../ui/controls';
import { addDays, dayLabel, readTime, timeLabel, weekday, weekdays, type PlannerData } from './planner-model';
import { printablePlan, type FixedBlock, type StudyTarget } from './printable-plan';
import '../../ui/tokens.css';

function monday(){const today=dateKey();return addDays(today,-weekday(today));}
type TargetRow={id:string;name:string;minutes:string;priority:string};
type FixedRow={id:string;day:string;start:string;end:string;name:string};
function initialTargets(planner?:PlannerData):TargetRow[]{
 const subjects=planner?.subjects.length?planner.subjects.slice(0,30).map(s=>s.name):['Maths','English','Science'];
 return subjects.map((name,i)=>({id:String(i),name,minutes:planner?.subjects.length?'60':['120','60','90'][i]!,priority:planner?.subjects.length?'3':['5','3','4'][i]!}));
}
function targetsFrom(rows:readonly TargetRow[]):StudyTarget[]{
 if(rows.some(row=>!row.minutes.trim()))throw Error('Enter target minutes for each subject.');
 if(new Set(rows.map(row=>row.name.trim().toLocaleLowerCase())).size!==rows.length)throw Error('Use a different name for each subject.');
 return rows.map(row=>({id:row.id,name:row.name.trim(),minutes:Number(row.minutes),priority:Number(row.priority)}));
}
function fixedFrom(rows:readonly FixedRow[]):FixedBlock[]{
 return rows.map(row=>{
  const start=readTime(row.start),end=readTime(row.end);
  if(start===null||end===null)throw Error('Enter valid start and end times for each fixed activity.');
  return {day:Number(row.day),start,end,name:row.name.trim()};
 });
}
export function PrintableTimetable({planner}:{planner?:PlannerData}){
 const [targetRows,setTargetRows]=useState<TargetRow[]>(()=>initialTargets(planner));
 const [fixedRows,setFixedRows]=useState<FixedRow[]>([]);
 const sequence=useRef(targetRows.length);
 const newRowId=()=>String(sequence.current++);
 const [days,setDays]=useState<number[]>([0,1,2,3,4]);
 const [result,setResult]=useState<(ReturnType<typeof printablePlan>&{source:PlannerData|undefined})|null>(null);
 const current=result?.source===planner?result:null;
 const [error,setError]=useState('');
 const id=useId();
 const clear=()=>{setResult(null);setError('');};
 const updateTarget=(id:string,patch:Partial<TargetRow>)=>{setTargetRows(current=>current.map(row=>row.id===id?{...row,...patch}:row));clear();};
 const updateFixed=(id:string,patch:Partial<FixedRow>)=>{setFixedRows(current=>current.map(row=>row.id===id?{...row,...patch}:row));clear();};
 function calculate(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const fields=new FormData(event.currentTarget);
  try{
   const start=readTime(fields.get('start')),end=readTime(fields.get('end'));
   if(start===null||end===null)throw Error('Choose valid times.');
   setResult({...printablePlan({week:String(fields.get('week')),days,start,end,blockMinutes:Number(fields.get('block')),breakMinutes:Number(fields.get('break')),targets:targetsFrom(targetRows),fixed:fixedFrom(fixedRows)},planner),source:planner});setError('');
  }catch(reason){setResult(null);setError(reason instanceof Error?reason.message:'Check the timetable inputs.');}
 }
 function print(){
  const target=document.getElementById(id);
  if(!target)return;
  target.setAttribute('data-print-active','true');
  try{window.print();}finally{target.removeAttribute('data-print-active');}
 }
 return <section className="sl-ui sl-tool sl-stack" aria-label="Printable timetable generator">
  <p>{planner?'Uses your currently loaded timetable and personal exam sittings to avoid existing occupied times.':'Create a weekly study schedule from your own available times and fixed activities.'} The planner respects its awake-time boundaries (07:00–23:00 by default). This is a suggested plan, not a change to your saved timetable.</p>
  <form className="planner-form sl-stack" onSubmit={calculate} onChange={clear}>
   <TextInput name="week" label="Week starting Monday" type="date" defaultValue={monday()} required/>
   <fieldset className="sl-fieldset"><legend>Available study days</legend><div className="sl-row">{weekdays.map((day,i)=><Checkbox key={day} label={day} checked={days.includes(i)} onChange={value=>{setDays(current=>value?[...current,i]:current.filter(n=>n!==i));clear();}}/>)}</div></fieldset>
   <div className="planner-fields">
    <TextInput name="start" label="Available from" type="time" defaultValue="16:00" required/>
    <TextInput name="end" label="Available until" type="time" defaultValue="19:00" required/>
    <TextInput name="block" label="Study block (minutes)" type="number" min={5} max={180} defaultValue={25} required/>
    <TextInput name="break" label="Break between blocks (minutes)" type="number" min={0} max={60} defaultValue={5} required/>
   </div>
   <fieldset className="sl-fieldset sl-stack">
    <legend>Weekly subject targets</legend>
    <p className="sl-help">Choose a target number of minutes and a priority for each subject. Higher priorities are scheduled first when possible.</p>
    {targetRows.map((row,i)=><div className="sl-card sl-stack" key={row.id}>
     <div className="sl-row"><strong>Subject {i+1}</strong><span className="sl-grow"/><Button size="sm" variant="ghost" disabled={targetRows.length===1} onClick={()=>{setTargetRows(current=>current.filter(item=>item.id!==row.id));clear();}}>Remove subject {i+1}</Button></div>
     <TextInput label={'Subject name '+(i+1)} value={row.name} onChange={event=>updateTarget(row.id,{name:event.target.value})} required maxLength={160}/>
     <div className="planner-fields">
      <TextInput label={'Weekly target minutes '+(i+1)} type="number" min={5} max={3600} step={1} value={row.minutes} onChange={event=>updateTarget(row.id,{minutes:event.target.value})} required/>
      <SelectField label={'Priority '+(i+1)} options={[{id:'1',label:'1 · Lowest'},{id:'2',label:'2 · Low'},{id:'3',label:'3 · Normal'},{id:'4',label:'4 · High'},{id:'5',label:'5 · Highest'}]} value={row.priority} onChange={value=>updateTarget(row.id,{priority:value})}/>
     </div>
    </div>)}
    <Button variant="outline" disabled={targetRows.length>=30} onClick={()=>{const id=newRowId();setTargetRows(current=>[...current,{id,name:'',minutes:'60',priority:'3'}]);clear();}}>Add subject target</Button>
   </fieldset>
   <fieldset className="sl-fieldset sl-stack">
    <legend>Additional fixed activities</legend>
    <p className="sl-help">Add activities that must stay free of study blocks, such as travel, meals or sports.</p>
    {!fixedRows.length&&<p>No additional activities.</p>}
    {fixedRows.map((row,i)=><div className="sl-card sl-stack" key={row.id}>
     <div className="sl-row"><strong>Activity {i+1}</strong><span className="sl-grow"/><Button size="sm" variant="ghost" onClick={()=>{setFixedRows(current=>current.filter(item=>item.id!==row.id));clear();}}>Remove activity {i+1}</Button></div>
     <TextInput label={'Activity name '+(i+1)} value={row.name} onChange={event=>updateFixed(row.id,{name:event.target.value})} required maxLength={160}/>
     <SelectField label={'Activity day '+(i+1)} options={weekdays.map((label,day)=>({id:String(day),label}))} value={row.day} onChange={value=>updateFixed(row.id,{day:value})}/>
     <div className="planner-fields">
      <TextInput label={'Activity start '+(i+1)} type="time" value={row.start} onChange={event=>updateFixed(row.id,{start:event.target.value})} required/>
      <TextInput label={'Activity end '+(i+1)} type="time" value={row.end} onChange={event=>updateFixed(row.id,{end:event.target.value})} required/>
     </div>
    </div>)}
    <Button variant="outline" disabled={fixedRows.length>=100} onClick={()=>{const id=newRowId();setFixedRows(current=>[...current,{id,day:'0',start:'17:00',end:'18:00',name:''}]);clear();}}>Add fixed activity</Button>
   </fieldset>
   <Button type="submit">Build timetable</Button>
  </form>
  {error&&<p role="alert">{error}</p>}
  {result&&!current&&<p role="status">Your planner changed. Build the timetable again to use the latest availability.</p>}
  {current&&<>
   <div id={id} className="printable-timetable-sheet sl-stack">
    <h3>Study timetable · week of {dayLabel(current.week)}</h3>
    <p>{current.totalMinutes} study minutes scheduled. Breaks and unavailable times are left clear.</p>
    <div className="sl-stack">{current.targets.map(t=><div key={t.id} className="sl-stack timetable-coverage-item">
      <div className="sl-row"><strong>{t.name}</strong><span className="sl-grow"/><span className="sl-num">{t.scheduled} / {t.minutes} min</span></div>
      <progress aria-label={t.name+' weekly target coverage'} value={t.scheduled} max={t.minutes} className="sl-progress"/>
    </div>)}</div>
    <div className="timetable-days">{[...days].sort((a,b)=>a-b).map(day=>{
     const date=addDays(current.week,day),blocks=current.schedule.filter(b=>b.date===date);
     return <section key={date} aria-label={weekdays[day]}><h4>{dayLabel(date,'full')}</h4>{blocks.length?<ol className="planner-list">{blocks.map(b=><li key={b.start} style={{borderInlineStart:'4px solid var(--sl-chart-'+(Number(b.subjectId)%4+1)+')',paddingInlineStart:8}}><strong>{b.name}</strong><span>{timeLabel(b.start)}–{timeLabel(b.end)}</span></li>)}</ol>:<p>No study blocks scheduled.</p>}</section>;
    })}</div>
    <div className="sl-table-scroll"><table className="sl-data-table"><caption>Weekly target coverage (minutes)</caption><thead><tr><th scope="col">Subject</th><th scope="col">Target</th><th scope="col">Scheduled</th><th scope="col">Still needed</th></tr></thead><tbody>{current.targets.map(t=><tr key={t.id}><th scope="row">{t.name}</th><td>{t.minutes}</td><td>{t.scheduled}</td><td>{t.remaining}</td></tr>)}</tbody></table></div>
    {current.targets.some(t=>t.remaining>0)&&<p>Some targets do not fit. Consider adjusting the targets or available study time without sacrificing necessary rest.</p>}
    <p>Suggested study blocks alternate subjects where possible, then prioritise higher priority and remaining targets. No grades are predicted.</p>
   </div>
   <Button variant="outline" onClick={print}>Print timetable</Button>
  </>}
 </section>;
}
export function PrintableTimetableTool(){return <><h1>Printable study timetable</h1><section className="study-panel"><PrintableTimetable/></section></>;}
