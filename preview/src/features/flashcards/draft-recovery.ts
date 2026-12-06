import { readLegacyDrafts, type LegacyDraft } from '../../data/legacy-draft-reader.ts';
import { isRecord } from '../../data/legacy-snapshot.ts';
import { type createStudySession } from '../../data/study-session.ts';
import { inspectLegacyDraft, type DraftInspection } from './legacy-draft-inspection.ts';

type ManualCard = Readonly<Record<string, unknown>> & { front: string; back: string };
type ManualDraft = Readonly<Record<string, unknown>> & {
  _backupId: string;
  topic: string;
  cards: ManualCard[];
};

type Review = {
  status: 'review';
  drafts: LegacyDraft[];
  partial: boolean;
  unowned: boolean;
};

type RecoveryState =
  | { status: 'locked' | 'idle' | 'loading' | 'unavailable' }
  | Review
  | { status: 'unsupported'; review: Review }
  | { status: 'inspection'; inspection: DraftInspection; review: Review }
  | { status: 'editor'; draft: ManualDraft; review: Review };

function hydrateManualDraft(backup: LegacyDraft): ManualDraft | null {
  const { mode, topic, cards } = backup.snapshot;
  if (mode !== 'manual' || typeof topic !== 'string' || !Array.isArray(cards)) return null;

  const values: ManualCard[] = [];
  for (const card of cards) {
    if (!isRecord(card) || (card.type != null && card.type !== 'term')
      || typeof card.front !== 'string' || typeof card.back !== 'string') return null;
    values.push({ ...card, front: card.front, back: card.back });
  }
  return structuredClone({ ...backup.snapshot, _backupId: backup.id, topic, cards: values });
}

export function createDraftRecovery(
  session: Pick<ReturnType<typeof createStudySession>, 'getSnapshot' | 'subscribe'>,
  storage: Parameters<typeof readLegacyDrafts>[0]
) {
  const guest = Symbol('guest');
  function identity() {
    const current = session.getSnapshot();
    if (current.status === 'account') return current.accountId;
    return current.status === 'guest' ? guest : null;
  }

  let owner = identity();
  let active: AbortController | null = null;
  let closed = false;
  let state: RecoveryState = { status: owner === null ? 'locked' : 'idle' };
  const listeners = new Set<() => void>();

  function publish(next: RecoveryState) {
    state = next;
    for (const listener of listeners) listener();
  }

  function reset() {
    active?.abort();
    active = null;
    publish({ status: owner === null ? 'locked' : 'idle' });
  }

  const unsubscribe = session.subscribe(() => {
    const next = identity();
    if (next === owner) return;
    owner = next;
    reset();
  });

  async function review(subjectId: string, unowned: boolean) {
    if (closed || owner === null || (!unowned && owner === guest)) return;
    const scope = unowned || owner === guest ? { reviewUnowned: true as const } : { accountId: owner };
    active?.abort();
    const request = new AbortController();
    active = request;
    publish({ status: 'loading' });
    const result = await readLegacyDrafts(storage, subjectId, scope, request.signal);
    if (active !== request || result.status === 'cancelled') return;
    active = null;
    if (result.status === 'unavailable') {
      publish({ status: 'unavailable' });
      return;
    }
    publish({ status: 'review', drafts: result.drafts, partial: result.status === 'partial', unowned });
  }

  return {
    getSnapshot: () => state,
    subscribe(listener: () => void) {
      if (closed) return () => {};
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    reviewAccount: (subjectId: string) => review(subjectId, false),
    reviewUnowned: (subjectId: string) => review(subjectId, true),
    restore(id: string) {
      if (state.status !== 'review') return;
      const backup = state.drafts.find(record => record.id === id);
      if (!backup) return;
      const draft = hydrateManualDraft(backup);
      if (draft) {
        publish({ status: 'editor', draft, review: state });
        return;
      }
      const inspection = inspectLegacyDraft(backup);
      publish(inspection ? { status: 'inspection', inspection, review: state } : { status: 'unsupported', review: state });
    },
    back() {
      if (state.status === 'editor' || state.status === 'inspection' || state.status === 'unsupported') publish(state.review);
    },
    close() {
      if (closed) return;
      closed = true;
      unsubscribe();
      owner = null;
      reset();
      listeners.clear();
    }
  };
}
