import {useState} from 'react';
import {NativeButton,NativeInput,NativeSelect} from '../../ui/native-controls';
import {type LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {AssessmentDialog,WizardStep} from './AssessmentDialog';
import {wizardSubjects} from './AssessmentTopicPicker';
import {currentSchoolYear,historicalYearGroups,schoolYearLabel,type HistoricalResultsInput,type HistoricalResultRow} from './historical-results';
type Draft={id:string;kind:'test'|'exam';schoolYear:number;yearGroup:string;percent:string;name:string};
function blank(previous?:Draft):Draft{return {id:crypto.randomUUID(),kind:previous?.kind??'exam',schoolYear:previous?.schoolYear??currentSchoolYear()-1,yearGroup:previous?.yearGroup??'',percent:'',name:''};}
export function HistoricalResultsWizard({snapshot,save,close,back}:{snapshot:LegacyStudySnapshot;save:(input:HistoricalResultsInput)=>Promise<boolean>;close:()=>void;back:()=>void}){
 const [subject,setSubject]=useState(''),[rows,setRows]=useState<Draft[]>(()=>[blank()]),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const subjects=wizardSubjects(snapshot),name=subjects.find(s=>s.id===subject)?.label??'Subject';
 function patch(id:string,change:Partial<Draft>){setRows(old=>old.map(r=>r.id===id?{...r,...change}:r));setError('');}
 const valid=rows.every(r=>r.percent.trim()&&Number.isFinite(Number(r.percent))&&Number(r.percent)>=0&&Number(r.percent)<=100);
 function cancel(){if(!rows.some(r=>r.percent.trim())||window.confirm('Discard unsaved historical results?'))close();}
 async function submit(){if(!valid||busy||!subject)return;setBusy(true);setError('');try{const input:HistoricalResultsInput={subjectId:subject,rows:rows.map(({id:_id,percent,...r}):HistoricalResultRow=>({...r,percent:Number(percent)}))};if(await save(input))close();else setError('Results were not confirmed saved. Check your account and try again.');}catch{setError('Could not save results.');}finally{setBusy(false);}}
 if(!subject)return <AssessmentDialog title="Add past results" close={cancel} actions={<NativeButton type="button" className="button ghost" onClick={back}>← Back</NativeButton>}><WizardStep symbol="📚" title="Which subject?"><div className="type-picker">{subjects.map(s=><NativeButton key={s.id} type="button" className="type-option" onClick={()=>setSubject(s.id)}>{s.label}</NativeButton>)}</div>{!subjects.length&&<p>No subjects available. Add a class first.</p>}</WizardStep></AssessmentDialog>;
 return <AssessmentDialog title={'Past results · '+name} close={cancel} wide busy={busy} actions={<><NativeButton type="button" className="button ghost" disabled={busy} onClick={()=>{if(!rows.some(r=>r.percent.trim())||window.confirm('Discard this subject’s unsaved entries?')){setSubject('');setRows([blank()]);}}}>← Back</NativeButton><NativeButton type="button" className="button primary" disabled={busy||!valid} onClick={()=>void submit()}>Save {rows.length} result{rows.length===1?'':'s'}</NativeButton></>}>
 <p className="small">Add previous results for {name}. These are historical percentages, not timetable events. Exact dates are unknown.</p>
 <div className="past-result-list">{rows.map((r,i)=><div className="card section past-result-row" key={r.id}><div className="row past-result-row-head"><strong>Result {i+1}</strong><NativeButton type="button" className="button ghost danger" aria-label={'Remove result '+(i+1)} disabled={busy||rows.length===1} onClick={()=>setRows(old=>old.filter(x=>x.id!==r.id))}>×</NativeButton></div><div className="form-grid">
 <div className="field"><label htmlFor={r.id+'kind'}>Test or exam</label><NativeSelect id={r.id+'kind'} value={r.kind} disabled={busy} onChange={e=>patch(r.id,{kind:e.target.value==='test'?'test':'exam'})}><option value="test">Test</option><option value="exam">Exam</option></NativeSelect></div>
 <div className="field"><label htmlFor={r.id+'year'}>School year</label><NativeSelect id={r.id+'year'} value={r.schoolYear} disabled={busy} onChange={e=>patch(r.id,{schoolYear:Number(e.target.value)})}>{Array.from({length:13},(_,n)=>currentSchoolYear()-n).map(y=><option value={y} key={y}>{schoolYearLabel(y)}</option>)}</NativeSelect></div>
 <div className="field"><label htmlFor={r.id+'group'}>Class year (optional)</label><NativeSelect id={r.id+'group'} value={r.yearGroup} disabled={busy} onChange={e=>patch(r.id,{yearGroup:e.target.value})}><option value="">Not specified</option>{historicalYearGroups.map(y=><option key={y}>{y}</option>)}</NativeSelect></div>
 <div className="field"><label htmlFor={r.id+'pct'}>Percentage</label><NativeInput id={r.id+'pct'} type="number" min={0} max={100} step="any" value={r.percent} disabled={busy} placeholder="e.g. 82" onChange={e=>patch(r.id,{percent:e.target.value})}/></div>
 <div className="field span-2"><label htmlFor={r.id+'name'}>Name (optional)</label><NativeInput id={r.id+'name'} value={r.name} maxLength={120} disabled={busy} placeholder="e.g. Christmas exam" onChange={e=>patch(r.id,{name:e.target.value})}/></div></div></div>)}</div>
 <NativeButton type="button" className="button" disabled={busy||rows.length>=100} onClick={()=>setRows(old=>[...old,blank(old.at(-1))])}>＋ Add another result</NativeButton>{error&&<p role="alert">{error}</p>}
 </AssessmentDialog>;
}
