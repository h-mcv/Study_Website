import {useId,useState} from 'react';
import {NativeButton,NativeInput,NativeSelect,NativeTextArea} from '../../ui/native-controls';
import {AssessmentDialog} from './AssessmentDialog';
import {jcGrades,validateResult,type ResultCommand,type ResultInput,type TopicOutcome} from './assessment-model';
import type {SavePlanner} from '../planner/PlannerWorkspace';
import {MarkedExamUpload} from './MarkedExamUpload';
import type {MarkedExamInput} from './marked-exam-model';
import type {LegacyStudySnapshot} from '../../data/legacy-snapshot';
import type {createStudyAiJson} from '../../data/study-ai-json';
import type {Sitting} from './legacy-assessment-display';

const answers=[['right','Right'],['mixed','Mixed'],['wrong','Wrong']] as const;
const bands=['90–100%','80–89%','70–79%','60–69%','50–59%','40–49%','30–39%','0–29%'];
export function LegacyAssessmentResult({examId,sitting,save,close,onSaved,snapshot,examName,saveMarkedExam,photoRequest,markedExamDemo=false,savePractice}:{snapshot:LegacyStudySnapshot;savePractice?:SavePlanner|undefined;examName:string;saveMarkedExam?:(input:MarkedExamInput)=>Promise<boolean>;photoRequest?:ReturnType<typeof createStudyAiJson>;markedExamDemo?:boolean;examId:string;sitting:Sitting;save:(command:ResultCommand)=>Promise<boolean>;close:()=>void;onSaved:()=>void}){
 const r=sitting.result,prefix=useId();
 const [kind,setKind]=useState(String(r?.markingType??''));
 const [level,setLevel]=useState<'H'|'O'>(r?.level==='O'?'O':'H');
 const [band,setBand]=useState(String(r?.band??1)),[letter,setLetter]=useState(String(r?.letter??'A')),[jc,setJc]=useState(String(r?.jcGrade??'merit'));
 const [unknown,setUnknown]=useState(r?.percentUnknown===true),[percent,setPercent]=useState(typeof r?.percent==='number'?String(r.percent):'');
 const [notes,setNotes]=useState(typeof r?.notes==='string'?r.notes:'');
 const [outcomes,setOutcomes]=useState<Record<string,TopicOutcome>>({});
 const [attachmentOpen,setAttachmentOpen]=useState(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[clearing,setClearing]=useState(false);
 const topics=sitting.topicOutcomes.filter(topic=>topic.editable);
 async function submit(clear=false){
  if(busy||attachmentOpen)return;
  if(!clear&&!kind){setError('Choose how this is graded.');return;}
  const p=unknown?null:percent.trim()?Number(percent):null;
  const input:ResultInput=kind==='lc'?{markingType:'lc',level,band:Number(band),percent:p,notes}:kind==='jc'?{markingType:'jc',jcGrade:jc,percent:p,notes}:kind==='percent'?{markingType:'percent',percent:p,notes}:{markingType:'letter',letter,percent:p,notes};
  const problem=clear?null:validateResult(input);
  if(problem){setError(problem);return;}
  const topicOutcomes=Object.entries(outcomes).map(([topicId,outcome])=>({topicId,outcome}));
  setBusy(true);setError('');
  try{
   if(await save({examId,subjectId:sitting.subjectId,result:clear?null:input,...(!clear&&topicOutcomes.length?{topicOutcomes}:{})}))onSaved();
   else setError('Save not confirmed. Review account status before retrying.');
  }catch{setError('Save could not be completed.');}finally{setBusy(false);}
 }
 return <AssessmentDialog title={sitting.subject+' result'} close={()=>{if(!attachmentOpen)close();}} busy={busy||attachmentOpen} actions={<>
  <NativeButton type="button" className="button" onClick={close} disabled={busy||attachmentOpen}>Cancel</NativeButton>
  {r&&<NativeButton type="button" className="button danger" disabled={busy||attachmentOpen} onClick={()=>clearing?void submit(true):setClearing(true)}>{clearing?'Confirm clear result':'Clear result'}</NativeButton>}
  <NativeButton type="submit" className="button primary" form={prefix+'form'} disabled={busy||clearing||attachmentOpen}>Save result</NativeButton>
 </>}><form id={prefix+'form'} className="form-grid" onSubmit={e=>{e.preventDefault();void submit();}}>
  <div className="field span-2"><label htmlFor={prefix+'kind'}>How is this graded?</label><NativeSelect id={prefix+'kind'} value={kind} onChange={e=>{setKind(e.target.value);setError('');}} disabled={busy}>
   <option value="">Choose one...</option><option value="percent">Percentage only</option><option value="letter">Letter grade</option><option value="lc">Leaving Cert (H/O)</option><option value="jc">Junior Cycle</option>
  </NativeSelect></div>
  {kind==='letter'&&<div className="field span-2"><label htmlFor={prefix+'letter'}>Grade</label><NativeSelect id={prefix+'letter'} value={letter} onChange={e=>setLetter(e.target.value)} disabled={busy}>{['A','B','C','D','E','F'].map(grade=><option key={grade}>{grade}</option>)}</NativeSelect></div>}
  {kind==='lc'&&<><div className="field"><label htmlFor={prefix+'level'}>Level</label><NativeSelect id={prefix+'level'} value={level} onChange={e=>setLevel(e.target.value==='O'?'O':'H')} disabled={busy}><option value="H">Higher</option><option value="O">Ordinary</option></NativeSelect></div>
   <div className="field"><label htmlFor={prefix+'band'}>Grade</label><NativeSelect id={prefix+'band'} value={band} onChange={e=>setBand(e.target.value)} disabled={busy}>{bands.map((range,i)=><option key={range} value={i+1}>{level}{i+1} ({range})</option>)}</NativeSelect></div></>}
  {kind==='jc'&&<div className="field span-2"><label htmlFor={prefix+'jc'}>Grade</label><NativeSelect id={prefix+'jc'} value={jc} onChange={e=>setJc(e.target.value)} disabled={busy}>{jcGrades.map(([id,label,min,max])=><option key={id} value={id}>{label} ({min}–{max}%)</option>)}</NativeSelect></div>}
  {kind&&<>
   <div className="field span-2"><label htmlFor={prefix+'pct'}>Percentage</label><div className="row"><NativeInput id={prefix+'pct'} type="number" min={0} max={100} step="any" value={unknown?'':percent} placeholder="e.g. 72" disabled={busy||unknown} onChange={e=>setPercent(e.target.value)}/>
    <NativeButton type="button" className={'button '+(unknown?'primary':'ghost')} aria-pressed={unknown} disabled={busy} onClick={()=>setUnknown(v=>!v)}>{unknown?'Unknown ✓':'Unknown'}</NativeButton></div></div>
   <div className="field span-2"><label htmlFor={prefix+'notes'}>Anything that went particularly well or badly?</label><NativeTextArea id={prefix+'notes'} value={notes} placeholder="Optional — feeds into what the AI nudges you to focus on" maxLength={5000} disabled={busy} onChange={e=>setNotes(e.target.value)}/></div>
   {!!topics.length&&<div className="field span-2"><label>How did each topic go? <span className="small">(optional)</span></label><div className="list">{topics.map(topic=><div key={topic.id} className="topic-row"><span>{topic.label}</span><div className="row">{answers.map(([value,label])=>{
    const active=(Object.hasOwn(outcomes,topic.id)?outcomes[topic.id]:topic.outcome)===value;
    return <NativeButton key={value} type="button" className={'button topic-answer '+(active?'primary':'ghost')} aria-label={label+' for '+topic.label} aria-pressed={active} disabled={busy} onClick={()=>setOutcomes(previous=>({...previous,[topic.id]:value}))}>{label}</NativeButton>;
   })}</div></div>)}</div></div>}
  </>}
  {clearing&&<div className="field span-2"><p>Clear this recorded grade?</p><NativeButton type="button" className="button" disabled={busy} onClick={()=>setClearing(false)}>Keep result</NativeButton></div>}
  {error&&<p className="span-2" role="alert">{error}</p>}
 </form>{saveMarkedExam&&<MarkedExamUpload snapshot={snapshot} save={saveMarkedExam} savePractice={savePractice} request={photoRequest} demo={markedExamDemo} disabled={busy} onPendingChange={setAttachmentOpen} context={{examId,subjectId:sitting.subjectId,title:(examName+' · '+sitting.subject).slice(0,200)}}/>}</AssessmentDialog>;
}
