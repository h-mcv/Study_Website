import { createElement, Fragment } from 'react';
import { createRoot } from 'react-dom/client';
import { createStudySession } from '../../../preview/src/data/study-session.ts';
import { browserStudyConnectivity } from '../../../preview/src/data/study-connectivity.ts';
import { createStudyGuestImport } from '../../../preview/src/data/study-guest-import.ts';
import { createStudySettingsWriter } from '../../../preview/src/data/study-settings-writer.ts';
import { GuestImportPanel } from '../../../preview/src/features/account/GuestImportPanel.tsx';
import { SavedReviewSessions } from '../../../preview/src/features/flashcards/SavedReviewSessions.tsx';
import { createStudyAiJson } from '../../../preview/src/data/study-ai-json.ts';
import { createReviewCheckpoint } from '../../../preview/src/features/flashcards/review-checkpoint.ts';
import { createShortAnswerReview } from '../../../preview/src/features/flashcards/short-answer-review.ts';
import { createStudyRecovery } from '../../../preview/src/data/study-recovery.ts';
import { StudyRecoveryPanel } from '../../../preview/src/features/account/StudyRecoveryPanel.tsx';
import { createStudyHistory, type StudyHistoryClient } from '../../../preview/src/data/study-history.ts';
import { AccountHistoryPanel } from '../../../preview/src/features/account/AccountHistoryPanel.tsx';
import { DeviceBackupPanel } from '../../../preview/src/features/account/DeviceBackupPanel.tsx';
import { createDeckBackupRecovery } from '../../../preview/src/data/study-deck-backup-recovery.ts';

const user = { id: 'fixture-account' };
let signOut = () => {};
const client = {
  auth: {
    async getSession() { return { data: { session: { user } }, error: null }; },
    async getUser() { return { data: { user }, error: null }; },
    onAuthStateChange(callback: (event: string, value: null) => void) {
      signOut = () => callback('SIGNED_OUT', null);
      return { data: { subscription: { unsubscribe() { signOut = () => {}; } } } };
    }
  },
  from() {
    return { select: () => ({ eq: (_column: string, id: string) => ({ abortSignal: (signal: AbortSignal) => ({
      async maybeSingle() {
        const response = await fetch('/fixture-state?account=' + encodeURIComponent(id), { signal });
        return { data: await response.json(), error: null };
      }
    }) }) }) };
  },
  async rpc(name: string, input: unknown) {
    const response = await fetch('/fixture-state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, input })
    });
    return response.json();
  }
};

const session = createStudySession(client, localStorage, browserStudyConnectivity(window));
const writer = createStudySettingsWriter(client, session, localStorage);

export async function loaded() {
  return new Promise<ReturnType<typeof session.getSnapshot>>(resolve => {
    function current() {
      const state = session.getSnapshot();
      if (state.status !== 'restoring' && state.status !== 'account-loading') {
        unsubscribe();
        resolve(state);
      }
    }
    const unsubscribe = session.subscribe(current);
    current();
  });
}

export const refresh = session.refreshAccount;
export const save = writer.setSidebarMode;
export const snapshot = session.getSnapshot;

export function mountGuestImport(container: HTMLElement) {
  const importer = createStudyGuestImport(client, session, localStorage);
  createRoot(container).render(createElement(GuestImportPanel, { session, importer }));
}

export function mountSavedReview(container: HTMLElement) {
  createRoot(container).render(createElement(SavedReviewSessions, { session }));
}

export function mountReviewWithMarking(container: HTMLElement) {
  const checkpoint = createReviewCheckpoint(client, session, localStorage);
  const request = createStudyAiJson({
    async invoke(name, { body }) {
      const response = await fetch('/fixture-' + name, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
      });
      if (!response.ok) return { data: null, error: { status: response.status } };
      return { data: await response.json(), error: null };
    }
  }, session);
  const reviewActions = { checkpoint, grade: createShortAnswerReview(request, checkpoint), refresh: session.refreshAccount };
  createRoot(container).render(createElement(SavedReviewSessions, { session, reviewActions }));
}

export const signOutFixture = () => signOut();

export function mountStudyRecovery(container: HTMLElement) {
  const recovery = createStudyRecovery(session, localStorage);
  const history = createStudyHistory(historyClient, session);
  const deckRecovery = createDeckBackupRecovery(client, session, localStorage, recovery, history);
  createRoot(container).render(createElement(Fragment, null,
    createElement(StudyRecoveryPanel, { recovery, session }),
    createElement(DeviceBackupPanel, { recovery, session, deckRecovery })
  ));
}

const historyClient: StudyHistoryClient = {
  from() {
    return {
      select(columns) {
        const parameters = new URLSearchParams({ select: columns });
        let signal: AbortSignal | undefined;
        async function read() {
          const response = await fetch('/fixture-history?' + parameters, { signal: signal ?? null });
          return response.ok ? { data: await response.json() as unknown, error: null }
            : { data: null, error: response.status };
        }
        const query: ReturnType<ReturnType<StudyHistoryClient['from']>['select']> = {
          eq(key, value) { parameters.set(key, 'eq.' + value); return query; },
          lt(key, value) { parameters.set(key, 'lt.' + value); return query; },
          order(key) { parameters.set('order', key + '.desc'); return query; },
          limit(count) { parameters.set('limit', String(count)); return query; },
          abortSignal(value) { signal = value; return query; },
          then(resolve, reject) { return read().then(resolve, reject); },
          maybeSingle: read
        };
        return query;
      }
    };
  }
};

export function mountAccountHistory(container: HTMLElement) {
  const history = createStudyHistory(historyClient, session);
  const recovery = createStudyRecovery(session, localStorage);
  const deckRecovery = createDeckBackupRecovery(client, session, localStorage, recovery, history);
  createRoot(container).render(createElement(AccountHistoryPanel, { history, session, deckRecovery }));
}
