import type {SpotifyReturn} from './data/spotify-auth';
import { lazy, Suspense, useCallback, useEffect, useState, type MouseEvent,type CSSProperties } from 'react';
import {useRetireLegacyRootWorker} from './mobile-install';
import { MobileInstallPanel } from './features/mobile/MobileInstallPanel';
import { Games } from './features/games/Games';
import {OfficialExamCalendar} from './features/assessments/OfficialExamCalendar';
import { ExamPrep } from './features/exam-prep/ExamPrep';
import { PastPapers } from './features/papers/PastPapers';
import { ApplicationNavigation, SidebarFrame, ToolDirectory } from './ui/ApplicationNavigation';
import { Button, SelectField } from './ui/controls';
import { coreWorkspace, coreTitle, resolveCoreLocation, practiceSectionFor,type PracticeSection } from './workspace-navigation';
import type { PlannerView } from './features/planner/PlannerWorkspace';
import type { BackupView } from './features/StudyBackup';
import { workspaceRoutes, type WorkspaceRoute } from './workspace-routes';
import './ui/tokens.css';
import { FeatureRequestsGuest } from './features/feedback/FeatureRequests';
import { CommunityGuest } from './features/flashcards/Community';
import { StudyBackup } from './features/StudyBackup';
import { PlannerWorkspace } from './features/planner/PlannerWorkspace.tsx';
import {studyCheckpointKey,clearCheckpoint} from './features/learning/study-checkpoint';
import {clearImportDrafts} from './features/learning/import-draft-cleanup';
import {practiceDraftKey,clearPracticeDraft} from './features/learning/practice-draft';
import { createBrowserPlannerStorage, createLocalPlannerRepository } from './features/planner/planner-repository.ts';
import { MatrixCalculator } from './features/tools/MatrixCalculator';
import { GraphPlotter } from './features/tools/GraphPlotter';
import { ProbabilityCalculator } from './features/tools/ProbabilityCalculator';
import { DifferentiationCalculator, IntegrationCalculator } from './features/tools/CalculusCalculator';
import { ExamCountdown } from './features/tools/ExamCountdown';
import { ExamTimeAllocation } from './features/tools/ExamTimeAllocation';
import { IrishVerbConjugator, SpanishVerbConjugator } from './features/tools/ConjugationCalculator';
import { ReferencingGenerator } from './features/tools/ReferencingGenerator';
import { PrintableTimetableTool } from './features/planner/PrintableTimetable';
import { CircuitSimulator, RayDiagramSimulator } from './features/tools/PhysicsSimulators';
import { EconomicsSimulator, EconomicsGraphGenerator } from './features/tools/EconomicsSimulator';
import { VirtualLabTool } from './features/tools/VirtualLabTool';
import { QuadraticSolver, SimultaneousSolver, SuvatCalculator, TrigonometrySolver, ChemistryCalculator, SignificantFiguresCalculator, UnitConverter, WordCounter, StatisticsCalculator, PeriodicTable } from './features/tools/LegacyCalculators';
import { ScientificCalculator } from './features/tools/ScientificCalculator';
import { CaoPointsCalculator } from './features/tools/CaoPointsCalculator';
import { GradeBoundaries, StudyCatchUp, EssayPlanner, PomodoroTimer, CourseworkDeadlines, SubjectChoice, CaoEligibility, SraithRandomiser, MarksNeeded } from './features/tools/OrganisationTools';
import { AppliedMathsSimulator, AccountingWorksheet, BiologyDiagrams } from './features/tools/SubjectPracticeTools';
import { MusicIntervals, MusicChords, MusicTheory } from './features/tools/MusicPracticeTools';
import { OralPractice, ListeningPractice } from './features/tools/LanguagePracticeTools';
import { TranslationTool } from './features/tools/TranslationTool';
import { GradeExplorer } from './features/tools/GradeExplorer';
import { EquationBalancer } from './features/tools/EquationBalancer';
import { site, studySites, variant, liveRelease, type Surface } from './site';
import {accountColourTokens,type AccountAppearance} from './features/account/account-appearance';
import type { AccountView } from './features/account/StagingAccount';
import { type PreviewTool } from './tools';

const ClosetGuest=lazy(()=>import('./features/rewards/Closet').then(module=>({default:module.ClosetGuest})));
const Sparky=lazy(()=>import('./features/assistant/Sparky'));
const MathsHelper=lazy(()=>import('./features/assistant/MathsHelper'));
const FormulaBook=variant==='lc'?lazy(()=>import('./features/formula/FormulaBook')):null;
import { resolveAccountConfig } from './data/account-config';
import {PublicAnnouncements} from './features/account/PublicAnnouncements';
declare const __STUDY_PRODUCTION_CANDIDATE__: boolean;
declare const __STUDY_PRODUCTION_PUBLIC_KEY__: string;
export const accountConfig=resolveAccountConfig({variant,origin:window.location.origin,stagingKey:import.meta.env.VITE_STUDY_STAGING_PUBLIC_KEY as string|undefined,productionKey:__STUDY_PRODUCTION_PUBLIC_KEY__||undefined,productionCandidate:__STUDY_PRODUCTION_CANDIDATE__});
// Keep the entire account bundle out of keyless builds, not merely hidden at runtime.
const StagingAccount = (__STUDY_PRODUCTION_CANDIDATE__ || import.meta.env.VITE_STUDY_STAGING_PUBLIC_KEY) && accountConfig
  ? lazy(() => import('./features/account/StagingAccount')) : null;

const calculators = {
  'matrix-calculator': MatrixCalculator,
  'graph-plotter': GraphPlotter,
  'probability-distribution': ProbabilityCalculator,
  'chemical-equation-balancer': EquationBalancer,
  'differentiation-calculator': DifferentiationCalculator,
  'integration-calculator': IntegrationCalculator,
  'exam-countdown': ExamCountdown,
  'exam-time-allocation': ExamTimeAllocation,
  'irish-verb-conjugator': IrishVerbConjugator,
  'spanish-verb-conjugator': SpanishVerbConjugator,
  'bibliography-generator': ReferencingGenerator,
  'printable-study-timetable': PrintableTimetableTool,
  'circuit-simulator': CircuitSimulator,
  'ray-diagram-simulator': RayDiagramSimulator,
  'economics-simulator': EconomicsSimulator,
  'economics-graph-generator': EconomicsGraphGenerator,
  'physics-virtual-lab': VirtualLabTool,
  'quadratic-solver': QuadraticSolver,
  'simultaneous-equation-solver': SimultaneousSolver,
  'suvat-calculator': SuvatCalculator,
  'trigonometry-solver': TrigonometrySolver,
  'chemistry-calculator': ChemistryCalculator,
  'significant-figures-calculator': SignificantFiguresCalculator,
  'unit-converter': UnitConverter,
  'word-counter': WordCounter,
  'statistics-calculator': StatisticsCalculator,
  'periodic-table': PeriodicTable,
  'scientific-calculator': ScientificCalculator,
  'cao-points-calculator': CaoPointsCalculator,
  "grade-boundaries": GradeBoundaries,
  "study-catch-up-planner": StudyCatchUp,
  "essay-planner": EssayPlanner,
  "pomodoro-timer": PomodoroTimer,
  "coursework-deadlines": CourseworkDeadlines,
  "subject-choice-adviser": SubjectChoice,
  "cao-eligibility-checker": CaoEligibility,
  "sraith-pictiur-randomiser": SraithRandomiser,
  "marks-needed-calculator": MarksNeeded,
  "applied-maths-simulator": AppliedMathsSimulator,
  "accounting-worksheet": AccountingWorksheet,
  "biology-diagram-trainer": BiologyDiagrams,
  "music-interval-trainer": MusicIntervals,
  "music-chord-trainer": MusicChords,
  "music-theory-trainer": MusicTheory,
  "oral-practice": OralPractice,
  "listening-practice": ListeningPractice,
  "translate": TranslationTool,
  "leaving-cert-grade-explorer": GradeExplorer
} satisfies Record<PreviewTool, () => React.JSX.Element>;


type NavigationState={
 workspace:WorkspaceRoute|null;
 practiceSection:PracticeSection|null;
 planner:{view:PlannerView|undefined;request:number};
 backup:{view:BackupView;request:number};
 account:{view:AccountView;request:number};
 plannerOpened:boolean;
 backupOpened:boolean;
};
function accountViewFor(workspace:WorkspaceRoute|null):AccountView{
 const route=workspace?workspaceRoutes[workspace]:null;
 if(route?.kind==='backup'||route?.kind==='assistant')return route.view;
 if(route?.kind==='account')return route.view??'recovery';
 if(route?.kind==='papers')return 'papers';
 if(route?.kind==='games')return 'games';
 if(route?.kind==='formula')return 'formula';
 return 'planner';
}
function initialNavigation(workspace:WorkspaceRoute|null):NavigationState{
 const route=workspace?workspaceRoutes[workspace]:null;
 const practiceSection=practiceSectionFor(workspace,window.location.search);
 return {workspace,practiceSection,planner:{view:route?.kind==='planner'?route.view:undefined,request:0},
  backup:{view:practiceSection?'insights':route?.kind==='backup'?route.view:'flashcards',request:0},
  account:{view:practiceSection?'insights':accountViewFor(workspace),request:0},
  plannerOpened:route?.kind==='planner'&&!practiceSection,backupOpened:!!practiceSection||!route||route.kind==='backup'};
}
function nextNavigation(previous:NavigationState,workspace:WorkspaceRoute|null):NavigationState{
 const route=workspace?workspaceRoutes[workspace]:null;
 const practiceSection=practiceSectionFor(workspace,window.location.search);
 return {...previous,workspace,practiceSection,
  planner:route?.kind==='planner'?{view:route.view,request:previous.planner.request+1}:previous.planner,
  backup:practiceSection?{view:'insights',request:previous.backup.request+1}:route?.kind==='backup'?{view:route.view,request:previous.backup.request+1}:previous.backup,
  account:{view:practiceSection?'insights':accountViewFor(workspace),request:previous.account.request+1},
  plannerOpened:previous.plannerOpened||route?.kind==='planner',
  backupOpened:previous.backupOpened||!!practiceSection||!route||route.kind==='backup'};
}
export function App({ surface, tool, workspace:initialWorkspace=null,spotifyReturn=null }: { surface: Surface; tool: PreviewTool | null; workspace?:WorkspaceRoute|null;spotifyReturn?:SpotifyReturn|null }) {
  const [adminOpen,setAdminOpen]=useState(false);
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('system');
  const [accountAppearance,setAccountAppearance]=useState<AccountAppearance|null>(null);
  const [studyFocus,setStudyFocus]=useState(false);
  const activeTheme=accountAppearance?.theme??theme;
  const themeStyle=accountAppearance?.theme==='color'?accountColourTokens(accountAppearance.accent):{};
  const mobile = surface === 'mobile';
  useRetireLegacyRootWorker(mobile);
  const hub = variant === 'hub';
  const livePath = mobile ? '/mobile/' : '/';
  const core=!tool&&coreWorkspace(initialWorkspace,variant);
  const clientNavigation=core&&!mobile;
  const [navigation,setNavigation]=useState(()=>initialNavigation(initialWorkspace));
  const workspace=navigation.workspace;
  const route=workspace?workspaceRoutes[workspace]:null;
  const [showPlanner, setShowPlanner] = useState(false);
  const [plannerVersion, setPlannerVersion] = useState(0);
  const [accountPending,setAccountPending]=useState(false),[navigationMessage,setNavigationMessage]=useState('');
  const reportAccountPending=useCallback((pending:boolean)=>{setAccountPending(pending);if(!pending)setNavigationMessage('');},[]);
  const [planner] = useState(() => variant === 'hub' ? null : createLocalPlannerRepository(createBrowserPlannerStorage(variant)));
  const Calculator = tool ? calculators[tool] : null;
  const applyLocation=useCallback((target:WorkspaceRoute|null)=>{
    // Never leave media playing in a view that is about to be hidden.
    document.querySelectorAll<HTMLMediaElement>('#content audio, #content video').forEach(element=>element.pause());
    setNavigationMessage('');
    setAdminOpen(false);
    setNavigation(previous=>nextNavigation(previous,target));
    document.title=liveRelease?coreTitle(target,site.brand).replace(/ Preview$/,''):coreTitle(target,site.brand);
    window.scrollTo(0,0);
    document.getElementById('content')?.focus({preventScroll:true});
  },[]);
  useEffect(()=>{
    if(!clientNavigation)return;
    const pop=()=>{
      const location=resolveCoreLocation(window.location.pathname,variant);
      if(!location)return;
      if(accountPending){
        const current=(workspace?'/'+workspace:'/')+(navigation.practiceSection?'?section='+navigation.practiceSection:'');
        if(window.location.pathname+window.location.search!==current)window.history.pushState(null,'',current);
        setNavigationMessage('Save or cancel the open account work before leaving this page.');
        return;
      }
      applyLocation(location.workspace);
    };
    window.addEventListener('popstate',pop);
    return()=>window.removeEventListener('popstate',pop);
  },[applyLocation,clientNavigation,accountPending,workspace,navigation.practiceSection]);
  useEffect(()=>{if(!accountPending)return;const guard=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};window.addEventListener('beforeunload',guard);return()=>window.removeEventListener('beforeunload',guard);},[accountPending]);
  function navigate(event:MouseEvent<HTMLAnchorElement>){
    if(!clientNavigation||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||event.currentTarget.target||event.currentTarget.hasAttribute('download'))return;
    const url=new URL(event.currentTarget.href,window.location.href);
    if(accountPending){event.preventDefault();setNavigationMessage('Save or cancel the open account work before leaving this page.');return;}
    if(url.origin!==window.location.origin||url.search||url.hash)return;
    const target=resolveCoreLocation(url.pathname,variant);
    if(!target)return;
    event.preventDefault();
    if(url.pathname!==window.location.pathname||window.location.search||window.location.hash)window.history.pushState(null,'',url.pathname);
    applyLocation(target.workspace);
  }
  const openNotebookMaths=useCallback(()=>{
    if(!clientNavigation)return;
    if(window.location.pathname!=='/maths-helper')window.history.pushState(null,'','/maths-helper');
    applyLocation('maths-helper');
  },[applyLocation,clientNavigation]);
  function openLocal(){
    setShowPlanner(true);
    setNavigation(previous=>({...previous,plannerOpened:true}));
  }
  const staging=accountConfig && StagingAccount ? <Suspense fallback={<p role="status">Loading staging account…</p>}><StagingAccount spotifyReturn={spotifyReturn} config={accountConfig} initialView={navigation.account.view} viewRequest={navigation.account.request} mobile={mobile} practiceSection={navigation.practiceSection} {...(navigation.planner.view?{plannerView:navigation.planner.view}:{})} plannerRequest={navigation.planner.request} onPendingChange={reportAccountPending} onAppearanceChange={setAccountAppearance} onStudyFocusChange={setStudyFocus} onNotebookMaths={openNotebookMaths} adminOpen={adminOpen} onCloseAdmin={()=>setAdminOpen(false)}/></Suspense>:null;
  const localCheckpoint=studyCheckpointKey('local-planner',variant)??undefined;
  const localPanel=planner&&<section className="study-panel" aria-labelledby="local-planner">
    <h2 id="local-planner">Local study planner</h2>
    <p>Plan your timetable, tasks and exams. Changes are saved in this browser.</p>
    {navigation.plannerOpened?<PlannerWorkspace repository={planner} checkpointKey={localCheckpoint} key={plannerVersion} {...(navigation.planner.view?{initialView:navigation.planner.view}:{})} viewRequest={navigation.planner.request}/>:<Button onClick={openLocal}>Open local planner</Button>}
  </section>;
  const backup=planner&&<StudyBackup localPlanner={planner} initialView={navigation.backup.view} viewRequest={navigation.backup.request} practiceSection={navigation.practiceSection} flashcardsOnly={mobile} openLocal={()=>{if(localCheckpoint){try{clearCheckpoint(window.sessionStorage,localCheckpoint);clearPracticeDraft(window.sessionStorage,practiceDraftKey(localCheckpoint));clearImportDrafts(window.sessionStorage,localCheckpoint);}catch{/* Local storage unavailable. */}}openLocal();setPlannerVersion(version=>version+1);}}/>;
  const showLocal=!mobile&&!navigation.practiceSection&&(!route||route.kind==='planner'||route.kind==='backup'&&showPlanner);
  const showBackup=!!navigation.practiceSection||!route||route.kind==='backup';
  return (
   <div className="preview-shell sl-ui app-shell" data-theme={activeTheme} data-study-focus={!!accountAppearance&&studyFocus} style={{...themeStyle,'--mascot-filter':accountAppearance?.mascotFilter??'none'} as CSSProperties}>
    <a className="skip-link" href="#content">Skip to content</a>
    <header className="preview-header">
      <a className="brand" href="/" onClick={navigate}>{site.brand}<span className="app-version">{liveRelease?'2.0':'2.0 preview'}</span></a>
      {accountAppearance?<span className="sl-help" aria-label="Account appearance">Account appearance: {activeTheme==='color'?'Custom colour':activeTheme==='dark'?'Dark':'Light'} · change in account settings</span>:<SelectField label="Appearance" options={[{id:'system',label:'System'},{id:'light',label:'Light'},{id:'dark',label:'Dark'}]} value={theme} onChange={value=>{if(value==='light'||value==='dark'||value==='system')setTheme(value);}}/>}
    </header>
    <div className={hub||mobile?'app-body app-hub':'app-body'} data-sidebar-mode={accountAppearance?.sidebarMode??'expanded'}>
      {!hub&&!mobile&&<SidebarFrame key={accountAppearance?.sidebarMode??'guest'} mode={accountAppearance?.sidebarMode??'expanded'}><ApplicationNavigation mobile={mobile} tool={tool} workspace={workspace} onNavigate={navigate} {...(core&&staging?{onOpenAdmin:()=>{if(accountPending){setNavigationMessage('Save or cancel the open account work before opening admin.');return;}setAdminOpen(true);}}:{})}/></SidebarFrame>}
      <main className="preview-content" id="content" tabIndex={-1}>
       {navigationMessage&&<p role="status">{navigationMessage}</p>}
       {!core&&!(route?.kind==='papers'&&staging)&&accountConfig&&!hub&&!mobile&&<PublicAnnouncements config={accountConfig} canPopup={tool!=='pomodoro-timer'&&tool!=='oral-practice'&&tool!=='listening-practice'}/>}
       {Calculator?<Calculator/>:route&&!hub?<><div className="app-page-heading"><span className="app-nav-caption">Study workspace</span><h1>{navigation.practiceSection==='today'?'Study today':navigation.practiceSection==='mistakes'?'Mistake notebook':navigation.practiceSection==='syllabus'?'Syllabus tracker':navigation.practiceSection==='readiness'?'Exam readiness':route.label}</h1></div>
        {route.kind==='tools'&&<ToolDirectory/>}
        {route.kind==='exam-prep'&&<ExamPrep/>}
        {workspace==='tests-and-exams'&&!staging&&<OfficialExamCalendar/>}
        {route.kind==='papers'&&(staging??<PastPapers/>)}
        {route.kind==='games'&&!staging&&<Games/>}
        {route.kind==='assistant'&&route.view==='sparky'&&!staging&&<Suspense fallback={<p role="status">Loading Sparky…</p>}><Sparky originalUrl={site.origin}/></Suspense>}
        {route.kind==='assistant'&&route.view==='maths'&&!staging&&<Suspense fallback={<p role="status">Loading Maths Helper…</p>}><MathsHelper initialCourse={variant==='jc'?'jc':'lc'} originalUrl={site.origin+'/maths-helper'}/></Suspense>}
        {route.kind==='formula'&&FormulaBook&&!staging&&<Suspense fallback={<p role="status">Loading formula book…</p>}><FormulaBook/></Suspense>}
        {route.kind==='account'&&route.view==='community'&&!staging&&<CommunityGuest originalUrl={site.origin}/>}
        {route.kind==='account'&&route.view==='closet'&&!staging&&<Suspense fallback={<p role="status">Loading closet…</p>}><ClosetGuest originalUrl={site.origin}/></Suspense>}
        {route.kind==='account'&&route.view==='requests'&&!staging&&<FeatureRequestsGuest originalUrl={site.origin}/>}
        {route.kind==='account'&&route.view!== 'community'&&route.view!=='requests'&&route.view!=='closet'&&!staging&&<section className="study-panel"><h2>Guest preview</h2><p>No staging account is enabled on this build. Your production account is not connected. You can open a study backup or use the local planner.</p><div className="preview-actions"><a href="/flashcards" onClick={navigate}>Open a backup</a><a href="/study-planner" onClick={navigate}>Open planner</a></div></section>}
       </>:<>
        <h1>{site.brand}{mobile?' Mobile':''}{liveRelease?'':' Preview'}</h1>
        <div className="preview-actions">
         {hub?studySites.map(({brand,origin})=><a key={brand} href={origin+'/'}>Open {brand}</a>):!liveRelease?<a href={site.origin+livePath}>Open {site.brand}{mobile?' Mobile':''}</a>:null}
        </div>
        {mobile&&<MobileInstallPanel/>}
        {mobile&&<nav aria-label="Mobile navigation" className="study-actions"><a href="/mobile/" aria-current="page">Mobile</a><a href="/">Open web workspace</a></nav>}
        {!hub&&!mobile&&<div className="app-welcome sl-stack"><p>{liveRelease?'Plan your study, practise flashcards and explore the tools.':'Explore the new workspace. Your original site remains separate while migration is in progress.'}</p><div className="app-tool-grid">{[{href:'/study',title:'Recommended study',description:'Plan your next study session'},{href:'/timetable',title:'Timetable',description:'Review and organise your week'},{href:'/flashcards',title:'Flashcards',description:'Open and study a backup'},{href:'/tools',title:'Study tools',description:'Calculators and interactive simulations'}].map(item=><a className="app-tool-tile" key={item.href} href={item.href} onClick={navigate}><strong>{item.title}</strong><span>{item.description}</span></a>)}</div></div>}
       </>}
       {core&&<>
        {staging}
        {!mobile&&(showLocal||navigation.plannerOpened)&&<div className="app-persistent-panel" hidden={!showLocal}>{localPanel}</div>}
        {navigation.backupOpened&&<div className="app-persistent-panel" hidden={!showBackup}>{backup}</div>}
       </>}
      </main>
    </div>
   </div>
  );
}
