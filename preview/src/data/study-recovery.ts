import { isRecord, type LegacyStudySnapshot } from './legacy-snapshot.ts';
import { readLegacyRecoveryStorage, readLegacyStudyStorage, type LegacyStudyRead } from './legacy-storage.ts';
import { type StudySessionState } from './study-session.ts';

type Difference = { domain: string; kind: 'device-only' | 'account-only' | 'different' };
type RecoveryReview = {
  status: 'offline' | 'cloud-unavailable' | 'same-data' | 'same-revision' | 'diverged';
  differences: Difference[];
};
export type DeviceBackup = Readonly<{ deckCount: number | null }>;

/** JSONB responses can reorder object keys. Lists and their ordering are significant. */
export function sameStudyData(left: unknown, right: unknown): boolean {
  const pending: [unknown, unknown][] = [[left, right]];
  while (pending.length) {
    const pair = pending.pop();
    if (!pair) break;
    const [a, b] = pair;
    if (a === b) continue;
    if (Array.isArray(a) && Array.isArray(b)) {
      if (a.length !== b.length) return false;
      for (let index = 0; index < a.length; index++) pending.push([a[index], b[index]]);
    } else if (isRecord(a) && isRecord(b)) {
      const keys = Object.keys(a);
      if (keys.length !== Object.keys(b).length) return false;
      for (const key of keys) {
        if (!Object.hasOwn(b, key)) return false;
        pending.push([a[key], b[key]]);
      }
    } else return false;
  }
  return true;
}

function studyDifferences(device: LegacyStudySnapshot, account: LegacyStudySnapshot): Difference[] {
  return [...new Set([...Object.keys(device), ...Object.keys(account)])].sort().flatMap((domain): Difference[] => {
    if (!Object.hasOwn(account, domain)) return [{ domain, kind: 'device-only' }];
    if (!Object.hasOwn(device, domain)) return [{ domain, kind: 'account-only' }];
    return sameStudyData(device[domain], account[domain]) ? [] : [{ domain, kind: 'different' }];
  });
}

export function canReviewStudyDeviceCopy(state: StudySessionState, device: LegacyStudyRead): boolean {
  if ((state.status !== 'account' && state.status !== 'account-offline')
    || device.status !== 'ready' || device.sync.ownerId !== state.accountId) return false;
  return device.sync.dirty === true || (state.status === 'account' && state.cloud.status === 'ready'
    && state.cloud.ownerId === state.accountId && device.sync.cloudRevision === state.cloud.revision
    && !sameStudyData(device.snapshot, state.cloud.snapshot));
}

export function reviewStudyDeviceCopy(state: StudySessionState, device: LegacyStudyRead): RecoveryReview | null {
  if ((state.status !== 'account' && state.status !== 'account-offline')
    || device.status !== 'ready' || !canReviewStudyDeviceCopy(state, device)) return null;
  if (state.status === 'account-offline') return { status: 'offline', differences: [] };
  if (state.cloud.status !== 'ready' || state.cloud.ownerId !== state.accountId) {
    return { status: 'cloud-unavailable', differences: [] };
  }
  const differences = studyDifferences(device.snapshot, state.cloud.snapshot);
  const status = differences.length === 0 ? 'same-data'
    : device.sync.cloudRevision === state.cloud.revision ? 'same-revision' : 'diverged';
  return { status, differences };
}

export function createStudyRecovery(
  session: { getSnapshot(): StudySessionState },
  storage: Pick<Storage, 'getItem'>
) {
  const reviewed = new WeakMap<RecoveryReview, {
    state: StudySessionState; accountId: string; data: string; revision: string | null; dirty: boolean | 'unknown'
  }>();
  const savedBackups = new WeakMap<DeviceBackup, { state: StudySessionState; accountId: string; raw: string }>();
  return {
    review() {
      const state = session.getSnapshot();
      if (state.status !== 'account' && state.status !== 'account-offline') return null;
      const local = readLegacyStudyStorage(storage, state.accountId);
      const review = reviewStudyDeviceCopy(state, local);
      if (review && local.status === 'ready' && session.getSnapshot() === state) {
        reviewed.set(review, {
          state, accountId: state.accountId, data: JSON.stringify(local.snapshot), revision: local.sync.cloudRevision,
          dirty: local.sync.dirty
        });
        return review;
      }
      return null;
    },
    export(review: RecoveryReview): string | null {
      const original = reviewed.get(review);
      if (!original || original.state !== session.getSnapshot()) return null;
      const latest = readLegacyStudyStorage(storage, original.accountId);
      if (latest.status !== 'ready' || latest.sync.ownerId !== original.accountId || latest.sync.dirty !== original.dirty
        || latest.sync.cloudRevision !== original.revision || JSON.stringify(latest.snapshot) !== original.data
        || original.state !== session.getSnapshot()) return null;
      return original.data;
    },
    reviewSavedBackup(): { status: 'ready'; backup: DeviceBackup } | { status: 'absent' | 'invalid' | 'unavailable' } {
      const state = session.getSnapshot();
      if (state.status !== 'account' && state.status !== 'account-offline') return { status: 'unavailable' };
      const result = readLegacyRecoveryStorage(storage, state.accountId);
      if (state !== session.getSnapshot()) return { status: 'unavailable' };
      if (result.status !== 'ready') return { status: result.status };
      const backup = Object.freeze({
        deckCount: Array.isArray(result.snapshot.flashcardDecks) ? result.snapshot.flashcardDecks.length : null
      });
      savedBackups.set(backup, { state, accountId: state.accountId, raw: result.raw });
      return { status: 'ready', backup };
    },
    exportSavedBackup(backup: DeviceBackup): string | null {
      const reviewed = savedBackups.get(backup);
      if (!reviewed || reviewed.state !== session.getSnapshot()) return null;
      const current = readLegacyRecoveryStorage(storage, reviewed.accountId);
      return current.status === 'ready' && current.raw === reviewed.raw && reviewed.state === session.getSnapshot()
        ? reviewed.raw : null;
    }
  };
}
