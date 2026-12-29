import {pagesBase,pagesDemo,pagesHref,localPath} from './pages-path';
import type {SpotifyReturn} from './data/spotify-auth';
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useState, type MouseEvent,type CSSProperties } from 'react';
import {PracticeStoreContext,PracticeStoreReportContext,type PracticeStore} from './features/practice/practice';
import {useRetireLegacyRootWorker} from './mobile-install';


const GuestStudyWorkspace=lazy(()=>import('./features/account/GuestStudyWorkspace'));


import { ApplicationNavigation, SidebarFrame, ToolDirectory } from './ui/ApplicationNavigation';
import { Button, SelectField } from './ui/controls';
import { coreWorkspace, coreTitle, resolveCoreLocation, practiceSectionFor,type PracticeSection } from './workspace-navigation';
import type {SetupTourPath} from './features/account/setup-assistant';
import type { PlannerView } from './features/planner/PlannerWorkspace';
import {studyCheckpointKey,clearCheckpoint} from './features/learning/study-checkpoint';
import {clearImportDrafts} from './features/learning/import-draft-cleanup';
import {practiceDraftKey,clearPracticeDraft} from './features/learning/practice-draft';
import type { BackupView } from './features/StudyBackup';
import {isWorkspaceRoute,workspaceRoutes, type WorkspaceRoute } from './workspace-routes';
import './ui/tokens.css';




import { createBrowserPlannerStorage, createLocalPlannerRepository } from './features/planner/planner-repository.ts';






















import { site, studySites, variant, liveRelease, parityShell, type Surface } from './site';
import {LegacyLanding,LegacyPrivacy,type LandingAuthMode} from './parity/LegacyLanding';
import {LegacyNavigation} from './parity/LegacyNavigation';
import {ParityContext,initialIdentity,type ParityIdentity,type ParitySocialBadges} from './parity/presentation';
import './parity/legacy-layout.css';
import {accountColourTokens,readAccountAppearance,type AccountAppearance} from './features/account/account-appearance';
import {readStartupAppearance,writeStartupAppearance} from './features/account/startup-appearance';
import type { AccountView } from './features/account/StagingAccount';
import { type PreviewTool } from './tools';

// Route families are loaded on demand; persistent planner and backup panels retain their mounted state.
const MobileInstallPanel=lazy(()=>import('./features/mobile/MobileInstallPanel').then(module=>({default:module.MobileInstallPanel})));
const Games=lazy(()=>import('./features/games/Games').then(module=>({default:module.Games})));
const ExamPrep=lazy(()=>import('./features/exam-prep/ExamPrep').then(module=>({default:module.ExamPrep})));
const PastPapers=lazy(()=>import('./features/papers/PastPapers').then(module=>({default:module.PastPapers})));
const FeatureRequestsGuest=lazy(()=>import('./features/feedback/FeatureRequests').then(module=>({default:module.FeatureRequestsGuest})));
const CommunityGuest=lazy(()=>import('./features/flashcards/Community').then(module=>({default:module.CommunityGuest})));
const StudyBackup=lazy(()=>import('./features/StudyBackup').then(module=>({default:module.StudyBackup})));
const PlannerWorkspace=lazy(()=>import('./features/planner/PlannerWorkspace.tsx').then(module=>({default:module.PlannerWorkspace})));
const MatrixCalculator=lazy(()=>import('./features/tools/MatrixCalculator').then(module=>({default:module.MatrixCalculator})));
const GraphPlotter=lazy(()=>import('./features/tools/GraphPlotter').then(module=>({default:module.GraphPlotter})));
const ProbabilityCalculator=lazy(()=>import('./features/tools/ProbabilityCalculator').then(module=>({default:module.ProbabilityCalculator})));
const DifferentiationCalculator=lazy(()=>import('./features/tools/CalculusCalculator').then(module=>({default:module.DifferentiationCalculator})));
const IntegrationCalculator=lazy(()=>import('./features/tools/CalculusCalculator').then(module=>({default:module.IntegrationCalculator})));
const ExamCountdown=lazy(()=>import('./features/tools/ExamCountdown').then(module=>({default:module.ExamCountdown})));
const ExamTimeAllocation=lazy(()=>import('./features/tools/ExamTimeAllocation').then(module=>({default:module.ExamTimeAllocation})));
const IrishVerbConjugator=lazy(()=>import('./features/tools/ConjugationCalculator').then(module=>({default:module.IrishVerbConjugator})));
const SpanishVerbConjugator=lazy(()=>import('./features/tools/ConjugationCalculator').then(module=>({default:module.SpanishVerbConjugator})));
const ReferencingGenerator=lazy(()=>import('./features/tools/ReferencingGenerator').then(module=>({default:module.ReferencingGenerator})));
const PrintableTimetableTool=lazy(()=>import('./features/planner/PrintableTimetable').then(module=>({default:module.PrintableTimetableTool})));
const CircuitSimulator=lazy(()=>import('./features/tools/PhysicsSimulators').then(module=>({default:module.CircuitSimulator})));
const RayDiagramSimulator=lazy(()=>import('./features/tools/PhysicsSimulators').then(module=>({default:module.RayDiagramSimulator})));
const EconomicsSimulator=lazy(()=>import('./features/tools/EconomicsSimulator').then(module=>({default:module.EconomicsSimulator})));
const EconomicsGraphGenerator=lazy(()=>import('./features/tools/EconomicsSimulator').then(module=>({default:module.EconomicsGraphGenerator})));
const VirtualLabTool=lazy(()=>import('./features/tools/VirtualLabTool').then(module=>({default:module.VirtualLabTool})));
const QuadraticSolver=lazy(()=>import('./features/tools/LegacyCalculators').then(module=>({default:module.QuadraticSolver})));
const SimultaneousSolver=lazy(()=>import('./features/tools/LegacyCalculators').then(module=>({default:module.SimultaneousSolver})));
const SuvatCalculator=lazy(()=>import('./features/tools/LegacyCalculators').then(module=>({default:module.SuvatCalculator})));
const TrigonometrySolver=lazy(()=>import('./features/tools/LegacyCalculators').then(module=>({default:module.TrigonometrySolver})));
const ChemistryCalculator=lazy(()=>import('./features/tools/LegacyCalculators').then(module=>({default:module.ChemistryCalculator})));
const SignificantFiguresCalculator=lazy(()=>import('./features/tools/LegacyCalculators').then(module=>({default:module.SignificantFiguresCalculator})));
const UnitConverter=lazy(()=>import('./features/tools/LegacyCalculators').then(module=>({default:module.UnitConverter})));
const WordCounter=lazy(()=>import('./features/tools/LegacyCalculators').then(module=>({default:module.WordCounter})));
const StatisticsCalculator=lazy(()=>import('./features/tools/LegacyCalculators').then(module=>({default:module.StatisticsCalculator})));
const PeriodicTable=lazy(()=>import('./features/tools/LegacyCalculators').then(module=>({default:module.PeriodicTable})));
const HelloChatPanel=lazy(()=>import('./features/chat/HelloChatPanel').then(module=>({default:module.HelloChatPanel})));
const GuestSettings=lazy(()=>import('./features/account/GuestSettings').then(module=>({default:module.GuestSettings})));
const ScientificCalculator=lazy(()=>import('./features/tools/ScientificCalculator').then(module=>({default:module.ScientificCalculator})));
const CaoPointsCalculator=lazy(()=>import('./features/tools/CaoPointsCalculator').then(module=>({default:module.CaoPointsCalculator})));
const GradeBoundaries=lazy(()=>import('./features/tools/OrganisationTools').then(module=>({default:module.GradeBoundaries})));
const StudyCatchUp=lazy(()=>import('./features/tools/OrganisationTools').then(module=>({default:module.StudyCatchUp})));
const EssayPlanner=lazy(()=>import('./features/tools/OrganisationTools').then(module=>({default:module.EssayPlanner})));
const PomodoroTimer=lazy(()=>import('./features/tools/OrganisationTools').then(module=>({default:module.PomodoroTimer})));
const CourseworkDeadlines=lazy(()=>import('./features/tools/OrganisationTools').then(module=>({default:module.CourseworkDeadlines})));
const SubjectChoice=lazy(()=>import('./features/tools/OrganisationTools').then(module=>({default:module.SubjectChoice})));
const CaoEligibility=lazy(()=>import('./features/tools/OrganisationTools').then(module=>({default:module.CaoEligibility})));
const SraithRandomiser=lazy(()=>import('./features/tools/OrganisationTools').then(module=>({default:module.SraithRandomiser})));
const MarksNeeded=lazy(()=>import('./features/tools/OrganisationTools').then(module=>({default:module.MarksNeeded})));
const AppliedMathsSimulator=lazy(()=>import('./features/tools/SubjectPracticeTools').then(module=>({default:module.AppliedMathsSimulator})));
const AccountingWorksheet=lazy(()=>import('./features/tools/SubjectPracticeTools').then(module=>({default:module.AccountingWorksheet})));
const BiologyDiagrams=lazy(()=>import('./features/tools/SubjectPracticeTools').then(module=>({default:module.BiologyDiagrams})));
const MusicIntervals=lazy(()=>import('./features/tools/MusicPracticeTools').then(module=>({default:module.MusicIntervals})));
const MusicChords=lazy(()=>import('./features/tools/MusicPracticeTools').then(module=>({default:module.MusicChords})));
const MusicTheory=lazy(()=>import('./features/tools/MusicPracticeTools').then(module=>({default:module.MusicTheory})));
const OralPractice=lazy(()=>import('./features/oral/OralPractice').then(module=>({default:module.OralPractice})));
const ListeningPractice=lazy(()=>import('./features/listening/ListeningPractice').then(module=>({default:module.ListeningPractice})));
const TranslationTool=lazy(()=>import('./features/tools/TranslationTool').then(module=>({default:module.TranslationTool})));
const GradeExplorer=lazy(()=>import('./features/tools/GradeExplorer').then(module=>({default:module.GradeExplorer})));
const EquationBalancer=lazy(()=>import('./features/tools/EquationBalancer').then(module=>({default:module.EquationBalancer})));
const ClosetGuest=lazy(()=>import('./features/rewards/Closet').then(module=>({default:module.ClosetGuest})));
const Sparky=lazy(()=>import('./features/assistant/Sparky'));
const MathsHelper=lazy(()=>import('./features/assistant/MathsHelper'));
const FormulaBook=variant==='lc'?lazy(()=>import('./features/formula/FormulaBook')):null;
import { resolveAccountConfig } from './data/account-config';
import {PublicAnnouncements} from './features/account/PublicAnnouncements';
import {LoadingNote,useSweptTheme} from './motion/react';
import {MotionSetting} from './motion/MotionSetting';
declare const __STUDY_PRODUCTION_CANDIDATE__: boolean;
declare const __STUDY_PRODUCTION_PUBLIC_KEY__: string;
export const accountConfig=resolveAccountConfig({variant,origin:window.location.origin,stagingKey:import.meta.env.VITE_STUDY_STAGING_PUBLIC_KEY as string|undefined,productionKey:__STUDY_PRODUCTION_PUBLIC_KEY__||undefined,productionCandidate:__STUDY_PRODUCTION_CANDIDATE__,pagesBase,pathname:window.location.pathname});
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
} satisfies Record<PreviewTool, React.ElementType>;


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
 if(route?.kind==='account')return parityShell&&workspace==='account-preview'&&new URLSearchParams(window.location.search).get('section')==='settings'?'settings':route.view??'recovery';
 if(route?.kind==='papers')return 'papers';
 if(parityShell&&(route?.kind==='tools'||route?.kind==='exam-prep'))return 'tools';
 if(route?.kind==='games')return 'games';
 if(route?.kind==='formula')return 'formula';
 return 'planner';
}
function initialNavigation(workspace:WorkspaceRoute|null):NavigationState{
 const route=workspace?workspaceRoutes[workspace]:null;
 const practiceSection=practiceSectionFor(workspace,window.location.search);
 return {workspace,practiceSection,planner:{view:route?.kind==='planner'?route.view:parityShell&&!route?'Overview':undefined,request:0},
  backup:{view:practiceSection?'insights':route?.kind==='backup'?route.view:'flashcards',request:0},
  account:{view:practiceSection&&!(parityShell&&practiceSection==='syllabus'&&new URLSearchParams(window.location.search).has('subject'))?'insights':accountViewFor(workspace),request:0},
  plannerOpened:(route?.kind==='planner'||parityShell&&!route)&&!practiceSection,backupOpened:!!practiceSection||!route||route.kind==='backup'};
}
function nextNavigation(previous:NavigationState,workspace:WorkspaceRoute|null):NavigationState{
 const route=workspace?workspaceRoutes[workspace]:null;
 const practiceSection=practiceSectionFor(workspace,window.location.search);
 return {...previous,workspace,practiceSection,
  planner:route?.kind==='planner'?{view:route.view,request:previous.planner.request+1}:parityShell&&!route?{view:'Overview',request:previous.planner.request+1}:previous.planner,
  backup:practiceSection?{view:'insights',request:previous.backup.request+1}:route?.kind==='backup'?{view:route.view,request:previous.backup.request+1}:previous.backup,
  account:{view:practiceSection&&!(parityShell&&practiceSection==='syllabus'&&new URLSearchParams(window.location.search).has('subject'))?'insights':accountViewFor(workspace),request:previous.account.request+1},
  plannerOpened:previous.plannerOpened||route?.kind==='planner',
  backupOpened:previous.backupOpened||!!practiceSection||!route||route.kind==='backup'};
}
export function App({ surface, tool, workspace:initialWorkspace=null,spotifyReturn=null }: { surface: Surface; tool: PreviewTool | null; workspace?:WorkspaceRoute|null;spotifyReturn?:SpotifyReturn|null }) {
  const [adminOpen,setAdminOpen]=useState(false);
  const [settingsOpen,setSettingsOpen]=useState(false);
  const [searchOpen,setSearchOpen]=useState(false),[searchedSubject,setSearchedSubject]=useState<{id:string}|null>(null);
  const closeSearch=useCallback(()=>setSearchOpen(false),[]);
  const closeSettings=useCallback(()=>setSettingsOpen(false),[]);
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>(parityShell?'light':'system');
  const [accountAppearance,setAccountAppearance]=useState<AccountAppearance|null>(null);
  const [startupAppearance,setStartupAppearance]=useState(()=>parityShell?readStartupAppearance(variant):null);
  const [studyFocus,setStudyFocus]=useState(false);
  const [guestAppearance,setGuestAppearance]=useState<AccountAppearance|null>(null);
  const mobile = surface === 'mobile';
  useRetireLegacyRootWorker(mobile);
  const hub = variant === 'hub';
  const parityDesktop=parityShell&&!mobile;
  const [socialBadges,setSocialBadges]=useState<ParitySocialBadges>({chat:0,games:0});
  const [helloUnread,reportHelloUnread]=useState<number|null>(null);
  const reportSocialBadges=useCallback((value:ParitySocialBadges)=>setSocialBadges(previous=>previous.chat===value.chat&&previous.games===value.games?previous:value),[]);
  const [identity,reportIdentity]=useState<ParityIdentity>(()=>accountConfig?initialIdentity:{...initialIdentity,status:'guest'});
  const [authMode,setAuthMode]=useState<LandingAuthMode|null>(()=>{const mode=new URLSearchParams(window.location.search).get('auth');return mode==='signup'||mode==='signin'?mode:null;});
  const [privacy,setPrivacy]=useState(false);
  useEffect(()=>{if(identity.status==='account')setAuthMode(null);},[identity.status]);
  const livePath = mobile ? '/mobile/' : '/';
  const core=!tool&&coreWorkspace(initialWorkspace,variant,parityShell);
  const clientNavigation=core&&!mobile;
  const [navigation,setNavigation]=useState(()=>initialNavigation(initialWorkspace));
  const workspace=navigation.workspace;
  const route=workspace?workspaceRoutes[workspace]:null;
  const parityRoot=parityShell&&!tool&&!workspace;
  const parityAccount=parityShell&&identity.status==='account';
  const verifiedAppearance=identity.status==='guest'&&parityShell?guestAppearance:accountAppearance;
  // The cache is presentation only. Account/guest snapshots remain authoritative.
  const appearance=verifiedAppearance??startupAppearance;
  useLayoutEffect(()=>{
    if(!parityShell||!verifiedAppearance)return;
    writeStartupAppearance(variant,verifiedAppearance);
    setStartupAppearance(verifiedAppearance);
  },[verifiedAppearance]);
  const activeTheme=appearance?.theme??theme;
  const shownTheme=useSweptTheme(activeTheme);
  const themeStyle=appearance?.theme==='color'?accountColourTokens(appearance.accent):{};
  const parityAuth=parityShell&&!parityAccount&&(authMode!==null||identity.status==='recovery'||identity.status==='unavailable');
  const parityMarketing=parityRoot&&!parityAccount&&!parityAuth&&identity.status==='guest';
  const parityLoading=parityRoot&&!parityAccount&&!parityAuth&&identity.status==='loading';
  const sidebarMode=appearance?.sidebarMode??'hover';
  const [showPlanner, setShowPlanner] = useState(false);
  const [plannerVersion, setPlannerVersion] = useState(0);
  const [signedInPending,setAccountPending]=useState(false),[guestPending,setGuestPending]=useState(false),[navigationMessage,setNavigationMessage]=useState('');
  const accountPending=signedInPending||guestPending;
  const reportAccountPending=useCallback((pending:boolean)=>{setAccountPending(pending);if(!pending)setNavigationMessage('');},[]);
  const [planner] = useState(() => variant === 'hub' ? null : createLocalPlannerRepository(createBrowserPlannerStorage(variant,pagesDemo)));
  const reportGuestPending=useCallback((pending:boolean)=>{setGuestPending(pending);if(!pending)setNavigationMessage('');},[]);
  const refreshGuestPlanner=useCallback(()=>setPlannerVersion(value=>value+1),[]);
  useEffect(()=>{
    if(!parityShell||identity.status!=='guest'||!planner)return;
    let active=true;void planner.readWorkspace().then(result=>{
      if(active)setGuestAppearance(result.status==='ready'?readAccountAppearance(result.snapshot):null);
    });return()=>{active=false;};
  },[identity.status,planner,plannerVersion]);
  // Practice is saved to whichever study record is open. While sign-in is still
  // being checked there is none, so account work never lands in guest storage.
  const [accountPractice,reportAccountPractice]=useState<PracticeStore|null>(null);
  const guestPractice=useMemo<PracticeStore|null>(()=>planner&&identity.status==='guest'?{owner:'guest',repository:planner,saved:refreshGuestPlanner,
    snapshot:async()=>{const read=await planner.readWorkspace();return read.status==='ready'?read.snapshot:null;}}:null,[planner,identity.status,refreshGuestPlanner]);
  const practiceStore=accountPractice??guestPractice;
  useEffect(()=>{if(!parityAccount){setSettingsOpen(false);setSearchOpen(false);setSearchedSubject(null);}},[parityAccount]);
  const Calculator = tool ? calculators[tool] : null;
  const applyLocation=useCallback((target:WorkspaceRoute|null)=>{
    // Never leave media playing in a view that is about to be hidden.
    document.querySelectorAll<HTMLMediaElement>('#content audio, #content video').forEach(element=>element.pause());
    setNavigationMessage('');
    setAdminOpen(false);
    setSettingsOpen(false);
    setSearchOpen(false);
    setSearchedSubject(null);
    setPrivacy(false);
    setAuthMode(null);
    setNavigation(previous=>nextNavigation(previous,target));
    document.title=liveRelease||parityShell?coreTitle(target,site.brand).replace(/ Preview$/,''):coreTitle(target,site.brand);
    window.scrollTo(0,0);
    document.getElementById('content')?.focus({preventScroll:true});
  },[]);
  useEffect(()=>{
    if(!clientNavigation)return;
    const pop=()=>{
      const location=resolveCoreLocation(localPath(window.location.pathname),variant,parityShell);
      if(!location)return;
      if(accountPending){
        const current=(workspace?'/'+workspace:'/')+(navigation.practiceSection?'?section='+navigation.practiceSection:navigation.account.view==='settings'?'?section=settings':'');
        if(window.location.pathname+window.location.search!==pagesHref(current))window.history.pushState(null,'',pagesHref(current));
        setNavigationMessage('Save or cancel the open account work before leaving this page.');
        return;
      }
      applyLocation(location.workspace);
    };
    window.addEventListener('popstate',pop);
    return()=>window.removeEventListener('popstate',pop);
  },[applyLocation,clientNavigation,accountPending,workspace,navigation.practiceSection,navigation.account.view]);
  useEffect(()=>{if(!accountPending)return;const guard=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};window.addEventListener('beforeunload',guard);return()=>window.removeEventListener('beforeunload',guard);},[accountPending]);
  function navigate(event:MouseEvent<HTMLAnchorElement>){
    if(!clientNavigation||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||event.currentTarget.target||event.currentTarget.hasAttribute('download'))return;
    const url=new URL(event.currentTarget.href,window.location.href);
    if(accountPending){event.preventDefault();setNavigationMessage('Save or cancel the open account work before leaving this page.');return;}
    if(url.origin!==window.location.origin||url.search||url.hash||(pagesBase&&!url.pathname.startsWith(pagesBase)))return;
    const target=resolveCoreLocation(localPath(url.pathname),variant,parityShell);
    if(!target)return;
    event.preventDefault();
    if(url.pathname!==window.location.pathname||window.location.search||window.location.hash)window.history.pushState(null,'',url.pathname);
    applyLocation(target.workspace);
  }
  const openNotebookMaths=useCallback(()=>{
    if(!clientNavigation)return;
    if(localPath(window.location.pathname)!=='/maths-helper')window.history.pushState(null,'',pagesHref('/maths-helper'));
    applyLocation('maths-helper');
  },[applyLocation,clientNavigation]);
  const openGuidedStudy=useCallback(()=>{
    if(!clientNavigation||accountPending)return false;
    if(localPath(window.location.pathname)!=='/study'||window.location.search)window.history.pushState(null,'',pagesHref('/study'));
    applyLocation('study');
    setNavigation(previous=>({...previous,planner:{view:'Focus timer',request:previous.planner.request+1}}));
    return true;
  },[applyLocation,clientNavigation,accountPending]);
  function openLocal(){
    setShowPlanner(true);
    setNavigation(previous=>({...previous,plannerOpened:true}));
  }
  function openAuth(mode:LandingAuthMode){
    if(accountPending){setNavigationMessage('Save or cancel the open account work before leaving this page.');return;}
    if(pagesDemo){window.location.assign(site.origin+'/?auth='+mode);return;}
    if(!core&&route?.kind!=='papers'&&!parityShell){window.location.assign(pagesHref('/?auth='+mode));return;}
    setPrivacy(false);setAuthMode(mode);window.scrollTo(0,0);
  }
  function openSearch(){
    if(accountPending){setNavigationMessage('Save or cancel the open account work before searching.');return;}
    setSearchOpen(true);
  }
  function navigateSetupTour(path:SetupTourPath){
    if(!clientNavigation||accountPending)return false;
    const target=path.slice(1);
    if(path!=='/'&&!isWorkspaceRoute(target))return false;
    if(localPath(window.location.pathname)!==path||window.location.search)window.history.pushState(null,'',pagesHref(path));
    applyLocation(isWorkspaceRoute(target)?target:null);
    return true;
  }
  function searchSubject(id:string){
    applyLocation('classes');
    setSearchedSubject({id});
  }
  function openSearchAdmin(){
    if(accountPending){setNavigationMessage('Save or cancel the open account work before opening admin.');return;}
    closeSearch();setAdminOpen(true);
  }
  function openSettings(){
    if(accountPending){setNavigationMessage('Save or cancel the open account work before leaving this page.');return;}
    if(!parityAccount&&identity.status!=='guest'){openAuth('signin');return;}
    if(parityAccount&&parityDesktop){
      if(navigation.account.view!=='settings')setSettingsOpen(true);
      return;
    }
    if(!clientNavigation){window.location.assign(pagesHref('/account-preview?section=settings'));return;}
    window.history.pushState(null,'',pagesHref('/account-preview?section=settings'));
    applyLocation('account-preview');
  }
  const staging=accountConfig && StagingAccount ? <Suspense fallback={<LoadingNote>Loading your account…</LoadingNote>}><StagingAccount spotifyReturn={spotifyReturn} config={accountConfig} initialView={parityShell&&tool?'tools':navigation.account.view} viewRequest={navigation.account.request} mobile={mobile} practiceSection={navigation.practiceSection} {...(navigation.planner.view?{plannerView:navigation.planner.view}:{})} plannerRequest={navigation.planner.request} onPendingChange={reportAccountPending} onAppearanceChange={setAccountAppearance} onStudyFocusChange={setStudyFocus} onNotebookMaths={openNotebookMaths} onOpenGuidedStudy={openGuidedStudy} adminOpen={adminOpen} onCloseAdmin={()=>setAdminOpen(false)}/></Suspense>:null;
  const localCheckpoint=studyCheckpointKey('local-planner',variant)??undefined;
  const localPanel=planner&&<section className="study-panel" aria-labelledby="local-planner">
    <h2 id="local-planner">Local study planner</h2>
    <p>Plan your timetable, tasks and exams. Changes are saved in this browser.</p>
    {navigation.plannerOpened?<Suspense fallback={<LoadingNote>Loading planner…</LoadingNote>}><PlannerWorkspace repository={planner} checkpointKey={localCheckpoint} onPendingChange={reportGuestPending} key={plannerVersion} {...(navigation.planner.view?{initialView:navigation.planner.view}:{})} viewRequest={navigation.planner.request}/></Suspense>:<Button onClick={openLocal}>Open local planner</Button>}
  </section>;
  const backup=planner&&<Suspense fallback={<LoadingNote>Loading study workspace…</LoadingNote>}><StudyBackup localPlanner={planner} initialView={navigation.backup.view} viewRequest={navigation.backup.request} practiceSection={navigation.practiceSection} flashcardsOnly={mobile} openLocal={()=>{if(localCheckpoint){try{clearCheckpoint(window.sessionStorage,localCheckpoint);clearPracticeDraft(window.sessionStorage,practiceDraftKey(localCheckpoint));clearImportDrafts(window.sessionStorage,localCheckpoint);}catch{/* Local storage unavailable. */}}openLocal();setPlannerVersion(version=>version+1);}}/></Suspense>;
  const showLocal=!mobile&&!navigation.practiceSection&&(!route||route.kind==='planner'||route.kind==='backup'&&showPlanner)&&(!parityShell||!parityAccount&&!parityAuth&&!parityRoot);
  const guestStudy=parityDesktop&&identity.status==='guest'&&!parityAuth&&!parityMarketing;
  const guestHello=variant==='lc'&&!mobile&&!parityAuth&&workspace==='chat-rooms'&&identity.status==='guest';
  const showBackup=!guestStudy&&(!!navigation.practiceSection||!route||route.kind==='backup')&&(!parityShell||!parityAccount&&!parityAuth&&!parityRoot);
  return (
   <PracticeStoreReportContext.Provider value={reportAccountPractice}><PracticeStoreContext.Provider value={practiceStore}>
   <ParityContext.Provider value={parityShell?{identity,reportIdentity,authMode,authVisible:parityAuth,settingsOpen:settingsOpen&&parityAccount,onCloseSettings:closeSettings,searchOpen:searchOpen&&parityAccount,onCloseSearch:closeSearch,onSearchAdmin:openSearchAdmin,onSearchSubject:searchSubject,searchedSubject,navigateSetupTour,reportSocialBadges,reportHelloUnread}:null}>
   <div className={'preview-shell sl-ui app-shell'+(parityShell?' parity-surface':'')} data-theme={shownTheme} data-study-focus={!!accountAppearance&&studyFocus} style={{...themeStyle,'--mascot-filter':appearance?.mascotFilter??'none'} as CSSProperties}>
    <a className="skip-link" href="#content">Skip to content</a>
    {!parityShell&&<header className="preview-header">
      <a className="brand" href="/" onClick={navigate}>{site.brand}<span className="app-version">{liveRelease?'2.0':'2.0 preview'}</span></a>
      {accountAppearance?<span className="sl-help" aria-label="Account appearance">Account appearance: {activeTheme==='color'?'Custom colour':activeTheme==='dark'?'Dark':'Light'} · change in account settings</span>:<SelectField label="Appearance" options={[{id:'system',label:'System'},{id:'light',label:'Light'},{id:'dark',label:'Dark'}]} value={theme} onChange={value=>{if(value==='light'||value==='dark'||value==='system')setTheme(value);}}/>}
    </header>}
    {parityMarketing&&(privacy?<LegacyPrivacy onBack={()=>setPrivacy(false)}/>:<LegacyLanding onAuth={openAuth} onPrivacy={()=>{setPrivacy(true);window.scrollTo(0,0);}}/>)}
    {parityLoading&&<div className="parity-landing" style={{padding:30}}><LoadingNote>Loading your data…</LoadingNote></div>}
    <div hidden={parityMarketing||parityLoading} className={parityShell?'app-body parity-shell-frame '+(mobile?'parity-mobile ':'')+'sidebar-mode-'+sidebarMode+(parityAuth?' parity-auth':'')+(studyFocus&&parityAccount?' focus-mode':''):hub||mobile?'app-body app-hub':'app-body'} data-sidebar-mode={appearance?.sidebarMode??'expanded'}>
      {parityDesktop&&!parityAuth&&<LegacyNavigation workspace={workspace} tool={tool} account={parityAccount} socialBadges={parityAccount?socialBadges:undefined} helloUnread={helloUnread} yearGroup={identity.yearGroup} mode={sidebarMode} onNavigate={navigate} onSettings={openSettings} {...(parityAccount||guestStudy?{onSearch:openSearch}:{})} onAdmin={()=>{if(accountPending){setNavigationMessage('Save or cancel the open account work before opening admin.');return;}setAdminOpen(true);}}/>}
      {!parityDesktop&&!hub&&!mobile&&<SidebarFrame key={accountAppearance?.sidebarMode??'guest'} mode={accountAppearance?.sidebarMode??'expanded'}><ApplicationNavigation mobile={mobile} tool={tool} workspace={workspace} onNavigate={navigate} {...(core&&staging?{onOpenAdmin:()=>{if(accountPending){setNavigationMessage('Save or cancel the open account work before opening admin.');return;}setAdminOpen(true);}}:{})}/></SidebarFrame>}
      <main className="preview-content" id="content" tabIndex={-1}>
       {navigationMessage&&<p role="status">{navigationMessage}</p>}
       {parityDesktop&&!parityAccount&&!parityAuth&&!parityRoot&&identity.status==='guest'&&<div className="parity-guest-banner"><div><strong>{pagesDemo?'Demo workspace · x@x.com':`You're using ${site.brand} as a guest.`}</strong><span>{pagesDemo?'Sample data is loaded automatically. Changes stay in this browser; no real account is connected.':'Your work is saved on this device. Create a free account to sync it across devices and unlock personalised features.'}</span></div><button type="button" className="button primary" onClick={()=>openAuth(pagesDemo?'signin':'signup')}>{pagesDemo?"Sign in on main site ↗":"Sign up free"}</button></div>}
       {parityAuth&&<button type="button" className="button ghost" onClick={()=>{if(accountPending)return;if(identity.status==='recovery'||identity.status==='unavailable')return;setAuthMode(null);}}>← Back</button>}
       {parityAuth&&!staging&&<p role="status">Account access is not configured in this isolated build. No production account is connected.</p>}
       {!core&&!(parityShell&&staging)&&!(route?.kind==='papers'&&staging)&&accountConfig&&!hub&&!mobile&&<PublicAnnouncements config={accountConfig} canPopup={tool!=='pomodoro-timer'&&tool!=='oral-practice'&&tool!=='listening-practice'}/>}
       {!parityAuth&&Calculator?<div className={parityShell?"parity-landing parity-standalone-tool":undefined}>{parityShell&&<a href={tool==='cao-points-calculator'||tool==='cao-eligibility-checker'?"/university-tools?tab=points":"/tools"} className="subject-page-back">← Back to Tools</a>}<Suspense fallback={<LoadingNote>Loading tool…</LoadingNote>}><Calculator/></Suspense></div>:route&&!hub&&!parityAuth?<><div className="app-page-heading" hidden={parityShell&&(route.kind==='papers'||workspace==='tasks'||workspace==='games'||workspace==='maths-helper')}>{!parityDesktop&&<span className="app-nav-caption">Study workspace</span>}<h1 hidden={parityDesktop&&(parityAccount||guestStudy)&&(workspace==='study-planner'||(workspace==='study'&&!navigation.practiceSection)||workspace==='flashcards'||workspace==='timetable'||workspace==='tests-and-exams'||(workspace==='classes'&&navigation.practiceSection!=='syllabus'))}>{parityDesktop&&navigation.account.view==='settings'?'Settings':parityShell&&workspace==='tools'?'Tools':parityShell&&workspace==='tests-and-exams'?'Tests & Exams':parityShell&&workspace==='past-papers'?'Past Papers':parityShell&&workspace==='cao-planner'?'CAO Planning':parityShell&&workspace==='chat-rooms'?'Chat':parityShell&&workspace==='study'&&!navigation.practiceSection?'Study':navigation.practiceSection==='today'?'Study today':navigation.practiceSection==='mistakes'?'Mistake notebook':navigation.practiceSection==='syllabus'?'Syllabus tracker':navigation.practiceSection==='readiness'?'Exam readiness':route.label}</h1></div>
        {route.kind==='tools'&&<ToolDirectory/>}
        {route.kind==='exam-prep'&&<Suspense fallback={<LoadingNote>Loading exam preparation…</LoadingNote>}><ExamPrep/></Suspense>}
        {workspace==='tests-and-exams'&&!staging&&!(guestStudy&&planner)&&<p>Your official exams will appear here once the timetable for your exam year is published and your subjects are set up.</p>}
        {route.kind==='papers'&&!staging&&<Suspense fallback={<LoadingNote>Loading past papers…</LoadingNote>}><PastPapers/></Suspense>}
        {route.kind==='games'&&!staging&&!(guestStudy&&planner)&&<Suspense fallback={<LoadingNote>Loading fun…</LoadingNote>}><h1>Fun</h1><details className="card section"><summary>Sparky’s Closet</summary><ClosetGuest originalUrl={site.origin}/></details><Games/></Suspense>}
        {route.kind==='assistant'&&route.view==='sparky'&&!staging&&<Suspense fallback={<LoadingNote>Loading Sparky…</LoadingNote>}><Sparky originalUrl={site.origin}/></Suspense>}
        {route.kind==='assistant'&&route.view==='maths'&&!staging&&<Suspense fallback={<LoadingNote>Loading Maths Helper…</LoadingNote>}><MathsHelper initialCourse={variant==='jc'?'jc':'lc'} originalUrl={site.origin+'/maths-helper'}/></Suspense>}
        {route.kind==='formula'&&FormulaBook&&!staging&&<Suspense fallback={<LoadingNote>Loading formula book…</LoadingNote>}><FormulaBook/></Suspense>}
        {route.kind==='account'&&route.view==='community'&&!staging&&<Suspense fallback={<LoadingNote>Loading community…</LoadingNote>}><CommunityGuest originalUrl={site.origin}/></Suspense>}
        {route.kind==='account'&&route.view==='closet'&&!staging&&!(guestStudy&&planner)&&<Suspense fallback={<LoadingNote>Loading closet…</LoadingNote>}><ClosetGuest originalUrl={site.origin}/></Suspense>}
        {route.kind==='account'&&route.view==='requests'&&!staging&&<Suspense fallback={<LoadingNote>Loading requests…</LoadingNote>}><FeatureRequestsGuest originalUrl={site.origin}/></Suspense>}
        {guestHello&&<Suspense fallback={<LoadingNote>Loading chat…</LoadingNote>}><HelloChatPanel><section className="study-panel"><p>Sign in to your StudyLC account to use StudyLC Chat.</p><Button onClick={()=>openAuth('signin')}>Sign in to StudyLC</Button></section></HelloChatPanel></Suspense>}
        {!guestHello&&route.kind==='account'&&route.view!== 'community'&&route.view!=='requests'&&route.view!=='closet'&&!staging&&!(parityShell&&navigation.account.view==='settings')&&<section className="study-panel"><h2>Guest preview</h2><p>No staging account is enabled on this build. Your production account is not connected. You can open a study backup or use the local planner.</p><div className="preview-actions"><a href="/flashcards" onClick={navigate}>Open a backup</a><a href="/study-planner" onClick={navigate}>Open planner</a></div></section>}
       </>:!parityShell?<>
        <h1>{site.brand}{mobile?' Mobile':''}{liveRelease?'':' Preview'}</h1>
        <div className="preview-actions">
         {hub?studySites.map(({brand,origin})=><a key={brand} href={origin+'/'}>Open {brand}</a>):!liveRelease?<a href={site.origin+livePath}>Open {site.brand}{mobile?' Mobile':''}</a>:null}
        </div>
        {mobile&&<Suspense fallback={<LoadingNote>Loading mobile installation…</LoadingNote>}><MobileInstallPanel/></Suspense>}
        {mobile&&<nav aria-label="Mobile navigation" className="study-actions"><a href="/mobile/" aria-current="page">Mobile</a><a href="/">Open web workspace</a></nav>}
        {!hub&&!mobile&&<div className="app-welcome sl-stack"><p>{liveRelease?'Plan your study, practise flashcards and explore the tools.':'Explore the new workspace. Your original site remains separate while migration is in progress.'}</p><div className="app-tool-grid">{[{href:'/study',title:'Recommended study',description:'Plan your next study session'},{href:'/timetable',title:'Timetable',description:'Review and organise your week'},{href:'/flashcards',title:'Flashcards',description:'Open and study a backup'},{href:'/tools',title:'Study tools',description:'Calculators and interactive simulations'}].map(item=><a className="app-tool-tile" key={item.href} href={item.href} onClick={navigate}><strong>{item.title}</strong><span>{item.description}</span></a>)}</div></div>}
       </>:null}
       {/* Keep one account workspace mounted at a stable position across every SPA route. */}
       {(core||parityAuth||parityShell||route?.kind==='papers')&&staging}
       {parityDesktop&&!parityAuth&&identity.status==='guest'&&workspace==='account-preview'&&navigation.account.view==='settings'&&planner&&<Suspense fallback={<LoadingNote>Loading browser settings…</LoadingNote>}><GuestSettings repository={planner} onSaved={refreshGuestPlanner} onPendingChange={reportGuestPending} onSignIn={()=>openAuth('signin')}/></Suspense>}
       {guestStudy&&planner&&<Suspense fallback={searchOpen?<LoadingNote>Loading study records…</LoadingNote>:null}>
        <GuestStudyWorkspace repository={planner} workspace={workspace} request={plannerVersion} searchOpen={searchOpen} closeSearch={closeSearch}
         openSubject={searchSubject} practiceSection={navigation.practiceSection} onPendingChange={reportGuestPending} onSaved={refreshGuestPlanner}/>
       </Suspense>}
       {core&&<>
        {!mobile&&(showLocal||navigation.plannerOpened)&&<div className="app-persistent-panel" hidden={!showLocal}>{localPanel}</div>}
        {navigation.backupOpened&&<div className="app-persistent-panel" hidden={!showBackup}>{backup}</div>}
       </>}
       {mobile&&<MotionSetting/>}
      </main>
    </div>
   </div>
   </ParityContext.Provider>
   </PracticeStoreContext.Provider></PracticeStoreReportContext.Provider>
  );
}
