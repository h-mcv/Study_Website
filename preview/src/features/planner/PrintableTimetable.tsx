import { useId, useState, type FormEvent } from 'react';
import { dateKey } from '../../../../study-prep/model.js';
import { Button, Checkbox, TextArea, TextInput } from '../../ui/controls';
import { addDays, dayLabel, readTime, timeLabel, weekday, weekdays, type PlannerData } from './planner-model';
import { printablePlan, type FixedBlock, type StudyTarget } from './printable-plan';
import '../../ui/tokens.css';

function monday(){const today=dateKey();return addDays(today,-weekday(today));}
function targetsFrom(text:string):StudyTarget[]{
 if(text.length>5000)throw Error('Use at most 5,000 characters for subject targets.');
 return text.split(/\r?\n/).filter(line=>line.trim()).map((line,i)=>{
  const [name,minutes,priority,...rest]=line.split('|').map(s=>s.trim());
  if(!name||!minutes||!priority||rest.length)throw Error('Each subject needs: name | weekly minutes | priority (1–5).');
  return {id:String(i),name,minutes:Number(minutes),priority:Number(priority)};
 });
}
function fixedFrom(text:string):FixedBlock[]{
 if(text.length>8000)throw Error('Use at most 8,000 characters for fixed activities.');
 return text.split(/\r?\n/).filter(line=>line.trim()).map(line=>{
  const [day,start,end,name,...rest]=line.split('|').map(s=>s.trim());
  const a=readTime(start),b=readTime(end);
  if(!day||a===null||b===null||!name||rest.length)throw Error('Each activity needs: weekday | start | end | name.');
  return {day:weekdays.findIndex(d=>d.toLowerCase()===day.toLowerCase()),start:a,end:b,name};
 });
}
export function PrintableTimetable({planner}:{planner?:PlannerData}){
 const [days,setDays]=useState<number[]>([0,1,2,3,4]);
 const [result,setResult]=useState<(ReturnType<typeof printablePlan>&{source:PlannerData|undefined})|null>(null);
 const current=result?.source===planner?result:null;
 const [error,setError]=useState('');
 const id=useId();
 const clear=()=>{setResult(null);setError('');};
 function calculate(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const fields=new FormData(event.currentTarget);
  try{
   const start=readTime(fields.get('start')),end=readTime(fields.get('end'));
   if(start===null||end===null)throw Error('Choose valid times.');
   setResult({...printablePlan({week:String(fields.get('week')),days,start,end,blockMinutes:Number(fields.get('block')),breakMinutes:Number(fields.get('break')),targets:targetsFrom(String(fields.get('targets'))),fixed:fixedFrom(String(fields.get('fixed')))},planner),source:planner});setError('');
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
   <TextArea name="targets" label="Weekly subject targets" description="One per line: subject | target minutes | priority (1–5, 5 highest). Edit all example values." defaultValue={planner?.subjects.length?planner.subjects.slice(0,30).map(s=>s.name+' | 60 | 3').join('\n'):'Maths | 120 | 5\nEnglish | 60 | 3\nScience | 90 | 4'} rows={5} maxLength={5000} required/>
   <TextArea name="fixed" label="Additional fixed activities" description="Optional, one per line: Monday | 17:00 | 18:00 | Activity name. Use 24-hour times." rows={3} maxLength={8000}/>
   <Button type="submit">Build timetable</Button>
  </form>
  {error&&<p role="alert">{error}</p>}
  {result&&!current&&<p role="status">Your planner changed. Build the timetable again to use the latest availability.</p>}
  {current&&<>
   <div id={id} className="printable-timetable-sheet sl-stack">
    <h3>Study timetable · week of {dayLabel(current.week)}</h3>
    <p>{current.totalMinutes} study minutes scheduled. Breaks and unavailable times are left clear.</p>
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
