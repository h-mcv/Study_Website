import {useContext,useEffect,useMemo,useRef,useState,type MouseEvent} from 'react';
import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {LegacyDialog} from '../../parity/LegacyDialog';
import {LegacyNavigation} from '../../parity/LegacyNavigation';
import {ParityContext} from '../../parity/presentation';
import {variant} from '../../site';
import {NativeButton,NativeInput} from '../../ui/native-controls';
import {ToolDirectory} from '../../ui/ApplicationNavigation';
import {isWorkspaceRoute,type WorkspaceRoute} from '../../workspace-routes';
import {ClassesView} from '../classes/ClassesView';
import {applyTopicCommand} from '../classes/class-topic-commands';
import {applyNoteCommand} from '../classes/note-commands';
import {AssessmentsView} from '../assessments/AssessmentsView';
import {applyResultCommand} from '../assessments/assessment-model';
import {applyTestCommand} from '../assessments/test-model';
import {applyExamSetup} from '../assessments/exam-setup-model';
import {CaoView} from '../cao/CaoView';
import {applyCourseCommand} from '../cao/cao-records';
import {FlashcardStudy} from '../flashcards/FlashcardStudy';
import {Games} from '../games/Games';
import {InsightsView} from '../insights/InsightsView';
import {PlannerWorkspace,type PlannerView} from '../planner/PlannerWorkspace';
import {createLocalPlannerRepository,type PlannerStorage} from '../planner/planner-repository';
import {addDays} from '../planner/planner-model';
import {plannerClock} from '../planner/self-study-automation';
import {Closet} from '../rewards/Closet';
import {applyClosetCommand} from '../rewards/closet-model';
import waving from '../../../../sprite-files/Waving.png';
import pointing from '../../../../sprite-files/PointingDownAndRight.png';
import {addSampleWeek} from './workspace-maintenance';
import {tourChapters,tourDelay,type TourChapter} from './workspace-tour';
import './legacy-workspace-demo.css';

type TourRoute=WorkspaceRoute|null;
const routes:Record<string,TourRoute>={welcome:null,dashboard:null,timetable:'timetable','add-event':'timetable',classes:'classes','subject-detail':'classes','add-task':'tasks',tests:'tests-and-exams','add-exam':'tests-and-exams','log-result':'tests-and-exams',study:'study','topic-review':'classes','study-mode':'study',tasks:'tasks',insights:'insights',closet:'sparky-closet',cao:'cao-planner',settings:null,chat:'chat-rooms',finish:null};
const descriptions:Record<string,string>={
 dashboard:"This is your Dashboard — your real week, adapting automatically to holidays and exam periods, with homework flagged right on the classes it's due for.",
 timetable:'The Timetable is your normal weekly pattern — classes, sleep, meals, activities, study blocks, all in one weekly grid. Tap the ＋ any time to add or edit something.',
 'add-event':'This is how you add an event. Pick a type and the fields change to match it. Study blocks may be self-study or supervised.',
 classes:"Classes is where every subject lives, colour-coded to match your timetable. Each tile shows how many topics are currently being learned.",
 'subject-detail':"This is a subject's own page. Overview shows how it's going, with notes, topics and results one click away.",
 'add-task':'Add homework or projects with a due date and the time you need to complete them. They also show up on the timetable.',
 study:'When you have time to study, the Study page recommends work based on your classes, deadlines and available time.',
 'study-mode':'Study Mode takes you through a focused session, lets you pause for a break, and records the work you confirm at the end.',
 finish:"That's the tour! Ready to use your own planner?"
};
const plannerViews:Partial<Record<WorkspaceRoute,PlannerView>>={timetable:'Timetable',tasks:'Tasks and study plan',study:'Study plan'};
const supported:TourRoute[]=[null,'timetable','tasks','study','classes','tests-and-exams','flashcards','insights','sparky-closet','cao-planner','chat-rooms','tools','games'];
const plannerRoutes=new Set<TourRoute>([null,'timetable','tasks','study']);

function createExample(firstName:string,yearGroup:string){
 const today=plannerClock().date;
 const base:LegacyStudySnapshot={settings:{firstName,yearGroup,schoolId:'other',onboarded:true,sidebarMode:'expanded'},studyPlans:{},coins:50,flashcardDecks:[],caoCourses:[]};
 const sample=addSampleWeek(base,variant==='jc'?'jc':'lc',today);
 if('error' in sample)return base;
 const maths=Array.isArray(sample.snapshot.subjects)&&isRecord(sample.snapshot.subjects[0])?sample.snapshot.subjects[0]:null;
 if(typeof maths?.id!=='string')return sample.snapshot;
 const passed=addDays(today,-14),upcoming=addDays(today,5);
 const sitting={subjectId:maths.id,subjectName:maths.name,time:'09:00',end:'10:00'};
 const result=variant==='jc'?{markingType:'jc',jcGrade:'higherMerit',percent:82}:{markingType:'lc',level:'H',band:2,percent:82};
 return {...sample.snapshot,exams:[
  {id:'demo-test',name:'Algebra test',assessmentType:'test',start:upcoming,end:upcoming,sittings:[{...sitting,date:upcoming}]},
  {id:'demo-result',name:'Maths mock',assessmentType:'exam',kind:'mock',start:passed,end:passed,sittings:[{...sitting,date:passed,result}]}
 ],flashcardDecks:[{id:'demo-deck',topic:'Algebra',subjectId:maths.id,isPrivate:true,cards:[{id:'demo-card-one',front:'What does it mean to solve an equation?',back:'Find values that make both sides equal.'},{id:'demo-card-two',front:'Solve 2x + 3 = 9',back:'x = 3'}]}],
  ...(variant==='lc'?{caoCourses:[{id:'demo-course',name:'Example course',code:'DEMO01',lastYearPoints:500,order:0}]}:{})
 };
}

function chapterFor(chapters:TourChapter[],id:string){return chapters.findIndex(chapter=>chapter.id===id);}

export function LegacyWorkspaceDemo({firstName,yearGroup,slow,initialChapter,close}:{firstName:string;yearGroup:string;slow:boolean;initialChapter?:string;close:()=>void}){
 const context=useContext(ParityContext);
 const chapters=useMemo(()=>tourChapters(variant==='lc',yearGroup),[yearGroup]);
 const [index,setIndex]=useState(()=>Math.max(0,chapterFor(chapters,initialChapter??'welcome')));
 const current=chapters[index]??chapters[0]!;
 const [route,setRoute]=useState<TourRoute>(()=>routes[current.id]??null),[settings,setSettings]=useState(current.id==='settings');
 const [automatic,setAutomatic]=useState(false),[search,setSearch]=useState(false),[hold,setHold]=useState(false);
 const [snapshot,setSnapshot]=useState(()=>createExample(firstName,yearGroup));
 const [subject,setSubject]=useState<{id:string}|null>(null);
 const [message,setMessage]=useState('');
 const backing=useRef<{revision:string;snapshot:LegacyStudySnapshot}>({revision:'demo-start',snapshot});
 const repository=useMemo(()=>createLocalPlannerRepository({
  async read(){return backing.current;},
  async compareAndSwap(expected,next){if(backing.current.revision!==expected)return 'conflict';backing.current=next;setSnapshot(next.snapshot);return 'saved';}
 } satisfies PlannerStorage),[]);
 async function write(change:(source:LegacyStudySnapshot)=>{snapshot:LegacyStudySnapshot}|{error:string}){
  const result=await repository.commitWorkspace(backing.current.revision,change);
  if(result.status==='saved')return true;
  setMessage(result.status==='rejected'?result.message:'The example change could not be saved.');
  return false;
 }
 function show(position:number){
  const chapter=chapters[position];
  if(!chapter)return;
  setIndex(position);setRoute(routes[chapter.id]??null);setSettings(chapter.id==='settings');setSearch(false);setMessage('');
  const record=Array.isArray(backing.current.snapshot.subjects)?backing.current.snapshot.subjects.find(row=>isRecord(row)&&typeof row.id==='string'):null;
  setSubject((chapter.id==='subject-detail'||chapter.id==='topic-review')&&isRecord(record)&&typeof record.id==='string'?{id:record.id}:null);
 }
 const done=index===chapters.length-1||!!initialChapter&&initialChapter!=='welcome';
 useEffect(()=>{
  if(!automatic||done||hold||current.id==='welcome')return;
  const timer=window.setTimeout(()=>show(index+1),tourDelay(slow));
  return ()=>window.clearTimeout(timer);
 },[automatic,current.id,index,slow,done,hold]);
 function navigate(event:MouseEvent<HTMLAnchorElement>){
  event.preventDefault();
  const slug=new URL(event.currentTarget.href).pathname.split('/').filter(Boolean)[0];
  const target=isWorkspaceRoute(slug)?slug:null;
  if(!supported.includes(target)){setMessage('This page opens after you return to your planner.');return;}
  setSubject(null);setSettings(false);setSearch(false);setMessage('');setRoute(target);
 }
 const intro=current.id==='welcome';
 const narration=intro?`Hi ${firstName||'there'}! I'm Sparky — let me show you around properly. I've filled in an example week so there's something real to look at on every page; none of it is saved, and your own planner is untouched underneath. Should I move through this on my own, or would you rather click Next yourself at each step?`:descriptions[current.id]??current.description;
 const plannerView=route?plannerViews[route]??'Overview':'Overview';
 const presentation=context?{...context,searchedSubject:subject,onSearchSubject:(id:string)=>{setRoute('classes');setSubject({id});setSearch(false);}}:null;
 return <LegacyDialog label="Workspace demonstration" fullScreen close={close}><ParityContext.Provider value={presentation}>
  <div className="parity-shell-frame sidebar-mode-expanded legacy-demo-frame">
   <LegacyNavigation workspace={route} tool={null} yearGroup={yearGroup} mode="expanded" account onNavigate={navigate} onSettings={()=>setSettings(value=>!value)}
    onSearch={()=>setSearch(value=>!value)} onAdmin={()=>setMessage('Admin is unavailable in the example planner.')}/>
   <main className="legacy-demo-main" onClick={event=>{
    if(event.target instanceof Element&&event.target.closest('a')){event.preventDefault();setMessage('Open the linked page after returning to your planner.');}
   }}>
    {plannerRoutes.has(route)&&<PlannerWorkspace key={plannerView} repository={repository} initialView={plannerView} onPendingChange={setHold}/>}
    {route==='classes'&&<ClassesView snapshot={snapshot} onPendingChange={setHold} saveTopic={command=>write(state=>applyTopicCommand(state,command))} saveNote={command=>write(state=>applyNoteCommand(state,command))}/>}
    {route==='tests-and-exams'&&<AssessmentsView snapshot={snapshot} onGradePendingChange={setHold} saveTest={command=>write(state=>applyTestCommand(state,command))}
     saveExamSetup={command=>write(state=>applyExamSetup(state,command))} saveResult={command=>write(state=>applyResultCommand(state,command))}/>}
    {route==='insights'&&<InsightsView snapshot={snapshot}/>}
    {route==='sparky-closet'&&<Closet snapshot={snapshot} save={command=>write(state=>applyClosetCommand(state,command))}/>}
    {route==='cao-planner'&&variant==='lc'&&<CaoView snapshot={snapshot} saveCourse={command=>write(state=>applyCourseCommand(state,command))}/>}
    {route==='flashcards'&&<FlashcardStudy snapshot={snapshot}/>}
    {route==='games'&&<Games/>}
    {route==='tools'&&<ToolDirectory/>}
    {route==='chat-rooms'&&<DemoChat/>}
    {search&&<section className="card section legacy-demo-settings"><h2>Search</h2><p className="small">Try Search once you return to your own study records.</p><NativeButton type="button" className="button" onClick={()=>setSearch(false)}>Close</NativeButton></section>}
    {settings&&<section className="card section legacy-demo-settings"><h2>Settings</h2><p className="small">Account, study preferences, appearance and timetable settings are available here. The example uses its own settings.</p><NativeButton type="button" className="button" onClick={()=>setSettings(false)}>Close</NativeButton></section>}
    {message&&<p role="status">{message}</p>}
   </main>
   <aside className="setup-assistant-widget legacy-demo-mascot" aria-label="Sparky walkthrough">
    <div className="setup-assistant-bubble"><NativeButton unstyled type="button" className="setup-assistant-dismiss" aria-label="Exit walkthrough" onClick={close}>×</NativeButton>
     <div role="status">{narration}</div>
     <div className="setup-assistant-actions">
      {intro?<><NativeButton type="button" className="button primary" onClick={()=>{setAutomatic(true);show(index+1);}}>Go ahead automatically</NativeButton>
       <NativeButton type="button" className="button" onClick={()=>{setAutomatic(false);show(index+1);}}>I'll click Next</NativeButton></>:<>
       <NativeButton type="button" className="button primary" onClick={()=>done?close():show(index+1)}>{done?'Done':'Next'}</NativeButton>
       {automatic&&!done&&<NativeButton type="button" className="button" onClick={()=>setAutomatic(false)}>Pause</NativeButton>}
      </>}
     </div>
    </div><img className="setup-assistant-mascot" src={intro?waving:pointing} alt="Sparky"/>
   </aside>
  </div>
 </ParityContext.Provider></LegacyDialog>;
}

function DemoChat(){
 const [messages,setMessages]=useState(['Anyone else stuck on Q7 of the maths mock? 😅','Try factoring first — it clicks after that']);
 const [draft,setDraft]=useState('');
 return <section className="card section parity-chat"><h2>💬 Example study group</h2><div className="chat-thread">
  {messages.map((message,index)=><article className={'chat-message'+(index?' mine':'')} key={index}><div className="chat-message-meta">{index?'You':'Ciara'}</div>{message}</article>)}</div>
  <form className="chat-composer" onSubmit={event=>{event.preventDefault();if(draft.trim()){setMessages([...messages,draft.trim()]);setDraft('');}}}>
   <NativeInput unstyled aria-label="Message" value={draft} maxLength={4000} placeholder="Message…" onChange={event=>setDraft(event.currentTarget.value)}/>
   <NativeButton type="submit" className="button primary" disabled={!draft.trim()}>Send</NativeButton>
  </form>
 </section>;
}
