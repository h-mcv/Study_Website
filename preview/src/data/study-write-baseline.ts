import { readLegacyStudyStorage } from './legacy-storage.ts';

/** Require an absent local copy or a clean cache at the exact cloud revision. */
export function hasCompatibleLocalBaseline(storage: Pick<Storage, 'getItem'>, accountId: string, revision: string) {
  const local = readLegacyStudyStorage(storage, accountId);
  return local.status === 'absent' || (local.status === 'ready' && local.sync.dirty === false
    && local.sync.cloudRevision === revision && local.sync.updatedAt !== null
    && local.sync.updatedAt <= Date.parse(revision));
}
