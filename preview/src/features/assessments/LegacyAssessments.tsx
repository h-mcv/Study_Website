import {useEffect,useState} from 'react';
import {NativeButton} from '../../ui/native-controls';
import {variant} from '../../site';
import {PrepProjects} from '../exam-prep/PrepProjects';
import {AssessmentDialog} from './AssessmentDialog';
import {readAssessments} from './assessment-model';
import {examPoints,examPointsLabel} from './exam-points-model';
import {readEditableExamSchedules} from './exam-setup-model';
import {readEditableTests} from './test-model';
import {assessmentDate,sittingPassed,type Assessment,type Sitting} from './legacy-assessment-display';
import {LegacyAssessmentSchedule} from './LegacyAssessmentSchedule';
import {LegacyAssessmentResult} from './LegacyAssessmentResult';
import {LegacyAssessmentTest} from './LegacyAssessmentTest';
import {LegacyAssessmentWizard} from './LegacyAssessmentWizard';
import {LegacyCoursework} from './LegacyCoursework';
import {completedExam,ExamPeriodReview} from './ExamPeriodReview';
import {schoolYearLabel} from './historical-results';
import type {AssessmentProps} from './AssessmentsView';

type Screen={kind:'info'|'new'}|{kind:'test'|'editTest'|'editExam'|'study'|'exam'|'review'|'schedule';key:string}|{kind:'result';key:string;subjectId:string};
const modalIdentity=(a:Assessment)=>a.deletable?'id:'+a.id:'row:'+a.key;
const empty={'Completed exams':'No completed exam periods yet.','Past results':'No historical results yet.','Upcoming tests':'No upcoming tests.','Waiting for results':'No tests are waiting for results.','Completed tests':'No completed tests yet.','Exams':"Add the real exams you're building up to — Christmas/Summer exams, Mocks, JC/LC."};
export function LegacyAssessments({snapshot,saveTest,saveExamSetup,saveEvent,saveResult,saveCoursework,removeAssessment,photoRequest,saveMarkedExam,markedExamDemo,saveHistoricalResults,onGradePendingChange,savePrepProject,onPrepProjectPendingChange,searchTarget}:AssessmentProps&{searchTarget?:{kind:'test'|'exam';id:string;close:()=>void}}){
 const {assessments}=readAssessments(snapshot);
 const [screen,setScreen]=useState<Screen|null>(()=>searchTarget?{kind:searchTarget.kind,key:'id:'+searchTarget.id}:null);
 const [removing,setRemoving]=useState(false),[courseworkPending,setCourseworkPending]=useState(false),[message,setMessage]=useState('');
 const pending=!!screen||removing||courseworkPending;
 useEffect(()=>{onGradePendingChange?.(pending);return()=>onGradePendingChange?.(false);},[pending,onGradePendingChange]);
 const editTests=saveTest?readEditableTests(snapshot):[];
 const editExams=saveExamSetup?readEditableExamSchedules(snapshot):[];
 const current=screen&&'key' in screen?assessments.find(a=>modalIdentity(a)===screen.key):undefined;
 const test=screen?.kind==='editTest'?editTests.find(t=>t.id===current?.id):undefined;
 const exam=screen?.kind==='editExam'||screen?.kind==='study'?editExams.find(e=>e.existingId===current?.id):undefined;
 const close=()=>{setScreen(null);searchTarget?.close();};
 function openResult(a:Assessment,s:Sitting){setScreen({kind:'result',key:modalIdentity(a),subjectId:s.subjectId});}
 function open(a:Assessment){
  if(a.group==='Exams'){setScreen({kind:completedExam(a)?'review':'exam',key:modalIdentity(a)});return;}
  const sitting=a.sittings[0];
  if(!sitting)return;
  if((a.historical||sitting.result||sittingPassed(sitting))&&sitting.editable&&saveResult)openResult(a,sitting);
  else setScreen({kind:'test',key:modalIdentity(a)});
 }
 async function remove(a:Assessment){
  if(!removeAssessment||removing||!window.confirm('Delete '+a.name+'? Its recorded results and linked supervised study blocks will be removed.'))return;
  setRemoving(true);setMessage('');
  try{setMessage(await removeAssessment(a.id)?'Assessment deleted.':'Deletion not confirmed. Review account status.');}
  catch{setMessage('Assessment could not be deleted.');}finally{setRemoving(false);}
 }
 function group(title:keyof typeof empty){
  const found=assessments.filter(a=>title==='Completed exams'?completedExam(a):title==='Exams'?a.group==='Exams'&&!completedExam(a):a.group===title),items=title==='Completed tests'||title==='Completed exams'||title==='Past results'?[...found].reverse():found;
  return <section className="card side-note parity-assessment-group" aria-label={title}>
   <div className="section-title"><h2>{title}</h2>{title==='Exams'?<NativeButton className="button icon assessment-info" type="button" aria-label="How exam study time works" onClick={()=>setScreen({kind:'info'})}>ⓘ</NativeButton>:<span className="count">{items.length}</span>}</div>
   <div className="holiday-list">{items.length?items.map(a=>{
    const points=variant==='lc'?examPoints(snapshot,a.id,completedExam(a)):null;
    const dates=a.historical&&a.schoolYear!==null?schoolYearLabel(a.schoolYear)+(a.yearGroup?' · '+a.yearGroup:''):a.start&&a.end?assessmentDate(a.start)+(a.end!==a.start?' – '+assessmentDate(a.end):''):'No date set';
    const noteCount=a.sittings.filter(s=>s.notes).length;
    return <div key={a.key} className="holiday-row" onClick={()=>open(a)}>
     <NativeButton type="button" className="assessment-row-open" onClick={event=>{event.stopPropagation();open(a);}} disabled={removing||a.group!=='Exams'&&!a.sittings.length}>
      <strong>{a.name}</strong><span>{dates} · {a.sittings.length} subject{a.sittings.length===1?'':'s'}{title==='Exams'&&noteCount?' · '+noteCount+' with notes':''}</span>
      {title==='Completed exams'&&<div className="small">All results submitted · Open exam review</div>}{title==='Past results'&&<div className="small">{a.sittings[0]?.subject} · {typeof a.sittings[0]?.result?.percent==='number'?a.sittings[0].result.percent+'%':'—'}</div>}{title==='Exams'&&a.sittings.length>0&&<div className="small">{a.sittings.map(s=><div key={s.key}>{s.officialSessions.length?s.officialSessions.map(p=><div key={p.id}>{p.title} · {assessmentDate(p.date)} · {p.start}–{p.end}</div>):<>{s.subject} · {assessmentDate(s.date)} · {s.time||'—'}{s.end?'–'+s.end:''}</>}</div>)}</div>}
     </NativeButton>
     {a.group!=='Exams'&&editTests.some(t=>t.id===a.id)&&<NativeButton type="button" className="button ghost" disabled={removing} aria-label={'Edit test '+a.name} onClick={event=>{event.stopPropagation();setScreen({kind:'editTest',key:modalIdentity(a)});}}>Edit</NativeButton>}
     {points&&<span className={'pill'+(points.status==='ready'?' good':'')}>{examPointsLabel(points)}</span>}
     {removeAssessment&&a.deletable&&!a.official&&<NativeButton type="button" className="button ghost danger" aria-label={'Delete '+a.name} disabled={removing} onClick={event=>{event.stopPropagation();void remove(a);}}>×</NativeButton>}
    </div>;
   }):<p className="empty">{empty[title]}</p>}</div>
  </section>;
 }
 const currentSitting=current&&screen?.kind==='result'?current.sittings.find(s=>s.subjectId===screen.subjectId&&s.editable):undefined;
 const dialogs=<>
  {screen?.kind==='info'&&<AssessmentDialog title="How exam study time works" close={close} actions={<NativeButton type="button" className="button" onClick={close}>Close</NativeButton>}><p>Add an exam and its subjects get extra weight in your study blocks as it gets closer, tapering off to light review in exam week.</p></AssessmentDialog>}
  {current&&screen?.kind==='test'&&current.sittings[0]&&<LegacyAssessmentTest snapshot={snapshot} sitting={current.sittings[0]} close={close} {...(editTests.some(t=>t.id===current.id)?{edit:()=>setScreen({kind:'editTest',key:modalIdentity(current)})}:{})} {...(saveResult&&current.sittings[0].editable?{enterResult:()=>openResult(current,current.sittings[0]!)}:{})}/>}
  {current&&(screen?.kind==='exam'||screen?.kind==='schedule')&&<LegacyAssessmentSchedule snapshot={snapshot} assessment={current} close={()=>{if(screen.kind==='schedule'&&completedExam(current))setScreen({kind:'review',key:modalIdentity(current)});else close();}} {...(current.deletable&&saveEvent?{saveEvent}:{})} {...(editExams.some(e=>e.existingId===current.id)?{edit:()=>setScreen({kind:'editExam',key:modalIdentity(current)}),addStudy:()=>setScreen({kind:'study',key:modalIdentity(current)})}:{})} {...(saveResult?{openResult:s=>openResult(current,s)}:{})}/>}
  {current&&currentSitting&&screen?.kind==='result'&&saveResult&&<LegacyAssessmentResult key={current.id+':'+currentSitting.subjectId} examId={current.id} sitting={currentSitting} snapshot={snapshot} examName={current.name} save={saveResult} savePractice={saveEvent} {...(saveMarkedExam?{saveMarkedExam}:{})} {...(photoRequest?{photoRequest}:{})} markedExamDemo={markedExamDemo===true} close={()=>{if(completedExam(current))setScreen({kind:'review',key:modalIdentity(current)});else close();}} onSaved={()=>{if(current.historical)close();else setScreen({kind:current.group==='Exams'?'review':'test',key:modalIdentity(current)});}}/>}
  {(screen?.kind==='new'||test||exam)&&<LegacyAssessmentWizard snapshot={snapshot} close={()=>{if(current&&completedExam(current))setScreen({kind:'review',key:modalIdentity(current)});else close();}} {...(saveTest?{saveTest}:{})} {...(saveExamSetup?{saveExam:saveExamSetup}:{})} {...(saveHistoricalResults?{saveHistoricalResults}:{})} {...(photoRequest?{photoRequest}:{})} {...(test?{test}:{})} {...(exam?{exam}:{})} studyOnly={screen?.kind==='study'}/>}
 </>;
 if(current&&screen?.kind==='review'){if(!completedExam(current))return <LegacyAssessmentSchedule snapshot={snapshot} assessment={current} close={close} {...(editExams.some(e=>e.existingId===current.id)?{edit:()=>setScreen({kind:'editExam',key:modalIdentity(current)})}:{})} {...(saveResult?{openResult:s=>openResult(current,s)}:{})} {...(saveEvent?{saveEvent}:{})}/>;return <ExamPeriodReview snapshot={snapshot} assessment={current} request={photoRequest} savePractice={saveEvent} close={close} openSchedule={()=>setScreen({kind:'schedule',key:modalIdentity(current)})} {...(editExams.some(e=>e.existingId===current.id)?{edit:()=>setScreen({kind:'editExam',key:modalIdentity(current)})}:{})} {...(saveResult?{openResult:s=>openResult(current,s)}:{})}/>;}
 if(searchTarget)return current?dialogs:<AssessmentDialog title="Assessment unavailable" close={close}><p>This assessment could not be opened.</p></AssessmentDialog>;
 const section=new URLSearchParams(location.search).get('section');
 if(section==='coursework')return <section className="parity-landing legacy-assessments">
  <a href="/tests-and-exams" className="subject-page-back">← Back to Tests and Exams</a>
  <div className="page-header"><h1>Tests and Exams</h1></div>
  <PrepProjects snapshot={snapshot} onPendingChange={onPrepProjectPendingChange} {...(savePrepProject?{save:savePrepProject}:{})}/>
 </section>;
 return <section className="parity-landing parity-assessments legacy-assessments" aria-label="Saved assessments">
  <div className="page-header"><div><h1>Tests and Exams</h1><p className="muted">Everything you're being assessed on, from class tests to state exams.</p></div>{(saveTest||saveExamSetup||saveHistoricalResults)&&<NativeButton type="button" className="button primary" disabled={pending} onClick={()=>setScreen({kind:'new'})}>＋ Add a test or exam</NativeButton>}</div>
  <div className="tests-exams-columns"><div className="tests-exams-column">{group('Upcoming tests')}{group('Waiting for results')}{group('Completed tests')}</div><div className="tests-exams-column">{group('Exams')}{group('Completed exams')}{group('Past results')}</div></div>
  {message&&<p role="status">{message}</p>}
  <LegacyCoursework snapshot={snapshot} onPendingChange={setCourseworkPending} {...(saveCoursework?{save:saveCoursework}:{})}/>
  {dialogs}
 </section>;
}
