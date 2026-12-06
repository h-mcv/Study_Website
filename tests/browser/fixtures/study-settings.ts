import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { createStudySession } from '../../../preview/src/data/study-session.ts';
import { browserStudyConnectivity } from '../../../preview/src/data/study-connectivity.ts';
import { createStudyGuestImport } from '../../../preview/src/data/study-guest-import.ts';
import { createStudySettingsWriter } from '../../../preview/src/data/study-settings-writer.ts';
import { GuestImportPanel } from '../../../preview/src/features/account/GuestImportPanel.tsx';
import { SavedReviewSessions } from '../../../preview/src/features/flashcards/SavedReviewSessions.tsx';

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

export const signOutFixture = () => signOut();
