import {useEffect,useRef,useState,type FormEvent} from 'react';
import {Button,Checkbox,SelectField,TextInput} from '../../ui/controls';
import {type LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {variant} from '../../site';
import {applyCalendarCommand,calendarFile,calendarSubjects,filterExamCalendar,readExamCalendar,type CalendarCommand,type ExamFilter} from './official-exam-calendar';

const empty:LegacyStudySnapshot={settings:{}};
export function OfficialExamCalendar({snapshot=empty,save,standalone=false,onPendingChange}:{snapshot?:LegacyStudySnapshot;save?:(command:CalendarCommand)=>Promise<boolean>;standalone?:boolean;onPendingChange?:((pending:boolean)=>void)|undefined}){
 const cycle=variant==='jc'?'jc':'lc';
 const [local,setLocal]=useState<LegacyStudySnapshot>(snapshot);
 const current=standalone?local:snapshot;
 const requested=Number(new URLSearchParams(location.search).get('year'));
 const [year,setYear]=useState(Number.isInteger(requested)&&requested>=2026&&requested<=2035?requested:Math.max(2027,Math.min(2035,new Date().getFullYear())));
 const data=readExamCalendar(current,cycle,year);
 const [selection,setSelection]=useState<{year:number;filter:ExamFilter}|null>(null);
 const filter=selection?.year===year?selection.filter:data.filter;
 const subjects=calendarSubjects(current,data.rows,cycle),rows=filterExamCalendar(data.rows,filter);
 const [subject,setSubject]=useState(''),[title,setTitle]=useState(''),[date,setDate]=useState(''),[start,setStart]=useState(''),[end,setEnd]=useState('');
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const writing=useRef(false);const dirty=!!(title||date||start||end);useEffect(()=>{onPendingChange?.(busy||dirty);return()=>onPendingChange?.(false);},[busy,dirty,onPendingChange]);
 async function commit(command:CalendarCommand){
  if(writing.current)return false;
  writing.current=true;setBusy(true);setMessage('');
  try{
   if(save){if(await save(command)){setMessage('Exam calendar saved.');return true;}setMessage('The account save could not be confirmed.');return false;}
   if(standalone){const result=applyCalendarCommand(local,command);if('error' in result){setMessage(result.error);return false;}setLocal(result.snapshot);setMessage('Updated in this tab. Export to keep your timetable.');return true;}
   return false;
  }catch{setMessage('Calendar save could not be confirmed. Review your account before retrying.');return false;}finally{writing.current=false;setBusy(false);}
 }
 function update(filter:ExamFilter){setSelection({year,filter});}
 async function add(event:FormEvent<HTMLFormElement>){event.preventDefault();if(await commit({kind:'add',cycle,year,subject,title,date,start,end})){setTitle('');setDate('');setStart('');setEnd('');}}
 function download(){const url=URL.createObjectURL(new Blob([calendarFile(rows)],{type:'text/calendar;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='study-exams-'+year+'.ics';a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);}
 return <section className="sl-card sl-stack" aria-label="Official examination timetable"><h2>Official examination timetable</h2>
  <SelectField label="Examination year" options={Array.from({length:10},(_,i)=>({id:String(2026+i),label:String(2026+i)}))} value={String(year)} onChange={value=>{setYear(Number(value));setSelection(null);setDate('');}} disabled={busy||dirty}/>
  <p>{data.detail} <a href={data.source} target="_blank" rel="noopener noreferrer">SEC timetable source</a></p>
  {data.skipped>0&&<p>Some unreadable or duplicate personal exam records are not shown; their saved data is unchanged.</p>}
  {subjects.active.length>0&&<Button variant="outline" onClick={()=>update({...filter,subjects:subjects.active})}>Use my class subjects</Button>}
  <details><summary>Filter examination subjects ({filter.subjects.length||'all'})</summary><div className="sl-stack">{subjects.options.map(s=><Checkbox key={s.id} label={s.label} checked={filter.subjects.includes(s.id)} onChange={checked=>update({...filter,subjects:checked?[...filter.subjects,s.id]:filter.subjects.filter(id=>id!==s.id)})}/>)}
  <Button variant="outline" onClick={()=>update({...filter,subjects:[]})}>Show all subjects</Button></div></details>
  {cycle==='lc'&&<SelectField label="Examination level" options={[{id:'',label:'All levels'},{id:'higher',label:'Higher'},{id:'ordinary',label:'Ordinary'},{id:'foundation',label:'Foundation'}]} value={filter.level} onChange={level=>update({...filter,level})}/>}
  {save&&<Button variant="outline" disabled={busy} onClick={()=>void commit({kind:'filter',cycle,year,filter})}>Save timetable filters</Button>}
  <p>{rows.length} matching examinations</p>
  {rows.map(row=><div key={row.id} className="sl-card sl-stack"><strong>{row.title}</strong><span>{row.date} {row.start&&' · '+row.start+(row.end?'–'+row.end:'')}</span>{row.custom&&<><span>Personal exam</span>{(save||standalone)&&<Button variant="outline" disabled={busy} onClick={()=>{if(window.confirm('Remove this personal exam date?'))void commit({kind:'remove',cycle,year,id:row.id});}}>Remove {row.title}</Button>}</>}</div>)}
  {rows.length>0&&<div className="sl-row"><Button onClick={download}>Export to calendar</Button><Button variant="outline" onClick={()=>window.print()}>Print timetable</Button><a href="/study?section=today">Build a revision plan</a></div>}
  {(save||standalone)&&<form className="sl-stack" onSubmit={add}><h3>Add a personal exam date</h3><SelectField label="Personal exam subject" options={[{id:'',label:'Select a subject'},...subjects.options]} value={subject} onChange={setSubject}/><TextInput label="Paper or exam" value={title} onChange={e=>setTitle(e.target.value)} maxLength={100} required/><TextInput label="Exam date" type="date" min={year+'-01-01'} max={year+'-12-31'} value={date} onChange={e=>setDate(e.target.value)} required/><div className="sl-row"><TextInput label="Start time (Irish time)" type="time" value={start} onChange={e=>setStart(e.target.value)}/><TextInput label="End time (Irish time)" type="time" value={end} onChange={e=>setEnd(e.target.value)}/></div><Button type="submit" disabled={busy||!subject||!title.trim()||!date}>Add exam date</Button>{dirty&&<Button variant="outline" disabled={busy} onClick={()=>{setSubject('');setTitle('');setDate('');setStart('');setEnd('');}}>Discard personal exam draft</Button>}{standalone&&<p className="sl-help">Personal dates added here are kept in this tab only. Export the calendar to retain them.</p>}</form>}
  {message&&<p role="status">{message}</p>}
 </section>;
}
