import { readLegacyStudyStorage } from './legacy-storage.ts';
import { type LegacyCloudStudyRead } from './legacy-cloud-state.ts';
import { sameStudyData } from './study-recovery.ts';

/** Require an absent local copy or a clean cache that matches the exact cloud baseline. */
export function hasCompatibleLocalBaseline(
  storage: Pick<Storage, 'getItem'>, cloud: Extract<LegacyCloudStudyRead, { status: 'ready' }>
) {
  const local = readLegacyStudyStorage(storage, cloud.ownerId);
  return local.status === 'absent' || (local.status === 'ready' && local.sync.dirty === false
    && local.sync.cloudRevision === cloud.revision && local.sync.updatedAt !== null
    && local.sync.updatedAt <= Date.parse(cloud.revision) && sameStudyData(local.snapshot, cloud.snapshot));
}
