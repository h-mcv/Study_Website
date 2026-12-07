import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { type StudyMutation } from '../../data/account-study-writer.ts';
import { sameStudyData } from '../../data/study-recovery.ts';

type Deck = Readonly<Record<string, unknown>> & { id: string; isPrivate: true; cards: unknown[] };
type Edit = { base: Deck | null; next: Deck };
export type OfflineDeckEdits = { owner: string; revision: string; id: string; edits: Edit[] };

function isDeck(value: unknown): value is Deck {
  return isRecord(value) && typeof value.id === 'string' && !!value.id.trim()
    && value.isPrivate === true && Array.isArray(value.cards) && !value._flashcardCardsMissing;
}

export function readOfflineDeckEdits(value: unknown, owner: string): OfflineDeckEdits | null {
  if (!isRecord(value) || value.owner !== owner || typeof value.revision !== 'string'
    || !Number.isFinite(Date.parse(value.revision)) || typeof value.id !== 'string' || !value.id
    || !Array.isArray(value.edits) || !value.edits.length || value.edits.length > 50) return null;
  const ids = new Set<string>();
  const edits: Edit[] = [];
  for (const edit of value.edits as unknown[]) {
    if (!isRecord(edit) || !isDeck(edit.next) || ids.has(edit.next.id)
      || (edit.base !== null && (!isDeck(edit.base) || edit.base.id !== edit.next.id))) return null;
    ids.add(edit.next.id);
    edits.push({ base: edit.base, next: edit.next });
  }
  return { owner, revision: value.revision, id: value.id, edits };
}

function deckRows(snapshot: LegacyStudySnapshot): unknown[] {
  return Array.isArray(snapshot.flashcardDecks) ? snapshot.flashcardDecks : [];
}

function id(value: unknown) {
  return isRecord(value) && typeof value.id === 'string' ? value.id : null;
}

function tombstoned(snapshot: LegacyStudySnapshot, deckId: string) {
  const tombstones = snapshot.flashcardDeckTombstones;
  return Object.hasOwn(snapshot, 'flashcardDeckTombstones')
    && (!isRecord(tombstones) || Object.hasOwn(tombstones, deckId));
}

export function reconcileOfflineDeckEdits(snapshot: LegacyStudySnapshot, draft: OfflineDeckEdits) {
  const original = deckRows(snapshot);
  const updated = original.slice();
  let changed = false;
  if (Object.hasOwn(snapshot, 'flashcardDecks') && !Array.isArray(snapshot.flashcardDecks)) {
    return { status: 'conflict' } as const;
  }
  for (const edit of draft.edits) {
    const matches = original.filter(row => id(row) === edit.next.id);
    if (tombstoned(snapshot, edit.next.id) || matches.length > 1) return { status: 'conflict' } as const;
    const remote = matches.length === 1 ? matches[0] : null;
    if (sameStudyData(remote, edit.next)) continue;
    if (!sameStudyData(remote, edit.base)) return { status: 'conflict' } as const;
    const topic = typeof edit.next.topic === 'string' ? edit.next.topic.trim().toLowerCase() : '';
    if (!topic || ((edit.base === null || edit.base.topic !== edit.next.topic) && updated.some(row =>
      isRecord(row) && row.id !== edit.next.id && row.subjectId === edit.next.subjectId
      && typeof row.topic === 'string' && row.topic.trim().toLowerCase() === topic))) return { status: 'conflict' } as const;
    if (edit.base === null && edit.next.subjectId && (!Array.isArray(snapshot.subjects)
      || snapshot.subjects.filter(subject => isRecord(subject) && subject.id === edit.next.subjectId).length !== 1)) {
      return { status: 'conflict' } as const;
    }
    if (edit.base === null) updated.push(edit.next);
    else updated[original.indexOf(remote)] = edit.next;
    changed = true;
  }
  return changed ? { status: 'ready', snapshot: { ...snapshot, flashcardDecks: updated } } as const
    : { status: 'already-saved' } as const;
}

/** Collect only changed private decks. Raw identifiers and the original base survive multiple offline edits. */
export function queueOfflineDeckEdit(
  owner: string, revision: string, base: LegacyStudySnapshot, prior: OfflineDeckEdits | null, change: StudyMutation
): { draft: OfflineDeckEdits; snapshot: LegacyStudySnapshot } | { error: string } {
  const existing = prior ? reconcileOfflineDeckEdits(base, prior) : null;
  if ((prior && (prior.owner !== owner || prior.revision !== revision)) || existing?.status === 'conflict') {
    return { error: 'Review the saved offline copy before editing it again.' };
  }
  const input = existing?.status === 'ready' ? existing.snapshot : base;
  const result = change(input);
  if ('error' in result) return result;
  const before = deckRows(input);
  const after = deckRows(result.snapshot);
  const edits = new Map((prior?.edits ?? []).map(edit => [edit.next.id, edit]));
  if (!before.every(row => after.some(candidate => candidate === row || (id(row) !== null && id(candidate) === id(row))))) {
    return { error: 'Offline editing requires the original deck records.' };
  }
  for (const candidate of after) {
    if (before.includes(candidate)) continue;
    if (!isDeck(candidate)) return { error: 'Only private deck edits can be stored offline.' };
    const previous = before.filter(row => id(row) === candidate.id);
    const original = previous[0];
    const saved = edits.get(candidate.id);
    if (previous.length > 1 || (previous.length === 1 && !isDeck(original))) {
      return { error: 'This deck has an ambiguous offline baseline.' };
    }
    edits.set(candidate.id, { base: saved ? saved.base : isDeck(original) ? original : null, next: candidate });
  }
  if (!edits.size || edits.size > 50) return { error: 'No eligible changes were found, or the offline copy is full.' };
  return {
    draft: { owner, revision, id: crypto.randomUUID(), edits: [...edits.values()] },
    snapshot: result.snapshot
  };
}

export interface OfflineDeckStore {
  read(owner: string): Promise<OfflineDeckEdits | null>;
  put(owner: string, expected: string | null, draft: OfflineDeckEdits | null): Promise<boolean>;
}

export function createOfflineDeckStore(brand: 'lc' | 'jc'): OfflineDeckStore {
  const name = 'private-deck-edits';
  function transaction<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore, result: (value: T) => void) => void) {
    return new Promise<T>((resolve, reject) => {
      const open = indexedDB.open('studylc-react-staging-deck-edits', 1);
      let blocked = false;
      open.onupgradeneeded = () => {
        if (blocked) open.transaction?.abort();
        else open.result.createObjectStore(name);
      };
      open.onblocked = () => { blocked = true; reject(new Error('Offline storage is busy.')); };
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        if (blocked) { db.close(); return; }
        try {
          const tx = db.transaction(name, mode);
          let value: T;
          tx.oncomplete = () => { db.close(); resolve(value); };
          tx.onabort = () => { db.close(); reject(tx.error); };
          work(tx.objectStore(name), result => { value = result; });
        } catch (error) {
          db.close();
          reject(error);
        }
      };
    });
  }
  const key = (owner: string) => brand + '/' + owner;
  return {
    read: owner => transaction('readonly', (store, finish) => {
      const request = store.get(key(owner));
      request.onsuccess = () => {
        if (request.result === undefined) { finish(null); return; }
        const draft = readOfflineDeckEdits(request.result, owner);
        if (!draft) store.transaction.abort();
        else finish(draft);
      };
    }),
    put: (owner, expected, draft) => transaction('readwrite', (store, finish) => {
      const request = store.get(key(owner));
      request.onsuccess = () => {
        const pending = request.result === undefined ? null : readOfflineDeckEdits(request.result, owner);
        if ((request.result !== undefined && !pending) || (pending?.id ?? null) !== expected
          || (draft && !readOfflineDeckEdits(draft, owner))) { finish(false); return; }
        if (draft) store.put(draft, key(owner));
        else store.delete(key(owner));
        finish(true);
      };
    })
  };
}
