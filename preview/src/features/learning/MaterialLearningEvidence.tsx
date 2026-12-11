import {useMemo,useState} from 'react';
import {Button,SelectField} from '../../ui/controls';
import {type LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {readMaterialProgress} from './material-progress';
import type {MaterialAttempt} from './study-materials';
const mark=(a:MaterialAttempt|null)=>a?String(a.feedback.earned)+' / '+a.feedback.max:'—';
const date=(a:MaterialAttempt)=>new Date(a.at).toLocaleDateString('en-IE',{timeZone:'Europe/Dublin'});
export function MaterialLearningEvidence({snapshot}:{snapshot:LegacyStudySnapshot}){
 const [refresh,setRefresh]=useState(0),[filter,setFilter]=useState('all');
 const evidence=useMemo(()=>readMaterialProgress(snapshot,Date.now()),[snapshot,refresh]);
 if(evidence.status==='unavailable')return <section className="sl-card sl-stack" aria-label="Source question progress"><h3>Source question progress</h3><p role="status">Saved study materials need recovery. No result or readiness estimate is inferred.</p></section>;
 const rows=evidence.rows.filter(r=>filter==='all'||filter==='due'&&r.due||filter==='practised'&&r.attempts.length>0||filter==='uncovered'&&!r.covered);
 return <section className="sl-card sl-stack" aria-label="Source question progress">
  <h3>Source question progress</h3>
  <p>Review saved examination, textbook and worksheet questions. Original teacher marks and AI-estimated reattempts are separate records.</p>
  <div className="sl-grid"><div><strong>{evidence.rows.length}</strong><p>Reviewed questions</p></div><div><strong>{evidence.rows.filter(r=>r.due).length}</strong><p>Eligible for practice today</p></div><div><strong>{evidence.rows.filter(r=>r.attempts.length>0).length}</strong><p>Questions with saved practice</p></div><div><strong>{evidence.rows.reduce((n,r)=>n+r.guided,0)}</strong><p>Assisted attempts</p></div></div>
  <SelectField label="Question progress filter" value={filter} options={[{id:'all',label:'All reviewed questions'},{id:'due',label:'Eligible today'},{id:'practised',label:'Previously practised'},{id:'uncovered',label:'Scope not fully covered'}]} onChange={setFilter}/>
  {rows.length===0&&<p>No questions match this view. Add reviewed study material in Study Mode.</p>}
  {rows.slice(0,100).map(row=><details key={row.question.id} className="sl-disclosure"><summary>{row.material.title} · {row.question.reference} · {!row.covered?'Scope not fully covered':row.due?'Eligible today':'Waiting for next practice'}</summary>
   <div className="sl-stack"><p>{row.question.prompt}</p>
    <div className="sl-table-scroll" role="region" aria-label="Comparison of saved marks"><table className="sl-data-table"><thead><tr><th scope="col">Original teacher mark</th><th scope="col">First unassisted estimated mark</th><th scope="col">Latest unassisted estimated mark</th></tr></thead><tbody><tr><td>{row.question.teacherMarks===null?'—':row.question.teacherMarks+' / '+row.question.maxMarks}</td><td>{mark(row.first)}</td><td>{mark(row.latest)}</td></tr></tbody></table></div>
    {row.intervalDays!==null&&<p>Current repeat interval: {row.intervalDays} day{row.intervalDays===1?'':'s'}.</p>}
    <p>{row.attempts.length} saved attempts · {row.guided} assisted · {row.other} other or unclassified.</p>
    {row.attempts.slice(-20).reverse().map(a=><details className="sl-disclosure" key={a.id}><summary>{date(a)} · {mark(a)} · {a.assistance==='cue'?'Assisted':a.assistance==='none'?'Unassisted reported':'Assistance unclassified'}{a.firstInSession?'':' · repeat in session'}</summary><ul>{a.feedback.points.map(p=><li key={p.criterion}>{p.criterion}: {p.awarded}/{p.available} · {p.feedback}</li>)}</ul><p>{a.feedback.next}</p></details>)}
   </div>
  </details>)}
  {rows.length>100&&<p>Showing the first 100 matching questions.</p>}
  {evidence.future>0&&<p role="status">{evidence.future} future-dated practice records excluded.</p>}
  <p className="sl-help">Comparisons use the earliest attempt on each Dublin calendar day, only if explicitly recorded as unassisted and first in its session. These are repeated-question estimates, not evidence of mastery of unseen exam questions.</p>
  <Button variant="outline" size="sm" onClick={()=>setRefresh(n=>n+1)}>Refresh source question progress</Button>
 </section>;
}
