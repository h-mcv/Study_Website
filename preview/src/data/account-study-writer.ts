import { asLegacyStudySnapshot, isRecord, type LegacyStudySnapshot } from './legacy-snapshot.ts';
import { type createStudySession } from './study-session.ts';
import { readLegacyRecoveryStorage, readLegacyStudyStorage } from './legacy-storage.ts';
import { otherCacheOwner, readReviewableLegacyCopy, type createLegacyCacheBaseline } from './legacy-cache-baseline.ts';
import { planIndependentDeckCopies, selectedDeckCopies } from '../features/flashcards/deck-copy-reconciliation.ts';
import { parseStudyBackupFile } from './study-file-backup.ts';
import { sameStudyData } from './study-recovery.ts';
import { hasCompatibleLocalBaseline } from './study-write-baseline.ts';
import { writeStudySnapshot, type StudyStateWriteClient } from './study-state-write.ts';

export type StudyMutation = (snapshot: LegacyStudySnapshot) => { snapshot: LegacyStudySnapshot } | { error: string };
export type AccountWrite =
  | { status: 'saved'; revision: string; snapshot: LegacyStudySnapshot }
  | { status: 'conflict' | 'unconfirmed' | 'superseded' | 'unavailable' | 'reload' }
  | { status: 'rejected'; message: string };

export type LocalCopyReview = Readonly<{
  kind: 'guest' | 'account'; deckCount: number | null; subjectCount: number | null;
  destination: 'empty' | 'existing'; differentDomains: readonly string[];
  independentDecks: ReadonlyArray<Readonly<{id:string;topic:string}>>;
}>;
export type FileBackupReview=Readonly<{destination:'empty'|'existing';full:boolean;deckCount:number|null;subjectCount:number|null;domains:readonly string[];independentDecks:ReadonlyArray<Readonly<{id:string;topic:string}>>}>;
export type ForeignCacheReview=Readonly<{destination:'empty'|'existing'}>;
type Retention = { status: 'retained' } | { status: 'unavailable' | 'superseded' | 'reload' };
type Session = Pick<ReturnType<typeof createStudySession>, 'getSnapshot' | 'refreshAccount' | 'acceptConfirmedWrite'>;

/** Merge only provably independent changes against a common account revision.
 * Arrays and scalar values are atomic; conflicting edits are never guessed.
 * Missing top-level domains in an old browser snapshot are not deletions.
 */
function mergeIndependentChanges(base:LegacyStudySnapshot,local:LegacyStudySnapshot,next:LegacyStudySnapshot):LegacyStudySnapshot|null {
  if(Object.keys(base).some(key=>!Object.hasOwn(local,key)))return null;
  const missing=Symbol('missing'), conflict=Symbol('conflict');
  function merge(a:unknown,b:unknown,c:unknown,depth:number):unknown {
    if(sameStudyData(b,a))return c;
    if(sameStudyData(c,a)||sameStudyData(b,c))return b;
    if(depth>=32||!isRecord(a)||!isRecord(b)||!isRecord(c))return conflict;
    const entries:[string,unknown][]=[];
    for(const key of new Set([...Object.keys(a),...Object.keys(b),...Object.keys(c)])){
      const read=(record:Readonly<Record<string,unknown>>)=>Object.hasOwn(record,key)?record[key]:missing;
      const value=merge(read(a),read(b),read(c),depth+1);
      if(value===conflict)return conflict;
      if(value!==missing)entries.push([key,value]);
    }
    return Object.fromEntries(entries);
  }
  return asLegacyStudySnapshot(merge(base,local,next,0));
}

/** Coordinate planner and flashcard commands over one verified account revision. */
export function createAccountStudyWriter(
  client: StudyStateWriteClient, session: Session, storage: Pick<Storage, 'getItem'>,
  baseline?: Pick<ReturnType<typeof createLegacyCacheBaseline>,'verify'> & Partial<Pick<ReturnType<typeof createLegacyCacheBaseline>,'approveRetainedCopy'|'approveForeignCache'>>,
  automaticRecovery=false
) {
  const submitted = new WeakSet();
  let dispatching = false;
  const reviews = new WeakMap<LocalCopyReview, { account: ReturnType<Session['getSnapshot']>; fingerprint: string }>();
  const foreignReviews=new WeakMap<ForeignCacheReview,{account:ReturnType<Session['getSnapshot']>;other:string}>();
  const fileReviews=new WeakMap<FileBackupReview,{account:ReturnType<Session['getSnapshot']>;snapshot:LegacyStudySnapshot}>();
  function reviewedCopy(review:LocalCopyReview) {
    const record=reviews.get(review), account=session.getSnapshot();
    if(!record||record.account!==account||account.status!=='account')return null;
    const copy=readReviewableLegacyCopy(storage,account.accountId);
    if(!copy||copy.fingerprint!==record.fingerprint||session.getSnapshot()!==account)return null;
    return {account,copy};
  }
  async function compatibleLocal(account:ReturnType<Session['getSnapshot']>) {
    if(account.status!=='account'||account.cloud.status!=='ready'||account.cloud.ownerId!==account.accountId)return false;
    try {
      const cloud=account.cloud;
      const isCurrent=()=>session.getSnapshot()===account;
      const compatible=baseline?await baseline.verify(cloud):hasCompatibleLocalBaseline(storage,cloud);
      if(!isCurrent())return false;
      if(compatible)return true;
      if(!automaticRecovery||!baseline)return false;
      const local=readLegacyStudyStorage(storage,account.accountId);
      // A foreign cache is never opened, copied or modified by this account.
      if(local.status==='other-account'){
        const other=otherCacheOwner(storage,account.accountId);
        return !!other&&isCurrent()&&otherCacheOwner(storage,account.accountId)===other;
      }
      if(local.status!=='ready'||local.sync.ownerId!==account.accountId||!baseline.approveRetainedCopy)return false;
      const copy=readReviewableLegacyCopy(storage,account.accountId);
      if(!copy||copy.kind!=='account'||copy.fingerprint!==JSON.stringify(['account',local.sync,local.snapshot]))return false;
      // Exact content is safe even if an old dirty flag was left behind.
      // For older copies require an explicit clean marker and valid timestamps.
      const previous=Date.parse(local.sync.cloudRevision??''),current=Date.parse(cloud.revision);
      const cleanOlder=local.sync.dirty===false&&storage.getItem('simple-study-v1:dirty')==='0'
        &&Number.isFinite(previous)&&Number.isFinite(current)&&previous<current
        &&local.sync.updatedAt!==null&&local.sync.updatedAt<=previous;
      if(!cleanOlder&&!sameStudyData(local.snapshot,cloud.snapshot))return false;
      return await baseline.approveRetainedCopy(cloud,copy.fingerprint,isCurrent)&&isCurrent();
    } catch { return false; }
  }
  function pendingLocal(account:ReturnType<Session['getSnapshot']>){
    if(!automaticRecovery||!baseline?.approveRetainedCopy||account.status!=='account'||account.cloud.status!=='ready'||account.cloud.ownerId!==account.accountId)return null;
    const local=readLegacyStudyStorage(storage,account.accountId);
    if(local.status!=='ready'||local.sync.ownerId!==account.accountId||local.sync.dirty!==true
      ||local.sync.cloudRevision!==account.cloud.revision||local.sync.updatedAt===null
      ||!Number.isFinite(Date.parse(account.cloud.revision))||local.sync.updatedAt<Date.parse(account.cloud.revision))return null;
    const copy=readReviewableLegacyCopy(storage,account.accountId);
    return copy?.kind==='account'&&copy.fingerprint===JSON.stringify(['account',local.sync,local.snapshot])?copy:null;
  }
  const writer = {
    reviewFileBackup(raw:string,expected:ReturnType<Session['getSnapshot']>):FileBackupReview|null {
      const account=session.getSnapshot();
      if(account!==expected||account.status!=='account'||(account.cloud.status!=='absent'&&(account.cloud.status!=='ready'||account.cloud.ownerId!==account.accountId)))return null;
      const parsed=parseStudyBackupFile(raw);
      if(!parsed||session.getSnapshot()!==account)return null;
      const {snapshot,full}=parsed;
      const plan=account.cloud.status==='ready'?planIndependentDeckCopies(snapshot,account.cloud.snapshot):null;
      const independentDecks=Object.freeze(plan?.status==='ready'?plan.decks.flatMap(deck=>deck.status==='eligible'?[Object.freeze({id:deck.id,topic:deck.topic})]:[]):[]);
      const review=Object.freeze({destination:account.cloud.status==='absent'?'empty' as const:'existing' as const,
        full,deckCount:Array.isArray(snapshot.flashcardDecks)?snapshot.flashcardDecks.length:null,
        subjectCount:Array.isArray(snapshot.subjects)?snapshot.subjects.length:null,
        domains:Object.freeze(Object.keys(snapshot).sort()),independentDecks});
      fileReviews.set(review,{account,snapshot});
      return review;
    },
    async restoreFileBackup(review:FileBackupReview,ids:readonly string[]=[]):Promise<AccountWrite>{
      const record=fileReviews.get(review),account=session.getSnapshot();
      if(!record||account!==record.account||account.status!=='account')return {status:'superseded'};
      const cloud=account.cloud;
      if(cloud.status!=='absent'&&(cloud.status!=='ready'||cloud.ownerId!==account.accountId))return {status:'unavailable'};
      if(dispatching||submitted.has(cloud))return {status:'reload'};
      if(cloud.status==='ready'){
        if(!Array.isArray(ids)||!ids.length||ids.some(id=>!review.independentDecks.some(deck=>deck.id===id)))
          return {status:'rejected',message:'Select only the reviewed independent decks.'};
        const result=await writer.commit(cloud.revision,current=>{
          if(session.getSnapshot()!==account)return {error:'The reviewed account changed.'};
          const next=selectedDeckCopies(record.snapshot,current,ids);
          return next.status==='ready'?{snapshot:next.snapshot}:{error:'The selected decks can no longer be recovered.'};
        });
        if(result.status==='saved')fileReviews.delete(review);
        return result;
      }
      if(!review.full||ids.length)return {status:'rejected',message:'Choose a complete study backup for an empty account.'};
      if(readLegacyStudyStorage(storage,account.accountId).status!=='absent'||readLegacyRecoveryStorage(storage,account.accountId).status!=='absent')
        return {status:'rejected',message:'Review existing device work before importing a full file backup.'};
      const data=structuredClone(record.snapshot);
      const isCurrent=()=>session.getSnapshot()===account;
      if(!isCurrent())return {status:'superseded'};
      dispatching=true;submitted.add(cloud);
      try{
        const result=await writeStudySnapshot(client,account.accountId,data,null,isCurrent);
        if(result.status!=='saved')return result;
        if(!session.acceptConfirmedWrite(account,data,result.revision))return {status:'superseded'};
        fileReviews.delete(review);
        return {...result,snapshot:data};
      }finally{dispatching=false;}
    },
    isBusy: () => dispatching,
    reviewForeignCache():ForeignCacheReview|null {
      const account=session.getSnapshot();
      if(account.status!=='account'||(account.cloud.status!=='absent'&&(account.cloud.status!=='ready'||account.cloud.ownerId!==account.accountId)))return null;
      const other=otherCacheOwner(storage,account.accountId);
      if(!other||session.getSnapshot()!==account)return null;
      const review=Object.freeze({destination:account.cloud.status==='absent'?'empty' as const:'existing' as const});
      foreignReviews.set(review,{account,other});
      return review;
    },
    async retainForeignCache(review:ForeignCacheReview):Promise<AccountWrite|Retention>{
      const record=foreignReviews.get(review),account=session.getSnapshot();
      if(!record||account!==record.account||account.status!=='account'||otherCacheOwner(storage,account.accountId)!==record.other)return {status:'superseded'};
      if(!baseline?.approveForeignCache)return {status:'unavailable'};
      const cloud=account.cloud;
      if(cloud.status!=='absent'&&(cloud.status!=='ready'||cloud.ownerId!==account.accountId))return {status:'unavailable'};
      if(dispatching||submitted.has(cloud))return {status:'reload'};
      dispatching=true;
      try{
        const isCurrent=()=>session.getSnapshot()===account;
        if(cloud.status==='ready'){
          const approved=await baseline.approveForeignCache(cloud,record.other,isCurrent);
          if(!approved)return {status:'superseded'};
          foreignReviews.delete(review);
          return {status:'retained'};
        }
        // Never skip an existing backup belonging to the signed-in account.
        if(readLegacyRecoveryStorage(storage,account.accountId).status!=='absent')
          return {status:'rejected',message:'Review this account’s saved device backup before creating an empty workspace.'};
        if(!isCurrent()||otherCacheOwner(storage,account.accountId)!==record.other)return {status:'superseded'};
        const data:LegacyStudySnapshot={settings:{},subjects:[],events:[],tasks:[],holidays:[],exams:[],reminders:[],flashcardDecks:[]};
        submitted.add(cloud);
        const result=await writeStudySnapshot(client,account.accountId,data,null,isCurrent);
        if(result.status!=='saved')return result;
        if(!session.acceptConfirmedWrite(account,data,result.revision))return {status:'superseded'};
        const next=session.getSnapshot();
        if(next.status==='account'&&next.accountId===account.accountId&&next.cloud.status==='ready'&&next.cloud.revision===result.revision)
          await baseline.approveForeignCache(next.cloud,record.other,()=>session.getSnapshot()===next);
        foreignReviews.delete(review);
        return {...result,snapshot:data};
      }finally{dispatching=false;}
    },
    verifyLocalBaseline: () => compatibleLocal(session.getSnapshot()),
    reviewLocalCopy(): LocalCopyReview | null {
      const account=session.getSnapshot();
      if(account.status!=='account'||(account.cloud.status!=='absent'&&
        (account.cloud.status!=='ready'||account.cloud.ownerId!==account.accountId)))return null;
      const copy=readReviewableLegacyCopy(storage,account.accountId);
      if(!copy||session.getSnapshot()!==account)return null;
      const cloud=account.cloud.status==='ready'?account.cloud.snapshot:null;
      const differentDomains=cloud?[...new Set([...Object.keys(copy.snapshot),...Object.keys(cloud)])].sort()
        .filter(key=>!Object.hasOwn(copy.snapshot,key)||!Object.hasOwn(cloud,key)||!sameStudyData(copy.snapshot[key],cloud[key])):Object.keys(copy.snapshot).sort();
      const plan=cloud?planIndependentDeckCopies(copy.snapshot,cloud):null;
      const independentDecks=Object.freeze(plan?.status==='ready'?plan.decks.flatMap(deck=>deck.status==='eligible'?[Object.freeze({id:deck.id,topic:deck.topic})]:[]):[]);
      const review=Object.freeze({independentDecks,kind:copy.kind,destination:cloud?'existing' as const:'empty' as const,
        deckCount:Array.isArray(copy.snapshot.flashcardDecks)?copy.snapshot.flashcardDecks.length:null,
        subjectCount:Array.isArray(copy.snapshot.subjects)?copy.snapshot.subjects.length:null,
        differentDomains:Object.freeze(differentDomains)});
      reviews.set(review,{account,fingerprint:copy.fingerprint});
      return review;
    },
    exportLocalCopy(review:LocalCopyReview):string|null {
      const current=reviewedCopy(review);
      return current?JSON.stringify(current.copy.snapshot,null,2):null;
    },
    async retainLocalCopy(review:LocalCopyReview):Promise<Retention> {
      const current=reviewedCopy(review);
      if(!current)return {status:'superseded'};
      const {account,copy}=current;
      if(account.cloud.status!=='ready'||account.cloud.ownerId!==account.accountId||!baseline?.approveRetainedCopy)return {status:'unavailable'};
      if(dispatching||submitted.has(account.cloud))return {status:'reload'};
      dispatching=true;
      try {
        const approved=await baseline.approveRetainedCopy(account.cloud,copy.fingerprint,()=>session.getSnapshot()===account);
        if(!approved)return {status:'superseded'};
        reviews.delete(review);
        return {status:'retained'};
      } finally {dispatching=false;}
    },
    /** Explicitly append reviewed independent private decks to an existing account.
     * This is a recovery mutation, not permission to bypass normal save guards.
     * Approval of the retained source happens only after a confirmed CAS receipt.
     */
    async recoverLocalDecks(review:LocalCopyReview,ids:readonly string[]):Promise<AccountWrite> {
      const current=reviewedCopy(review);
      if(!current)return {status:'superseded'};
      const {account,copy}=current;
      const cloud=account.cloud;
      if(cloud.status!=='ready'||cloud.ownerId!==account.accountId||!baseline?.approveRetainedCopy)return {status:'unavailable'};
      if(dispatching||submitted.has(cloud))return {status:'reload'};
      if(!Array.isArray(ids)||ids.some(id=>!review.independentDecks.some(deck=>deck.id===id)))
        return {status:'rejected',message:'Select only the reviewed independent decks.'};
      const merged=selectedDeckCopies(copy.snapshot,cloud.snapshot,ids);
      if(merged.status!=='ready')return {status:'rejected',message:'These decks cannot be recovered safely. Review the current copies again.'};
      const data=structuredClone(merged.snapshot);
      const isCurrent=()=>session.getSnapshot()===account;
      if(!isCurrent()||readReviewableLegacyCopy(storage,account.accountId)?.fingerprint!==copy.fingerprint)return {status:'superseded'};
      submitted.add(cloud);dispatching=true;
      try {
        const result=await writeStudySnapshot(client,account.accountId,data,cloud.revision,isCurrent);
        if(result.status!=='saved')return result;
        if(!session.acceptConfirmedWrite(account,data,result.revision))return {status:'superseded'};
        const next=session.getSnapshot();
        if(next.status==='account'&&next.accountId===account.accountId&&next.cloud.status==='ready'&&next.cloud.revision===result.revision)
          await baseline.approveRetainedCopy(next.cloud,copy.fingerprint,()=>session.getSnapshot()===next);
        reviews.delete(review);
        return {...result,snapshot:data};
      } finally {dispatching=false;}
    },
    async importLocalCopy(review:LocalCopyReview):Promise<AccountWrite> {
      const current=reviewedCopy(review);
      if(!current)return {status:'superseded'};
      const {account,copy}=current;
      if(account.cloud.status!=='absent'||!baseline?.approveRetainedCopy)return {status:'unavailable'};
      if(dispatching||submitted.has(account.cloud))return {status:'reload'};
      const data=structuredClone(copy.snapshot);
      const isCurrent=()=>session.getSnapshot()===account&&readReviewableLegacyCopy(storage,account.accountId)?.fingerprint===copy.fingerprint;
      if(!isCurrent())return {status:'superseded'};
      submitted.add(account.cloud);dispatching=true;
      try {
        const result=await writeStudySnapshot(client,account.accountId,data,null,()=>session.getSnapshot()===account);
        if(result.status!=='saved')return result;
        if(!session.acceptConfirmedWrite(account,data,result.revision))return {status:'superseded'};
        const next=session.getSnapshot();
        if(next.status==='account'&&next.accountId===account.accountId&&next.cloud.status==='ready'&&next.cloud.revision===result.revision)
          await baseline.approveRetainedCopy(next.cloud,copy.fingerprint,()=>session.getSnapshot()===next);
        reviews.delete(review);
        return {...result,snapshot:data};
      } finally {dispatching=false;}
    },
    refresh: () => !dispatching && session.refreshAccount(),
    async initialize(): Promise<AccountWrite> {
      const account = session.getSnapshot();
      if (account.status !== 'account' || account.cloud.status !== 'absent') return { status: 'unavailable' };
      if (dispatching || submitted.has(account.cloud)) return { status: 'reload' };
      const local=readLegacyStudyStorage(storage,account.accountId);
      const isolated=automaticRecovery&&local.status==='other-account'&&otherCacheOwner(storage,account.accountId)!==null;
      if ((local.status !== 'absent'&&!isolated)
        || readLegacyRecoveryStorage(storage, account.accountId).status !== 'absent') {
        return { status: 'rejected', message: 'Review existing device work before starting an empty account.' };
      }
      const snapshot: LegacyStudySnapshot = { settings: {}, subjects: [], events: [], tasks: [], holidays: [], exams: [], reminders: [], flashcardDecks: [] };
      const isCurrent = () => session.getSnapshot() === account;
      submitted.add(account.cloud);
      dispatching = true;
      try {
        const result = await writeStudySnapshot(client, account.accountId, snapshot, null, isCurrent);
        if (result.status !== 'saved') return result;
        return session.acceptConfirmedWrite(account, snapshot, result.revision)
          ? { ...result, snapshot } : { status: 'superseded' };
      } finally { dispatching = false; }
    },
    async commit(expected: string | null, change: StudyMutation): Promise<AccountWrite> {
      const account = session.getSnapshot();
      if (account.status !== 'account' || account.cloud.status !== 'ready' || account.cloud.ownerId !== account.accountId) {
        return { status: 'unavailable' };
      }
      const { cloud, accountId } = account;
      if (expected !== cloud.revision) return { status: 'conflict' };
      if (submitted.has(cloud)) return { status: 'reload' };
      // The synchronous fallback retains its original dispatch timing; the
      // production baseline also rechecks identity after fingerprinting.
      let compatible = false;
      try { compatible = baseline ? await compatibleLocal(account) : hasCompatibleLocalBaseline(storage, cloud); }
      catch { /* An unavailable cache proof must not permit a write. */ }
      if(session.getSnapshot()!==account)return {status:'superseded'};
      if(dispatching||submitted.has(cloud))return {status:'reload'};
      const pending=compatible?null:pendingLocal(account);
      if(!compatible&&!pending)return {status:'rejected',message:automaticRecovery?'Browser and account data could not be reconciled safely. No save was sent. Open Settings → Advanced recovery to review both copies.':'Local study data needs review before saving to this account.'};
      const isCurrent = () => session.getSnapshot() === account;
      dispatching = true;
      try {
        let next: LegacyStudySnapshot;
        try {
          // A command must never mutate the published verified baseline, even
          // when it throws, is rejected or the server receipt is lost.
          const changeResult = change(structuredClone(cloud.snapshot));
          if ('error' in changeResult) return { status: 'rejected', message: changeResult.error };
          const detached = asLegacyStudySnapshot(structuredClone(changeResult.snapshot));
          if (!detached) return { status: 'rejected', message: 'This change produced invalid study data.' };
          if(pending){
            const merged=mergeIndependentChanges(cloud.snapshot,pending.snapshot,detached);
            if(!merged)return {status:'rejected',message:'The browser and this change edit the same study data. Both copies have been kept. Open Settings → Advanced recovery.'};
            next=merged;
          }else next = detached;
        } catch {
          return { status: 'rejected', message: 'This change could not be applied to the saved account data.' };
        }
        if (!isCurrent()||(pending&&pendingLocal(account)?.fingerprint!==pending.fingerprint)) return { status: 'superseded' };
        submitted.add(cloud);
        const result = await writeStudySnapshot(client, accountId, next, cloud.revision, isCurrent);
        if (result.status !== 'saved') return result;
        if(!session.acceptConfirmedWrite(account,next,result.revision))return {status:'superseded'};
        const confirmed=session.getSnapshot();
        if(pending&&confirmed.status==='account'&&confirmed.accountId===accountId&&confirmed.cloud.status==='ready'&&confirmed.cloud.revision===result.revision)
          await baseline?.approveRetainedCopy?.(confirmed.cloud,pending.fingerprint,()=>session.getSnapshot()===confirmed);
        return { ...result, snapshot: next };
      } finally { dispatching = false; }
    }
  };
  return writer;
}

export type AccountStudyWriter = ReturnType<typeof createAccountStudyWriter>;
