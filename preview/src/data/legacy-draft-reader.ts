import { isRecord } from './legacy-snapshot.ts';

type Scope = { accountId: string } | { reviewUnowned: true };
export type LegacyDraft = {
  id: string;
  savedAt: number;
  snapshot: Readonly<Record<string, unknown>>;
};
type SourceRead =
  | { status: 'ready'; rows: unknown[] }
  | { status: 'absent' | 'unavailable' | 'cancelled' };
type Backups =
  | { status: 'cancelled' }
  | { status: 'ready' | 'partial' | 'unavailable'; drafts: LegacyDraft[]; unreadable: number };

const dbName = 'studyWebsiteFlashcardDrafts';
const prefix = 'fc-draft-backup:';

function readIndexedDrafts(
  factory: Pick<IDBFactory, 'open'> | undefined, subjectId: string, signal: AbortSignal
): Promise<SourceRead> {
  if (!factory) return Promise.resolve({ status: 'unavailable' });
  return new Promise(resolve => {
    let absent = false;
    let settled = false;
    const cancel = () => complete({ status: 'cancelled' });
    function complete(result: SourceRead) {
      if (settled) return;
      settled = true;
      signal.removeEventListener('abort', cancel);
      resolve(result);
    }

    const open = factory.open(dbName);
    signal.addEventListener('abort', cancel, { once: true });
    if (signal.aborted) cancel();

    open.onupgradeneeded = () => {
      // Opening a missing database would create it. Abort the creation.
      absent = true;
      open.transaction?.abort();
    };
    open.onerror = () => complete({ status: absent ? 'absent' : 'unavailable' });
    open.onblocked = () => complete({ status: 'unavailable' });
    open.onsuccess = () => {
      const db = open.result;
      if (settled) {
        db.close();
        return;
      }
      try {
        const query = db.transaction('drafts', 'readonly').objectStore('drafts')
          .index('subjectId').getAll(subjectId);
        query.onsuccess = () => {
          db.close();
          complete({ status: 'ready', rows: query.result });
        };
        query.onerror = () => {
          db.close();
          complete({ status: 'unavailable' });
        };
      } catch {
        db.close();
        complete({ status: 'unavailable' });
      }
    };
  });
}

function readFallback(storage: Pick<Storage, 'getItem' | 'key' | 'length'>, subjectId: string) {
  const rows: unknown[] = [];
  let unreadable = 0;
  try {
    for (let index = 0; index < storage.length; index++) {
      const key = storage.key(index);
      if (!key?.startsWith(prefix)) continue;
      try {
        const raw = storage.getItem(key);
        if (raw === null) continue;
        const row: unknown = JSON.parse(raw);
        if (!isRecord(row)) unreadable++;
        else if (row.subjectId === subjectId) {
          if (typeof row._backupId === 'string' && key === prefix + row._backupId) rows.push(row);
          else unreadable++;
        }
      } catch {
        unreadable++;
      }
    }
    return { available: true, rows, unreadable };
  } catch {
    return { available: false, rows, unreadable };
  }
}

/** Read saved drafts without claiming or removing any backup. Abort on identity changes. */
export async function readLegacyDrafts(
  ports: { indexedDB?: Pick<IDBFactory, 'open'>; storage: Pick<Storage, 'getItem' | 'key' | 'length'> },
  subjectId: string,
  scope: Scope,
  signal: AbortSignal
): Promise<Backups> {
  if (signal.aborted) return { status: 'cancelled' };
  const indexed = await readIndexedDrafts(ports.indexedDB, subjectId, signal)
    .catch((): SourceRead => ({ status: 'unavailable' }));
  if (signal.aborted || indexed.status === 'cancelled') return { status: 'cancelled' };

  const fallback = readFallback(ports.storage, subjectId);
  let unreadable = fallback.unreadable;
  const byId = new Map<string, LegacyDraft>();
  const indexedRows = indexed.status === 'ready' ? indexed.rows : [];
  for (const raw of [...indexedRows, ...fallback.rows]) {
    if (!isRecord(raw) || typeof raw._backupId !== 'string' || !raw._backupId || raw.subjectId !== subjectId) {
      unreadable++;
      continue;
    }
    // Untagged backups are only exposed through the separate recovery scope.
    if ('accountId' in scope ? raw._backupUserId !== scope.accountId : raw._backupUserId != null) continue;
    const savedAt = typeof raw._backupSavedAt === 'number' && Number.isFinite(raw._backupSavedAt)
      ? raw._backupSavedAt : 0;
    const previous = byId.get(raw._backupId);
    if (!previous || savedAt > previous.savedAt) {
      byId.set(raw._backupId, { id: raw._backupId, savedAt, snapshot: raw });
    }
  }

  return {
    status: !fallback.available && indexed.status === 'unavailable' ? 'unavailable'
      : !fallback.available || indexed.status === 'unavailable' || unreadable > 0 ? 'partial' : 'ready',
    drafts: [...byId.values()].sort((first, second) => second.savedAt - first.savedAt),
    unreadable
  };
}
