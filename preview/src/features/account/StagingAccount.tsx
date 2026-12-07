import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type FormEvent } from 'react';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { browserStudyConnectivity } from '../../data/study-connectivity.ts';
import { createStudySession } from '../../data/study-session.ts';
import { createAccountStudyWriter, type StudyMutation } from '../../data/account-study-writer.ts';
import { type StudyStateWriteClient } from '../../data/study-state-write.ts';
import { createStudyHistory, type StudyHistoryClient } from '../../data/study-history.ts';
import { createStudySharedCopies, type SharedCopiesClient } from '../../data/study-shared-copies.ts';
import { createAccountPlannerRepository } from '../planner/planner-repository.ts';
import { PlannerWorkspace } from '../planner/PlannerWorkspace.tsx';
import { FlashcardStudy } from '../flashcards/FlashcardStudy.tsx';
import { AccountFlashcardEditor } from '../flashcards/AccountFlashcardEditor.tsx';
import { AccountStudySessions } from '../flashcards/AccountStudySessions.tsx';
import { applyStoredStudyCommand } from '../flashcards/stored-study-commands.ts';
import { AccountHistoryPanel } from './AccountHistoryPanel.tsx';
import { SharedCopiesPanel } from './SharedCopiesPanel.tsx';
import { variant } from '../../site.ts';

const stagingUrl = 'https://qsvttqhjbrxoqynwvqwt.supabase.co';
const emptyLegacyStorage = { getItem: () => null };
type Session = ReturnType<typeof createStudySession>;

function AccountWorkspace({ client, session }: { client: SupabaseClient; session: Session }) {
  const snapshot = useSyncExternalStore(session.subscribe, session.getSnapshot);
  const writer = useMemo(() => createAccountStudyWriter(client as unknown as StudyStateWriteClient, session,
    emptyLegacyStorage), [client, session]);
  const planner = useMemo(() => createAccountPlannerRepository(session, writer), [session, writer]);
  // The recovery ports validate PostgREST rows and use exact string cursors, including bigint IDs.
  const history = useMemo(() => createStudyHistory(client as unknown as StudyHistoryClient, session), [client, session]);
  const shared = useMemo(() => createStudySharedCopies(client as unknown as SharedCopiesClient, session), [client, session]);
  const [view, setView] = useState<'planner' | 'flashcards' | 'review' | 'recovery'>('planner');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [studyStatus, setStudyStatus] = useState<{ owner: string; message: string; reload?: boolean } | null>(null);
  const [studyBusy, setStudyBusy] = useState(false);
  const saving = useRef(false);
  const [selection, setSelection] = useState<{ owner: string; id: string | null } | null>(null);
  const [remoteChange, setRemoteChange] = useState<object | null>(null);
  const account = snapshot.status === 'account' ? snapshot : null;
  const cloud = account?.cloud.status === 'ready' && account.cloud.ownerId === account.accountId ? account.cloud : null;

  useEffect(() => {
    if (!cloud) return;
    let active = true;
    let pending: AbortController | null = null;
    async function check() {
      if (!active || pending || !cloud || document.hidden) return;
      const request = new AbortController();
      pending = request;
      try {
        const { data, error } = await client.from('study_state').select('updated_at').eq('user_id', cloud.ownerId)
          .abortSignal(request.signal).maybeSingle();
        if (active && !request.signal.aborted && !error && session.getSnapshot() === account
          && (!data || data.updated_at !== cloud.revision)) setRemoteChange(cloud);
      } catch {
        // A failed check is not evidence that the remote revision changed.
      } finally { pending = null; }
    }
    const timer = window.setInterval(() => { void check(); }, 15000);
    const onFocus = () => { void check(); };
    window.addEventListener('focus', onFocus);
    return () => {
      active = false;
      pending?.abort();
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [account, client, cloud, session]);

  function refresh() {
    if (!writer.refresh()) {
      if (account) setStudyStatus({ owner: account.accountId, message: 'Wait for the current save to finish.' });
      return;
    }
    setStudyStatus(null);
    setRemoteChange(null);
  }

  async function saveStudy(revision: string, change: StudyMutation) {
    if (!account || saving.current) return false;
    saving.current = true;
    setStudyBusy(true);
    setStudyStatus(null);
    const owner = account.accountId;
    try {
      const result = await writer.commit(revision, change);
      if (result.status === 'saved') {
        setStudyStatus({ owner, message: 'Saved to your staging account.' });
        return true;
      }
      if (result.status === 'superseded') return false;
      if (result.status === 'unconfirmed' || result.status === 'reload' || result.status === 'conflict') {
        setStudyStatus({ owner, reload: true, message: result.status === 'conflict'
          ? 'The account changed elsewhere. Refresh and review the latest version.'
          : 'The save could not be confirmed. Refresh and check whether it was saved.' });
      } else setStudyStatus({ owner, message: 'message' in result ? result.message : 'Account data is unavailable.' });
      return false;
    } finally { saving.current = false; setStudyBusy(false); }
  }

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const email = String(values.get('email') ?? '').trim();
    const password = String(values.get('password') ?? '');
    form.reset();
    setBusy(true);
    setMessage('');
    try {
      const { error } = await client.auth.signInWithPassword({ email, password });
      if (error) setMessage('Could not sign in to the staging account. Check your credentials.');
    } catch {
      setMessage('Staging sign-in is unavailable.');
    } finally { setBusy(false); }
  }

  async function signOut() {
    setBusy(true);
    setMessage('');
    try {
      const { error } = await client.auth.signOut({ scope: 'local' });
      if (error) setMessage('Could not complete sign-out. Try again.');
    } catch {
      setMessage('Could not complete sign-out. Try again.');
    } finally { setBusy(false); }
  }

  const signedIn = snapshot.status === 'account' || snapshot.status === 'account-offline'
    || snapshot.status === 'account-loading' || snapshot.status === 'password-recovery';
  return (
    <>
      {message && <p role="status">{message}</p>}
      {snapshot.status === 'guest' && (
        <form className="planner-form" onSubmit={signIn}>
          <label>Staging email<input name="email" type="email" autoComplete="username" required maxLength={254} /></label>
          <label>Staging password<input name="password" type="password" autoComplete="current-password" required maxLength={500} /></label>
          <button type="submit" disabled={busy}>Sign in to staging</button>
        </form>
      )}
      {signedIn && (
        <div className="study-actions">
          <button type="button" disabled={busy} onClick={() => void signOut()}>Sign out of staging</button>
          {account && <button type="button" disabled={busy || studyBusy} onClick={refresh}>Refresh account data</button>}
        </div>
      )}
      {snapshot.status === 'auth-unavailable' && (
        <>
          <p role="status">The staging session could not be verified.</p>
          <button type="button" onClick={() => session.retryAuth()}>Retry verification</button>
          <button type="button" disabled={busy} onClick={() => void signOut()}>Sign out of staging</button>
        </>
      )}
      {(snapshot.status === 'restoring' || snapshot.status === 'account-loading') && <p role="status">Verifying the staging session…</p>}
      {(snapshot.status === 'offline' || snapshot.status === 'account-offline') && <p role="status">Reconnect to view staging account data.</p>}
      {account && !cloud && <p role="status">{account.cloud.status === 'absent'
        ? 'This staging account has no saved study data.' : 'Saved account data is unavailable.'}</p>}
      {account && cloud && !busy && (
        <div key={account.accountId}>
          {remoteChange === cloud && <p role="status">New account data is available. Refresh to review it.</p>}
          {studyStatus?.owner === account.accountId && <p role="status">{studyStatus.message}</p>}
          <nav className="study-actions workspace-nav" aria-label="Staging study views">
            <button type="button" aria-pressed={view === 'planner'} onClick={() => setView('planner')}>Planner</button>
            <button type="button" aria-pressed={view === 'flashcards'} onClick={() => setView('flashcards')}>Flashcards</button>
            <button type="button" aria-pressed={view === 'review'} onClick={() => setView('review')}>Saved study sessions</button>
            <button type="button" aria-pressed={view === 'recovery'} onClick={() => setView('recovery')}>Recovery copies</button>
          </nav>
          {view === 'planner' && <PlannerWorkspace repository={planner} />}
          {view === 'flashcards' && <fieldset className="planner-workspace" aria-label="Account flashcards"
            disabled={studyBusy || (studyStatus?.owner === account.accountId && studyStatus.reload)}>
            <AccountFlashcardEditor snapshot={cloud.snapshot} revision={cloud.revision} save={saveStudy} />
            <FlashcardStudy snapshot={cloud.snapshot} startSavedTest={async (deck, cards) => {
              const sessionId = crypto.randomUUID();
              if (await saveStudy(cloud.revision, current => applyStoredStudyCommand(current, {
                kind: 'start', sessionId, deckId: deck.id, cardIds: cards.map(card => card.id)
              }))) {
                setSelection({ owner: account.accountId, id: sessionId });
                setView('review');
              }
            }} />
          </fieldset>}
          {view === 'review' && <fieldset className="planner-workspace" aria-label="Saved account tests"
            disabled={studyBusy || (studyStatus?.owner === account.accountId && studyStatus.reload)}>
            <AccountStudySessions snapshot={cloud.snapshot} revision={cloud.revision} save={saveStudy}
              selected={selection?.owner === account.accountId ? selection.id : null}
              select={id => setSelection({ owner: account.accountId, id })} />
          </fieldset>}
          {view === 'recovery' && <>
            <AccountHistoryPanel history={history} session={session} />
            <SharedCopiesPanel service={shared} session={session} />
          </>}
        </div>
      )}
    </>
  );
}

export default function StagingAccount({ publicKey }: { publicKey: string }) {
  const [client, setClient] = useState<SupabaseClient | null>(null);
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    if (!client) return;
    const next = createStudySession(client as unknown as Parameters<typeof createStudySession>[0],
      emptyLegacyStorage, browserStudyConnectivity(window));
    setSession(next);
    return () => next.close();
  }, [client]);

  return (
    <section className="study-panel" aria-labelledby="staging-account">
      <h2 id="staging-account">Staging account</h2>
      <p>Use a disposable staging account to edit your planner and private flashcards, and save tests.</p>
      {client && session ? <AccountWorkspace client={client} session={session} />
        : client ? <p role="status">Opening the staging session…</p> : (
          <button type="button" onClick={() => setClient(createClient(stagingUrl, publicKey, {
            auth: { storageKey: 'studylc-react-staging-' + variant, detectSessionInUrl: false }
          }))}>Open staging account</button>
        )}
    </section>
  );
}
