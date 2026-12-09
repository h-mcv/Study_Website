import {useState} from 'react';
import {Button,Checkbox,SelectField,TextArea,TextInput} from '../../ui/controls';
import {type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {dayLabel} from '../planner/planner-model.ts';
import {gradeLabel,jcGrades,readAssessments,validateResult,type ResultInput,type ResultCommand,type TopicOutcomeCommand} from './assessment-model.ts';
import {Coursework} from './Coursework';
import {type CourseworkCommand} from './coursework-model';
import {TestEditor} from './TestEditor';
import {type TestCommand} from './test-model';
import {OfficialExamCalendar} from './OfficialExamCalendar';
import {type CalendarCommand} from './official-exam-calendar';
import {ExamSetup} from './ExamSetup';
import {type ExamSetupCommand} from './exam-setup-model';
import {type createStudyAiJson} from '../../data/study-ai-json';
type Props={snapshot:LegacyStudySnapshot;saveResult?:(command:ResultCommand)=>Promise<boolean>;saveCoursework?:(command:CourseworkCommand)=>Promise<boolean>;saveTest?:(command:TestCommand)=>Promise<boolean>;saveTopicOutcome?:(command:TopicOutcomeCommand)=>Promise<boolean>;saveExamSetup?:(command:ExamSetupCommand)=>Promise<boolean>;removeAssessment?:(id:string)=>Promise<boolean>;photoRequest?:ReturnType<typeof createStudyAiJson>;saveCalendar?:(command:CalendarCommand)=>Promise<boolean>};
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
function TopicOutcomes({exam,sitting,save}:{exam:Assessment;sitting:Sitting;save?: (command:TopicOutcomeCommand)=>Promise<boolean>}){
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 if(!sitting.topicOutcomes.length)return null;
 async function change(topicId:string,outcome:string){
  if(!save||busy||(outcome!=='right'&&outcome!=='mixed'&&outcome!=='wrong'))return;
  setBusy(true);setMessage('');
  try{setMessage(await save({examId:exam.id,subjectId:sitting.subjectId,topicId,outcome})?'Topic outcome saved.':'Save not confirmed. Review account status before retrying.');}
  catch{setMessage('Topic outcome could not be saved.');}finally{setBusy(false);}
 }
 return <div className="sl-stack"><h4>Covered topics</h4>{save&&sitting.result&&<p className="sl-help">Recording an outcome also updates the existing topic confidence using the original rules. It does not change the recorded grade.</p>}
 {sitting.topicOutcomes.map(t=><div key={t.id}>{save&&sitting.result&&sitting.editable&&t.editable?<SelectField label={'Outcome for '+t.label} options={[{id:'',label:'Not recorded',disabled:true},{id:'right',label:'Correct'},{id:'mixed',label:'Mixed'},{id:'wrong',label:'Incorrect'}]} value={t.outcome??''} disabled={busy} onChange={v=>void change(t.id,v)}/>:<p>{t.label} · {t.outcome==='right'?'Correct':t.outcome==='mixed'?'Mixed':t.outcome==='wrong'?'Incorrect':'Not recorded'}</p>}</div>)}
 {message&&<p role="status">{message}</p>}</div>;
}
export function AssessmentsView({snapshot,saveResult,saveCoursework,saveTest,saveTopicOutcome,saveExamSetup,removeAssessment,photoRequest,saveCalendar}:Props){
 const {assessments}=readAssessments(snapshot);const [editing,setEditing]=useState<{exam:string;sitting:string}|null>(null);const [removing,setRemoving]=useState(false),[removeMessage,setRemoveMessage]=useState('');
 async function remove(id:string,name:string){if(!removeAssessment||removing||!window.confirm('Delete '+name+'? Its recorded results and linked supervised study blocks will be removed. Logged study history and topic records will remain.'))return;setRemoving(true);setRemoveMessage('');try{setRemoveMessage(await removeAssessment(id)?'Assessment deleted.':'Deletion not confirmed. Review account status.');}catch{setRemoveMessage('Assessment could not be deleted.');}finally{setRemoving(false);}}
 return <section className="sl-stack" aria-label="Saved assessments"><p>Review your existing tests, examinations and coursework. {saveResult?'Result edits use the verified staging account writer.':'This backup is read-only.'}</p>
 {saveTest&&<TestEditor snapshot={snapshot} save={saveTest}/>}
 {saveExamSetup&&<ExamSetup snapshot={snapshot} save={saveExamSetup} {...(photoRequest?{photoRequest}:{})}/>}
 <div className="app-tool-grid">{['Upcoming tests','Waiting for results','Completed tests','Exams'].map(group=><section className="sl-card sl-stack" key={group}><h2>{group}</h2>{assessments.filter(a=>a.group===group).length===0?<p className="sl-help">None recorded.</p>:assessments.filter(a=>a.group===group).map(a=><div key={a.key} className="sl-stack"><strong>{a.name}</strong>{removeAssessment&&a.deletable&&<Button size="sm" variant="danger" disabled={removing||!!editing} aria-label={'Delete assessment '+a.name} onClick={()=>void remove(a.id,a.name)}>Delete assessment</Button>}<span className="sl-help">{a.start?dayLabel(a.start):'No date set'}{a.end&&a.end!==a.start?' – '+dayLabel(a.end):''}</span>{a.sittings.map(s=><div key={s.key} className="sl-card sl-stack"><strong>{s.subject}</strong><span>{[s.date?dayLabel(s.date):'',s.time,s.end].filter(Boolean).join(' · ')}</span><span>{gradeLabel(s.result)}</span>{s.notes&&<p>{s.notes}</p>}{s.result&&typeof s.result.notes==='string'&&s.result.notes&&<p>{s.result.notes}</p>}<TopicOutcomes exam={a} sitting={s} {...(saveTopicOutcome?{save:saveTopicOutcome}:{})}/>{saveResult&&s.editable&&(editing?.exam===a.key&&editing.sitting===s.key?<ResultEditor exam={a} sitting={s} save={saveResult} close={()=>setEditing(null)}/>:<Button variant="outline" onClick={()=>setEditing({exam:a.key,sitting:s.key})}>Edit {s.subject} result</Button>)}</div>)}</div>)}</section>)}</div>
 {removeMessage&&<p role="status">{removeMessage}</p>}
 <details open={new URLSearchParams(location.search).get('section')==='exams'||undefined}><summary>Official timetable and calendar export</summary><OfficialExamCalendar snapshot={snapshot} {...(saveCalendar?{save:saveCalendar}:{})}/></details>
 <Coursework snapshot={snapshot} {...(saveCoursework?{save:saveCoursework}:{})}/></section>;
}
