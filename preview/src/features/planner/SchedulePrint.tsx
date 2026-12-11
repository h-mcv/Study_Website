import {useId,useState} from 'react';
import {Button} from '../../ui/controls';
import {dayLabel,type PlannerData} from './planner-model';
import {schedulePrint,type SchedulePrintMode} from './schedule-print';
import './schedule-print.css';

export function SchedulePrint({data,date,weekly}:{data:PlannerData;date:string;weekly:boolean}){
 const id=useId(),[mode,setMode]=useState<SchedulePrintMode|null>(null);
 const sheet=mode?schedulePrint(data,date,mode):null;
 function print(){
  const target=document.getElementById(id);
  if(!target)return;
  target.setAttribute('data-print-active','true');
  try{window.print();}finally{target.removeAttribute('data-print-active');}
 }
 return <div className="sl-ui sl-stack sl-schedule-print">
 <div className="sl-row"><Button variant="outline" onClick={()=>setMode('pattern')}>Print weekly pattern</Button><Button variant="outline" onClick={()=>setMode('dated')}>{weekly?'Print this week’s schedule':'Print selected week’s schedule'}</Button></div>
 {sheet&&<section className="sl-card sl-stack" aria-label="Schedule print preview">
 <div id={id} className="sl-schedule-sheet">
 <h4>{sheet.mode==='pattern'?'Regular weekly timetable':'Timetable · week of '+dayLabel(sheet.monday)}</h4>
 <p>{sheet.mode==='pattern'?'Recurring weekly pattern; excludes dated changes, holidays and exams.':'Actual dated schedule, excluding skipped occurrences; includes saved study activities and exam sittings. No new activities are generated for printing.'}</p>
 <div className="timetable-days">{sheet.days.map(day=><section key={day.key} aria-label={'Print '+day.label}><h5>{day.label}</h5>{day.holiday&&<p>{day.holiday}</p>}{day.entries.length?<ul className="planner-list">{day.entries.map(entry=><li key={entry.id}><strong>{entry.time} · {entry.title}</strong><span>{entry.kind}{entry.location?' · '+entry.location:''}</span>{entry.items.length>0&&<ul>{entry.items.map(item=><li key={item.id}>{item.label} · {item.minutes} min{item.logged?' · completed':''}</li>)}</ul>}{entry.note&&<span className="sl-help">{entry.note}</span>}</li>)}</ul>:<p>No scheduled events.</p>}</section>)}</div>
 </div>
 <div className="sl-row"><Button onClick={print}>Print / Save as PDF</Button><Button variant="outline" onClick={()=>setMode(null)}>Close print preview</Button></div>
 </section>}
 </div>;
}
