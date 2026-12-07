import { asLegacyStudySnapshot, isRecord } from './legacy-snapshot.ts';
import { readForVerifiedAccount, type StudyReadResponse, type VerifiedStudyAccount, type VerifiedStudySession } from './verified-study-read.ts';

interface HistoryQuery extends PromiseLike<StudyReadResponse> {
  eq(column: 'user_id' | 'id', value: string): HistoryQuery;
  lt(column: 'id', value: string): HistoryQuery;
  order(column: 'id', order: { ascending: false }): HistoryQuery;
  limit(count: number): HistoryQuery;
  abortSignal(signal: AbortSignal): HistoryQuery;
  maybeSingle(): PromiseLike<StudyReadResponse>;
}
export interface StudyHistoryClient {
  from(table: 'study_state_history'): {
    select(columns: 'id, user_id, snapshotted_at' | 'id, user_id, snapshotted_at, state'): HistoryQuery;
  };
}

export type HistoryEntry = Readonly<{ id: string; savedAt: string }>;
export type HistoryBackup = Readonly<{ entry: HistoryEntry; deckCount: number | null }>;
type Failure = { status: 'blocked' | 'unavailable' | 'cancelled' | 'invalid' | 'absent' };
const pageSize = 10;

function readEntry(row: unknown, owner: string): HistoryEntry | null {
  if (!isRecord(row) || row.user_id !== owner || typeof row.snapshotted_at !== 'string'
    || !Number.isFinite(Date.parse(row.snapshotted_at))) return null;
  const id = typeof row.id === 'number' && Number.isSafeInteger(row.id) ? String(row.id) : row.id;
  if (typeof id !== 'string' || !/^[1-9][0-9]{0,18}$/.test(id) || BigInt(id) > 9223372036854775807n) return null;
  return Object.freeze({ id, savedAt: row.snapshotted_at });
}

/** Read account-scoped historical recovery copies without changing current study data. */
export function createStudyHistory(client: StudyHistoryClient, session: VerifiedStudySession) {
  const visible = new WeakMap<HistoryEntry, VerifiedStudyAccount>();
  const inspected = new WeakMap<HistoryBackup, { account: VerifiedStudyAccount; json: string }>();

  return {
    async list(before?: HistoryEntry, signal?: AbortSignal): Promise<
      Failure | { status: 'ready'; entries: HistoryEntry[]; next: HistoryEntry | null }
    > {
      const account = session.getSnapshot();
      if (account.status !== 'account' || (before && visible.get(before) !== account)) return { status: 'blocked' };
      return readForVerifiedAccount(session, account, request => {
        let query = client.from('study_state_history').select('id, user_id, snapshotted_at').eq('user_id', account.accountId);
        if (before) query = query.lt('id', before.id);
        return query.order('id', { ascending: false }).limit(pageSize + 1).abortSignal(request);
      }, data => {
        if (!Array.isArray(data) || data.length > pageSize + 1) return { status: 'invalid' } as const;
        const page: HistoryEntry[] = [];
        let upperBound = before ? BigInt(before.id) : null;
        for (const raw of data as unknown[]) {
          const entry = readEntry(raw, account.accountId);
          if (!entry || (upperBound !== null && BigInt(entry.id) >= upperBound)) return { status: 'invalid' } as const;
          upperBound = BigInt(entry.id);
          page.push(entry);
        }
        const entries = page.slice(0, pageSize);
        for (const entry of entries) visible.set(entry, account);
        return { status: 'ready', entries, next: page.length > pageSize ? entries.at(-1) ?? null : null } as const;
      }, signal);
    },
    async inspect(entry: HistoryEntry, signal?: AbortSignal): Promise<Failure | { status: 'ready'; backup: HistoryBackup }> {
      const account = session.getSnapshot();
      if (account.status !== 'account' || visible.get(entry) !== account) return { status: 'blocked' };
      return readForVerifiedAccount(session, account, request => client.from('study_state_history').select('id, user_id, snapshotted_at, state')
        .eq('user_id', account.accountId).eq('id', entry.id).abortSignal(request).maybeSingle(), data => {
        if (data === null) return { status: 'absent' } as const;
        const record = readEntry(data, account.accountId);
        if (!record || record.id !== entry.id || record.savedAt !== entry.savedAt || !isRecord(data)) {
          return { status: 'invalid' } as const;
        }
        const snapshot = asLegacyStudySnapshot(data.state);
        if (!snapshot) return { status: 'invalid' } as const;
        const backup = Object.freeze({ entry,
          deckCount: Array.isArray(snapshot.flashcardDecks) ? snapshot.flashcardDecks.length : null });
        inspected.set(backup, { account, json: JSON.stringify(snapshot) });
        return { status: 'ready', backup } as const;
      }, signal);
    },
    export(backup: HistoryBackup): string | null {
      const result = inspected.get(backup);
      return result && result.account === session.getSnapshot() ? result.json : null;
    }
  };
}
