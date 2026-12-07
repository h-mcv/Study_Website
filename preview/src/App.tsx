import { lazy, Suspense, useState } from 'react';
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
import { EquationBalancer } from './features/tools/EquationBalancer';
import { designPreview, publicSiteOrigins, site, studySites, variant, type Surface } from './site';
import { previewTools, type PreviewTool } from './tools';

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
  'physics-virtual-lab': VirtualLabTool
} satisfies Record<PreviewTool, () => React.JSX.Element>;

export function App({ surface, tool }: { surface: Surface; tool: PreviewTool | null }) {
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('system');
  const mobile = surface === 'mobile';
  const hub = variant === 'hub';
  const livePath = mobile ? '/mobile/' : '/';
  const canOpenStaging = !hub && !!stagingKey && /^sb_publishable_[a-zA-Z0-9_-]+$/.test(stagingKey)
    && !publicSiteOrigins.includes(window.location.origin);
  const [showPlanner, setShowPlanner] = useState(false);
  const [plannerVersion, setPlannerVersion] = useState(0);
  const [planner] = useState(() => variant === 'hub' ? null : createLocalPlannerRepository(createBrowserPlannerStorage(variant)));
  const Calculator = tool ? calculators[tool] : null;

  return (
    <div className="preview-shell" data-theme={theme}>
      <a className="skip-link" href="#content">Skip to content</a>
      <header className="preview-header">
        <a className="brand" href="/">{site.brand}</a>
        <label className="theme-control">
          Appearance
          <select
            value={theme}
            onChange={(event) => {
              const value = event.currentTarget.value;
              if (value === 'light' || value === 'dark' || value === 'system') setTheme(value);
            }}
          >
            <option value="system">System</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </label>
      </header>
      {!hub && (
        <nav className="preview-nav" aria-label="Preview">
          <a href="/" aria-current={!mobile && !tool ? 'page' : undefined}>Web</a>
          <a href="/mobile/" aria-current={mobile ? 'page' : undefined}>Mobile</a>
          {Object.entries(previewTools).map(([slug, label]) => (
            <a key={slug} href={'/tools/' + slug} aria-current={tool === slug ? 'page' : undefined}>{label}</a>
          ))}
          {designPreview && <a href="/design-system/">Design system</a>}
        </nav>
      )}
      <main className="preview-content" id="content" tabIndex={-1}>
        {Calculator ? <Calculator /> : (
          <>
            <h1>{site.brand}{mobile ? ' Mobile' : ''} Preview</h1>
            <div className="preview-actions">
              {hub ? studySites.map(({ brand, origin }) => (
                <a key={brand} href={origin + '/'}>Open {brand}</a>
              )) : (
                <a href={site.origin + livePath}>Open {site.brand}{mobile ? ' Mobile' : ''}</a>
              )}
            </div>
            {canOpenStaging && stagingKey && StagingAccount && <Suspense fallback={<p role="status">Loading staging account…</p>}>
              <StagingAccount publicKey={stagingKey} />
            </Suspense>}
            {!hub && planner && <section className="study-panel" aria-labelledby="local-planner">
              <h2 id="local-planner">Local study planner</h2>
              <p>Plan your timetable, tasks and exams. Changes are saved in this browser.</p>
              {showPlanner ? <PlannerWorkspace repository={planner} key={plannerVersion} /> :
                <button type="button" onClick={() => setShowPlanner(true)}>Open local planner</button>}
            </section>}
            {!hub && planner && <StudyBackup localPlanner={planner} openLocal={() => {
              setShowPlanner(true);
              setPlannerVersion(version => version + 1);
            }} />}
          </>
        )}
      </main>
    </div>
  );
}
