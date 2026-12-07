import { useId, useRef, useState } from 'react';
import { parseLegacyStudySnapshot, type LegacyStudySnapshot } from '../data/legacy-snapshot.ts';
import { FlashcardStudy } from './flashcards/FlashcardStudy.tsx';
import { SavedReviewCopy } from './flashcards/SavedReviewSessions.tsx';
import { BackupTasks, BackupTimetable } from './planner/BackupPlanner.tsx';

const views = {
  flashcards: 'Flashcards',
  reviews: 'Saved study sessions',
  timetable: 'Timetable',
  tasks: 'Tasks and study plan'
};
type View = keyof typeof views;

function BackupWorkspace({ snapshot }: { snapshot: LegacyStudySnapshot }) {
  const [view, setView] = useState<View>('flashcards');
  const [opened, setOpened] = useState(() => new Set<View>(['flashcards']));
  return (
    <>
      <nav className="study-actions workspace-nav" aria-label="Backup sections">
        {Object.keys(views).map(key => {
          const item = key as View;
          return <button key={key} type="button" aria-pressed={view === item} onClick={() => {
            setView(item);
            if (!opened.has(item)) setOpened(new Set([...opened, item]));
          }}>{views[item]}</button>;
        })}
      </nav>
      <div hidden={view !== 'flashcards'}><FlashcardStudy snapshot={snapshot} /></div>
      {opened.has('reviews') && <div hidden={view !== 'reviews'}><SavedReviewCopy snapshot={snapshot} practice /></div>}
      {opened.has('timetable') && <div hidden={view !== 'timetable'}><BackupTimetable snapshot={snapshot} /></div>}
      {opened.has('tasks') && <div hidden={view !== 'tasks'}><BackupTasks snapshot={snapshot} /></div>}
    </>
  );
}

export function StudyBackup() {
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
      <p>Open a JSON backup from Settings to study flashcards and view your timetable and tasks. Your data stays in this tab.</p>
      <div className="study-actions">
        <label>
          Open study backup
          <input type="file" accept=".json,application/json" onChange={event => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (file) void openBackup(file);
          }} />
        </label>
        {(snapshot || message) && <button type="button" onClick={clearBackup}>Clear backup</button>}
      </div>
      {message && <p role="status">{message}</p>}
      {snapshot && <BackupWorkspace snapshot={snapshot} />}
    </section>
  );
}
