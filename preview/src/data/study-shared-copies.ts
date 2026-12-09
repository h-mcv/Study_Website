import { type AccountStudyWriter, type AccountWrite } from './account-study-writer.ts';
import { sameStudyData } from './study-recovery.ts';
import { planMissingSharedCards, appendMissingSharedCards } from '../features/flashcards/shared-copy-merge.ts';
import { inspectCommunitySnapshot, importCommunityDeck } from '../features/flashcards/community-model.ts';
import { isRecord } from './legacy-snapshot.ts';
import { assessSharedCopy } from '../features/flashcards/shared-copy-assessment.ts';
import { readForVerifiedAccount, type StudyReadResponse, type VerifiedStudyAccount, type VerifiedStudySession } from './verified-study-read.ts';

type SharedKind = 'community' | 'legacy';
type SharedTable = 'community_decks' | 'shared_flashcard_sets';
interface SharedQuery extends PromiseLike<StudyReadResponse> {
  eq(column: 'owner_id' | 'id', value: string): SharedQuery;
  lt(column: 'id', value: string): SharedQuery;
  order(column: 'id', order: { ascending: false }): SharedQuery;
  limit(count: number): SharedQuery;
  abortSignal(signal: AbortSignal): SharedQuery;
  maybeSingle(): PromiseLike<StudyReadResponse>;
}
export interface SharedCopiesClient {
  from(table: SharedTable): { select(columns: string): SharedQuery };
}

export type SharedCopy = Readonly<{
  kind: SharedKind; id: string; savedAt: string; topic: string; subject: string; deckId: string | null;
}>;
type Inspection = Readonly<{
  copy: SharedCopy; totalCards: number; comparison: ReturnType<typeof assessSharedCopy>; canRestore?: boolean; missingPrompts?: readonly string[];
}>;
type Failure = { status: 'blocked' | 'unavailable' | 'cancelled' | 'invalid' | 'absent' };

const sources = {
  community: {
    table: 'community_decks', columns: 'id, owner_id, deck_id, subject_name, topic, updated_at',
    date: 'updated_at', snapshot: 'snapshot'
  },
  legacy: {
    table: 'shared_flashcard_sets', columns: 'id, owner_id, subject_name, topic, created_at',
    date: 'created_at', snapshot: 'deck_snapshot'
  }
} as const;
const pageSize = 10;

function validId(value: unknown): string | null {
  const id = typeof value === 'number' && Number.isSafeInteger(value) ? String(value) : value;
  if (typeof id !== 'string') return null;
  if (/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) return id.toLowerCase();
  return /^[1-9][0-9]{0,18}$/.test(id) && BigInt(id) <= 9223372036854775807n ? id : null;
}

function readCopy(row: unknown, owner: string, kind: SharedKind): SharedCopy | null {
  if (!isRecord(row) || row.owner_id !== owner || typeof row.topic !== 'string' || !row.topic.trim()) return null;
  const id = validId(row.id);
  const date = row[sources[kind].date];
  const deckId = kind === 'community' && typeof row.deck_id === 'string' && row.deck_id.trim() ? row.deck_id : null;
  if (!id || typeof date !== 'string' || !Number.isFinite(Date.parse(date)) || (kind === 'community' && !deckId)) return null;
  return Object.freeze({ kind, id, savedAt: date, topic: row.topic, subject: typeof row.subject_name === 'string' ? row.subject_name : '', deckId });
}

function isBefore(id: string, boundary: string) {
  const uuid = id.includes('-');
  if (uuid !== boundary.includes('-')) return false;
  return uuid ? id < boundary : BigInt(id) < BigInt(boundary);
}

/** The recovery view reads only the verified account's existing published and shared-set copies. */
export function createStudySharedCopies(client: SharedCopiesClient, session: VerifiedStudySession, writer?: Pick<AccountStudyWriter,'commit'>) {
  const visible = new WeakMap<SharedCopy, VerifiedStudyAccount>();
  const inspected = new WeakMap<Inspection, { account: VerifiedStudyAccount; json: string }>();
  let restoring=false;
  function recoverable(snapshot:unknown){
    if(!isRecord(snapshot)||!Array.isArray(snapshot.cards)||snapshot.cards.some(c=>!isRecord(c)||c.backHtml!=null))return null;
    return inspectCommunitySnapshot(snapshot)?.snapshot??null;
  }
  const service = {
    async list(kind: SharedKind, before?: SharedCopy, signal?: AbortSignal): Promise<
      Failure | { status: 'ready'; entries: SharedCopy[]; next: SharedCopy | null }
    > {
      const account = session.getSnapshot();
      if (account.status !== 'account' || !Object.hasOwn(sources, kind)
        || (before && (visible.get(before) !== account || before.kind !== kind))) {
        return { status: 'blocked' };
      }
      const source = sources[kind];
      return readForVerifiedAccount(session, account, request => {
        let query = client.from(source.table).select(source.columns).eq('owner_id', account.accountId);
        if (before) query = query.lt('id', before.id);
        return query.order('id', { ascending: false }).limit(pageSize + 1).abortSignal(request);
      }, data => {
        if (!Array.isArray(data) || data.length > pageSize + 1) return { status: 'invalid' } as const;
        const page: SharedCopy[] = [];
        let boundary = before?.id;
        for (const raw of data as unknown[]) {
          const entry = readCopy(raw, account.accountId, kind);
          if (!entry || (boundary && !isBefore(entry.id, boundary))) return { status: 'invalid' } as const;
          boundary = entry.id;
          page.push(entry);
        }
        const entries = page.slice(0, pageSize);
        for (const entry of entries) visible.set(entry, account);
        return { status: 'ready', entries, next: page.length > pageSize ? entries.at(-1) ?? null : null } as const;
      }, signal);
    },
    async inspect(copy: SharedCopy, signal?: AbortSignal): Promise<Failure | { status: 'ready'; inspection: Inspection }> {
      const account = session.getSnapshot();
      if (account.status !== 'account' || visible.get(copy) !== account) return { status: 'blocked' };
      const source = sources[copy.kind];
      return readForVerifiedAccount(session, account, request => client.from(source.table)
        .select(source.columns + ', ' + source.snapshot).eq('owner_id', account.accountId).eq('id', copy.id)
        .abortSignal(request).maybeSingle(), data => {
        if (data === null) return { status: 'absent' } as const;
        const metadata = readCopy(data, account.accountId, copy.kind);
        const snapshot = isRecord(data) ? data[source.snapshot] : null;
        if (!metadata || metadata.id !== copy.id || metadata.savedAt !== copy.savedAt || metadata.deckId !== copy.deckId
          || metadata.topic !== copy.topic || metadata.subject !== copy.subject || !isRecord(snapshot) || !Array.isArray(snapshot.cards)) {
          return { status: 'invalid' } as const;
        }
        const current = account.cloud.status === 'ready' && account.cloud.ownerId === account.accountId ? account.cloud.snapshot : null;
        const inspection = Object.freeze({ copy, totalCards: snapshot.cards.length, comparison: assessSharedCopy(copy, snapshot.cards, current), ...(writer?{canRestore:!!recoverable(snapshot),missingPrompts:current?planMissingSharedCards(current,copy.deckId,snapshot)?.additions.map(c=>String(c.front))??[]:[]}:{}) });
        inspected.set(inspection, { account, json: JSON.stringify({ ...copy, snapshot }) });
        return { status: 'ready', inspection } as const;
      }, signal);
    },
    async restore(inspection:Inspection,title:string,subjectId:string,missingOnly=false):Promise<AccountWrite>{
      const stored=inspected.get(inspection),account=session.getSnapshot();
      if(!writer||restoring||account.status!=='account'||stored?.account!==account||account.cloud.status!=='ready'||account.cloud.ownerId!==account.accountId||!inspection.canRestore||(missingOnly&&!inspection.missingPrompts?.length))
        return {status:'unavailable'};
      restoring=true;
      try{
        const reviewed=JSON.parse(stored.json) as unknown;
        if(!isRecord(reviewed))return {status:'unavailable'};
        const original=recoverable(reviewed.snapshot);
        if(!original)return {status:'rejected',message:'This backup contains unsupported content.'};
        const fresh=await service.inspect(inspection.copy);
        if(fresh.status!=='ready'||session.getSnapshot()!==account)return {status:'conflict'};
        const freshJson=service.export(fresh.inspection);
        if(!freshJson||!sameStudyData(JSON.parse(freshJson),reviewed))return {status:'conflict'};
        const result=await writer.commit(account.cloud.revision,snapshot=>session.getSnapshot()===account
          ?missingOnly?appendMissingSharedCards(snapshot,inspection.copy.deckId,reviewed.snapshot):importCommunityDeck(snapshot,original,title,subjectId):{error:'The reviewed account changed.'});
        if(result.status==='saved')inspected.delete(inspection);
        return result;
      }catch{return {status:'unconfirmed'};}
      finally{restoring=false;}
    },
    export(inspection: Inspection): string | null {
      const result = inspected.get(inspection);
      return result && result.account === session.getSnapshot() ? result.json : null;
    }
  };
  return service;
}
