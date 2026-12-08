import {useState} from 'react';
import {Button,Checkbox,SelectField,TextArea,TextInput} from '../../ui/controls';
import {type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {dayLabel} from '../planner/planner-model.ts';
import {gradeLabel,jcGrades,readAssessments,validateResult,type ResultInput,type ResultCommand} from './assessment-model.ts';
type Props={snapshot:LegacyStudySnapshot;saveResult?:(command:ResultCommand)=>Promise<boolean>};
type Assessment=ReturnType<typeof readAssessments>['assessments'][number];
type Sitting=Assessment['sittings'][number];
function ResultEditor({exam,sitting,save,close}:{exam:Assessment;sitting:Sitting;save:(command:ResultCommand)=>Promise<boolean>;close:()=>void}){
 const r=sitting.result;const [kind,setKind]=useState(String(r?.markingType??'letter'));
 const [level,setLevel]=useState(r?.level==='O'?'O':'H'),[band,setBand]=useState(String(r?.band??1)),[letter,setLetter]=useState(String(r?.letter??'A')),[jc,setJc]=useState(String(r?.jcGrade??'merit'));
 const [unknown,setUnknown]=useState(typeof r?.percent!=='number'),[percent,setPercent]=useState(typeof r?.percent==='number'?String(r.percent):''),[notes,setNotes]=useState(typeof r?.notes==='string'?r.notes:'');
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[clearing,setClearing]=useState(false);
 async function submit(clear=false){
  if(busy)return;
  const p=unknown?null:percent.trim()?Number(percent):NaN;
  const input:ResultInput=kind==='lc'?{markingType:'lc',level:level==='O'?'O':'H',band:Number(band),percent:p,notes}:kind==='jc'?{markingType:'jc',jcGrade:jc,percent:p,notes}:{markingType:'letter',letter,percent:p,notes};
  const problem=clear?null:validateResult(input);if(problem){setError(problem);return;}
  setBusy(true);setError('');try{if(await save({examId:exam.id,subjectId:sitting.subjectId,result:clear?null:input}))close();else setError('Save not confirmed. Review account status before retrying.');}catch{setError('Save could not be completed.');}finally{setBusy(false);}
 }
 return <form className="sl-card sl-stack" onSubmit={e=>{e.preventDefault();void submit();}}><h3>Edit {sitting.subject} result</h3>
 <SelectField label="Marking type" options={[{id:'letter',label:'Letter grade'},{id:'lc',label:'Leaving Certificate'},{id:'jc',label:'Junior Cycle'}]} value={kind} onChange={setKind} disabled={busy}/>
 {kind==='lc'?<><SelectField label="Level" options={[{id:'H',label:'Higher'},{id:'O',label:'Ordinary'}]} value={level} onChange={setLevel} disabled={busy}/><SelectField label="Grade" options={Array.from({length:8},(_,i)=>({id:String(i+1),label:level+(i+1)}))} value={band} onChange={setBand} disabled={busy}/></>:kind==='jc'?<SelectField label="Grade" options={jcGrades.map(g=>({id:g[0],label:g[1]}))} value={jc} onChange={setJc} disabled={busy}/>:<SelectField label="Grade" options={['A','B','C','D','E','F'].map(id=>({id,label:id}))} value={letter} onChange={setLetter} disabled={busy}/>}
 <Checkbox label="Percentage unknown" checked={unknown} onChange={setUnknown} disabled={busy}/><TextInput label="Percentage" type="number" min={0} max={100} step="any" value={percent} onChange={e=>setPercent(e.target.value)} disabled={busy||unknown} required={!unknown}/><TextArea label="Result notes" value={notes} onChange={e=>setNotes(e.target.value)} maxLength={5000} disabled={busy}/>
 {error&&<p role="alert">{error}</p>}<div className="sl-row"><Button type="submit" disabled={busy||clearing}>Save result</Button><Button variant="outline" disabled={busy} onClick={close}>Cancel</Button>{r&&!clearing&&<Button variant="danger" disabled={busy} onClick={()=>setClearing(true)}>Clear result</Button>}</div>
 {clearing&&<div className="sl-stack"><p>Clear this recorded grade? Existing logged study work will be retained.</p><Button variant="danger" disabled={busy} onClick={()=>void submit(true)}>Confirm clear result</Button><Button variant="outline" disabled={busy} onClick={()=>setClearing(false)}>Keep result</Button></div>}</form>;
}
export function AssessmentsView({snapshot,saveResult}:Props){
 const {assessments,coursework}=readAssessments(snapshot);const [editing,setEditing]=useState<{exam:string;sitting:string}|null>(null);
 return <section className="sl-stack" aria-label="Saved assessments"><p>Review your existing tests, examinations and coursework. {saveResult?'Result edits use the verified staging account writer.':'This backup is read-only.'}</p>
 <div className="app-tool-grid">{['Upcoming tests','Waiting for results','Completed tests','Exams'].map(group=><section className="sl-card sl-stack" key={group}><h2>{group}</h2>{assessments.filter(a=>a.group===group).length===0?<p className="sl-help">None recorded.</p>:assessments.filter(a=>a.group===group).map(a=><div key={a.key} className="sl-stack"><strong>{a.name}</strong><span className="sl-help">{a.start?dayLabel(a.start):'No date set'}{a.end&&a.end!==a.start?' – '+dayLabel(a.end):''}</span>{a.sittings.map(s=><div key={s.key} className="sl-card sl-stack"><strong>{s.subject}</strong><span>{[s.date?dayLabel(s.date):'',s.time,s.end].filter(Boolean).join(' · ')}</span><span>{gradeLabel(s.result)}</span>{s.notes&&<p>{s.notes}</p>}{s.result&&typeof s.result.notes==='string'&&s.result.notes&&<p>{s.result.notes}</p>}{saveResult&&s.editable&&(editing?.exam===a.key&&editing.sitting===s.key?<ResultEditor exam={a} sitting={s} save={saveResult} close={()=>setEditing(null)}/>:<Button variant="outline" onClick={()=>setEditing({exam:a.key,sitting:s.key})}>Edit {s.subject} result</Button>)}</div>)}</div>)}</section>)}</div>
 <section className="sl-card sl-stack"><h2>Exam tasks and coursework</h2>{coursework.length===0?<p>None recorded.</p>:coursework.map(t=><div className="sl-card sl-stack" key={t.key}><strong>{t.title}</strong><span>{[t.subject,t.date?dayLabel(t.date):'No deadline',t.done?'Complete':'Incomplete'].filter(Boolean).join(' · ')}</span>{t.milestones.length>0&&<><progress max={t.milestones.length} value={t.milestones.filter(m=>m.done).length}/><ul>{t.milestones.map((m,i)=><li key={i}>{m.done?'✓ ':''}{m.label}</li>)}</ul></>}</div>)}</section></section>;
}
