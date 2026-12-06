import { asLegacyStudySnapshot, isRecord, type LegacyStudySnapshot } from './legacy-snapshot.ts';

export interface LegacyCloudStudyReader {
  readStudyState(accountId: string, signal: AbortSignal): Promise<{ data: unknown; error: unknown }>;
}

export type LegacyCloudStudyRead =
  | { status: 'absent' }
  | { status: 'unavailable' }
  | { status: 'invalid' }
  | { status: 'cancelled' }
  | { status: 'ready'; ownerId: string; revision: string; snapshot: LegacyStudySnapshot };

/**
 * The caller aborts outstanding reads on account/session change. The future
 * Supabase adapter must select user_id, updated_at and state under account RLS.
 */
export async function readLegacyCloudStudyState(
  reader: LegacyCloudStudyReader,
  accountId: string,
  signal: AbortSignal
): Promise<LegacyCloudStudyRead> {
  if (signal.aborted) return { status: 'cancelled' };
  try {
    const { data, error } = await reader.readStudyState(accountId, signal);
    if (signal.aborted) return { status: 'cancelled' };
    if (error != null) return { status: 'unavailable' };
    if (data === null) return { status: 'absent' };
    if (!isRecord(data) || data.user_id !== accountId) return { status: 'invalid' };

    const { updated_at: revision, state } = data;
    const snapshot = asLegacyStudySnapshot(state);
    if (!snapshot || typeof revision !== 'string' || !Number.isFinite(Date.parse(revision))) {
      return { status: 'invalid' };
    }
    return { status: 'ready', ownerId: accountId, revision, snapshot };
  } catch {
    return { status: signal.aborted ? 'cancelled' : 'unavailable' };
  }
}
