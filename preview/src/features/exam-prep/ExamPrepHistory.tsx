import {useState} from 'react';
import {Button,SelectField} from '../../ui/controls';
import type {LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {defaultPrepYear,prepSubjects,readExamPrepHistory,type ExamPrepSave} from './exam-prep-history.ts';
export function ExamPrepHistory({snapshot,save}:{snapshot:LegacyStudySnapshot;save?:ExamPrepSave}){
 const [year,setYear]=useState(String(defaultPrepYear(snapshot))),[subject,setSubject]=useState(''),[filter,setFilter]=useState('open'),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[page,setPage]=useState(0);
 const data=readExamPrepHistory(snapshot,Number(year));
 const names=new Map(prepSubjects(snapshot).map(row=>[row.key,row.name]));
 const label=(key:string)=>names.get(key)??key;
 if(!data)return <p role="status">Saved exam preparation records need recovery. No data has been changed.</p>;
 const subjects=[...new Set([...data.estimates.map(row=>row.subject),...data.mistakes.map(row=>row.subject)])].sort((a,b)=>label(a).localeCompare(label(b)));
 const mistakes=data.mistakes.filter(row=>(!subject||row.subject===subject)&&(filter==='all'||(filter==='open'?!row.resolved:row.resolved)));
 const visiblePage=Math.min(page,Math.max(0,Math.ceil(mistakes.length/20)-1));
 async function review(id:string,resolved:boolean){
  if(!save||busy)return;setBusy(true);setMessage('');
  try{setMessage(await save({kind:'review-mistake',id,resolved})?'Mistake review saved.':'Save not confirmed. Review account status before retrying.');}
  catch{setMessage('Mistake review could not be saved.');}finally{setBusy(false);}
 }
 return <section className="sl-stack" aria-label="Exam preparation history"><h3>Practice history and mistakes</h3><p>Uses your original saved exam preparation records. Topic estimates use the legacy weighted evidence and 45-day decay; they are not official grades.</p>
 <div className="planner-fields"><SelectField label="Practice exam year" options={Array.from({length:10},(_,i)=>({id:String(2026+i),label:String(2026+i)}))} value={year} onChange={value=>{setYear(value);setSubject('');setPage(0);}} disabled={busy}/><SelectField label="Practice history subject" options={[{id:'',label:'All subjects'},...subjects.map(id=>({id,label:label(id)}))]} value={subject} onChange={value=>{setSubject(value);setPage(0);}} disabled={busy}/></div>
 <section className="sl-card sl-stack"><h4>Topic mastery estimates</h4>{!data.estimates.some(row=>!subject||row.subject===subject)&&<p>No evidence for this selection.</p>}{data.estimates.filter(row=>!subject||row.subject===subject).map(row=><p key={JSON.stringify([row.subject,row.topic])}><strong>{label(row.subject)} · {row.topic}</strong> · {row.score===null?'No estimate':row.score+'% estimated'} · {row.count} attempts · {row.confidence} evidence</p>)}</section>
 <section className="sl-card sl-stack"><h4>Recent practice results</h4>{data.attempts.filter(row=>!subject||row.subject===subject).slice(0,50).map((row,i)=><p key={i}>{new Date(row.at).toLocaleDateString('en-IE',{timeZone:'Europe/Dublin'})} · {label(row.subject)} · {row.topic} · {Math.round(row.score*100)}% · {row.source}</p>)}{!data.attempts.some(row=>!subject||row.subject===subject)&&<p>No results recorded.</p>}</section>
 <section className="sl-card sl-stack"><h4>Mistake notebook</h4><p>Mistakes are retained across exam years, matching the original notebook.</p><SelectField label="Mistake status" options={[{id:'open',label:'Needs review'},{id:'reviewed',label:'Reviewed'},{id:'all',label:'All mistakes'}]} value={filter} onChange={value=>{setFilter(value);setPage(0);}} disabled={busy}/>
 {!mistakes.length&&<p>No matching mistakes.</p>}{mistakes.slice(visiblePage*20,(visiblePage+1)*20).map(row=><details key={row.id} className="sl-card sl-disclosure"><summary>{label(row.subject)} · {row.topic} · {row.count} recorded · {row.resolved?'Reviewed':'Needs review'}</summary><p style={{whiteSpace:'pre-wrap'}}>{row.prompt}</p><p style={{whiteSpace:'pre-wrap'}}>{row.answer}</p><p>Type: {row.type}</p>{save&&<Button variant="outline" disabled={busy} onClick={()=>void review(row.id,!row.resolved)}>{row.resolved?'Reopen mistake':'Mark reviewed'}</Button>}</details>)}
 {mistakes.length>20&&<div className="sl-row"><Button variant="outline" disabled={busy||visiblePage===0} onClick={()=>setPage(visiblePage-1)}>Previous mistakes</Button><span>Page {visiblePage+1} of {Math.ceil(mistakes.length/20)}</span><Button variant="outline" disabled={busy||(visiblePage+1)*20>=mistakes.length} onClick={()=>setPage(visiblePage+1)}>Next mistakes</Button></div>}{message&&<p role="status">{message}</p>}</section>
 {data.ignored>0&&<p role="status">{data.ignored} unreadable or ambiguous saved records were excluded from display and retained.</p>}</section>;
}
