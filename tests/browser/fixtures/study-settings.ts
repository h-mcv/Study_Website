import { createElement, Fragment,useSyncExternalStore,useState } from 'react';
import { ClassesView } from '../../../preview/src/features/classes/ClassesView.tsx';
import { applyEssayMark } from '../../../preview/src/features/classes/essay-marking.ts';
import { applyWordbankCommand } from '../../../preview/src/features/classes/wordbank-commands.ts';
import { InsightsView } from '../../../preview/src/features/insights/InsightsView.tsx';
import { createCourseSpecReader } from '../../../preview/src/features/classes/course-spec-reader.ts';
import { createCourseSpecImporter } from '../../../preview/src/features/classes/course-spec-importer.ts';
import { analyseCourseSpec } from '../../../preview/src/features/classes/course-spec-analysis.ts';
import { requestCourseCoverage,applyCourseCoverage } from '../../../preview/src/features/classes/course-mapping.ts';
import { createRoot } from 'react-dom/client';
import { createStudySession } from '../../../preview/src/data/study-session.ts';
import { browserStudyConnectivity } from '../../../preview/src/data/study-connectivity.ts';
import { createStudyGuestImport } from '../../../preview/src/data/study-guest-import.ts';
import { createAccountStudyWriter } from '../../../preview/src/data/account-study-writer.ts';
import { AccountSetup } from '../../../preview/src/features/account/AccountSetup.tsx';
import { AccountDraftRecovery } from '../../../preview/src/features/flashcards/AccountDraftRecovery.tsx';
import { createStudySettingsWriter } from '../../../preview/src/data/study-settings-writer.ts';
import { GuestImportPanel } from '../../../preview/src/features/account/GuestImportPanel.tsx';
import { AccountStudySessions } from '../../../preview/src/features/flashcards/AccountStudySessions.tsx';
import { SavedReviewSessions } from '../../../preview/src/features/flashcards/SavedReviewSessions.tsx';
import { createStudyAiJson } from '../../../preview/src/data/study-ai-json.ts';
import { createReviewCheckpoint } from '../../../preview/src/features/flashcards/review-checkpoint.ts';
import { createShortAnswerReview } from '../../../preview/src/features/flashcards/short-answer-review.ts';
import { createStudyRecovery } from '../../../preview/src/data/study-recovery.ts';
import { StudyRecoveryPanel } from '../../../preview/src/features/account/StudyRecoveryPanel.tsx';
import { createStudyHistory, type StudyHistoryClient } from '../../../preview/src/data/study-history.ts';
import { AccountHistoryPanel } from '../../../preview/src/features/account/AccountHistoryPanel.tsx';
import { DeviceBackupPanel } from '../../../preview/src/features/account/DeviceBackupPanel.tsx';
import { createDeckBackupRecovery } from '../../../preview/src/data/study-deck-backup-recovery.ts';
import { createStudySharedCopies, type SharedCopiesClient } from '../../../preview/src/data/study-shared-copies.ts';
import { SharedCopiesPanel } from '../../../preview/src/features/account/SharedCopiesPanel.tsx';
import { type StudyReadResponse } from '../../../preview/src/data/verified-study-read.ts';

const user = { id: 'fixture-account' };
let signOut = () => {};
const client = {
  auth: {
    async getSession() { return { data: { session: { user } }, error: null }; },
    async getUser() { return { data: { user }, error: null }; },
    onAuthStateChange(callback: (event: string, value: null) => void) {
      signOut = () => callback('SIGNED_OUT', null);
      return { data: { subscription: { unsubscribe() { signOut = () => {}; } } } };
    }
  },
  from() {
    return { select: () => ({ eq: (_column: string, id: string) => ({ abortSignal: (signal: AbortSignal) => ({
      async maybeSingle() {
        const response = await fetch('/fixture-state?account=' + encodeURIComponent(id), { signal });
        return { data: await response.json(), error: null };
      }
    }) }) }) };
  },
  async rpc(name: string, input: unknown) {
    const response = await fetch('/fixture-state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, input })
    });
    return response.json();
  }
};

const session = createStudySession(client, localStorage, browserStudyConnectivity(window));
const writer = createStudySettingsWriter(client, session, localStorage);

export async function loaded() {
  return new Promise<ReturnType<typeof session.getSnapshot>>(resolve => {
    function current() {
      const state = session.getSnapshot();
      if (state.status !== 'restoring' && state.status !== 'account-loading') {
        unsubscribe();
        resolve(state);
      }
    }
    const unsubscribe = session.subscribe(current);
    current();
  });
}

// Return the observed snapshot atomically, rather than polling a status and
// reading a potentially different session state in a second browser call.
export function waitForStatus(expected: 'account' | 'account-offline') {
  return new Promise<ReturnType<typeof session.getSnapshot>>((resolve, reject) => {
    const timer = setTimeout(() => {
      unsubscribe();
      reject(new Error('Expected ' + expected + ', observed ' + session.getSnapshot().status));
    }, 5000);
    function current() {
      const state = session.getSnapshot();
      if (state.status !== expected) return;
      clearTimeout(timer);
      unsubscribe();
      resolve(state);
    }
    const unsubscribe = session.subscribe(current);
    current();
  });
}

export const refresh = session.refreshAccount;
export const save = writer.setSidebarMode;
export const snapshot = session.getSnapshot;

export function mountGuestImport(container: HTMLElement) {
  const importer = createStudyGuestImport(client, session, localStorage);
  createRoot(container).render(createElement(GuestImportPanel, { session, importer }));
}

export function mountSavedReview(container: HTMLElement) {
  createRoot(container).render(createElement(SavedReviewSessions, { session }));
}

export function mountReviewWithMarking(container: HTMLElement) {
  const checkpoint = createReviewCheckpoint(client, session, localStorage);
  const request = createStudyAiJson({
    async invoke(name, { body }) {
      const response = await fetch('/fixture-' + name, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
      });
      if (!response.ok) return { data: null, error: { status: response.status } };
      return { data: await response.json(), error: null };
    }
  }, session);
  const reviewActions = { checkpoint, grade: createShortAnswerReview(request, checkpoint), refresh: session.refreshAccount };
  createRoot(container).render(createElement(SavedReviewSessions, { session, reviewActions }));
}

export const signOutFixture = () => signOut();

export function mountStudyRecovery(container: HTMLElement) {
  const recovery = createStudyRecovery(session, localStorage);
  const history = createStudyHistory(historyClient, session);
  const deckRecovery = createDeckBackupRecovery(client, session, localStorage, recovery, history);
  createRoot(container).render(createElement(Fragment, null,
    createElement(StudyRecoveryPanel, { recovery, session }),
    createElement(DeviceBackupPanel, { recovery, session, deckRecovery })
  ));
}

function mockArchiveQuery(path: string, columns: string) {
  const parameters = new URLSearchParams({ select: columns });
  let signal: AbortSignal | undefined;
  async function read(): Promise<StudyReadResponse> {
    const response = await fetch(path + '?' + parameters, { signal: signal ?? null });
    return response.ok ? { data: await response.json() as unknown, error: null }
      : { data: null, error: response.status };
  }
  const query = {
    eq(key: string, value: string) { parameters.set(key, 'eq.' + value); return query; },
    lt(key: string, value: string) { parameters.set(key, 'lt.' + value); return query; },
    order(key: string) { parameters.set('order', key + '.desc'); return query; },
    limit(count: number) { parameters.set('limit', String(count)); return query; },
    abortSignal(value: AbortSignal) { signal = value; return query; },
    then<T, U>(resolve?: ((value: StudyReadResponse) => T | PromiseLike<T>) | null,
      reject?: ((reason: unknown) => U | PromiseLike<U>) | null) { return read().then(resolve, reject); },
    maybeSingle: read
  };
  return query;
}

const historyClient: StudyHistoryClient = { from: () => ({ select: columns => mockArchiveQuery('/fixture-history', columns) }) };
const sharedCopiesClient: SharedCopiesClient = {
  from: table => ({ select: columns => mockArchiveQuery('/fixture-' + table, columns) })
};

export function mountAccountHistory(container: HTMLElement) {
  const history = createStudyHistory(historyClient, session);
  const recovery = createStudyRecovery(session, localStorage);
  const deckRecovery = createDeckBackupRecovery(client, session, localStorage, recovery, history);
  createRoot(container).render(createElement(AccountHistoryPanel, { history, session, deckRecovery }));
}

export function mountSharedCopies(container: HTMLElement) {
  const service = createStudySharedCopies(sharedCopiesClient, session,createAccountStudyWriter(client,session,localStorage));
  createRoot(container).render(createElement(SharedCopiesPanel, { service, session }));
}

export async function mountAccountDraftRecovery(container:HTMLElement){
  const state=await loaded();
  if(state.status!=='account'||state.cloud.status!=='ready')throw new Error('Account fixture is unavailable.');
  const writer=createAccountStudyWriter(client,session,localStorage);
  createRoot(container).render(createElement(AccountDraftRecovery,{session,writer,snapshot:state.cloud.snapshot}));
}

export async function mountAccountSetup(container:HTMLElement){
  const state=await loaded();
  if(state.status!=='account'||state.cloud.status!=='ready')throw new Error('Account fixture is unavailable.');
  const writer=createAccountStudyWriter(client,session,localStorage);
  createRoot(container).render(createElement(AccountSetup,{writer,snapshot:state.cloud.snapshot,revision:state.cloud.revision,onSaved:()=>{container.dataset.saved='yes';}}));
}


export function mountAdaptiveFeed(container:HTMLElement,sessionId:string){
 const writer=createAccountStudyWriter(client,session,localStorage);
 const request=createStudyAiJson({async invoke(name,{body}){
  const response=await fetch('/fixture-'+name,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  return response.ok?{data:await response.json(),error:null}:{data:null,error:{status:response.status}};
 }},session);
 function Feed(){
  const state=useSyncExternalStore(session.subscribe,session.getSnapshot);
  const [selected,select]=useState<string|null>(sessionId);
  const [busy,setBusy]=useState(false);
  if(state.status!=='account'||state.cloud.status!=='ready')return createElement('p',null,'Adaptive account unavailable.');
  return createElement('fieldset',{disabled:busy},createElement(AccountStudySessions,{
   snapshot:state.cloud.snapshot,revision:state.cloud.revision,selected,select,request,
   async save(revision,change){setBusy(true);try{return (await writer.commit(revision,change)).status==='saved';}finally{setBusy(false);}}
  }));
 }
 createRoot(container).render(createElement(Feed));
}


export async function mountCourseInsights(container:HTMLElement){
 const writer=createAccountStudyWriter(client,session,localStorage);
 const functions={async invoke(name:string,{body,headers}:{body:unknown;headers?:Record<string,string>}){
  const response=await fetch('/fixture-'+name,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
  return response.ok?{data:await response.json(),error:null}:{data:null,error:{status:response.status}};
 }};
 const request=createStudyAiJson(functions,session),reader=createCourseSpecReader(functions,session);
 const importer=createCourseSpecImporter({functions,auth:{async getSession(){return {data:{session:{user,access_token:'fixture-token'}},error:null};}}},session,reader,request,
  (spec,request,signal,progress)=>analyseCourseSpec(spec,request,signal,progress,async()=>({
   numPages:2,async getPage(page){return {getViewport:()=>({width:100,height:100}),render:()=>({promise:Promise.resolve(),cancel(){}}),cleanup(){},async getTextContent(){return {items:page===1?[{str:'Students should calculate depreciation using the straight-line method.'}]:[]};}};},async destroy(){}
  })));
 function Fixture(){
  const state=useSyncExternalStore(session.subscribe,session.getSnapshot);
  const [busy,setBusy]=useState(false);
  if(state.status!=='account'||state.cloud.status!=='ready')return createElement('p',null,'Course account unavailable.');
  const cloud=state.cloud;
  return createElement('fieldset',{disabled:busy},createElement(InsightsView,{snapshot:cloud.snapshot,courseSpecReader:reader,courseSpecImporter:importer,
   async checkCoverage(subjectId,spec,record,signal,progress){
    const checked=await requestCourseCoverage(cloud.snapshot,subjectId,spec,record,request,signal,progress);
    if(checked.status==='error')return checked.message;
    if(checked.status==='empty')return 'No remaining supported cards.';
    if(signal.aborted||session.getSnapshot()!==state)return 'Account changed.';
    setBusy(true);try{
     const result=await writer.commit(cloud.revision,current=>signal.aborted?{error:'Cancelled'}:applyCourseCoverage(current,spec,checked.batches));
     return result.status==='saved'?'Coverage saved.':'Coverage not confirmed.';
    }finally{setBusy(false);}
   }}));
 }
 createRoot(container).render(createElement(Fixture));
}


export function mountWordbankAI(container:HTMLElement){
 const writer=createAccountStudyWriter(client,session,localStorage);
 const request=createStudyAiJson({async invoke(name,{body}){
  const response=await fetch('/fixture-'+name,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  return response.ok?{data:await response.json(),error:null}:{data:null,error:{status:response.status}};
 }},session);
 function Fixture(){
  const state=useSyncExternalStore(session.subscribe,session.getSnapshot);
  const [busy,setBusy]=useState(false);
  if(state.status!=='account'||state.cloud.status!=='ready')return createElement('p',null,'Wordbank account unavailable.');
  const cloud=state.cloud;
  return createElement('fieldset',{disabled:busy},createElement(ClassesView,{snapshot:cloud.snapshot,wordbankRequest:request,
   async saveWordbank(command){setBusy(true);try{return (await writer.commit(cloud.revision,current=>applyWordbankCommand(current,command,'2026-12-09'))).status==='saved';}finally{setBusy(false);}},
   async saveEssay(command){setBusy(true);try{return (await writer.commit(cloud.revision,current=>applyEssayMark(current,command,'2026-12-09'))).status==='saved';}finally{setBusy(false);}}
  }));
 }
 createRoot(container).render(createElement(Fixture));
}
