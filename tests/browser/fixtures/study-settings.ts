import { createStudySession } from '../../../preview/src/data/study-session.ts';
import { createStudySettingsWriter } from '../../../preview/src/data/study-settings-writer.ts';

const user = { id: 'fixture-account' };
const client = {
  auth: {
    async getSession() { return { data: { session: { user } }, error: null }; },
    async getUser() { return { data: { user }, error: null }; },
    onAuthStateChange() { return { data: { subscription: { unsubscribe() {} } } }; }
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

const session = createStudySession(client, localStorage);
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
