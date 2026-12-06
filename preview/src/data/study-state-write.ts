import { type LegacyStudySnapshot } from './legacy-snapshot.ts';

export interface StudyStateWriteClient {
  rpc(name: 'save_study_state', input: {
    p_user_id: string;
    p_state: LegacyStudySnapshot;
    p_expected_updated_at: string | null;
  }): PromiseLike<{ data: unknown; error: unknown }>;
}

export type StudyStateWriteReceipt =
  | { status: 'conflict' | 'unconfirmed' | 'superseded' }
  | { status: 'saved'; revision: string };

export async function writeStudySnapshot(
  client: StudyStateWriteClient,
  accountId: string,
  state: LegacyStudySnapshot,
  expectedRevision: string | null,
  isCurrent: () => boolean
): Promise<StudyStateWriteReceipt> {
  if (!isCurrent()) return { status: 'superseded' };
  let result: Awaited<ReturnType<StudyStateWriteClient['rpc']>>;
  try {
    result = await client.rpc('save_study_state', {
      p_user_id: accountId, p_state: state, p_expected_updated_at: expectedRevision
    });
  } catch {
    return { status: isCurrent() ? 'unconfirmed' : 'superseded' };
  }
  if (!isCurrent()) return { status: 'superseded' };
  if (result.error != null) return { status: 'unconfirmed' };
  if (result.data === null) return { status: 'conflict' };

  const revision = result.data;
  if (typeof revision !== 'string' || revision === expectedRevision || !Number.isFinite(Date.parse(revision))) {
    return { status: 'unconfirmed' };
  }
  return { status: 'saved', revision };
}
