import { useMemo,useState } from 'react';
import { Button,Checkbox,SelectField } from '../../ui/controls';
import { variant } from '../../site';
import { officialExams,examSources,courseworkSource,topicExamples } from '../../../../study-prep/content.js';
import { examCalendar } from '../../../../study-prep/model.js';

type Exam={id:string;subject:string;title:string;date:string;start:string;end:string;level?:string};
const archive='https://cdn.jsdelivr.net/gh/h-mcv/sec-exam-papers-public@main/';
export function ExamPrep(){
 const cycle=variant==='jc'?'jc':'lc';
 const [year,setYear]=useState('2027'),[subject,setSubject]=useState(''),[selected,setSelected]=useState<string[]>([]);
 const rows=useMemo(()=>officialExams(cycle,Number(year)) as Exam[],[cycle,year]);
 const subjects=[...new Set(rows.map(row=>row.subject))].sort();
 const visible=rows.filter(row=>!subject||row.subject===subject).sort((a,b)=>a.date.localeCompare(b.date)||a.start.localeCompare(b.start)||a.title.localeCompare(b.title));
 const selectedRows=rows.filter(row=>selected.includes(row.id));
 function exportCalendar(){
  if(!selectedRows.length)return;
  const url=URL.createObjectURL(new Blob([examCalendar(selectedRows)],{type:'text/calendar;charset=utf-8'}));
  const link=document.createElement('a');link.href=url;link.download=cycle+'-'+year+'-exam-selection.ics';link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 const source=year==='2026'?examSources[cycle]:rows.length?courseworkSource:'https://www.examinations.ie/';
 const examples=cycle==='lc'?Object.entries(topicExamples).flatMap(([id,entries])=>entries.map(entry=>({subject:id,entry}))):[];
 return <div className="sl-stack">
  <section className="sl-card sl-stack" aria-label="Exam preparation resources">
   <h2>Prepare for your exams</h2>
   <div className="app-tool-grid">
    {[['/study','Plan your study'],['/study?section=today','Build a daily revision plan'],['/study?section=mistakes','Review mistakes'],['/classes?section=syllabus','Track syllabus practice'],['/insights?section=readiness','Check exam readiness'],['/flashcards','Practise flashcards'],['/past-papers?section=questions','Find past questions'],['/past-papers?section=mock','Build a practice paper'],['/past-papers?section=ai-marking','AI answer correction'],['/tests-and-exams?section=exams','Manage personal exams'],['/tools/exam-time-allocation','Exam time allocation'],['/tools/oral-practice','Oral practice'],['/tools/listening-practice','Listening practice']].map(([href,label])=><a key={href} className="app-tool-tile" href={href}><strong>{label}</strong></a>)}
   </div>
  </section>
  <section className="sl-card sl-stack" aria-label="Exam timetable reference">
   <h2>Exam timetable reference</h2>
   <p>{year==='2026'?'Historical 2026 written timetable from the existing reference dataset.':'Existing provisional 2027 reference data only. This is not a complete or newly verified timetable.'} Check the SEC source before relying on any date.</p>
   <SelectField label="Exam year" options={[{id:'2026',label:'2026 (historical)'},{id:'2027',label:'2027 (provisional reference)'}]} value={year} onChange={value=>{setYear(value);setSubject('');setSelected([]);}}/>
   <SelectField label="Timetable subject" options={[{id:'',label:'All available subjects'},...subjects.map(id=>({id,label:id.replaceAll('-',' ')}))]} value={subject} onChange={setSubject}/>
   <a href={source} target="_blank" rel="noopener noreferrer">Check original schedule source</a>
   {!visible.length&&<p>No exam sessions are recorded in this reference for the selected year and subject.</p>}
   {visible.length>0&&<div className="sl-row"><Button variant="outline" onClick={()=>setSelected(previous=>[...new Set([...previous,...visible.map(row=>row.id)])])}>Select displayed exams</Button><Button variant="outline" onClick={()=>setSelected([])}>Clear selected exams</Button></div>}
   {visible.map(row=><Checkbox key={row.id} label={row.date+' · '+row.start+'–'+row.end+' · '+row.title} checked={selected.includes(row.id)} onChange={checked=>setSelected(previous=>checked?[...new Set([...previous,row.id])]:previous.filter(id=>id!==row.id))}/>)}
   <Button disabled={!selectedRows.length} onClick={exportCalendar}>Download selected exams ({selectedRows.length}) as calendar</Button>
   <p className="sl-help">The calendar uses Europe/Dublin exam times. Exporting it does not change your saved planner.</p>
  </section>
  {examples.length>0&&<section className="sl-card sl-stack" aria-label="Past question examples"><h2>Past question examples</h2>{examples.map(({subject,entry})=><article key={String(entry[1])} className="sl-card sl-stack"><strong>{String(entry[0])} · {String(entry[1])}</strong><a href={archive+entry[3]+'#page='+entry[2]} target="_blank" rel="noopener noreferrer">Open original question page</a><a href={archive+entry[4]} target="_blank" rel="noopener noreferrer">Open marking scheme</a><a href={'/past-papers?section=questions&subject='+encodeURIComponent(subject)+'&topic='+encodeURIComponent(String(entry[0]))}>Find more questions</a></article>)}</section>}
 </div>;
}
