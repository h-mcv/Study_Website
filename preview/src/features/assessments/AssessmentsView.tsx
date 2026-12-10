import {useEffect,useState} from 'react';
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
import {type ExamSetupCommand} from './exam-setup-model';
import {OfficialExamCalendar} from './OfficialExamCalendar';
import type {CalendarCommand} from './official-exam-calendar';
import {PrepProjects} from '../exam-prep/PrepProjects';
import type {PrepProjectSave} from '../exam-prep/prep-projects';
import {type createStudyAiJson} from '../../data/study-ai-json';
type Props={snapshot:LegacyStudySnapshot;revision?:string|undefined;onAssessmentDraftPendingChange?:((pending:boolean)=>void)|undefined;saveCalendar?:(command:CalendarCommand)=>Promise<boolean>;onCalendarPendingChange?:((pending:boolean)=>void)|undefined;savePrepProject?:PrepProjectSave;onPrepProjectPendingChange?:((pending:boolean)=>void)|undefined;saveResult?:(command:ResultCommand)=>Promise<boolean>;saveCoursework?:(command:CourseworkCommand)=>Promise<boolean>;saveTest?:(command:TestCommand)=>Promise<boolean>;saveTopicOutcome?:(command:TopicOutcomeCommand)=>Promise<boolean>;saveExamSetup?:(command:ExamSetupCommand)=>Promise<boolean>;removeAssessment?:(id:string)=>Promise<boolean>;photoRequest?:ReturnType<typeof createStudyAiJson>;onGradePendingChange?:((pending:boolean)=>void)|undefined};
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
export function AssessmentsView({snapshot,revision,onAssessmentDraftPendingChange,saveResult,saveCoursework,saveTest,saveTopicOutcome,saveExamSetup,removeAssessment,photoRequest,onGradePendingChange,savePrepProject,onPrepProjectPendingChange,saveCalendar,onCalendarPendingChange}:Props){
 const {assessments}=readAssessments(snapshot);const [editing,setEditing]=useState<{exam:string;sitting:string}|null>(null);const [removing,setRemoving]=useState(false),[removeMessage,setRemoveMessage]=useState('');
 const [examPending,setExamPending]=useState(false),[testPending,setTestPending]=useState(false),[courseworkPending,setCourseworkPending]=useState(false);
 const draftPending=examPending||testPending||courseworkPending;
 useEffect(()=>{onAssessmentDraftPendingChange?.(draftPending);return()=>onAssessmentDraftPendingChange?.(false);},[draftPending,onAssessmentDraftPendingChange]);
 useEffect(()=>{onGradePendingChange?.(editing!==null);return()=>onGradePendingChange?.(false);},[editing,onGradePendingChange]);
 async function remove(id:string,name:string){if(!removeAssessment||removing||draftPending||!window.confirm('Delete '+name+'? Its recorded results and linked supervised study blocks will be removed. Logged study history and topic records will remain.'))return;setRemoving(true);setRemoveMessage('');try{setRemoveMessage(await removeAssessment(id)?'Assessment deleted.':'Deletion not confirmed. Review account status.');}catch{setRemoveMessage('Assessment could not be deleted.');}finally{setRemoving(false);}}
 return <section className="sl-stack" aria-label="Saved assessments"><p>Review your existing tests, examinations and coursework. {saveResult?'Result edits use the verified staging account writer.':'This backup is read-only.'}</p>
 <OfficialExamCalendar snapshot={snapshot} {...(saveCalendar?{save:saveCalendar}:{})} onPendingChange={onCalendarPendingChange}/>
 {saveTest&&<TestEditor snapshot={snapshot} save={saveTest} revision={revision} onPendingChange={setTestPending} blocked={examPending||courseworkPending||editing!==null}/>}
 {saveExamSetup&&<ExamSetup snapshot={snapshot} save={saveExamSetup} revision={revision} onPendingChange={setExamPending} blocked={testPending||courseworkPending||editing!==null} {...(photoRequest?{photoRequest}:{})}/>}
 <div className="app-tool-grid">{['Upcoming tests','Waiting for results','Completed tests','Exams'].map(group=><section className="sl-card sl-stack" key={group}><h2>{group}</h2>{assessments.filter(a=>a.group===group).length===0?<p className="sl-help">None recorded.</p>:assessments.filter(a=>a.group===group).map(a=><div key={a.key} className="sl-stack"><strong>{a.name}</strong>{removeAssessment&&a.deletable&&<Button size="sm" variant="danger" disabled={removing||!!editing||draftPending} aria-label={'Delete assessment '+a.name} onClick={()=>void remove(a.id,a.name)}>Delete assessment</Button>}<span className="sl-help">{a.start?dayLabel(a.start):'No date set'}{a.end&&a.end!==a.start?' – '+dayLabel(a.end):''}</span>{a.sittings.map(s=><div key={s.key} className="sl-card sl-stack"><strong>{s.subject}</strong><span>{[s.date?dayLabel(s.date):'',s.time,s.end].filter(Boolean).join(' · ')}</span><span>{gradeLabel(s.result)}</span>{s.notes&&<p>{s.notes}</p>}{s.result&&typeof s.result.notes==='string'&&s.result.notes&&<p>{s.result.notes}</p>}<TopicOutcomes exam={a} sitting={s} {...(saveTopicOutcome&&!draftPending?{save:saveTopicOutcome}:{})}/>{saveResult&&s.editable&&(editing?.exam===a.key&&editing.sitting===s.key?<GradeResultEditor title={'Edit '+s.subject+' result'} result={s.result} save={result=>saveResult({examId:a.id,subjectId:s.subjectId,result})} close={()=>setEditing(null)}/>:<Button variant="outline" disabled={editing!==null||draftPending} onClick={()=>setEditing({exam:a.key,sitting:s.key})}>Edit {s.subject} result</Button>)}</div>)}</div>)}</section>)}</div>
 {removeMessage&&<p role="status">{removeMessage}</p>}
 <Coursework snapshot={snapshot} revision={revision} onPendingChange={setCourseworkPending} blocked={examPending||testPending||editing!==null} {...(saveCoursework?{save:saveCoursework}:{})}/><PrepProjects snapshot={snapshot} {...(savePrepProject?{save:savePrepProject}:{})} onPendingChange={onPrepProjectPendingChange}/></section>;
}
