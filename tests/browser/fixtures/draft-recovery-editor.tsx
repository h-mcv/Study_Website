import { useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { createStudySession } from '../../../preview/src/data/study-session.ts';
import { createDraftRecovery } from '../../../preview/src/features/flashcards/draft-recovery.ts';
import { DraftRecoveryEditor } from '../../../preview/src/features/flashcards/DraftRecoveryEditor.tsx';

let accountId: string | null = 'fixture-a';
const fixtureAccountKey = 'draft-recovery-fixture:account';
let notifyAuth: (event: string, session: { user: { id: string } } | null) => void = () => {};
let verifyInitially: () => void = () => {};
const waitForVerification = new Promise<void>(resolve => { verifyInitially = resolve; });

const session = createStudySession({
  auth: {
    async getSession() {
      return { data: { session: accountId === null ? null : { user: { id: accountId } } }, error: null };
    },
    async getUser() {
      await waitForVerification;
      return { data: { user: accountId === null ? null : { id: accountId } }, error: null };
    },
    onAuthStateChange(notify) {
      notifyAuth = notify;
      return { data: { subscription: { unsubscribe() { notifyAuth = () => {}; } } } };
    }
  },
  from() {
    return { select: () => ({ eq: () => ({ abortSignal: () => ({
      maybeSingle: async () => ({ data: null, error: null })
    }) }) }) };
  }
}, localStorage);
const recovery = createDraftRecovery(session, { indexedDB, storage: localStorage });

function switchAccount(next: string | null) {
  accountId = next;
  notifyAuth(next === null ? 'SIGNED_OUT' : 'SIGNED_IN', next === null ? null : { user: { id: next } });
}

// Model the SDK callback across two tabs. The app session still verifies getUser.
window.addEventListener('storage', event => {
  if (event.storageArea === localStorage && event.key === fixtureAccountKey) switchAccount(event.newValue);
});

function Fixture() {
  const identity = useSyncExternalStore(session.subscribe, session.getSnapshot);
  return (
    <main>
      <button type="button" onClick={verifyInitially}>Verify fixture account</button>
      <DraftRecoveryEditor
        recovery={recovery}
        subjectId="fixture-subject"
        accountReviewAvailable={identity.status === 'account'}
      />
    </main>
  );
}

const root = document.getElementById('app');
if (!root) throw new Error('Missing fixture mount.');
createRoot(root).render(<Fixture />);
