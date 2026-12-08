import { NativeButton } from '../../ui/native-controls';
import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { type createStudySharedCopies, type SharedCopy } from '../../data/study-shared-copies.ts';
import { type VerifiedStudySession } from '../../data/verified-study-read.ts';
import { downloadStudyBackup } from './download-study-backup.ts';

type Props = { service: ReturnType<typeof createStudySharedCopies>; session: VerifiedStudySession };
type Loaded = Extract<Awaited<ReturnType<Props['service']['inspect']>>, { status: 'ready' }>;
const labels = { community: 'Community copies', legacy: 'Older shared sets' };
const messages = {
  unavailable: 'The current account deck could not be checked.',
  missing: 'The account copy has no matching deck.',
  deleted: 'This deck has a deletion record in your account.',
  ambiguous: 'The current deck could not be matched reliably.',
  identified: 'Compared with the matching deck in your account.'
};

function CopyList({ service, kind }: { service: Props['service']; kind: SharedCopy['kind'] }) {
  const [entries, setEntries] = useState<SharedCopy[] | null>(null);
  const [next, setNext] = useState<SharedCopy | null>(null);
  const [selected, setSelected] = useState<Loaded['inspection'] | null>(null);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState('');
  const current = useRef<AbortController | null>(null);
  useEffect(() => () => current.current?.abort(), []);

  function begin() {
    current.current?.abort();
    const request = new AbortController();
    current.current = request;
    setFeedback('');
    setLoading(true);
    return request;
  }

  async function list(before?: SharedCopy) {
    const request = begin();
    const result = await service.list(kind, before, request.signal);
    if (request.signal.aborted) return;
    setLoading(false);
    if (result.status === 'ready') {
      setEntries(previous => before ? [...(previous ?? []), ...result.entries] : result.entries);
      setNext(result.next);
    } else setFeedback('This source could not be checked.');
  }

  async function inspect(entry: SharedCopy) {
    const request = begin();
    const result = await service.inspect(entry, request.signal);
    if (request.signal.aborted) return;
    setLoading(false);
    if (result.status === 'ready') setSelected(result.inspection);
    else setFeedback('This saved copy could not be read. Reload the list to check again.');
  }

  function download() {
    if (!selected) return;
    const content = service.export(selected);
    if (content !== null) downloadStudyBackup(content, 'studylc-shared-copy-' + selected.copy.id + '.json');
    else setFeedback('Reload this source to download a copy.');
  }

  return (
    <section>
      <h3>{labels[kind]}</h3>
      {loading && <p role="status">Reading saved copies…</p>}
      {feedback && <p role="status">{feedback}</p>}
      {selected ? (
        <>
          <h4>{selected.copy.topic}</h4>
          <p>{selected.totalCards} saved cards. {messages[selected.comparison.target]}</p>
          {selected.comparison.target === 'identified' && (
            <ul>
              <li>Matching cards: {selected.comparison.counts.matching}</li>
              <li>Cards only in this backup: {selected.comparison.counts.sourceOnly}</li>
              <li>Same prompt with different content: {selected.comparison.counts.different}</li>
            </ul>
          )}
          {selected.comparison.counts.unreadable > 0 && <p>Incomplete cards in this copy: {selected.comparison.counts.unreadable}</p>}
          <NativeButton type="button" onClick={download}>Download shared copy</NativeButton>
          <NativeButton type="button" onClick={() => setSelected(null)}>Back to shared copies</NativeButton>
        </>
      ) : (
        <>
          <NativeButton type="button" disabled={loading} onClick={() => void list()}>Find {labels[kind].toLowerCase()}</NativeButton>
          {entries && (entries.length ? (
            <ul>{entries.map(entry => (
              <li key={entry.id}>
                <NativeButton type="button" disabled={loading} onClick={() => void inspect(entry)}>
                  View {entry.topic}{entry.subject && ' (' + entry.subject + ')'}
                </NativeButton>
              </li>
            ))}</ul>
          ) : <p>No saved copies are available from this source.</p>)}
          {next && <NativeButton type="button" disabled={loading} onClick={() => void list(next)}>Find more {labels[kind].toLowerCase()}</NativeButton>}
        </>
      )}
    </section>
  );
}

export function SharedCopiesPanel({ service, session }: Props) {
  const snapshot = useSyncExternalStore(session.subscribe, session.getSnapshot);
  const title = useId();
  if (snapshot.status !== 'account') return null;
  return (
    <section aria-labelledby={title} key={snapshot.accountId}>
      <h2 id={title}>Recover from shared copies</h2>
      <CopyList service={service} kind="community" />
      <CopyList service={service} kind="legacy" />
    </section>
  );
}
