import {useState} from 'react';
import {NativeButton,NativeInput} from '../../ui/native-controls';
import {type LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {type createStudyAiJson} from '../../data/study-ai-json';
import {readDate} from '../planner/planner-model';
import {AssessmentDialog,WizardStep} from './AssessmentDialog';
import {AssessmentTopicPicker,assignableTopics,wizardSubjects,type TopicDraft} from './AssessmentTopicPicker';
import {LegacyExamWizard} from './LegacyExamWizard';
import {examSubjects,readEditableExamSchedules,type ExamSetupCommand} from './exam-setup-model';
import {readEditableTests,testTime,type TestCommand} from './test-model';
import {assessmentSubjectColor} from './legacy-assessment-display';
import {ExamPhotoImport} from './ExamPhotoImport';
import {examPhotoDraft,type PhotoRow} from './exam-photo-model';
import {HistoricalResultsWizard} from './HistoricalResultsWizard';
import type {HistoricalResultsInput} from './historical-results';
import {todayInIreland} from './assessment-model';

function WizardBack({go,disabled=false}:{go:()=>void;disabled?:boolean}){return <NativeButton type="button" className="button ghost" onClick={go} disabled={disabled}>← Back</NativeButton>;}
type EditableTest=ReturnType<typeof readEditableTests>[number];
type EditableExam=ReturnType<typeof readEditableExamSchedules>[number];
export function LegacyAssessmentWizard({snapshot,close,saveTest,saveExam,photoRequest,test,exam,studyOnly,saveHistoricalResults}:{snapshot:LegacyStudySnapshot;close:()=>void;saveTest?:(command:TestCommand)=>Promise<boolean>;saveExam?:(command:ExamSetupCommand)=>Promise<boolean>;photoRequest?:ReturnType<typeof createStudyAiJson>;test?:EditableTest;exam?:EditableExam;studyOnly:boolean;saveHistoricalResults?:(input:HistoricalResultsInput)=>Promise<boolean>}){
 const [mode,setMode]=useState<'choose'|'photo'|'test'|'exam'|'past'>(test?'test':exam?'exam':'choose');
 const [photo,setPhoto]=useState<PhotoRow[]|null>(null);
 if(mode==='past'&&saveHistoricalResults)return <HistoricalResultsWizard snapshot={snapshot} save={saveHistoricalResults} close={close} back={()=>setMode('choose')}/>;
 if(mode==='exam'&&saveExam)return <LegacyExamWizard snapshot={snapshot} close={close} back={()=>{setPhoto(null);setMode('choose');}} save={saveExam} {...(exam?{exam}:{})} studyOnly={studyOnly} imported={photo?examPhotoDraft(photo,examSubjects(snapshot),todayInIreland()):null}/>;
 if(mode==='test'&&saveTest)return <LegacyTestWizard snapshot={snapshot} close={close} back={()=>setMode('choose')} save={saveTest} {...(test?{test}:{})}/>;
 if(mode==='photo'&&photoRequest)return <AssessmentDialog title="Add a test or exam" close={close} actions={<WizardBack go={()=>setMode('choose')}/>}><ExamPhotoImport request={photoRequest} onUse={rows=>{setPhoto(rows);setMode('exam');}}/></AssessmentDialog>;
 return <AssessmentDialog title="Add a test or exam" close={close} actions={photoRequest&&saveExam?<NativeButton type="button" className="button ghost" onClick={()=>setMode('photo')}>📷 Set up with a photo instead</NativeButton>:null}>
  <WizardStep symbol="📝" title="Is this a test or an exam?"><p>Exams cover a period with several subjects sitting at different times. A test is one subject, one day.</p>
   <div className="type-picker">{saveTest&&<NativeButton type="button" className="type-option" onClick={()=>setMode('test')}>Test</NativeButton>}{saveExam&&<NativeButton type="button" className="type-option" onClick={()=>setMode('exam')}>Exam</NativeButton>}{saveHistoricalResults&&<NativeButton type="button" className="type-option" onClick={()=>setMode('past')}>Past test / exam</NativeButton>}</div>
  </WizardStep>
 </AssessmentDialog>;
}

function LegacyTestWizard({snapshot,close,back,save,test}:{snapshot:LegacyStudySnapshot;close:()=>void;back:()=>void;save:(command:TestCommand)=>Promise<boolean>;test?:EditableTest}){
 const [step,setStep]=useState(test?'datetime':'subject'),[subjectId,setSubject]=useState(test?.subjectId??'');
 const [name,setName]=useState(test?.name??''),[date,setDate]=useState(test?.date??'');
 const [topics,setTopics]=useState<TopicDraft>({topicIds:test?.topicIds??[],topicsUnknown:test?.topicsUnknown??false});
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const subjects=wizardSubjects(snapshot),subject=subjects.find(s=>s.id===subjectId);
 const color=assessmentSubjectColor(snapshot,subjectId);
 function select(id:string,label:string){
  setSubject(id);setName(label+' test');setTopics({topicIds:[],topicsUnknown:false});setError('');setStep('datetime');
 }
 function continueToTopics(){
  if(!name.trim()||!readDate(date)){setError('Enter a name and a valid date.');return;}
  if(date!==test?.date&&!testTime(snapshot,subjectId,date).time){setError('Choose a day with a scheduled class for this subject.');return;}
  setError('');setStep('topics');
 }
 async function finish(){
  if(busy||!subjectId)return;
  setBusy(true);setError('');
  try{
   if(await save({kind:'save-test',...(test?{id:test.id}:{}),subjectId,name,date,topicIds:topics.topicsUnknown?[]:topics.topicIds,topicsUnknown:topics.topicsUnknown,newTopicLabels:topics.topicsUnknown?[]:topics.newTopicLabels??[]}))close();
   else setError('Save not confirmed. Review account status before retrying.');
  }catch{setError('Test could not be saved.');}finally{setBusy(false);}
 }
 const title='Add a test';
 if(step==='subject')return <AssessmentDialog title={title} close={close} actions={<WizardBack go={back}/>}>
  <WizardStep symbol="📚" title="Which subject?"><div className="type-picker">{subjects.length?subjects.map(s=><NativeButton type="button" key={s.id} className={'type-option'+(s.id===subjectId?' selected':'')} onClick={()=>select(s.id,s.label)}>{s.label}</NativeButton>):<p className="empty">No exam subjects yet — add a class first.</p>}</div></WizardStep>
 </AssessmentDialog>;
 if(step==='datetime')return <AssessmentDialog title={title} close={close} actions={<>
  <WizardBack go={()=>{setError('');if(test)close();else setStep('subject');}}/>
  <NativeButton type="submit" form="assessment-test-date" className="button primary">Continue →</NativeButton>
 </>}>
  <WizardStep symbol="🗓️" title="Name and date" color={color}><form id="assessment-test-date" onSubmit={event=>{event.preventDefault();continueToTopics();}}>
   <div className="field"><label htmlFor="assessment-test-name">Test name</label><NativeInput id="assessment-test-name" required value={name} placeholder="e.g. Algebra test" maxLength={160} onChange={e=>setName(e.target.value)}/></div>
   <p>What day is it? The time will use {subject?.label??'this subject'}'s usual class time that day.</p>
   <div className="field"><NativeInput type="date" aria-label="Test date" value={date} required onChange={e=>setDate(e.target.value)}/></div>
   {error&&<p role="alert">{error}</p>}
  </form></WizardStep>
 </AssessmentDialog>;
 return <AssessmentDialog title={title} close={close} busy={busy} actions={<>
  <WizardBack go={()=>{setError('');setStep('datetime');}} disabled={busy}/>
  <NativeButton type="button" className="button primary" disabled={busy} onClick={()=>void finish()}>Save test</NativeButton>
 </>}>
  <WizardStep symbol="✎" title={(subject?.label??'Subject')+' test'} color={color}>
   <AssessmentTopicPicker draft={topics} topics={assignableTopics(snapshot,subjectId)} disabled={busy||test?.hasResults===true} change={patch=>setTopics(current=>({...current,...patch}))}/>
   {error&&<p role="alert">{error}</p>}
  </WizardStep>
 </AssessmentDialog>;
}
