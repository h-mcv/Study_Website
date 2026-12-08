import { NativeButton } from '../../ui/native-controls';
import { useId, useState, useSyncExternalStore } from 'react';
import { type createStudyRecovery } from '../../data/study-recovery.ts';
import { type createStudySession } from '../../data/study-session.ts';
import { downloadStudyBackup } from './download-study-backup.ts';
import { BackupDeckRecovery } from './BackupDeckRecovery.tsx';
import { type createDeckBackupRecovery } from '../../data/study-deck-backup-recovery.ts';

type Props = {
  recovery: ReturnType<typeof createStudyRecovery>;
  session: Pick<ReturnType<typeof createStudySession>, 'subscribe' | 'getSnapshot'>;
  deckRecovery?: ReturnType<typeof createDeckBackupRecovery>;
};

export function DeviceBackupPanel({ recovery, session, deckRecovery }: Props) {
  const state = useSyncExternalStore(session.subscribe, session.getSnapshot);
  const titleId = useId();
  const [last, setLast] = useState<{
    state: typeof state;
    reviewNumber: number;
    result: ReturnType<Props['recovery']['reviewSavedBackup']> | { status: 'changed' };
  } | null>(null);
  if (state.status !== 'account' && state.status !== 'account-offline') return null;
  const result = last?.state === state ? last.result : null;

  function download() {
    if (result?.status !== 'ready') return;
    const data = recovery.exportSavedBackup(result.backup);
    if (data === null) setLast({ state, reviewNumber: last?.reviewNumber ?? 0, result: { status: 'changed' } });
    else downloadStudyBackup(data, 'studylc-saved-device-backup.json');
  }

  return (
    <section aria-labelledby={titleId}>
      <h2 id={titleId}>Saved device backup</h2>
      <NativeButton type="button" onClick={() => {
        const result = recovery.reviewSavedBackup();
        setLast(previous => ({ state, reviewNumber: (previous?.reviewNumber ?? 0) + 1, result }));
      }}>Find saved device backup</NativeButton>
      {result?.status === 'ready' ? (
        <>
          {result.backup.deckCount !== null && <p>Flashcard decks in this copy: {result.backup.deckCount}</p>}
          <NativeButton type="button" onClick={download}>Download saved device backup</NativeButton>
          {deckRecovery && state.status === 'account' && (
            <BackupDeckRecovery key={last?.reviewNumber} command={deckRecovery} source={{ kind: 'device', backup: result.backup }} />
          )}
        </>
      ) : result && <p role="status">{result.status === 'absent' ? 'No saved backup for this account is available on this device.'
        : result.status === 'changed' ? 'The saved backup changed. Open the backup again.'
          : 'This account backup could not be read.'}</p>}
    </section>
  );
}
