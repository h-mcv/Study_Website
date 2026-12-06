import { useId, useState, useSyncExternalStore } from 'react';
import { type createStudyRecovery } from '../../data/study-recovery.ts';
import { type createStudySession } from '../../data/study-session.ts';
import { downloadStudyBackup } from './download-study-backup.ts';

type Props = {
  recovery: ReturnType<typeof createStudyRecovery>;
  session: Pick<ReturnType<typeof createStudySession>, 'subscribe' | 'getSnapshot'>;
};

export function DeviceBackupPanel({ recovery, session }: Props) {
  const state = useSyncExternalStore(session.subscribe, session.getSnapshot);
  const titleId = useId();
  const [last, setLast] = useState<{
    state: typeof state;
    result: ReturnType<Props['recovery']['reviewSavedBackup']> | { status: 'changed' };
  } | null>(null);
  if (state.status !== 'account' && state.status !== 'account-offline') return null;
  const result = last?.state === state ? last.result : null;

  function download() {
    if (result?.status !== 'ready') return;
    const data = recovery.exportSavedBackup(result.backup);
    if (data === null) setLast({ state, result: { status: 'changed' } });
    else downloadStudyBackup(data, 'studylc-saved-device-backup.json');
  }

  return (
    <section aria-labelledby={titleId}>
      <h2 id={titleId}>Saved device backup</h2>
      <button type="button" onClick={() => setLast({ state, result: recovery.reviewSavedBackup() })}>Find saved device backup</button>
      {result?.status === 'ready' ? (
        <>
          {result.backup.deckCount !== null && <p>Flashcard decks in this copy: {result.backup.deckCount}</p>}
          <button type="button" onClick={download}>Download saved device backup</button>
        </>
      ) : result && <p role="status">{result.status === 'absent' ? 'No saved backup for this account is available on this device.'
        : result.status === 'changed' ? 'The saved backup changed. Open the backup again.'
          : 'This account backup could not be read.'}</p>}
    </section>
  );
}
