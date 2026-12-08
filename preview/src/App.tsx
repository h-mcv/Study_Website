import { lazy, Suspense, useState } from 'react';
import { Games } from './features/games/Games';
import { PastPapers } from './features/papers/PastPapers';
import { ApplicationNavigation, ToolDirectory } from './ui/ApplicationNavigation';
import { Button, SelectField } from './ui/controls';
import { workspaceRoutes, type WorkspaceRoute } from './workspace-routes';
import './ui/tokens.css';
import { StudyBackup } from './features/StudyBackup';
import { PlannerWorkspace } from './features/planner/PlannerWorkspace.tsx';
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
import { publicSiteOrigins, site, studySites, variant, type Surface } from './site';
import type { AccountView } from './features/account/StagingAccount';
import { type PreviewTool } from './tools';

const FormulaBook=variant==='lc'?lazy(()=>import('./features/formula/FormulaBook')):null;
const stagingKey = import.meta.env.VITE_STUDY_STAGING_PUBLIC_KEY as string | undefined;
const StagingAccount = stagingKey && variant !== 'hub' ? lazy(() => import('./features/account/StagingAccount')) : null;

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

export function App({ surface, tool, workspace=null }: { surface: Surface; tool: PreviewTool | null; workspace?:WorkspaceRoute|null }) {
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('system');
  const mobile = surface === 'mobile';
  const hub = variant === 'hub';
  const livePath = mobile ? '/mobile/' : '/';
  const canOpenStaging = !hub && !!stagingKey && /^sb_publishable_[a-zA-Z0-9_-]+$/.test(stagingKey)
    && !publicSiteOrigins.includes(window.location.origin);
  const [showPlanner, setShowPlanner] = useState(false);
  const route=workspace?workspaceRoutes[workspace]:null;
  const [plannerVersion, setPlannerVersion] = useState(0);
  const [planner] = useState(() => variant === 'hub' ? null : createLocalPlannerRepository(createBrowserPlannerStorage(variant)));
  const Calculator = tool ? calculators[tool] : null;

  const accountView:AccountView=route?.kind==='backup'?route.view:'planner';
  const staging=canOpenStaging && stagingKey && StagingAccount ? <Suspense fallback={<p role="status">Loading staging account…</p>}><StagingAccount publicKey={stagingKey} initialView={accountView} {...(route?.kind==='planner'?{plannerView:route.view}:{})}/></Suspense>:null;
  const localPanel=planner&&<section className="study-panel" aria-labelledby="local-planner">
    <h2 id="local-planner">Local study planner</h2>
    <p>Plan your timetable, tasks and exams. Changes are saved in this browser.</p>
    {showPlanner||route?.kind==='planner'?<PlannerWorkspace repository={planner} key={plannerVersion} {...(route?.kind==='planner'?{initialView:route.view}:{})}/>:<Button onClick={()=>setShowPlanner(true)}>Open local planner</Button>}
  </section>;
  const backup=planner&&<StudyBackup localPlanner={planner} {...(route?.kind==='backup'?{initialView:route.view}:{})} openLocal={()=>{setShowPlanner(true);setPlannerVersion(version=>version+1);}}/>;
  return (
   <div className="preview-shell sl-ui app-shell" data-theme={theme}>
    <a className="skip-link" href="#content">Skip to content</a>
    <header className="preview-header">
      <a className="brand" href="/">{site.brand}<span className="app-version">2.0 preview</span></a>
      <SelectField label="Appearance" options={[{id:'system',label:'System'},{id:'light',label:'Light'},{id:'dark',label:'Dark'}]} value={theme} onChange={value=>{if(value==='light'||value==='dark'||value==='system')setTheme(value);}}/>
    </header>
    <div className={hub?'app-body app-hub':'app-body'}>
      {!hub&&<ApplicationNavigation mobile={mobile} tool={tool} workspace={workspace}/>}
      <main className="preview-content" id="content" tabIndex={-1}>
       {Calculator?<Calculator/>:route&&!hub?<><div className="app-page-heading"><span className="app-nav-caption">Study workspace</span><h1>{route.label}</h1></div>
        {(route.kind==='planner'||route.kind==='backup')&&staging}
        {route.kind==='planner'&&localPanel}
        {route.kind==='backup'&&<>{backup}{showPlanner&&localPanel}</>}
        {route.kind==='tools'&&<ToolDirectory/>}
        {route.kind==='papers'&&<PastPapers/>}
        {route.kind==='games'&&<Games/>}
        {route.kind==='formula'&&FormulaBook&&<Suspense fallback={<p role="status">Loading formula book…</p>}><FormulaBook/></Suspense>}
        {route.kind==='account'&&(staging??<section className="study-panel"><h2>Guest preview</h2><p>No staging account is enabled on this build. Your production account is not connected. You can open a study backup or use the local planner.</p><div className="preview-actions"><a href="/flashcards">Open a backup</a><a href="/study-planner">Open planner</a></div></section>)}
       </>:<>
        <h1>{site.brand}{mobile?' Mobile':''} Preview</h1>
        <div className="preview-actions">
         {hub?studySites.map(({brand,origin})=><a key={brand} href={origin+'/'}>Open {brand}</a>):<a href={site.origin+livePath}>Open {site.brand}{mobile?' Mobile':''}</a>}
        </div>
        {!hub&&<div className="app-welcome sl-stack"><p>Explore the new workspace. Your original site remains separate while migration is in progress.</p><div className="app-tool-grid">{[{href:'/study',title:'Recommended study',description:'Plan your next study session'},{href:'/timetable',title:'Timetable',description:'Review and organise your week'},{href:'/flashcards',title:'Flashcards',description:'Open and study a backup'},{href:'/tools',title:'Study tools',description:'Calculators and interactive simulations'}].map(item=><a className="app-tool-tile" key={item.href} href={item.href}><strong>{item.title}</strong><span>{item.description}</span></a>)}</div></div>}
        {staging}
        {!hub&&localPanel}
        {!hub&&backup}
       </>}
      </main>
    </div>
   </div>
  );
}
