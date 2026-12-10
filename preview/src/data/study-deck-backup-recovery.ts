import { planIndependentDeckCopies, selectedDeckCopies } from '../features/flashcards/deck-copy-reconciliation.ts';
import { parseLegacyStudySnapshot } from './legacy-snapshot.ts';
import { sameStudyData, type DeviceBackup, type createStudyRecovery } from './study-recovery.ts';
import { type HistoryBackup, type createStudyHistory } from './study-history.ts';
import { type StudySessionState } from './study-session.ts';
import { writeStudySnapshot, type StudyStateWriteClient, type StudyStateWriteReceipt } from './study-state-write.ts';
import { type AccountStudyWriter } from './account-study-writer.ts';
import { hasCompatibleLocalBaseline } from './study-write-baseline.ts';

type Source = { kind: 'device'; backup: DeviceBackup } | { kind: 'history'; backup: HistoryBackup };
type Review = Readonly<{ choices: ReadonlyArray<Readonly<{ id: string; topic: string }>> }>;
type Failure = { status: 'blocked'; reason: 'session' | 'source' | 'destination' | 'local' | 'selection' | 'reload' };
type Account = Extract<StudySessionState, { status: 'account' }>;
type Cloud = Extract<Account['cloud'], { status: 'ready' }>;

/** Restore independent decks from a previously inspected backup by appending private copies. */
export function createDeckBackupRecovery(
  client: StudyStateWriteClient,
  session: { getSnapshot(): StudySessionState },
  storage: Pick<Storage, 'getItem'>,
  device: Pick<ReturnType<typeof createStudyRecovery>, 'exportSavedBackup'>,
  history: Pick<ReturnType<typeof createStudyHistory>, 'export'>,
  writer?: Pick<AccountStudyWriter, 'commit'> & Partial<Pick<AccountStudyWriter, 'verifyLocalBaseline'>>
) {
  const reviewed = new WeakMap<Review, { accountId: string; cloud: Cloud; source: Source; raw: string }>();
  const submitted = new WeakSet<Cloud>();
  const read = (source: Source) => source.kind === 'device' ? device.exportSavedBackup(source.backup) : history.export(source.backup);
  return {
    prepare(source: Source): Failure | { status: 'ready'; review: Review } {
      const state = session.getSnapshot();
      if (state.status !== 'account') return { status: 'blocked', reason: 'session' };
      const { cloud, accountId } = state;
      if (cloud.status !== 'ready' || cloud.ownerId !== accountId) return { status: 'blocked', reason: 'destination' };
      if (submitted.has(cloud)) return { status: 'blocked', reason: 'reload' };
      const raw = read(source);
      if (raw === null) return { status: 'blocked', reason: 'source' };
      const snapshot = parseLegacyStudySnapshot(raw);
      if (!snapshot) return { status: 'blocked', reason: 'source' };
      const plan = planIndependentDeckCopies(snapshot, cloud.snapshot);
      if (plan.status !== 'ready') return { status: 'blocked', reason: 'destination' };
      const review = Object.freeze({ choices: Object.freeze(plan.decks.flatMap(deck => deck.status === 'eligible'
        ? [Object.freeze({ id: deck.id, topic: deck.topic })] : [])) });
      reviewed.set(review, { accountId, cloud, source, raw });
      return { status: 'ready', review };
    },
    async restore(review: Review, selectedIds: readonly string[]): Promise<Failure | StudyStateWriteReceipt> {
      const prepared = reviewed.get(review);
      if (!prepared) return { status: 'blocked', reason: 'source' };
      const { accountId, cloud, source, raw } = prepared;
      const active = () => {
        const state = session.getSnapshot();
        return state.status === 'account' && state.accountId === accountId && state.cloud === cloud;
      };
      if (!active()) return { status: 'superseded' };
      if (submitted.has(cloud)) return { status: 'blocked', reason: 'reload' };
      const compatible = writer?.verifyLocalBaseline ? await writer.verifyLocalBaseline() : hasCompatibleLocalBaseline(storage, cloud);
      if (!active()) return { status: 'superseded' };
      if (!compatible) return { status: 'blocked', reason: 'local' };
      if (submitted.has(cloud)) return { status: 'blocked', reason: 'reload' };
      if (read(source) !== raw) return { status: 'blocked', reason: 'source' };
      const snapshot = parseLegacyStudySnapshot(raw);
      if (!snapshot) return { status: 'blocked', reason: 'source' };
      const copy = selectedDeckCopies(snapshot, cloud.snapshot, selectedIds);
      if (copy.status !== 'ready') return { status: 'blocked', reason: copy.status };
      submitted.add(cloud);
      if (writer) {
        const result = await writer.commit(cloud.revision, current => {
          if (!active() || read(source) !== raw || !sameStudyData(current, cloud.snapshot)) return { error: 'The reviewed backup or account changed.' };
          const next = selectedDeckCopies(snapshot, current, selectedIds);
          return next.status === 'ready' ? { snapshot: next.snapshot } : { error: 'The selected decks can no longer be recovered.' };
        });
        if (result.status === 'saved') return { status: 'saved', revision: result.revision };
        if (result.status === 'conflict' || result.status === 'unconfirmed' || result.status === 'superseded') return { status: result.status };
        return { status: 'blocked', reason: result.status === 'reload' ? 'reload' : 'destination' };
      }
      return writeStudySnapshot(client, accountId, copy.snapshot, cloud.revision, active);
    }
  };
}
