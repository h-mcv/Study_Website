import { readLegacyStudyStorage, type LegacyStudyRead } from './legacy-storage.ts';
import { type LegacyCloudStudyRead } from './legacy-cloud-state.ts';
import { type LegacyStudySnapshot } from './legacy-snapshot.ts';
import { createSupabaseStudyReads, type StudyStateReadClient } from './supabase-study-reader.ts';

type User = { id: string };
type Session = { user: User };

interface StudySessionAuth {
  getSession(): PromiseLike<{ data: { session: Session | null }; error: unknown }>;
  getUser(): PromiseLike<{ data: { user: User | null }; error: unknown }>;
  onAuthStateChange(callback: (event: string, session: Session | null) => void): {
    data: { subscription: { unsubscribe(): void } };
  };
}

export type StudySessionState =
  | { status: 'restoring' | 'auth-unavailable' | 'password-recovery' | 'closed' }
  | { status: 'guest'; local: LegacyStudyRead }
  | { status: 'account-loading' }
  | {
    status: 'account';
    accountId: string;
    local: LegacyStudyRead;
    cloud: Exclude<LegacyCloudStudyRead, { status: 'cancelled' }>;
    guestReview: LegacyStudySnapshot | null;
  };

/**
 * Compose read-only study state over an existing auth client. A cached session
 * or auth event can select a candidate account, but only getUser verifies it.
 */
export function createStudySession(
  client: StudyStateReadClient & { auth: StudySessionAuth },
  storage: Pick<Storage, 'getItem'>
) {
  const reads = createSupabaseStudyReads(client);
  const listeners = new Set<() => void>();
  let snapshot: StudySessionState = { status: 'restoring' };
  let generation = 0;
  let candidate: string | null = null;
  let recoveryAccount: string | null = null;
  let closed = false;

  function publish(state: StudySessionState) {
    snapshot = state;
    for (const listener of listeners) listener();
  }

  function invalidate() {
    generation++;
    reads.cancel();
    candidate = null;
  }

  function showGuest() {
    invalidate();
    recoveryAccount = null;
    publish({ status: 'guest', local: readLegacyStudyStorage(storage, null) });
  }

  async function loadAccount(accountId: string, request: number) {
    if (request !== generation) return;
    let verified = false;
    try {
      const { data, error } = await client.auth.getUser();
      verified = error == null && data.user?.id === accountId;
    } catch {
      // A failed verification must not turn a cached identity into a guest.
    }
    if (request !== generation) return;
    if (!verified) {
      candidate = null;
      publish({ status: 'auth-unavailable' });
      return;
    }

    const local = readLegacyStudyStorage(storage, accountId);
    const cloud = await reads.read(accountId);
    if (request === generation && cloud.status !== 'cancelled') {
      publish({ status: 'account', accountId, local, cloud, guestReview: null });
    }
  }

  function showAccount(accountId: string, refresh = false) {
    if ((!refresh && accountId === candidate) || accountId === recoveryAccount) return;
    invalidate();
    recoveryAccount = null;
    candidate = accountId;
    const request = generation;
    publish({ status: 'account-loading' });
    // Keep callbacks to the auth client synchronous. Do not query Supabase
    // while the auth SDK is dispatching an event and holding its session lock.
    queueMicrotask(() => { void loadAccount(accountId, request); });
  }

  const { data: { subscription } } = client.auth.onAuthStateChange((event, session) => {
    if (closed || event === 'INITIAL_SESSION') return;
    if (event === 'SIGNED_OUT') {
      showGuest();
      return;
    }
    const accountId = session?.user?.id;
    if (typeof accountId !== 'string' || !accountId) {
      invalidate();
      publish({ status: 'auth-unavailable' });
    } else if (event === 'PASSWORD_RECOVERY') {
      invalidate();
      recoveryAccount = accountId;
      publish({ status: 'password-recovery' });
    } else {
      showAccount(accountId);
    }
  });

  async function restore() {
    if (generation !== 0) return;
    let session: Session | null | undefined;
    try {
      const result = await client.auth.getSession();
      if (result.error == null) session = result.data.session;
    } catch {
      // A failed restore is distinct from a confirmed absence of a session.
    }
    if (generation !== 0) return;
    if (session === null) showGuest();
    else if (typeof session?.user?.id === 'string' && session.user.id) showAccount(session.user.id);
    else publish({ status: 'auth-unavailable' });
  }

  void restore();

  return {
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      if (closed) return () => {};
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    reviewGuestWork() {
      if (snapshot.status !== 'account' || snapshot.local.status !== 'guest-import-required') return false;
      const guest = readLegacyStudyStorage(storage, null);
      if (guest.status !== 'ready') return false;
      publish({ ...snapshot, guestReview: guest.snapshot });
      return true;
    },
    refreshAccount() {
      if (snapshot.status !== 'account') return false;
      showAccount(snapshot.accountId, true);
      return true;
    },
    close() {
      if (closed) return;
      closed = true;
      invalidate();
      subscription.unsubscribe();
      publish({ status: 'closed' });
      listeners.clear();
    }
  };
}
