import { NativeButton } from '../../ui/native-controls';
import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { type createStudyHistory, type HistoryEntry } from '../../data/study-history.ts';
import { type createStudySession } from '../../data/study-session.ts';
import { downloadStudyBackup } from './download-study-backup.ts';
import { BackupDeckRecovery } from './BackupDeckRecovery.tsx';
import { type createDeckBackupRecovery } from '../../data/study-deck-backup-recovery.ts';

type Props = {
  history: ReturnType<typeof createStudyHistory>;
  session: Pick<ReturnType<typeof createStudySession>, 'subscribe' | 'getSnapshot'>;
  deckRecovery?: ReturnType<typeof createDeckBackupRecovery>;
};
type Loaded = Extract<Awaited<ReturnType<Props['history']['inspect']>>, { status: 'ready' }>;

const dateFormat = new Intl.DateTimeFormat('en-IE', { dateStyle: 'medium', timeStyle: 'short' });

function HistoryBrowser({ history, deckRecovery }: {
  history: Props['history']; deckRecovery: Props['deckRecovery'];
}) {
  const [entries, setEntries] = useState<HistoryEntry[] | null>(null);
  const [next, setNext] = useState<HistoryEntry | null>(null);
  const [selected, setSelected] = useState<Loaded['backup'] | null>(null);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);

  function start() {
    pending.current?.abort();
    const request = new AbortController();
    pending.current = request;
    setLoading(true);
    setMessage('');
    return request;
  }

  async function list(before?: HistoryEntry) {
    const request = start();
    const result = await history.list(before, request.signal);
    if (request.signal.aborted) return;
    setLoading(false);
    if (result.status !== 'ready') {
      setMessage('Older account copies could not be loaded.');
      return;
    }
    setEntries(previous => before ? [...(previous ?? []), ...result.entries] : result.entries);
    setNext(result.next);
  }

  async function inspect(entry: HistoryEntry) {
    const request = start();
    const result = await history.inspect(entry, request.signal);
    if (request.signal.aborted) return;
    setLoading(false);
    if (result.status === 'ready') setSelected(result.backup);
    else setMessage(result.status === 'absent' ? 'This account backup is no longer available.' : 'This account backup could not be read.');
  }

  function download() {
    if (!selected) return;
    const content = history.export(selected);
    if (content === null) {
      setSelected(null);
      setEntries(null);
      setMessage('Reload older account copies to download a backup.');
      return;
    }
    downloadStudyBackup(content, 'studylc-account-backup-' + selected.entry.id + '.json');
  }

  return (
    <>
      {loading && <p role="status">Reading account history…</p>}
      {message && <p role="status">{message}</p>}
      {selected ? (
        <>
          <p>Backup from {dateFormat.format(new Date(selected.entry.savedAt))}</p>
          {selected.deckCount !== null && <p>Flashcard decks in this copy: {selected.deckCount}</p>}
          <NativeButton type="button" onClick={download}>Download account backup</NativeButton>
          {deckRecovery && <BackupDeckRecovery key={selected.entry.id} command={deckRecovery}
            source={{ kind: 'history', backup: selected }} />}
          <NativeButton type="button" onClick={() => setSelected(null)}>Back to account backups</NativeButton>
        </>
      ) : (
        <>
          {entries === null ? (
            <NativeButton type="button" disabled={loading} onClick={() => void list()}>Find older account copies</NativeButton>
          ) : entries.length ? (
            <ul>{entries.map(entry => (
              <li key={entry.id}>
                <NativeButton type="button" disabled={loading} onClick={() => void inspect(entry)}>
                  View backup from {dateFormat.format(new Date(entry.savedAt))}
                </NativeButton>
              </li>
            ))}</ul>
          ) : <p>No older account backups are available.</p>}
          {next && entries && (
            <NativeButton type="button" disabled={loading} onClick={() => void list(next)}>Find more account backups</NativeButton>
          )}
        </>
      )}
    </>
  );
}

export function AccountHistoryPanel({ history, session, deckRecovery }: Props) {
  const state = useSyncExternalStore(session.subscribe, session.getSnapshot);
  const titleId = useId();
  if (state.status !== 'account') return null;
  return (
    <section aria-labelledby={titleId}>
      <h2 id={titleId}>Older account backups</h2>
      <HistoryBrowser key={state.accountId} history={history} deckRecovery={deckRecovery} />
    </section>
  );
}
