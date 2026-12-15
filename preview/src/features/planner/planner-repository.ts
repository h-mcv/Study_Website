import { createPagesDemoSnapshot } from './pages-demo.ts';
import { asLegacyStudySnapshot, isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { type VerifiedStudySession } from '../../data/verified-study-read.ts';
import { type AccountStudyWriter,type AccountWrite,type StudyMutation } from '../../data/account-study-writer.ts';
import { readReviewSummary, type ReviewSummary } from '../flashcards/review-summary.ts';
import { readPlannerData } from './backup-planner.ts';
import { applyPlannerCommand, type PlannerCommand } from './planner-commands.ts';
import { type PlannerData } from './planner-model.ts';
import type {SavedStudyDay} from './saved-study-plans.ts';
import {previewStudyPlan} from './study-plan-generation.ts';
import {plannerClock,previewSelfStudy} from './self-study-automation.ts';

function workspaceData(snapshot:LegacyStudySnapshot):PlannerData{
 const data=readPlannerData(snapshot),clock=plannerClock();
 return {...data,selfStudyPreview:previewSelfStudy(snapshot,data,clock.date,Math.min(1440,Math.ceil(clock.minute/5)*5))};
}

type StudyProjection=(date:string)=>SavedStudyDay|null;
const projectFrom=(snapshot:LegacyStudySnapshot):StudyProjection=>date=>previewStudyPlan(snapshot,date,plannerClock().date)?.day??null;

export type PlannerRead =
  | { status: 'ready'; data: PlannerData; revision: string | null; localSnapshot?: LegacyStudySnapshot; review?: ReviewSummary; projectStudyDay?: StudyProjection }
  | { status: 'unavailable' | 'invalid' };
export type PlannerWrite =
  | { status: 'saved'; data: PlannerData; revision: string; source?: object; localSnapshot?: LegacyStudySnapshot; review?: ReviewSummary; projectStudyDay?: StudyProjection }
  | { status: 'unavailable' | 'invalid' | 'conflict' | 'read-only' | 'unconfirmed' }
  | { status: 'rejected'; message: string };

export interface PlannerRepository {
  readonly writable: boolean;
  readonly account?: boolean;
  refresh?(): boolean;
  subscribe?(listener: () => void): () => void;
  getSource?(): object | null;
  load(): Promise<PlannerRead>;
  commit(revision: string | null, command: PlannerCommand): Promise<PlannerWrite>;
}
export type LocalWorkspaceRead={status:'ready';snapshot:LegacyStudySnapshot;revision:string|null}|{status:'unavailable'|'invalid'};
export interface LocalPlannerRepository extends PlannerRepository {
  initializeFromBackup(snapshot: LegacyStudySnapshot): Promise<PlannerWrite>;
  readWorkspace():Promise<LocalWorkspaceRead>;
  commitWorkspace(expected:string|null,change:StudyMutation):Promise<AccountWrite>;
}

type StoredPlanner = { revision: string; snapshot: LegacyStudySnapshot };
export interface PlannerStorage {
  read(): Promise<unknown>;
  compareAndSwap(expected: string | null, next: StoredPlanner): Promise<'saved' | 'conflict' | 'invalid'>;
}

function storedPlanner(value: unknown): StoredPlanner | null {
  if (!isRecord(value) || typeof value.revision !== 'string' || !value.revision) return null;
  const snapshot = asLegacyStudySnapshot(value.snapshot);
  if (!snapshot || ['events', 'tasks', 'subjects', 'holidays', 'exams'].some(key =>
    Object.hasOwn(snapshot, key) && !Array.isArray(snapshot[key]))) return null;
  return { revision: value.revision, snapshot };
}

function localReview(snapshot:LegacyStudySnapshot):{review?:ReviewSummary} {
  const review=reviewForPlanner(snapshot);
  return review.status==='missing'?{}:{review};
}

function reviewForPlanner(snapshot:LegacyStudySnapshot):ReviewSummary {
  try { return readReviewSummary(snapshot,Date.now()); }
  catch { return {status:'unavailable'}; }
}

export function createSnapshotPlannerRepository(snapshot: LegacyStudySnapshot): PlannerRepository {
  return {
    writable: false,
    async load() { return { status: 'ready', data: workspaceData(snapshot), revision: null, review: reviewForPlanner(snapshot), projectStudyDay:projectFrom(snapshot) }; },
    async commit() { return { status: 'read-only' }; }
  };
}

export function createAccountPlannerRepository(session: VerifiedStudySession, writer?: AccountStudyWriter, onSaved?: (kind:PlannerCommand['kind'])=>void): PlannerRepository {
  return {
    writable: !!writer,
    account: true,
    ...(writer ? { refresh: writer.refresh } : {}),
    subscribe: session.subscribe,
    getSource: session.getSnapshot,
    async load() {
      const state = session.getSnapshot();
      if (state.status !== 'account' || state.cloud.status !== 'ready' || state.cloud.ownerId !== state.accountId) {
        return { status: 'unavailable' };
      }
      const data = workspaceData(state.cloud.snapshot);
      const review = reviewForPlanner(state.cloud.snapshot);
      return state === session.getSnapshot() ? { status: 'ready', data, review, revision: state.cloud.revision, projectStudyDay:projectFrom(state.cloud.snapshot) } : { status: 'unavailable' };
    },
    async commit(expected, command) {
      if (!writer) return { status: 'read-only' };
      if (command.kind === 'save-exam-period' || (command.kind === 'save-exam' && (command.periodId || command.sittingId))) return { status: 'rejected', message: 'Exam-period editing is local-only until account compatibility is verified.' };
      const state = session.getSnapshot();
      if (state.status !== 'account' || state.cloud.status !== 'ready') return { status: 'unavailable' };
      const result = await writer.commit(expected, snapshot => {
        if (['events', 'tasks', 'subjects', 'holidays', 'exams'].some(key =>
          Object.hasOwn(snapshot, key) && !Array.isArray(snapshot[key]))) return { error: 'Planner data needs recovery before editing.' };
        return applyPlannerCommand(snapshot, command);
      });
      if (result.status === 'saved') {
        const confirmed = session.getSnapshot();
        if (confirmed.status !== 'account' || confirmed.accountId !== state.accountId || confirmed.cloud.status !== 'ready'
          || confirmed.cloud.snapshot !== result.snapshot || confirmed.cloud.revision !== result.revision) {
          return { status: 'unavailable' };
        }
        try{onSaved?.(command.kind);}catch{/* Activity cannot block a confirmed save. */}
        return { status: 'saved', revision: result.revision, data: workspaceData(result.snapshot), review: reviewForPlanner(result.snapshot), source: confirmed, projectStudyDay:projectFrom(result.snapshot) };
      }
      if (result.status === 'rejected') return result;
      return { status: result.status === 'reload' ? 'unconfirmed' : result.status === 'superseded' ? 'unavailable' : result.status };
    }
  };
}

export function createLocalPlannerRepository(storage: PlannerStorage): LocalPlannerRepository {
  return {
    writable: true,
    async readWorkspace(){
      try{
        const raw=await storage.read(),current=raw===undefined?undefined:storedPlanner(raw);
        if(current===null)return {status:'invalid'};
        return {status:'ready',snapshot:structuredClone(current?.snapshot??{settings:{}}),revision:current?.revision??null};
      }catch{return {status:'unavailable'};}
    },
    async commitWorkspace(expected,change){
      try{
        const raw=await storage.read(),current=raw===undefined?undefined:storedPlanner(raw);
        if(current===null)return {status:'rejected',message:'Saved browser planner needs recovery.'};
        if((current?.revision??null)!==expected)return {status:'conflict'};
        const result=change(structuredClone(current?.snapshot??{settings:{}}));
        if('error' in result)return {status:'rejected',message:result.error};
        const snapshot=asLegacyStudySnapshot(structuredClone(result.snapshot));
        if(!snapshot||['events','tasks','subjects','holidays','exams'].some(key=>Object.hasOwn(snapshot,key)&&!Array.isArray(snapshot[key])))return {status:'rejected',message:'Invalid browser planner change.'};
        const revision=crypto.randomUUID();
        const saved=await storage.compareAndSwap(expected,{revision,snapshot});
        return saved==='saved'?{status:'saved',revision,snapshot}:saved==='conflict'?{status:'conflict'}:{status:'rejected',message:'Browser planner needs recovery.'};
      }catch{return {status:'unavailable'};}
    },
    async load() {
      try {
        const raw = await storage.read();
        if (raw === undefined) return { status: 'ready', data: workspaceData({ settings: {} }), revision: null };
        const stored = storedPlanner(raw);
        return stored ? { status: 'ready', data: workspaceData(stored.snapshot), revision: stored.revision, localSnapshot:stored.snapshot, ...localReview(stored.snapshot), projectStudyDay:projectFrom(stored.snapshot) } : { status: 'invalid' };
      } catch {
        return { status: 'unavailable' };
      }
    },
    async commit(expected, command) {
      try {
        const raw = await storage.read();
        const current = raw === undefined ? undefined : storedPlanner(raw);
        if (current === null) return { status: 'invalid' };
        if ((current?.revision ?? null) !== expected) return { status: 'conflict' };
        const change = applyPlannerCommand(current?.snapshot ?? { settings: {} }, command);
        if ('error' in change) return { status: 'rejected', message: change.error };
        const revision = crypto.randomUUID();
        const result = await storage.compareAndSwap(expected, { revision, snapshot: change.snapshot });
        return result === 'saved' ? { status: 'saved', revision, data: workspaceData(change.snapshot), localSnapshot:change.snapshot, ...localReview(change.snapshot), projectStudyDay:projectFrom(change.snapshot) } : { status: result };
      } catch {
        return { status: 'unavailable' };
      }
    },
    async initializeFromBackup(source) {
      try {
        const existing = await storage.read();
        if (existing !== undefined) return { status: storedPlanner(existing) ? 'conflict' : 'invalid' };
        const entries = ['events', 'tasks', 'subjects', 'holidays', 'exams', 'reminders'].filter(key => Object.hasOwn(source, key));
        if (!entries.length || entries.some(key => !Array.isArray(source[key]))) return { status: 'invalid' };
        const snapshot: LegacyStudySnapshot = {
          ...Object.fromEntries(entries.map(key => [key, source[key]])),
          settings: Object.fromEntries(['termStart','termEnd','schoolId','yearGroup','periodAssignments','needsScheduleSync','timetableStyle','timetableAccentColor','studyPlanningMode','studyEngineDisabled','customStudyTimetable','learningCoverageV1'].filter(key => Object.hasOwn(source.settings, key))
            .map(key => [key, source.settings[key]]))
        };
        const revision = crypto.randomUUID();
        const result = await storage.compareAndSwap(null, { revision, snapshot });
        return result === 'saved' ? { status: 'saved', revision, data: workspaceData(snapshot), projectStudyDay:projectFrom(snapshot) } : { status: result };
      } catch {
        return { status: 'unavailable' };
      }
    }
  };
}

/** The preview owns only this database. Every write checks its revision in the same IndexedDB transaction. */
export function createBrowserPlannerStorage(brand: 'lc' | 'jc', demo=false): PlannerStorage {
  const storeName = 'planners';
  const storageKey=demo?brand+':pages-demo-v1':brand;
  function transaction<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore, finish: (value: T) => void) => void) {
    return new Promise<T>((resolve, reject) => {
      const open = indexedDB.open('studylc-react-preview-planner', 1);
      let blocked = false;
      open.onupgradeneeded = () => open.result.createObjectStore(storeName);
      open.onerror = () => reject(open.error);
      open.onblocked = () => {
        blocked = true;
        reject(new Error('Planner database is busy.'));
      };
      open.onsuccess = () => {
        const db = open.result;
        if (blocked) { db.close(); return; }
        try {
          const tx = db.transaction(storeName, mode);
          let value: T;
          tx.oncomplete = () => { db.close(); resolve(value); };
          tx.onabort = () => { db.close(); reject(tx.error); };
          action(tx.objectStore(storeName), result => { value = result; });
        } catch (error) {
          db.close();
          reject(error);
        }
      };
    });
  }

  return {
    read: () => transaction(demo?'readwrite':'readonly', (store, finish) => {
      const read = store.get(storageKey);
      read.onsuccess = () => {
        if(demo&&read.result===undefined){const seeded={revision:crypto.randomUUID(),snapshot:createPagesDemoSnapshot()};store.put(seeded,storageKey);finish(seeded);}
        else finish(read.result);
      };
    }),
    compareAndSwap: (expected, next) => transaction('readwrite', (store, finish) => {
      const read = store.get(storageKey);
      read.onsuccess = () => {
        const raw: unknown = read.result;
        const current = raw === undefined ? undefined : storedPlanner(raw);
        if (current === null) { finish('invalid'); return; }
        if ((current?.revision ?? null) !== expected) { finish('conflict'); return; }
        store.put(next, storageKey);
        finish('saved');
      };
    })
  };
}
