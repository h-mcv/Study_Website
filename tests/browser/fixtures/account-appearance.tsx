import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { AccountStudyWriter, AccountWrite } from '../../../preview/src/data/account-study-writer';
import type { LegacyStudySnapshot } from '../../../preview/src/data/legacy-snapshot';
import { LegacyAccountPreferencesPanel } from '../../../preview/src/features/account/AccountPreferencesPanel';
import '../../../preview/src/features/account/settings-dialog.css';

const initial: LegacyStudySnapshot = {
  settings: { name: 'Synthetic Student', unrelated: { default: true } },
  subjects: [{ id: 'keep-subject' }],
  events: [], tasks: [], holidays: [], exams: [], reminders: [],
  flashcardDecks: [{ id: 'keep-deck' }]
};
const writes: LegacyStudySnapshot[] = [];
let permissionRequests = 0;
let confirmWrite: (() => void) | undefined;
let nextStatus: 'saved' | 'unconfirmed' = 'saved';

Object.defineProperty(window, 'Notification', {
  configurable: true,
  value: { permission: 'default', requestPermission: async () => { permissionRequests++; return 'denied'; } }
});

export const savedSnapshots = () => writes;
export const notificationPrompts = () => permissionRequests;
export const delayUntilConfirmed = () => new Promise<void>(resolve => { confirmWrite = resolve; });
export const finishWrite = () => { confirmWrite?.(); confirmWrite = undefined; };
export const loseNextReceipt = () => { nextStatus = 'unconfirmed'; };

function Fixture() {
  const [snapshot, setSnapshot] = useState(initial);
  const [revision, setRevision] = useState('0');
  const [pending, setPending] = useState(false);
  const writer: Pick<AccountStudyWriter, 'commit'> = {
    async commit(expected, mutation): Promise<AccountWrite> {
      if (expected !== revision) return { status: 'conflict' };
      const outcome = mutation(snapshot);
      if ('error' in outcome) return { status: 'rejected', message: outcome.error };
      if (nextStatus === 'unconfirmed') {
        nextStatus = 'saved';
        return { status: 'unconfirmed' };
      }
      if (outcome.snapshot.settings.theme === 'dark') await delayUntilConfirmed();
      writes.push(outcome.snapshot);
      const nextRevision = String(Number(revision) + 1);
      setSnapshot(outcome.snapshot);
      setRevision(nextRevision);
      return { status: 'saved', snapshot: outcome.snapshot, revision: nextRevision };
    }
  };

  return <main className="parity-surface">
    <div className="settings-dialog-body">
      <LegacyAccountPreferencesPanel snapshot={snapshot} revision={revision} writer={writer}
        onPendingChange={setPending} between={<p>Interleaved account controls</p>}/>
      <button type="button" disabled={pending} onClick={() => setRevision(String(Number(revision) + 1))}>Refresh fixture account</button>
    </div>
  </main>;
}

const root = document.getElementById('app');
if (root) createRoot(root).render(<Fixture/>);
