import {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Button} from '../../../preview/src/ui/controls';
import {SparkyDock} from '../../../preview/src/features/assistant/SparkyDock';
import Sparky from '../../../preview/src/features/assistant/Sparky';
import {FolderManager} from '../../../preview/src/features/flashcards/FolderManager';
import {GeneratedCards} from '../../../preview/src/features/flashcards/GeneratedCards';
import {FlashcardStudy} from '../../../preview/src/features/flashcards/FlashcardStudy';
import {localStudyDate} from '../../../preview/src/features/assistant/sparky-model';
import {addDays} from '../../../preview/src/features/planner/planner-model';
import {applyPlannerCommand,type PlannerCommand} from '../../../preview/src/features/planner/planner-commands';
import {readPlannerData} from '../../../preview/src/features/planner/backup-planner';
import type {PlannerWrite} from '../../../preview/src/features/planner/planner-repository';
import type {createStudyAiJson} from '../../../preview/src/data/study-ai-json';
import type {LegacyStudySnapshot} from '../../../preview/src/data/legacy-snapshot';
import type {StudyMutation} from '../../../preview/src/data/account-study-writer';
const initial:LegacyStudySnapshot={settings:{},subjects:[{id:'m',name:'Mathematics'}],events:[],tasks:[],exams:[],holidays:[],flashcardDecks:[{id:'deck',subjectId:'m',topic:'Algebra',isPrivate:true,cards:[{id:'card',front:'Original prompt',back:'Original answer'}]}]};
function Workspace({owner}:{owner:string}){
 const [snapshot,setSnapshot]=useState(initial),[revision,setRevision]=useState('1'),[inline,setInline]=useState(false),[pending,setPending]=useState(false),[generatedPending,setGeneratedPending]=useState(false),[rejectGenerated,setRejectGenerated]=useState(true);
 const date=addDays(localStudyDate(),1);
 const request:ReturnType<typeof createStudyAiJson>=async(input,decode,signal)=>{
  if(signal?.aborted)return {status:'cancelled'};
  const data=JSON.parse(input.text);
  const value=decode(data.source?.cards?{reply:'Deck fixture explanation'}:data.source!==undefined?{note:'Check times',events:[{title:'Weekly mathematics',subject:'Mathematics',kind:'class',date:'',days:[0],start:'10:00',end:'11:00',location:'Room 1',inSchool:true,supervised:false},{title:'Clashing class',subject:'Mathematics',kind:'class',date:'',days:[0],start:'10:30',end:'11:30',location:'Room 2',inSchool:true,supervised:false}]}:data.notes!==undefined?{outline:'Algebra outline',cards:[{format:'term',front:'Generated prompt',back:'Generated answer'},{format:'list',front:'Generated steps',back:'Expand\nSimplify'}]}:{reply:'Fixture study session for '+owner,proposal:data.studyContext?{kind:'schedule-study',title:'Algebra practice',subject:'Mathematics',date,start:'15:00',end:'16:00',notes:'Factorise'}:null});
  return value===undefined?{status:'invalid-response'}:{status:'ready',value};
 };
 function write(expected:string,change:StudyMutation){
  if(expected!==revision)return false;
  const result=change(snapshot);if('error' in result)return false;
  setSnapshot(result.snapshot);setRevision(String(Number(revision)+1));return true;
 }
 async function commit(expected:string,command:PlannerCommand):Promise<PlannerWrite>{
  if(expected!==revision)return {status:'conflict'};
  const result=applyPlannerCommand(snapshot,command);
  if('error' in result)return {status:'rejected',message:result.error};
  setSnapshot(result.snapshot);const next=String(Number(revision)+1);setRevision(next);
  return {status:'saved',data:readPlannerData(result.snapshot),revision:next};
 }
 return <div className="sl-ui"><Button disabled={pending||generatedPending} onClick={()=>setInline(v=>!v)}>Toggle full workspace</Button><p>Fixture revision: {revision}</p><p>Events: {JSON.stringify(snapshot.events)}</p><p>Original decks: {JSON.stringify(snapshot.flashcardDecks)}</p>
 <SparkyDock inline={inline} blocked={false} pending={pending}><Sparky request={request} source={{snapshot,revision,commit}} originalUrl="/" onPendingChange={setPending}/></SparkyDock>
 <GeneratedCards snapshot={snapshot} revision={revision} request={request} onPendingChange={setGeneratedPending} save={async(expected,change)=>{if(rejectGenerated){setRejectGenerated(false);return false;}return write(expected,change);}}/>
 <FolderManager snapshot={snapshot} revision={revision} save={async(expected,change)=>write(expected,change)}/><FlashcardStudy snapshot={snapshot} tutorRequest={request}/></div>;
}
function Fixture(){const [owner,setOwner]=useState('first');return <><Button onClick={()=>setOwner(value=>value==='first'?'second':'first')}>Switch fixture owner</Button><Workspace key={owner} owner={owner}/></>;}
const root=document.getElementById('root');if(root)createRoot(root).render(<Fixture/>);
