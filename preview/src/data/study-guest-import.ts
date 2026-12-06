import { readLegacyStudyStorage } from './legacy-storage.ts';
import { type GuestStudyReview, type StudySessionState } from './study-session.ts';
import { writeStudySnapshot, type StudyStateWriteClient, type StudyStateWriteReceipt } from './study-state-write.ts';

type GuestImportResult =
  | { status: 'blocked'; reason: 'session' | 'review' | 'destination' | 'source' | 'reload' }
  | StudyStateWriteReceipt;

/** Insert the reviewed guest snapshot into an empty account after explicit confirmation. */
export function createStudyGuestImport(
  client: StudyStateWriteClient,
  session: { getSnapshot(): StudySessionState },
  storage: Pick<Storage, 'getItem'>
) {
  const submitted = new WeakSet();
  return {
    async confirm(reviewed: GuestStudyReview): Promise<GuestImportResult> {
      const state = session.getSnapshot();
      if (state.status !== 'account') return { status: 'blocked', reason: 'session' };
      const { cloud, accountId, guestReview } = state;
      if (!guestReview || reviewed !== guestReview) return { status: 'blocked', reason: 'review' };
      if (cloud.status !== 'absent') return { status: 'blocked', reason: 'destination' };
      if (submitted.has(cloud)) return { status: 'blocked', reason: 'reload' };

      const source = readLegacyStudyStorage(storage, null);
      if (source.status !== 'ready' || JSON.stringify(source.snapshot) !== guestReview.payload) {
        return { status: 'blocked', reason: 'source' };
      }

      submitted.add(cloud);
      return writeStudySnapshot(client, accountId, source.snapshot, null, () => {
        const current = session.getSnapshot();
        return current.status === 'account' && current.accountId === accountId
          && current.cloud === cloud && current.guestReview === guestReview;
      });
    }
  };
}
