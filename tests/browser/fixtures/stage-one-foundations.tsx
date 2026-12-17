import {MarkedExamUpload} from '../../../preview/src/features/assessments/MarkedExamUpload';
import {FlashcardStudy} from '../../../preview/src/features/flashcards/FlashcardStudy';
import {GeneratedCards} from '../../../preview/src/features/flashcards/GeneratedCards';
import {AccountFlashcardEditor,type SaveAccountChange} from '../../../preview/src/features/flashcards/AccountFlashcardEditor';
import type {createStudyAiJson} from '../../../preview/src/data/study-ai-json';
import {QuizletImport} from '../../../preview/src/features/flashcards/QuizletImport';
import {AdaptivePracticeControls} from '../../../preview/src/features/flashcards/AdaptivePracticeControls';
import {DeckDiagramEditor} from '../../../preview/src/features/flashcards/DeckDiagramEditor';
import type {BankMode} from '../../../preview/src/features/flashcards/adaptive-bank';
import {useMemo,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {SocialNotifications,emptySocialBadges} from '../../../preview/src/features/account/SocialNotifications';
import {CurriculumSummary} from '../../../preview/src/features/classes/CurriculumSummary';
import type {SocialActivity,AccountActivity} from '../../../preview/src/data/account-activity';
import type {StudySessionState} from '../../../preview/src/data/study-session';
import {NativeButton} from '../../../preview/src/ui/native-controls';
const batchSnapshot={settings:{},subjects:[{id:'bio',name:'Biology'}],flashcardDecks:[]};
const mockAi:ReturnType<typeof createStudyAiJson>=async(input,decode)=>{const value=decode(input.system.startsWith('Proofread')?{results:[{index:0,verdict:'keep'}]}:{outline:'Fixture outline',cards:[{format:'term',front:'Fixture question',back:'Fixture answer'}]});return value===undefined?{status:'invalid-response'}:{status:'ready',value};};
import {EmbeddedSmartReview} from '../../../preview/src/features/learning/EmbeddedSmartReview';
import type {LegacyStudySnapshot} from '../../../preview/src/data/legacy-snapshot';
function NumericFixture({algebra=false,equation=false,expanded=false,working=false,variant=false}:{algebra?:boolean;equation?:boolean;expanded?:boolean;working?:boolean;variant?:boolean}){
 const [snapshot,setSnapshot]=useState<LegacyStudySnapshot>({settings:{},subjects:[{id:'p',name:algebra||equation||expanded||variant?'Maths':'Physics',active:true}],flashcardDecks:[{id:'d',subjectId:'p',topic:algebra||equation||expanded||variant?'Algebra':'Motion',isPrivate:true,cards:[{id:'c',front:variant?'Explain how to expand two brackets.':working?'A body starts at rest with acceleration 3 m/s² for 4 s. Give acceleration and final speed.':expanded?'Expand and collect (2x+3)(x+1).':equation?'Solve 2x²+5x+3=0.':algebra?'Give an equivalent polynomial.':'Calculate the acceleration.',back:variant?'Multiply each term by each term and collect like terms.':working?'Multiply acceleration by elapsed time.':expanded?'Multiply each term and collect like terms.':equation?'Factorise and apply the zero-product rule.':algebra?'Multiply each term and collect coefficients.':'Divide the force by the mass.'}]}],flashcardLearning:{reviewHistory:[],savedSessions:[]}});
 const current=useRef(snapshot);
 const [message,setMessage]=useState(''),[review,setReview]=useState(false);
 const save:SaveAccountChange=async(revision,change)=>{
  if(revision!=='fixture')return false;
  const result=change(current.current);
  if('error' in result){setMessage(result.error);return false;}
  current.current=result.snapshot;setSnapshot(result.snapshot);setMessage('Saved');return true;
 };
 return <section aria-label={variant?"Generated mathematical practice fixture":working?"Checkpoint practice fixture":expanded?"Expanded practice fixture":equation?"Equation practice fixture":algebra?"Algebra practice fixture":"Numerical practice fixture"}><p role="status">{message}</p><AccountFlashcardEditor snapshot={snapshot} revision="fixture" save={save}/><NativeButton type="button" onClick={()=>setReview(true)}>{variant?'Open guided generated review':working?'Open guided checkpoint review':expanded?'Open guided expanded review':equation?'Open guided equation review':algebra?'Open guided algebra review':'Open guided numerical review'}</NativeButton>{review&&<EmbeddedSmartReview snapshot={snapshot} revision="fixture" deckId="d" subjectId="p" reviewId="11111111-2222-4333-8444-555555555555" save={save}/>}</section>;
}
function ExamImportFixture(){
 const calls=useRef<Record<number,number>>({});
 const [saved,setSaved]=useState(0),[allowSecond,setAllowSecond]=useState(false);
 const request:ReturnType<typeof createStudyAiJson>=async(input,decode,signal)=>{
  const page=Number(JSON.parse(input.text).page);
  calls.current[page]=(calls.current[page]??0)+1;
  if(!input.image||!input.image.data.startsWith('/9j/'))return {status:'invalid-request'};
  if(page===1&&calls.current[page]===1)return {status:'invalid-response'};
  if(page===2&&!allowSecond)return new Promise(resolve=>signal?.addEventListener('abort',()=>resolve({status:'cancelled'}),{once:true}));
  const value=decode({questions:[{reference:'Q'+page,prompt:'Fixture page '+page+' question',maxMarks:10,teacherMarks:4,topic:'Arithmetic',uncertain:true}]});
  return value===undefined?{status:'invalid-response'}:{status:'ready',value};
 };
 return <section aria-label="PDF extraction fixture"><NativeButton type="button" onClick={()=>setAllowSecond(true)}>Allow second page response</NativeButton><p>Saved questions: {saved}</p><MarkedExamUpload snapshot={{settings:{},subjects:[{id:'m',name:'Maths'}]}} context={{examId:'fixture',subjectId:'m',title:'Fixture exam'}} save={async input=>{setSaved(input.questions.length);return true;}} request={request} demo={false} disabled={false} onPendingChange={()=>{}}/></section>;
}
function Fixture(){
 const [batchMounted,setBatchMounted]=useState(true),[batchSave,setBatchSave]=useState('');
 const [generatorMounted,setGeneratorMounted]=useState(true),[generatorOwner,setGeneratorOwner]=useState('first'),[generatorRevision,setGeneratorRevision]=useState('rev-1'),[generatorSaves,setGeneratorSaves]=useState(0);
 const [quizletDraft,setQuizletDraft]=useState<Record<string,string>>({}),[quizletMounted,setQuizletMounted]=useState(true),[quizletSave,setQuizletSave]=useState('');
 const [mode,setMode]=useState<BankMode|null>(null);
 const [diagramDraft,setDiagramDraft]=useState<Record<string,string>>({});
 const [diagramMounted,setDiagramMounted]=useState(true);
 const [diagramSaves,setDiagramSaves]=useState(0);
 const [owner,setOwner]=useState('first'),[room,setRoom]=useState<string|null>(null),[view,setView]=useState('dashboard');
 const [polls,setPolls]=useState(0),[opens,setOpens]=useState(0);
 const [badges,setBadges]=useState(emptySocialBadges);
 const activity=useRef<SocialActivity>({messages:[{roomId:'a',id:'9007199254740992'},{roomId:'b',id:'9007199254740993'}],chatInvites:['invite'],gameInvites:[],turns:[]});
 const account=useMemo<StudySessionState>(()=>({status:'account',accountId:owner,local:{status:'absent'},cloud:{status:'absent'},guestReview:null}),[owner]);
 const session=useMemo(()=>({getSnapshot:()=>account,subscribe:()=>()=>{}}),[account]);
 const service=useMemo<AccountActivity>(()=>({record:async()=>true,social:async(_owner,signal)=>{if(signal.aborted)return null;setPolls(n=>n+1);return _owner==='first'?activity.current:{messages:[],chatInvites:[],gameInvites:[],turns:[]};}}),[]);
 return <><section aria-label="Social fixture"><p>Polls: {polls}</p><p>Navigation attempts: {opens}</p><p>Unread rooms: {badges.roomIds.length} · Invitations: {badges.chatInvites}</p>
 <NativeButton type="button" onClick={()=>{activity.current={...activity.current,messages:[{roomId:'a',id:'9007199254740993'},{roomId:'b',id:'9007199254740994'}]};window.dispatchEvent(new Event('focus'));}}>Receive activity</NativeButton>
 <NativeButton type="button" onClick={()=>{setView('chat');setRoom('a');}}>Open room A</NativeButton>
 <NativeButton type="button" onClick={()=>{setView('chat');setRoom('b');}}>Open room B</NativeButton>
 <NativeButton type="button" onClick={()=>{setOwner('second');setRoom(null);setView('dashboard');}}>Switch social owner</NativeButton>
 <SocialNotifications key={owner} owner={owner} session={session} service={service} activeRoom={room} view={view} blocked={false} showPermission={false} onBadges={setBadges} openChat={()=>setOpens(n=>n+1)} openGames={()=>setOpens(n=>n+1)}/>
 </section><div aria-label="Physics cohort"><CurriculumSummary cycle="lc" subjectId="lc-physics" examYear={2027} level="H"/></div><div aria-label="Maths cohort"><CurriculumSummary cycle="lc" subjectId="lc-mathematics" examYear={2029} level="H"/></div><div aria-label="Junior cycle"><CurriculumSummary cycle="jc" subjectId="jc-mathematics" examYear={2027}/></div><section aria-label="Adaptive modes fixture"><AdaptivePracticeControls snapshot={{settings:{}}} deckIds={['fixture-deck']} startBankReview={()=>{}} generateBank={async(ids,kind)=>{if(ids[0]==='fixture-deck')setMode(kind);return 'Generated fixture';}}/><p>Mode: {mode??'none'}</p></section><section aria-label="Diagram fixture"><NativeButton type="button" onClick={()=>setDiagramMounted(!diagramMounted)}>Toggle diagram editor</NativeButton><p>Diagram saves: {diagramSaves}</p>{diagramMounted&&<DeckDiagramEditor original={undefined} restored={diagramDraft} persist={(diagram,fields)=>setDiagramDraft({...fields,diagram:JSON.stringify(diagram)})} busy={false} save={async()=>{setDiagramSaves(n=>n+1);return false;}} cancel={()=>setDiagramMounted(false)}/>}</section><section aria-label="Quizlet fixture"><NativeButton type="button" onClick={()=>setQuizletMounted(!quizletMounted)}>Toggle Quizlet</NativeButton>{quizletMounted&&<QuizletImport restored={quizletDraft} persist={setQuizletDraft} sections={[{label:'No section',sectionId:'',subId:''}]} newDeck={{subjects:[{id:'bio',name:'Biology'}]}} busy={false} save={async(cards,_section,destination)=>{setQuizletSave(JSON.stringify({cards,destination}));return false;}} cancel={()=>setQuizletMounted(false)}/>}<p data-testid="quizlet-save">{quizletSave}</p></section><section aria-label="Manual batch fixture"><NativeButton type="button" onClick={()=>setBatchMounted(v=>!v)}>Toggle batch editor</NativeButton>{batchMounted&&<AccountFlashcardEditor snapshot={batchSnapshot} revision="rev-1" draftOwner="batch-owner" draftBrand="lc" save={async(_revision,change)=>{setBatchSave(JSON.stringify(change(batchSnapshot)));return false;}}/>}<p data-testid="batch-save">{batchSave}</p></section><section aria-label="AI draft fixture"><NativeButton type="button" onClick={()=>setGeneratorMounted(v=>!v)}>Toggle AI editor</NativeButton><NativeButton type="button" onClick={()=>setGeneratorOwner(v=>v==='first'?'second':'first')}>Switch AI owner</NativeButton><NativeButton type="button" onClick={()=>setGeneratorRevision('rev-2')}>Advance AI revision</NativeButton><p>AI saves: {generatorSaves}</p>{generatorMounted&&<GeneratedCards key={generatorOwner} snapshot={batchSnapshot} revision={generatorRevision} draftOwner={generatorOwner} draftBrand="lc" request={mockAi} save={async()=>{setGeneratorSaves(n=>n+1);return false;}}/>}</section><section aria-label="Desktop library fixture"><FlashcardStudy speechEnabled snapshot={{settings:{},subjects:[{id:'bio',name:'Biology'},{id:'chem',name:'Chemistry'}],flashcardDecks:[{id:'bio-deck',subjectId:'bio',topic:'Cells',cards:[{id:'b1',front:'Nucleus',back:'Genetic material'}]},{id:'chem-deck',subjectId:'chem',topic:'Rates',cards:[{id:'c1',front:'Catalyst',back:'Activation energy'}]}]}}/></section><NumericFixture/><NumericFixture algebra/><NumericFixture equation/><NumericFixture expanded/><NumericFixture working/><NumericFixture variant/><ExamImportFixture/></>;
}
const root=document.getElementById('root');if(root)createRoot(root).render(<Fixture/>);
