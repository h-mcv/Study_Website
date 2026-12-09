import { NativeButton, NativeInput } from '../ui/native-controls';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { parseLegacyStudySnapshot, type LegacyStudySnapshot } from '../data/legacy-snapshot.ts';
import { RevisionPlan } from './revision/RevisionPlan';
import { ExamEvidence } from './revision/ExamEvidence';
import { AssessmentsView } from './assessments/AssessmentsView';
import { CaoView } from './cao/CaoView';
import { variant } from '../site';
import { ClassesView } from './classes/ClassesView';
import { InsightsView } from './insights/InsightsView';
import { FlashcardStudy } from './flashcards/FlashcardStudy.tsx';
import { SavedReviewCopy } from './flashcards/SavedReviewSessions.tsx';
import { PlannerWorkspace } from './planner/PlannerWorkspace.tsx';
import { createSnapshotPlannerRepository, type LocalPlannerRepository } from './planner/planner-repository.ts';

const views = {
  flashcards: 'Flashcards',
  reviews: 'Saved study sessions',
  assessments: 'Tests and exams',
  planner: 'Planner',
  insights: 'Insights',
  classes: 'Classes',
  cao:'CAO planner'
};
export type BackupView = keyof typeof views;
type View = BackupView;

function BackupWorkspace({ snapshot, localPlanner, openLocal, initialView, viewRequest }: {
  snapshot: LegacyStudySnapshot; localPlanner: LocalPlannerRepository; openLocal: () => void; initialView:View;viewRequest:number;
}) {
  const [view, setView] = useState<View>(initialView);
  const [opened, setOpened] = useState(() => new Set<View>(['flashcards',initialView]));
  useEffect(()=>{setView(initialView);setOpened(previous=>new Set([...previous,initialView]));},[initialView,viewRequest]);
  const planner = useMemo(() => createSnapshotPlannerRepository(snapshot), [snapshot]);
  const [copying, setCopying] = useState(false);
  const [copyMessage, setCopyMessage] = useState('');
  async function copyPlanner() {
    setCopying(true);
    const result = await localPlanner.initializeFromBackup(snapshot);
    setCopying(false);
    if (result.status === 'saved') {
      setCopyMessage('Copied to the local planner.');
      openLocal();
    } else {
      setCopyMessage(result.status === 'conflict' ? 'The local planner already contains saved data.'
        : 'Planner data could not be copied from this backup.');
    }
  }
  return (
    <>
      <nav className="study-actions workspace-nav" aria-label="Backup sections">
        {Object.keys(views).filter(key=>key!=='cao'||variant==='lc').map(key => {
          const item = key as View;
          return <NativeButton key={key} type="button" aria-pressed={view === item} onClick={() => {
            setView(item);
            if (!opened.has(item)) setOpened(new Set([...opened, item]));
          }}>{views[item]}</NativeButton>;
        })}
      </nav>
      <div hidden={view !== 'flashcards'}><FlashcardStudy snapshot={snapshot} /></div>
      {opened.has('assessments')&&<div hidden={view!=='assessments'}><AssessmentsView snapshot={snapshot}/></div>}
      {opened.has('reviews') && <div hidden={view !== 'reviews'}><SavedReviewCopy snapshot={snapshot} practice /></div>}
      {variant==='lc'&&opened.has('cao')&&<div hidden={view!=='cao'}><CaoView snapshot={snapshot}/></div>}
      {opened.has('classes')&&<div hidden={view!=='classes'}><ClassesView snapshot={snapshot}/></div>}
      {opened.has('insights')&&<div hidden={view!=='insights'}><InsightsView snapshot={snapshot}/></div>}
      {opened.has('planner') && <div hidden={view !== 'planner'}>
        <p>Copy this timetable, tasks, subjects and exams into an empty local planner to edit them.</p>
        <NativeButton type="button" disabled={copying} onClick={() => void copyPlanner()}>Copy to local planner</NativeButton>
        {copyMessage && <p role="status">{copyMessage}</p>}
        <PlannerWorkspace repository={planner} /><details><summary>Daily revision plan</summary><RevisionPlan snapshot={snapshot}/></details><details><summary>Mistake notebook</summary><ExamEvidence snapshot={snapshot} mode="mistakes"/></details>
      </div>}
    </>
  );
}

export function StudyBackup({ localPlanner, openLocal, initialView='flashcards', viewRequest=0, flashcardsOnly=false }: { localPlanner: LocalPlannerRepository; openLocal: () => void; initialView?:View;viewRequest?:number;flashcardsOnly?:boolean }) {
  const title = useId();
  const request = useRef(0);
  const [snapshot, setSnapshot] = useState<LegacyStudySnapshot | null>(null);
  const [message, setMessage] = useState('');

  function clearBackup() {
    request.current++;
    setSnapshot(null);
    setMessage('');
  }

  async function openBackup(file: File) {
    clearBackup();
    const loading = request.current;
    if (file.size > 32 * 1024 * 1024) {
      setMessage('Choose a JSON backup up to 32 MB.');
      return;
    }
    setMessage('Reading backup…');
    let result: LegacyStudySnapshot | null = null;
    try {
      const text = await file.text();
      if (request.current !== loading) return;
      result = parseLegacyStudySnapshot(text);
    } catch {
      // The selected file may become unreadable while it is being loaded.
    }
    if (request.current !== loading) return;
    setSnapshot(result);
    setMessage(result ? '' : 'This file could not be read as a StudyLC or StudyJC backup.');
  }

  return (
    <section className="study-panel" id="flashcards" aria-labelledby={title}>
      <h2 id={title}>Study from a backup</h2>
      <p>Open a JSON backup from Settings to study flashcards{flashcardsOnly?'':' and view your timetable and tasks'}. Opening the file keeps it in this tab.</p>
      <div className="study-actions">
        <label>
          Open study backup
          <NativeInput type="file" accept=".json,application/json" onChange={event => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (file) void openBackup(file);
          }} />
        </label>
        {(snapshot || message) && <NativeButton type="button" onClick={clearBackup}>Clear backup</NativeButton>}
      </div>
      {message && <p role="status">{message}</p>}
      {snapshot && (flashcardsOnly?<FlashcardStudy snapshot={snapshot} mobile/>:<BackupWorkspace snapshot={snapshot} localPlanner={localPlanner} openLocal={openLocal} initialView={initialView} viewRequest={viewRequest} />)}
    </section>
  );
}
