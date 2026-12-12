import {NativeButton} from '../../ui/native-controls';
import {useContext,useEffect,useState} from 'react';
import {ParityContext} from '../../parity/presentation';
import {Button,SelectField} from '../../ui/controls';
import {type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {dayLabel} from '../planner/planner-model.ts';
import {gradeLabel,readAssessments,type ResultCommand,type TopicOutcomeCommand} from './assessment-model.ts';
import {GradeResultEditor} from './GradeResultEditor';
import {Coursework} from './Coursework';
import {type CourseworkCommand} from './coursework-model';
import {TestEditor} from './TestEditor';
import {type TestCommand} from './test-model';
import {ExamSetup} from './ExamSetup';
import {readEditableExamSchedules,type ExamSetupCommand} from './exam-setup-model';
import {ExamSchedule} from './ExamSchedule';
import {examPoints,examPointsLabel} from './exam-points-model';
import {ExamPointsSummary} from './ExamPointsSummary';
import {variant} from '../../site';
import {OfficialExamCalendar} from './OfficialExamCalendar';
import type {CalendarCommand} from './official-exam-calendar';
import {PrepProjects} from '../exam-prep/PrepProjects';
import type {PrepProjectSave} from '../exam-prep/prep-projects';
import {type createStudyAiJson} from '../../data/study-ai-json';
type Props={snapshot:LegacyStudySnapshot;saveCalendar?:(command:CalendarCommand)=>Promise<boolean>;onCalendarPendingChange?:((pending:boolean)=>void)|undefined;savePrepProject?:PrepProjectSave;onPrepProjectPendingChange?:((pending:boolean)=>void)|undefined;saveResult?:(command:ResultCommand)=>Promise<boolean>;saveCoursework?:(command:CourseworkCommand)=>Promise<boolean>;saveTest?:(command:TestCommand)=>Promise<boolean>;saveTopicOutcome?:(command:TopicOutcomeCommand)=>Promise<boolean>;saveExamSetup?:(command:ExamSetupCommand)=>Promise<boolean>;removeAssessment?:(id:string)=>Promise<boolean>;photoRequest?:ReturnType<typeof createStudyAiJson>;onGradePendingChange?:((pending:boolean)=>void)|undefined};
type Assessment=ReturnType<typeof readAssessments>['assessments'][number];
type Sitting=Assessment['sittings'][number];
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
export function AssessmentsView({snapshot,saveResult,saveCoursework,saveTest,saveTopicOutcome,saveExamSetup,removeAssessment,photoRequest,onGradePendingChange,savePrepProject,onPrepProjectPendingChange,saveCalendar,onCalendarPendingChange}:Props){
 const parity=!!useContext(ParityContext);const [manage,setManage]=useState(false);
 const {assessments}=readAssessments(snapshot);const [editing,setEditing]=useState<{exam:string;sitting:string}|null>(null);const [removing,setRemoving]=useState(false),[removeMessage,setRemoveMessage]=useState('');
 const [testPending,setTestPending]=useState(false),[examPending,setExamPending]=useState(false),[courseworkPending,setCourseworkPending]=useState(false);
 const pending=editing!==null||removing||testPending||examPending||courseworkPending;
 const [scheduleId,setScheduleId]=useState<string|null>(null),[requestedExam,setRequestedExam]=useState<{id:string;step:0|2;sequence:number}|null>(null);
 const editableSchedules=saveExamSetup?readEditableExamSchedules(snapshot):[];
 const scheduleEditable=!!scheduleId&&editableSchedules.some(item=>item.existingId===scheduleId);
 function editSchedule(id:string,step:0|2){if(pending||!editableSchedules.some(item=>item.existingId===id))return;setScheduleId(null);setManage(true);setRequestedExam(old=>({id,step,sequence:(old?.sequence??0)+1}));}
 useEffect(()=>{onGradePendingChange?.(pending);return()=>onGradePendingChange?.(false);},[pending,onGradePendingChange]);
 async function remove(id:string,name:string){if(!removeAssessment||removing||!window.confirm('Delete '+name+'? Its recorded results and linked supervised study blocks will be removed. Logged study history and topic records will remain.'))return;setRemoving(true);setRemoveMessage('');try{setRemoveMessage(await removeAssessment(id)?'Assessment deleted.':'Deletion not confirmed. Review account status.');}catch{setRemoveMessage('Assessment could not be deleted.');}finally{setRemoving(false);}}
 function groupSection(group:string){
  const found=assessments.filter(a=>a.group===group);
  const items=group==='Completed tests'&&parity?[...found].reverse():found;
  const empty:Record<string,string>={'Upcoming tests':'No upcoming tests.','Waiting for results':'No tests are waiting for results.','Completed tests':'No completed tests yet.','Exams':"Add the real exams you're building up to — Christmas/Summer exams, Mocks, JC/LC."};
  return <section className={parity?'card side-note parity-assessment-group':'sl-card sl-stack'} key={group} aria-label={group}>
    <div className={parity?'section-title':'sl-row'}><h2>{group}</h2>{parity&&<span className="count">{items.length}</span>}</div>
    {!items.length?<p className={parity?'empty':'sl-help'}>{parity?empty[group]:'None recorded.'}</p>:items.map(a=>{
      const points=variant==='lc'?examPoints(snapshot,a.id):null;
      const dates=(a.start?dayLabel(a.start):'No date set')+(a.end&&a.end!==a.start?' – '+dayLabel(a.end):'');
      const body=<>{points&&<ExamPointsSummary result={points}/>}{group==='Exams'&&a.deletable&&a.start&&a.end&&a.start<=a.end&&<Button variant="outline" disabled={pending} onClick={()=>setScheduleId(a.id)}>View exam timetable {a.name}</Button>}{removeAssessment&&a.deletable&&<Button size="sm" variant="danger" disabled={removing||!!editing} aria-label={'Delete assessment '+a.name} onClick={()=>void remove(a.id,a.name)}>Delete assessment</Button>}{a.sittings.map(s=><div key={s.key} className="sl-card sl-stack"><strong>{s.subject}</strong><span>{[s.date?dayLabel(s.date):'',s.time,s.end].filter(Boolean).join(' · ')}</span><span>{gradeLabel(s.result)}</span>{s.notes&&<p>{s.notes}</p>}{s.result&&typeof s.result.notes==='string'&&s.result.notes&&<p>{s.result.notes}</p>}<TopicOutcomes exam={a} sitting={s} {...(saveTopicOutcome?{save:saveTopicOutcome}:{})}/>{saveResult&&s.editable&&(editing?.exam===a.key&&editing.sitting===s.key?<GradeResultEditor title={'Edit '+s.subject+' result'} result={s.result} save={result=>saveResult({examId:a.id,subjectId:s.subjectId,result})} close={()=>setEditing(null)}/>:<Button variant="outline" disabled={editing!==null} onClick={()=>setEditing({exam:a.key,sitting:s.key})}>Edit {s.subject} result</Button>)}</div>)}</>;
      return parity?<details className="parity-assessment-row" key={a.key}><summary><span><strong>{a.name}</strong><span className="small">{dates} · {a.sittings.length} subject{a.sittings.length===1?'':'s'}</span>{group==='Exams'&&a.sittings.map(s=><span className="small" key={s.key}>{[s.subject,s.date?dayLabel(s.date):'',s.time,s.end].filter(Boolean).join(' · ')}</span>)}</span>{points&&<span className={'pill'+(points.status==='ready'?' good':'')}>{examPointsLabel(points)}</span>}{group==='Completed tests'&&<span className="pill good">{gradeLabel(a.sittings[0]?.result??null)}</span>}</summary><div className="sl-stack parity-assessment-detail">{body}</div></details>:<div key={a.key} className="sl-stack"><strong>{a.name}</strong><span className="sl-help">{dates}</span>{body}</div>;
    })}
  </section>;
 }
 return <section className={parity?'parity-landing parity-assessments sl-stack':'sl-stack'} aria-label="Saved assessments">
 {parity?<><div className="page-header"><p className="muted">Everything you're being assessed on, from class tests to state exams.</p>{(saveTest||saveExamSetup)&&<NativeButton type="button" className="button primary" aria-expanded={manage} disabled={testPending||examPending} onClick={()=>setManage(v=>!v)}>＋ Add a test or exam</NativeButton>}</div><div hidden={!manage}>{saveTest&&<TestEditor snapshot={snapshot} save={saveTest} onPendingChange={setTestPending}/>}
 {saveExamSetup&&<ExamSetup key={requestedExam?.sequence??0} initialExamId={requestedExam?.id} initialStep={requestedExam?.step} snapshot={snapshot} save={saveExamSetup} onPendingChange={setExamPending} {...(photoRequest?{photoRequest}:{})}/>}</div><div className="tests-exams-columns"><div className="tests-exams-column">{groupSection('Upcoming tests')}{groupSection('Waiting for results')}{groupSection('Completed tests')}</div><div className="tests-exams-column">{groupSection('Exams')}</div></div></>:<><p>Review your existing tests, examinations and coursework. {saveResult?'Result edits save to your verified account.':'This backup is read-only.'}</p><OfficialExamCalendar snapshot={snapshot} {...(saveCalendar?{save:saveCalendar}:{})} onPendingChange={onCalendarPendingChange}/>{saveTest&&<TestEditor snapshot={snapshot} save={saveTest} onPendingChange={setTestPending}/>}
 {saveExamSetup&&<ExamSetup key={requestedExam?.sequence??0} initialExamId={requestedExam?.id} initialStep={requestedExam?.step} snapshot={snapshot} save={saveExamSetup} onPendingChange={setExamPending} {...(photoRequest?{photoRequest}:{})}/>}<div className="app-tool-grid">{['Upcoming tests','Waiting for results','Completed tests','Exams'].map(groupSection)}</div></>}
 {scheduleId&&<ExamSchedule key={scheduleId} snapshot={snapshot} examId={scheduleId} close={()=>setScheduleId(null)} {...(scheduleEditable&&!pending?{onEdit:()=>editSchedule(scheduleId,0),onAddStudy:()=>editSchedule(scheduleId,2)}:{})}/>}
 {removeMessage&&<p role="status">{removeMessage}</p>}
 <Coursework snapshot={snapshot} onPendingChange={setCourseworkPending} {...(saveCoursework?{save:saveCoursework}:{})}/><PrepProjects snapshot={snapshot} {...(savePrepProject?{save:savePrepProject}:{})} onPendingChange={onPrepProjectPendingChange}/>{parity&&<OfficialExamCalendar snapshot={snapshot} {...(saveCalendar?{save:saveCalendar}:{})} onPendingChange={onCalendarPendingChange}/>}</section>;
}
