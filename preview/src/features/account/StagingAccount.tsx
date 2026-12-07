import { useEffect, useMemo, useState, useSyncExternalStore, type FormEvent } from 'react';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { browserStudyConnectivity } from '../../data/study-connectivity.ts';
import { createStudySession } from '../../data/study-session.ts';
import { createStudyHistory, type StudyHistoryClient } from '../../data/study-history.ts';
import { createStudySharedCopies, type SharedCopiesClient } from '../../data/study-shared-copies.ts';
import { createAccountPlannerRepository } from '../planner/planner-repository.ts';
import { PlannerWorkspace } from '../planner/PlannerWorkspace.tsx';
import { FlashcardStudy } from '../flashcards/FlashcardStudy.tsx';
import { SavedReviewCopy } from '../flashcards/SavedReviewSessions.tsx';
import { AccountHistoryPanel } from './AccountHistoryPanel.tsx';
import { SharedCopiesPanel } from './SharedCopiesPanel.tsx';
import { variant } from '../../site.ts';

const stagingUrl = 'https://qsvttqhjbrxoqynwvqwt.supabase.co';
const emptyLegacyStorage = { getItem: () => null };
type Session = ReturnType<typeof createStudySession>;

function AccountWorkspace({ client, session }: { client: SupabaseClient; session: Session }) {
  const snapshot = useSyncExternalStore(session.subscribe, session.getSnapshot);
  const planner = useMemo(() => createAccountPlannerRepository(session), [session]);
  // The recovery ports validate PostgREST rows and use exact string cursors, including bigint IDs.
  const history = useMemo(() => createStudyHistory(client as unknown as StudyHistoryClient, session), [client, session]);
  const shared = useMemo(() => createStudySharedCopies(client as unknown as SharedCopiesClient, session), [client, session]);
  const [view, setView] = useState<'planner' | 'flashcards' | 'review' | 'recovery'>('planner');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const account = snapshot.status === 'account' ? snapshot : null;
  const cloud = account?.cloud.status === 'ready' && account.cloud.ownerId === account.accountId ? account.cloud.snapshot : null;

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
          {account && <button type="button" disabled={busy} onClick={() => session.refreshAccount()}>Refresh account data</button>}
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
          <nav className="study-actions workspace-nav" aria-label="Staging study views">
            <button type="button" aria-pressed={view === 'planner'} onClick={() => setView('planner')}>Planner</button>
            <button type="button" aria-pressed={view === 'flashcards'} onClick={() => setView('flashcards')}>Flashcards</button>
            <button type="button" aria-pressed={view === 'review'} onClick={() => setView('review')}>Saved study sessions</button>
            <button type="button" aria-pressed={view === 'recovery'} onClick={() => setView('recovery')}>Recovery copies</button>
          </nav>
          {view === 'planner' && <PlannerWorkspace repository={planner} />}
          {view === 'flashcards' && <FlashcardStudy snapshot={cloud} />}
          {view === 'review' && <SavedReviewCopy snapshot={cloud} />}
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
      <p>Use a disposable staging account to view saved study data and recovery copies.</p>
      {client && session ? <AccountWorkspace client={client} session={session} />
        : client ? <p role="status">Opening the staging session…</p> : (
          <button type="button" onClick={() => setClient(createClient(stagingUrl, publicKey, {
            auth: { storageKey: 'studylc-react-staging-' + variant, detectSessionInUrl: false }
          }))}>Open staging account</button>
        )}
    </section>
  );
}
