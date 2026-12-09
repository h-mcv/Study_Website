import { readLegacyDrafts, type LegacyDraft } from '../../data/legacy-draft-reader.ts';
import { isRecord } from '../../data/legacy-snapshot.ts';
import { type createStudySession } from '../../data/study-session.ts';
import { type AccountStudyWriter } from '../../data/account-study-writer.ts';
import { sameStudyData } from '../../data/study-recovery.ts';
import { copyManualDraft, copyStructuredDraft, structuredDraftCards, type DraftTextCard } from './draft-copy.ts';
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
  storage: Parameters<typeof readLegacyDrafts>[0],
  writer?: Pick<AccountStudyWriter, 'commit'>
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
  let copying = false;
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

  async function saveCopy(topic:string, textCards?:readonly DraftTextCard[]){
    const account=session.getSnapshot(),selected=state;
    if(!writer||copying||closed||account.status!=='account'||account.cloud.status!=='ready'
      ||account.cloud.ownerId!==account.accountId||(selected.status!=='editor'&&selected.status!=='inspection')
      ||(textCards&&(selected.status!=='editor'||textCards.length!==selected.draft.cards.length))
      ||(!textCards&&selected.status!=='inspection'))
      return {ok:false,message:'Open a verified account and review the draft before copying.'};
    const id=selected.status==='editor'?selected.draft._backupId:selected.inspection.id;
    const source=selected.review.drafts.find(row=>row.id===id);
    const subjectId=source?.snapshot.subjectId;
    if(!source||typeof subjectId!=='string')return {ok:false,message:'The original draft is unavailable.'};
    const scope=selected.review.unowned?{reviewUnowned:true as const}:{accountId:account.accountId};
    const current=()=>!closed&&state===selected&&session.getSnapshot()===account;
    copying=true;
    try{
      const latest=await readLegacyDrafts(storage,subjectId,scope,new AbortController().signal);
      if(!current()||latest.status==='cancelled'||latest.status==='unavailable')return {ok:false,message:'The account or backup changed. Review it again.'};
      const fresh=latest.drafts.find(row=>row.id===source.id);
      if(!fresh||fresh.savedAt!==source.savedAt||!sameStudyData(fresh.snapshot,source.snapshot))
        return {ok:false,message:'The draft changed. Reopen the latest backup before copying.'};
      const result=await writer.commit(account.cloud.revision,snapshot=>current()
        ?textCards?copyManualDraft(snapshot,subjectId,topic,textCards):copyStructuredDraft(snapshot,subjectId,topic,source.snapshot.cards)
        :{error:'The reviewed account changed.'});
      return result.status==='saved'?{ok:true,message:textCards?'Recovered text saved as a new private deck. The original backup is unchanged.':'Recovered cards saved as a new private deck. The original backup is unchanged.'}
        :{ok:false,message:'message' in result?result.message:'The save could not be confirmed. Refresh account data before trying again.'};
    }catch{return {ok:false,message:'The backup could not be copied. The original is unchanged.'};}
    finally{copying=false;}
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
    saveManualCopy: (topic:string,cards:readonly DraftTextCard[])=>saveCopy(topic,cards),
    saveStructuredCopy: (topic:string)=>saveCopy(topic),
    canCopyStructured(){
      if(state.status!=='inspection'||!writer)return false;
      const id=state.inspection.id;
      const source=state.review.drafts.find(row=>row.id===id);
      return !!source&&!!structuredDraftCards(source.snapshot.cards);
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
