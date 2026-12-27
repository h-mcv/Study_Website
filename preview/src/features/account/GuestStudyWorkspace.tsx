import {applyPlannerCommand} from '../planner/planner-commands';
import {folderSubjects} from '../flashcards/folder-commands';
import {useEffect,useMemo,useRef,useState} from 'react';
import {PracticeStoreContext,usePracticeStore} from '../practice/practice';
import {variant} from '../../site';
import type {StudyMutation} from '../../data/account-study-writer';
import type {PracticeSection} from '../../workspace-navigation';
import type {WorkspaceRoute} from '../../workspace-routes';
import {StudyRecordSearch} from '../../parity/StudyRecordSearch';
import {StudyRecordTarget} from '../../parity/StudyRecordTarget';
import type {StudySearchRecord} from '../../parity/study-record-search';
import {readPlannerData} from '../planner/backup-planner';
import type {LocalPlannerRepository,LocalWorkspaceRead} from '../planner/planner-repository';
import {AssessmentsView} from '../assessments/AssessmentsView';
import {applyHistoricalResults} from '../assessments/historical-results';
import {applyMarkedExamImport} from '../assessments/marked-exam-model';
import {pagesDemo} from '../../pages-path';
import {applyResultCommand,deleteAssessment} from '../assessments/assessment-model';
import {applyExamSetup} from '../assessments/exam-setup-model';
import {applyTestCommand} from '../assessments/test-model';
import {applyCourseworkCommand} from '../assessments/coursework-model';
import {ClassesView} from '../classes/ClassesView';
import {applyTopicCommand} from '../classes/class-topic-commands';
import {applyNoteCommand} from '../classes/note-commands';
import {applyWordbankCommand} from '../classes/wordbank-commands';
import {Games} from '../games/Games';
import {applyGameProgressCommand} from '../games/game-progress';
import {Closet} from '../rewards/Closet';
import {applyClosetCommand} from '../rewards/closet-model';
import {CaoView} from '../cao/CaoView';
import {applyCourseCommand} from '../cao/cao-records';
import {InsightsView} from '../insights/InsightsView';
import {applyExamPrepCommand} from '../exam-prep/exam-prep-history';
import {FlashcardStudy} from '../flashcards/FlashcardStudy';
import {DesktopFlashcards} from '../flashcards/DesktopFlashcards';
import {AccountFlashcardEditor} from '../flashcards/AccountFlashcardEditor';

export default function GuestStudyWorkspace({repository,workspace,request,searchOpen,closeSearch,openSubject,practiceSection,onPendingChange,onSaved}:{
 repository:LocalPlannerRepository;workspace:WorkspaceRoute|null;request:number;searchOpen:boolean;closeSearch:()=>void;
 openSubject:(id:string)=>void;practiceSection:PracticeSection|null;onPendingChange:(pending:boolean)=>void;onSaved:()=>void;
}){
 const [read,setRead]=useState<LocalWorkspaceRead|null>(null),[record,setRecord]=useState<StudySearchRecord|null>(null);
 const [busy,setBusy]=useState(false),[editing,setEditing]=useState(false),[language,setLanguage]=useState(false),[course,setCourse]=useState(false),[message,setMessage]=useState('');
 const writing=useRef(false),writeEpoch=useRef(0);
 const practice=usePracticeStore(),[practiceSaves,setPracticeSaves]=useState(0);
 const practiceStore=useMemo(()=>practice&&{...practice,saved:()=>{practice.saved?.();setPracticeSaves(value=>value+1);}},[practice]);
 useEffect(()=>{
  let active=true;
  const observed=writeEpoch.current;
  void repository.readWorkspace().then(next=>{if(active&&!writing.current&&observed===writeEpoch.current)setRead(next);});
  return()=>{active=false;};
 },[repository,request,workspace,searchOpen,practiceSaves]);
 useEffect(()=>{onPendingChange(busy||editing||language||course||!!record);return()=>onPendingChange(false);},[busy,editing,language,course,record,onPendingChange]);
 const owns=['classes','tests-and-exams','cao-planner','university-tools','insights','flashcards','games','sparky-closet'].includes(workspace??'')||!!practiceSection;
 const snapshot=read?.status==='ready'?read.snapshot:null;
 const version=read?.status==='ready'?read.revision:null;
 async function save(change:StudyMutation,expected=version){
  if(read?.status!=='ready'||writing.current)return false;
  writing.current=true;writeEpoch.current++;setBusy(true);setMessage('');
  try{
   const result=await repository.commitWorkspace(expected,change);
   if(result.status==='saved'){setRead({status:'ready',snapshot:result.snapshot,revision:result.revision});onSaved();return true;}
   setMessage(result.status==='rejected'?result.message:'The change could not be confirmed. Reopen this page to review the saved browser copy.');
   return false;
  }finally{writing.current=false;setBusy(false);}
 }
 if(!snapshot)return owns||searchOpen?<p role="status">{read?'Your saved browser workspace is unavailable.':'Loading your browser workspace…'}</p>:null;
 const deckRevision=version??'guest-new-workspace';
 return <>
  {message&&<p role="status">{message}</p>}
  {workspace==='classes'&&!practiceSection&&<PracticeStoreContext.Provider value={practiceStore}><ClassesView snapshot={snapshot}
   saveTopic={command=>save(current=>applyTopicCommand(current,command))} saveNote={command=>save(current=>applyNoteCommand(current,command))}
   saveWordbank={command=>save(current=>applyWordbankCommand(current,command))} onPendingChange={setEditing} onLanguagePendingChange={setLanguage}/></PracticeStoreContext.Provider>}
  {workspace==='tests-and-exams'&&<AssessmentsView snapshot={snapshot} markedExamDemo={pagesDemo} saveHistoricalResults={input=>save(current=>applyHistoricalResults(current,input))} saveMarkedExam={input=>save(current=>applyMarkedExamImport(current,input))} saveEvent={command=>save(current=>applyPlannerCommand(current,command))} saveTest={command=>save(current=>applyTestCommand(current,command))}
   saveExamSetup={command=>save(current=>applyExamSetup(current,command))} saveResult={command=>save(current=>applyResultCommand(current,command))}
   saveCoursework={command=>save(current=>applyCourseworkCommand(current,command))} removeAssessment={id=>save(current=>deleteAssessment(current,id))}
   onGradePendingChange={setEditing}/>}
  {workspace==='games'&&<><h1>Fun</h1><details className="card section"><summary>Sparky’s Closet</summary><Closet snapshot={snapshot} save={command=>save(current=>applyClosetCommand(current,command))}/></details><Games snapshot={snapshot} save={command=>save(current=>applyGameProgressCommand(current,command))} onPendingChange={setEditing}/></>}
  {workspace==='sparky-closet'&&<Closet snapshot={snapshot} save={command=>save(current=>applyClosetCommand(current,command))}/>}
  {(workspace==='cao-planner'||workspace==='university-tools')&&variant==='lc'&&<CaoView snapshot={snapshot} saveCourse={command=>save(current=>applyCourseCommand(current,command))}/>}
  {(workspace==='insights'||practiceSection)&&<InsightsView snapshot={snapshot} practiceSection={practiceSection} viewRequest={request}
   saveExamPrep={command=>save(current=>applyExamPrepCommand(current,command))} onPracticePendingChange={setEditing} onCoursePendingChange={setCourse}/>}
  {workspace==='flashcards'&&<DesktopFlashcards revision={deckRevision} defaultSubject={folderSubjects(snapshot)[0]?.id} offline={false} locked={busy} onUnbackedFormChange={setEditing}
   save={(revision,mutation)=>save(mutation,revision===deckRevision?version:revision)}
   renderEditor={(desktop,close)=><AccountFlashcardEditor snapshot={snapshot} revision={deckRevision} desktop={desktop} onClose={close}
    save={(revision,mutation)=>save(mutation,revision===deckRevision?version:revision)}/>}>
   <FlashcardStudy snapshot={snapshot}/>
  </DesktopFlashcards>}
  {searchOpen&&<StudyRecordSearch snapshot={snapshot} includeCao={variant==='lc'} close={closeSearch} select={result=>{
   closeSearch();
   if(result.kind==='subject')openSubject(result.id);
   else setRecord(result);
  }}/>}
  {record&&<StudyRecordTarget snapshot={snapshot} data={readPlannerData(snapshot)} target={record} close={()=>setRecord(null)} save={save} onSaved={setMessage}/>}
 </>;
}
