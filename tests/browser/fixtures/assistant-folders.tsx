import {useMemo,useState} from 'react';
import type {SupabaseClient} from '@supabase/supabase-js';
import {AdminWorkspace} from '../../../preview/src/features/account/AdminWorkspace';
import {Announcements} from '../../../preview/src/features/account/Announcements';
import {dismissAnnouncement,applyAnnouncementAction,type AnnouncementReader} from '../../../preview/src/data/announcements';
import type {StudySessionState} from '../../../preview/src/data/study-session';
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
function NoticeFixture(){
 const [owner,setOwner]=useState('notice-owner'),[settings,setSettings]=useState<Record<string,unknown>>({dismissedAnnouncementIds:[3]}),[enabled,setEnabled]=useState(false),[writes,setWrites]=useState(0);
 const session=useMemo<StudySessionState>(()=>({status:'account',accountId:owner,local:{status:'absent'},cloud:{status:'absent'},guestReview:null}),[owner]);
 const reader=useMemo<AnnouncementReader>(()=>async signal=>signal.aborted?{status:'cancelled'}:{status:'ready',announcements:owner==='notice-owner'?[{id:1,kind:'banner',message:'Only the first fixture owner sees this banner',createdAt:'2026-12-10T12:00Z'},{id:2,kind:'popup',message:'Read this fixture popup',createdAt:'2026-12-10T12:00Z'},{id:3,kind:'banner',message:'Previously dismissed fixture notice',createdAt:'2026-12-10T12:00Z'},{id:4,kind:'action',message:'Try the theme preference',createdAt:'2026-12-09T12:00Z',payload:{buttons:[{label:'Switch to dark',settings:{theme:'dark'}}]}}]:[]},[owner]);
 return <section aria-label="Announcement fixture"><Button onClick={()=>setEnabled(v=>!v)}>Enable notice fixture</Button><Button onClick={()=>setOwner('second-notice-owner')}>Switch notice owner</Button><p>Notice saves: {writes}</p><p>Notice theme: {String(settings.theme??'light')}</p>{enabled&&<Announcements key={owner} session={session} reader={reader} settings={settings} canPopup onDismiss={async id=>{const next=dismissAnnouncement({settings},id);if('error' in next)return false;setSettings(next.snapshot.settings);setWrites(n=>n+1);return true;}} onApply={async(item,index)=>{const next=applyAnnouncementAction({settings},item,index);if('error' in next)return false;setSettings(next.snapshot.settings);setWrites(n=>n+1);return true;}}/>}</section>;
}
function AdminFixture(){
 const [owner,setOwner]=useState('fixture-admin'),[open,setOpen]=useState(false),[calls,setCalls]=useState(0);
 const account=useMemo<Extract<StudySessionState,{status:'account'}>>(()=>({status:'account',accountId:owner,local:{status:'absent'},cloud:{status:'absent'},guestReview:null}),[owner]);
 const session=useMemo(()=>({getSnapshot:()=>account,subscribe:()=>()=>{}}),[account]);
 const auth=useMemo(()=>({getSession:async()=>({data:{session:{user:{id:owner},access_token:'fixture-jwt'}},error:null}),getUser:async()=>({data:{user:{id:owner}},error:null})}) as unknown as Pick<SupabaseClient['auth'],'getSession'|'getUser'>,[owner]);
 const config=useMemo(()=>({mode:'staging' as const,projectUrl:'https://admin-fixture.example.test',publicKey:'fixture-public',storageKey:'fixture'}),[]);
 const transport=useMemo<typeof fetch>(()=>async(_url,init)=>{
  setCalls(n=>n+1);const body=JSON.parse(String(init?.body));
  if(owner!=='fixture-admin'||body.action==='unlock'&&body.password!=='fixture-password')return new Response('{}',{status:403});
  if(body.action==='unlock'){const expiresAt=Date.now()+60_000;return new Response(JSON.stringify({token:owner+'.'+expiresAt+'.sig',expiresAt}));}
  if(body.action==='list-users'&&String(body.adminToken).startsWith(owner+'.'))return new Response(JSON.stringify({users:[{id:'fixture-student',email:'synthetic-student@example.test'}]}));
  if(body.action==='get-user'&&body.userId==='fixture-student'&&String(body.adminToken).startsWith(owner+'.'))return new Response(JSON.stringify({authUser:{id:'fixture-student',email:'synthetic-student@example.test'},state:{settings:{theme:'light'},fixtureReport:'Synthetic report',subjects:[{id:'m',name:'Fixture Mathematics'}],studySessionLog:[{date:'2026-12-10',durationMinutes:45}],exams:[{name:'Private fixture assessment',end:'2026-12-10',sittings:[{subjectId:'m',result:{percent:88}}]}]},recentEvents:[{event:'save-task',created_at:'2026-12-09T12:00:00Z'}],stateUpdatedAt:'2026-12-10T17:35:12.123456+00:00'}));
  if(body.action==='analytics-overview'&&String(body.adminToken).startsWith(owner+'.'))return new Response(JSON.stringify({userCount:12,activeLast7:4,activeLast30:8,totalSessions:24,totalMinutes:480,totalEvents:80,topFeatures:[{event:'Fixture study',count:42}],correlations:{sessionsVsResult:{points:[],r:null},minutesVsResult:{points:[],r:null}}}));
  if(body.action==='create-user'&&body.email==='created@example.test'&&body.password==='fixture-new-password'&&String(body.adminToken).startsWith(owner+'.'))return new Response(JSON.stringify({ok:true,userId:'created-user'}));
  if(body.action==='patch-state-verified'&&body.userId==='fixture-student'&&body.expectedRevision==='2026-12-10T17:35:12.123456+00:00'&&JSON.stringify(body.patch)==='{"settings":{"theme":"dark"}}'&&String(body.adminToken).startsWith(owner+'.'))return new Response(JSON.stringify({ok:true,revision:'2026-12-10T17:35:12.123457+00:00'}));
  if(body.action==='delete-user'&&body.userId==='fixture-student'&&String(body.adminToken).startsWith(owner+'.'))return new Response(JSON.stringify({ok:true}));
  if(body.action==='list-announcements'&&String(body.adminToken).startsWith(owner+'.'))return new Response(JSON.stringify({announcements:[]}));
  if(body.action==='create-announcement'&&body.kind==='banner'&&body.message==='Synthetic admin notice'&&JSON.stringify(body.targetEmails)==='["target@example.test"]'&&String(body.adminToken).startsWith(owner+'.'))return new Response(JSON.stringify({ok:true}));
  if(body.action==='create-announcement'&&body.kind==='action'&&body.message==='Choose a theme'&&JSON.stringify(body.payload)==='{"buttons":[{"label":"Dark mode","settings":{"theme":"dark"}}]}'&&String(body.adminToken).startsWith(owner+'.'))return new Response(JSON.stringify({ok:true}));
  return new Response('{}',{status:400});
 },[owner]);
 const request:ReturnType<typeof createStudyAiJson>=async(input,decode,signal)=>{if(signal?.aborted)return {status:'cancelled'};if(JSON.parse(input.text).description!=='Offer dark mode')return {status:'invalid-request'};const value=decode({buttons:[{label:'Dark mode',settings:{theme:'dark'}}]});return value===undefined?{status:'invalid-response'}:{status:'ready',value};};
 return <section aria-label="Admin fixture"><Button onClick={()=>setOpen(true)}>Open fixture admin</Button><Button onClick={()=>setOwner('ordinary-fixture-user')}>Switch admin fixture owner</Button><p>Admin requests: {calls}</p>{open&&<AdminWorkspace key={owner} auth={auth} session={session} account={account} config={config} transport={transport} onClose={()=>setOpen(false)} request={request}/>}</section>;
}
function Fixture(){const [owner,setOwner]=useState('first');return <><Button onClick={()=>setOwner(value=>value==='first'?'second':'first')}>Switch fixture owner</Button><Workspace key={owner} owner={owner}/><NoticeFixture/><AdminFixture/></>;}
const root=document.getElementById('root');if(root)createRoot(root).render(<Fixture/>);
