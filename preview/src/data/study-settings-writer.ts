import { readLegacyStudyStorage } from './legacy-storage.ts';
import { type StudySessionState } from './study-session.ts';
import { writeStudySnapshot, type StudyStateWriteClient, type StudyStateWriteReceipt } from './study-state-write.ts';

type SidebarMode = 'hover' | 'expanded' | 'collapsed';

type StudySettingsWriteResult =
  | { status: 'blocked'; reason: 'session' | 'cloud' | 'local' | 'reload' }
  | { status: 'invalid-setting' | 'unchanged' }
  | StudyStateWriteReceipt;

/**
 * An isolated writer for one existing setting. The verified session supplies
 * the baseline, and the existing server RPC checks account and revision.
 * A new attempt after dispatch requires an explicit refresh and review.
 */
export function createStudySettingsWriter(
  client: StudyStateWriteClient,
  session: { getSnapshot(): StudySessionState },
  storage: Pick<Storage, 'getItem'>
) {
  const submitted = new WeakSet();

  return {
    async setSidebarMode(mode: SidebarMode): Promise<StudySettingsWriteResult> {
      if (mode !== 'hover' && mode !== 'expanded' && mode !== 'collapsed') {
        return { status: 'invalid-setting' };
      }

      const account = session.getSnapshot();
      if (account.status !== 'account') return { status: 'blocked', reason: 'session' };
      const { cloud, accountId } = account;
      if (cloud.status !== 'ready' || cloud.ownerId !== accountId) {
        return { status: 'blocked', reason: 'cloud' };
      }
      if (submitted.has(cloud)) return { status: 'blocked', reason: 'reload' };

      const local = readLegacyStudyStorage(storage, accountId);
      const cleanMatchingCache = local.status === 'ready' && local.sync.dirty === false
        && local.sync.cloudRevision === cloud.revision
        && local.sync.updatedAt !== null && local.sync.updatedAt <= Date.parse(cloud.revision);
      if (local.status !== 'absent' && !cleanMatchingCache) return { status: 'blocked', reason: 'local' };

      if (cloud.snapshot.settings.sidebarMode === mode) return { status: 'unchanged' };
      const state = structuredClone({
        ...cloud.snapshot,
        settings: { ...cloud.snapshot.settings, sidebarMode: mode }
      });
      const isCurrent = () => {
        const current = session.getSnapshot();
        return current.status === 'account' && current.accountId === accountId && current.cloud === cloud;
      };
      submitted.add(cloud);
      return writeStudySnapshot(client, accountId, state, cloud.revision, isCurrent);
    }
  };
}
