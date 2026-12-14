import {useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {MaterialQuestionActivity} from '../../../preview/src/features/learning/MaterialQuestionActivity';
import {applyMaterialCommand,readStudyMaterials} from '../../../preview/src/features/learning/study-materials';
import {applyPlannerCommand} from '../../../preview/src/features/planner/planner-commands';
import {readClassCoverage} from '../../../preview/src/features/learning/class-coverage';
import type {SavePlanner} from '../../../preview/src/features/planner/PlannerWorkspace';
import {Button} from '../../../preview/src/ui/controls';
import {PracticeMarking} from '../../../preview/src/features/papers/PracticeMarking';
import {ExamPrepHistory} from '../../../preview/src/features/exam-prep/ExamPrepHistory';
import {QuestionFinder} from '../../../preview/src/features/papers/QuestionFinder';
import {applyMockCommand,type MockSave} from '../../../preview/src/features/papers/mock-commands';
import type {PaperDocument} from '../../../preview/src/features/papers/paper-catalogue';
import {applyExamPrepCommand,type ExamPrepSave} from '../../../preview/src/features/exam-prep/exam-prep-history';
import type {LegacyStudySnapshot} from '../../../preview/src/data/legacy-snapshot';
import type {createStudyAiJson} from '../../../preview/src/data/study-ai-json';
const initial:LegacyStudySnapshot={settings:{},subjects:[{id:'m',taxonomyId:'maths',name:'Mathematics'}],examPrep:{year:2027,attempts:[],mistakes:[],projects:[{id:'retained-project'}]}};
const documents:PaperDocument[]=[{id:'lc/maths/2025/paper.pdf',cycle:'lc',subjectId:'maths',subjectName:'Mathematics',year:2025,label:'Higher Level Paper 1',language:'english',kind:'paper',level:'higher',bytes:100}];
function initialRubricState():LegacyStudySnapshot{
 let state:LegacyStudySnapshot={settings:{},subjects:[{id:'p',name:'Spanish',active:true}]};
 const date='2026-12-10',at=Date.now()-86400000;
 const chapter=applyPlannerCommand(state,{kind:'add-learning-chapter',subjectId:'p',book:'Synthetic',edition:'',title:'Synthetic chapter',sections:['Skill']},date);
 if('error' in chapter)throw Error(chapter.error);state=chapter.snapshot;
 const c=readClassCoverage(state)!.chapters[0]!,section=c.sections[0]!.id;
 const covered=applyPlannerCommand(state,{kind:'set-learning-section',chapterId:c.id,sectionId:section,status:'covered'},date);
 if('error' in covered)throw Error(covered.error);state=covered.snapshot;
 const material=applyMaterialCommand(state,{kind:'add-study-material',subjectId:'p',title:'Synthetic material',materialKind:'worksheet',edition:'',authorised:true},at);
 if('error' in material)throw Error(material.error);state=material.snapshot;
 const id=readStudyMaterials(state)!.materials[0]!.id;
 const question=applyMaterialCommand(state,{kind:'add-material-question',materialId:id,reference:'Synthetic practice',prompt:'Complete the synthetic speaking task.',solution:'',sectionIds:[section],minutes:15,maxMarks:10,teacherMarks:null,losses:[],reviewed:true,rubric:{version:1,modality:'speaking',criteria:[{id:'a',label:'Criterion A',available:4,guidance:'Reviewed standard A',repair:'Practise component A'},{id:'b',label:'Criterion B',available:6,guidance:'Reviewed standard B',repair:'Practise component B'}]}},at);
 if('error' in question)throw Error(question.error);return question.snapshot;
}
function RubricFixture(){
 const [snapshot,setSnapshot]=useState(initialRubricState),[session,setSession]=useState(1);
 const library=readStudyMaterials(snapshot)!;
 const save:SavePlanner=async command=>{
  const result=applyPlannerCommand(snapshot,command,'2026-12-13');
  if('error' in result)return false;setSnapshot(result.snapshot);return true;
 };
 return <><Button onClick={()=>setSession(n=>n+1)}>New rubric practice session</Button><MaterialQuestionActivity key={session} question={library.questions[0]} request={undefined} save={save} sessionId={'rubric-'+session}/><p>Saved rubric awards: {JSON.stringify(library.attempts.map(a=>({marking:a.marking,earned:a.feedback.earned,scores:a.rubricScores,assistance:a.assistance})))}</p></>;
}
function initialObjectiveState():LegacyStudySnapshot{
 let state=initialRubricState();
 const library=readStudyMaterials(state)!,material=library.materials[0]!,section=library.questions[0]!.sectionIds[0]!;
 const item=(id:string,prompt:string,marks:number)=>({id,prompt,marks,repair:'Review '+id});
 const common={kind:'add-material-question' as const,materialId:material.id,solution:'',sectionIds:[section],minutes:10,maxMarks:5,teacherMarks:null,losses:[],reviewed:true};
 const at=Date.now()-60000;
 const matching=applyMaterialCommand(state,{...common,reference:'Synthetic match',prompt:'Complete the synthetic matching task.',objectiveTask:{version:1,kind:'matching',options:[{id:'one',label:'Option one'},{id:'two',label:'Option two'},{id:'three',label:'Distractor'}],items:[{...item('a','Synthetic A',2),kind:'match',answerId:'two'},{...item('b','Synthetic B',3),kind:'match',answerId:'one'}]}},at);
 if('error' in matching)throw Error(matching.error);state=matching.snapshot;
 const cloze=applyMaterialCommand(state,{...common,reference:'Synthetic cloze',prompt:'Complete the synthetic cloze task.',objectiveTask:{version:1,kind:'cloze',items:[{...item('a','Synthetic [blank] A',2),kind:'text',answers:['sí']},{...item('b','Synthetic [blank] B',3),kind:'text',answers:['correct']}]}},at);
 if('error' in cloze)throw Error(cloze.error);state=cloze.snapshot;
 const listening=applyMaterialCommand(state,{...common,reference:'Synthetic listening',prompt:'Complete the synthetic listening task.',objectiveTask:{version:1,kind:'listening',items:[{...item('a','Synthetic A',2),kind:'choice',options:['red','blue'],answer:'blue'},{...item('b','Synthetic B',3),kind:'text',answers:['correct']}]}},at);
 if('error' in listening)throw Error(listening.error);return listening.snapshot;
}
function ObjectiveFixture(){
 const [snapshot,setSnapshot]=useState(initialObjectiveState),[index,setIndex]=useState(0);
 const [exitWarning,setExitWarning]=useState<string|undefined>();
 const library=readStudyMaterials(snapshot)!;
 const tasks=library.questions.filter(q=>!!q.objectiveTask);
 const save:SavePlanner=async command=>{
  const result=applyPlannerCommand(snapshot,command,'2026-12-13');
  if('error' in result)return false;setSnapshot(result.snapshot);return true;
 };
 return <><Button disabled={index>=tasks.length-1} onClick={()=>setIndex(n=>n+1)}>Next objective task</Button><MaterialQuestionActivity key={index} question={tasks[index]} request={undefined} save={save} sessionId={'objective-'+index} onExitWarning={setExitWarning}/><output aria-label="Objective exit warning">{exitWarning??'No warning'}</output><p>Saved objective outcomes: {JSON.stringify(library.attempts.map(a=>({marking:a.marking,earned:a.feedback.earned,outcomes:a.objectiveOutcomes,assistance:a.assistance})))}</p></>;
}
function Fixture(){
 const [snapshot,setSnapshot]=useState(initial),[pending,setPending]=useState(false),[view,setView]=useState('mark'),[waiting,setWaiting]=useState(false),[writes,setWrites]=useState(0);
 const receipt=useRef<((value:boolean)=>void)|null>(null),requests=useRef(0);
 const request:ReturnType<typeof createStudyAiJson>=async(input,decode,signal)=>{
  if(signal?.aborted)return {status:'cancelled'};
  const payload=JSON.parse(input.text);
  if(payload.max!==2)return {status:'invalid-request'};
  requests.current++;
  const result=decode({points:[{criterion:'Definition',available:requests.current===1?3:2,awarded:1,feedback:'Missing detail',schemeExcerpt:payload.scheme,answerExcerpt:payload.answer}],workedAnswer:'Correct definition',next:'Review the definition',mistakeType:'recall'});
  return result===undefined?{status:'invalid-response'}:{status:'ready',value:result};
 };
 const saveMutation=async(changed:ReturnType<typeof applyExamPrepCommand>)=>{
  if(receipt.current)return false;
  if('error' in changed)return false;
  setWaiting(true);
  const confirmed=await new Promise<boolean>(resolve=>{receipt.current=resolve;});
  receipt.current=null;setWaiting(false);
  if(!confirmed)return false;
  setSnapshot(changed.snapshot);setWrites(n=>n+1);return true;
 };
 const save:ExamPrepSave=command=>saveMutation(applyExamPrepCommand(snapshot,command));
 const saveMock:MockSave=command=>saveMutation(applyMockCommand(snapshot,command,documents));
 return <><Button disabled={pending||waiting} onClick={()=>setView(view==='mark'?'history':'mark')}>{view==='mark'?'Open practice history':'Open marking'}</Button><Button disabled={pending||waiting} onClick={()=>setView('mock')}>Open custom mock</Button><Button disabled={pending||waiting} onClick={()=>setView('rubric')}>Open rubric practice</Button><Button disabled={pending||waiting} onClick={()=>setView('objective')}>Open objective practice</Button><p>Confirmed fixture writes: {writes}</p>
 {waiting&&<><Button onClick={()=>receipt.current?.(false)}>Reject fixture receipt</Button><Button onClick={()=>receipt.current?.(true)}>Confirm fixture receipt</Button></>}
 {view==='mark'?<PracticeMarking request={request} snapshot={snapshot} save={save} onPendingChange={setPending}/>:view==='mock'?<QuestionFinder documents={documents} initialSection="mock" snapshot={snapshot} saveMock={saveMock} onMockPendingChange={setPending} onOpen={()=>{}}/> :view==='rubric'?<RubricFixture/>:view==='objective'?<ObjectiveFixture/>:<ExamPrepHistory snapshot={snapshot} save={save} onPendingChange={setPending}/>}
 <p>Saved flashcards: {JSON.stringify(snapshot.flashcardDecks??[])}</p><p>Original projects: {JSON.stringify((snapshot.examPrep as Record<string,unknown>).projects)}</p></>;
}
const root=document.getElementById('root');if(root)createRoot(root).render(<Fixture/>);
