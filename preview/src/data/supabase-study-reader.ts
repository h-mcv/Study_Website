import { readLegacyCloudStudyState, type LegacyCloudStudyReader } from './legacy-cloud-state.ts';

type ReadResponse = Awaited<ReturnType<LegacyCloudStudyReader['readStudyState']>>;

// A narrow view of the existing Supabase client. This feature does not create
// a second client, own auth sessions, or accept credentials.
export interface StudyStateReadClient {
  from(table: 'study_state'): {
    select(columns: 'user_id, updated_at, state'): {
      eq(column: 'user_id', accountId: string): {
        abortSignal(signal: AbortSignal): {
          maybeSingle(): PromiseLike<ReadResponse>;
        };
      };
    };
  };
}

export function createSupabaseStudyReads(client: StudyStateReadClient) {
  const reader: LegacyCloudStudyReader = {
    async readStudyState(accountId, signal) {
      return await client.from('study_state')
        .select('user_id, updated_at, state')
        .eq('user_id', accountId)
        .abortSignal(signal)
        .maybeSingle();
    }
  };
  let active: AbortController | null = null;

  return {
    async read(accountId: string) {
      active?.abort();
      const request = new AbortController();
      active = request;
      try {
        return await readLegacyCloudStudyState(reader, accountId, request.signal);
      } finally {
        if (active === request) active = null;
      }
    },
    cancel() {
      active?.abort();
      active = null;
    }
  };
}
