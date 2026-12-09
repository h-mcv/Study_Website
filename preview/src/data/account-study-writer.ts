import { asLegacyStudySnapshot, type LegacyStudySnapshot } from './legacy-snapshot.ts';
import { type createStudySession } from './study-session.ts';
import { readLegacyRecoveryStorage, readLegacyStudyStorage } from './legacy-storage.ts';
import { type createLegacyCacheBaseline } from './legacy-cache-baseline.ts';
import { hasCompatibleLocalBaseline } from './study-write-baseline.ts';
import { writeStudySnapshot, type StudyStateWriteClient } from './study-state-write.ts';

export type StudyMutation = (snapshot: LegacyStudySnapshot) => { snapshot: LegacyStudySnapshot } | { error: string };
export type AccountWrite =
  | { status: 'saved'; revision: string; snapshot: LegacyStudySnapshot }
  | { status: 'conflict' | 'unconfirmed' | 'superseded' | 'unavailable' | 'reload' }
  | { status: 'rejected'; message: string };

type Session = Pick<ReturnType<typeof createStudySession>, 'getSnapshot' | 'refreshAccount' | 'acceptConfirmedWrite'>;

/** Coordinate planner and flashcard commands over one verified account revision. */
export function createAccountStudyWriter(
  client: StudyStateWriteClient, session: Session, storage: Pick<Storage, 'getItem'>,
  baseline?: Pick<ReturnType<typeof createLegacyCacheBaseline>,'verify'>
) {
  const submitted = new WeakSet();
  let dispatching = false;
  return {
    refresh: () => !dispatching && session.refreshAccount(),
    async initialize(): Promise<AccountWrite> {
      const account = session.getSnapshot();
      if (account.status !== 'account' || account.cloud.status !== 'absent') return { status: 'unavailable' };
      if (dispatching || submitted.has(account.cloud)) return { status: 'reload' };
      if (readLegacyStudyStorage(storage, account.accountId).status !== 'absent'
        || readLegacyRecoveryStorage(storage, account.accountId).status !== 'absent') {
        return { status: 'rejected', message: 'Review existing device work before starting an empty account.' };
      }
      const snapshot: LegacyStudySnapshot = { settings: {}, subjects: [], events: [], tasks: [], holidays: [], exams: [], reminders: [], flashcardDecks: [] };
      const isCurrent = () => session.getSnapshot() === account;
      submitted.add(account.cloud);
      dispatching = true;
      try {
        const result = await writeStudySnapshot(client, account.accountId, snapshot, null, isCurrent);
        if (result.status !== 'saved') return result;
        return session.acceptConfirmedWrite(account, snapshot, result.revision)
          ? { ...result, snapshot } : { status: 'superseded' };
      } finally { dispatching = false; }
    },
    async commit(expected: string | null, change: StudyMutation): Promise<AccountWrite> {
      const account = session.getSnapshot();
      if (account.status !== 'account' || account.cloud.status !== 'ready' || account.cloud.ownerId !== account.accountId) {
        return { status: 'unavailable' };
      }
      const { cloud, accountId } = account;
      if (expected !== cloud.revision) return { status: 'conflict' };
      if (submitted.has(cloud)) return { status: 'reload' };
      let compatible = false;
      try { compatible = baseline ? await baseline.verify(cloud) : hasCompatibleLocalBaseline(storage, cloud); }
      catch { /* An unavailable cache proof must not permit a write. */ }
      if(session.getSnapshot()!==account)return {status:'superseded'};
      if(dispatching||submitted.has(cloud))return {status:'reload'};
      if(!compatible)return {status:'rejected',message:'Local study data needs review before saving to this account.'};
      const isCurrent = () => session.getSnapshot() === account;
      dispatching = true;
      try {
        let next: LegacyStudySnapshot;
        try {
          // A command must never mutate the published verified baseline, even
          // when it throws, is rejected or the server receipt is lost.
          const changeResult = change(structuredClone(cloud.snapshot));
          if ('error' in changeResult) return { status: 'rejected', message: changeResult.error };
          const detached = asLegacyStudySnapshot(structuredClone(changeResult.snapshot));
          if (!detached) return { status: 'rejected', message: 'This change produced invalid study data.' };
          next = detached;
        } catch {
          return { status: 'rejected', message: 'This change could not be applied to the saved account data.' };
        }
        if (!isCurrent()) return { status: 'superseded' };
        submitted.add(cloud);
        const result = await writeStudySnapshot(client, accountId, next, cloud.revision, isCurrent);
        if (result.status !== 'saved') return result;
        return session.acceptConfirmedWrite(account, next, result.revision)
          ? { ...result, snapshot: next } : { status: 'superseded' };
      } finally { dispatching = false; }
    }
  };
}

export type AccountStudyWriter = ReturnType<typeof createAccountStudyWriter>;
