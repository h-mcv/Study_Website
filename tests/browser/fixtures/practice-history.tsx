import {useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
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
 return <><Button disabled={pending||waiting} onClick={()=>setView(view==='mark'?'history':'mark')}>{view==='mark'?'Open practice history':'Open marking'}</Button><Button disabled={pending||waiting} onClick={()=>setView('mock')}>Open custom mock</Button><p>Confirmed fixture writes: {writes}</p>
 {waiting&&<><Button onClick={()=>receipt.current?.(false)}>Reject fixture receipt</Button><Button onClick={()=>receipt.current?.(true)}>Confirm fixture receipt</Button></>}
 {view==='mark'?<PracticeMarking request={request} snapshot={snapshot} save={save} onPendingChange={setPending}/>:view==='mock'?<QuestionFinder documents={documents} initialSection="mock" snapshot={snapshot} saveMock={saveMock} onMockPendingChange={setPending} onOpen={()=>{}}/>:<ExamPrepHistory snapshot={snapshot} save={save} onPendingChange={setPending}/>}
 <p>Saved flashcards: {JSON.stringify(snapshot.flashcardDecks??[])}</p><p>Original projects: {JSON.stringify((snapshot.examPrep as Record<string,unknown>).projects)}</p></>;
}
const root=document.getElementById('root');if(root)createRoot(root).render(<Fixture/>);
