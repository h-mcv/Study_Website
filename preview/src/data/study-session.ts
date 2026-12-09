import { readLegacyStudyStorage, type LegacyStudyRead } from './legacy-storage.ts';
import { type LegacyCloudStudyRead } from './legacy-cloud-state.ts';
import { type LegacyStudySnapshot } from './legacy-snapshot.ts';
import { type StudyConnectivity } from './study-connectivity.ts';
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

export type GuestStudyReview = Readonly<{
  snapshot: LegacyStudySnapshot;
  payload: string;
}>;

export type StudySessionState =
  | { status: 'restoring' | 'offline' | 'auth-unavailable' | 'password-recovery' | 'closed' }
  | { status: 'guest'; local: LegacyStudyRead }
  | { status: 'account-loading' }
  | { status: 'account-offline'; accountId: string; local: LegacyStudyRead }
  | {
    status: 'account';
    accountId: string;
    local: LegacyStudyRead;
    cloud: Exclude<LegacyCloudStudyRead, { status: 'cancelled' }>;
    guestReview: GuestStudyReview | null;
  };

/**
 * Compose read-only study state over an existing auth client. A cached session
 * or auth event can select a candidate account, but only getUser verifies it.
 */
export function createStudySession(
  client: StudyStateReadClient & { auth: StudySessionAuth },
  storage: Pick<Storage, 'getItem'>,
  connectivity?: StudyConnectivity,
  initialRecoveryAccountId?: string
) {
  const reads = createSupabaseStudyReads(client);
  const listeners = new Set<() => void>();
  let online = connectivity?.isOnline() ?? true;
  let snapshot: StudySessionState = { status: initialRecoveryAccountId ? 'password-recovery' : online ? 'restoring' : 'offline' };
  let generation = 0;
  let candidate: string | null = null;
  let recoveryAccount: string | null = initialRecoveryAccountId ?? null;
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
    if (!online || (!refresh && accountId === candidate) || accountId === recoveryAccount) return;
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
      if (recoveryAccount === null) publish({ status: online ? 'auth-unavailable' : 'offline' });
    } else if (event === 'PASSWORD_RECOVERY') {
      invalidate();
      recoveryAccount = accountId;
      publish({ status: 'password-recovery' });
    } else if (online) {
      showAccount(accountId);
    } else if (accountId !== recoveryAccount
      && (snapshot.status !== 'account-offline' || snapshot.accountId !== accountId)) {
      invalidate();
      recoveryAccount = null;
      publish({ status: 'offline' });
    }
  });

  async function restore(request: number) {
    if (request !== generation) return;
    let session: Session | null | undefined;
    try {
      const result = await client.auth.getSession();
      if (result.error == null) session = result.data.session;
    } catch {
      // A failed restore is distinct from a confirmed absence of a session.
    }
    if (request !== generation) return;
    if (session === null) showGuest();
    else if (typeof session?.user?.id === 'string' && session.user.id) showAccount(session.user.id);
    else publish({ status: 'auth-unavailable' });
  }

  function restartRestore() {
    invalidate();
    const request = generation;
    publish({ status: 'restoring' });
    void restore(request);
  }

  const unsubscribeConnectivity = connectivity?.subscribe(() => {
    const connected = connectivity.isOnline();
    if (closed || online === connected) return;
    online = connected;
    if (recoveryAccount !== null) return;
    if (online) {
      restartRestore();
      return;
    }

    invalidate();
    if (snapshot.status === 'account') {
      const { accountId } = snapshot;
      publish({ status: 'account-offline', accountId, local: readLegacyStudyStorage(storage, accountId) });
    } else if (snapshot.status !== 'guest') {
      publish({ status: 'offline' });
    }
  });

  if (online && generation === 0 && !recoveryAccount) void restore(generation);

  return {
    getSnapshot: () => snapshot,
    recoveryIdentity: () => snapshot.status==='password-recovery' ? recoveryAccount : null,
    subscribe(listener: () => void) {
      if (closed) return () => {};
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    reviewGuestWork() {
      if (snapshot.status !== 'account' || snapshot.local.status !== 'guest-import-required') return false;
      const guest = readLegacyStudyStorage(storage, null);
      if (guest.status !== 'ready') return false;
      publish({ ...snapshot, guestReview: Object.freeze({
        snapshot: guest.snapshot, payload: JSON.stringify(guest.snapshot)
      }) });
      return true;
    },
    dismissGuestReview() {
      if (snapshot.status === 'account' && snapshot.guestReview) {
        publish({ ...snapshot, guestReview: null });
      }
    },
    refreshAccount() {
      if (snapshot.status !== 'account') return false;
      showAccount(snapshot.accountId, true);
      return true;
    },
    acceptConfirmedWrite(baseline: StudySessionState, data: LegacyStudySnapshot, revision: string) {
      if (snapshot !== baseline || baseline.status !== 'account' || !Number.isFinite(Date.parse(revision))
        || (baseline.cloud.status !== 'ready' && baseline.cloud.status !== 'absent')) return false;
      if (baseline.cloud.status === 'ready' && (baseline.cloud.ownerId !== baseline.accountId || revision === baseline.cloud.revision)) return false;
      publish({ ...baseline, cloud: { status: 'ready', ownerId: baseline.accountId, snapshot: data, revision }, guestReview: null });
      return true;
    },
    retryAuth() {
      if (!online || snapshot.status !== 'auth-unavailable') return false;
      restartRestore();
      return true;
    },
    close() {
      if (closed) return;
      closed = true;
      invalidate();
      unsubscribeConnectivity?.();
      subscription.unsubscribe();
      publish({ status: 'closed' });
      listeners.clear();
    }
  };
}
