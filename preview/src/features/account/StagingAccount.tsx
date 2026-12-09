import { NativeButton } from '../../ui/native-controls';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { StagingAuthForm, RecoveryPasswordForm } from './StagingAuthForm';
import { createRecoveryFetch, readAuthReturn } from './auth-lifecycle';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { browserStudyConnectivity } from '../../data/study-connectivity.ts';
import { createStudySession } from '../../data/study-session.ts';
import { createAccountStudyWriter, type StudyMutation } from '../../data/account-study-writer.ts';
import { type StudyStateWriteClient } from '../../data/study-state-write.ts';
import { createStudyHistory, type StudyHistoryClient } from '../../data/study-history.ts';
import { createStudySharedCopies, type SharedCopiesClient } from '../../data/study-shared-copies.ts';
import { createAccountPlannerRepository } from '../planner/planner-repository.ts';
import { AssessmentsView } from '../assessments/AssessmentsView';
import { applyResultCommand, applyTopicOutcomeCommand, deleteAssessment } from '../assessments/assessment-model.ts';
import { applyCourseworkCommand } from '../assessments/coursework-model.ts';
import { applyTestCommand } from '../assessments/test-model.ts';
import { applyExamSetup } from '../assessments/exam-setup-model.ts';
import { applyNoteCommand } from '../classes/note-commands.ts';
import { applyEssayMark } from '../classes/essay-marking.ts';
import { applyWordbankCommand } from '../classes/wordbank-commands.ts';
import { applyTopicCommand } from '../classes/class-topic-commands.ts';
import { CaoView } from '../cao/CaoView';
import { applyCourseCommand } from '../cao/cao-records.ts';
import { ClassesView } from '../classes/ClassesView';
import { createCourseSpecReader } from '../classes/course-spec-reader';
import { createCourseSpecImporter } from '../classes/course-spec-importer';
import { requestCourseCoverage,applyCourseCoverage } from '../classes/course-mapping';
import { type CheckCoverage } from '../classes/CourseSpecView';
import { InsightsView } from '../insights/InsightsView';
import { PlannerWorkspace, type PlannerView } from '../planner/PlannerWorkspace.tsx';
import { FlashcardStudy } from '../flashcards/FlashcardStudy.tsx';
import { AccountDraftRecovery } from '../flashcards/AccountDraftRecovery';
import { AccountFlashcardEditor } from '../flashcards/AccountFlashcardEditor.tsx';
import { AccountStudySessions } from '../flashcards/AccountStudySessions.tsx';
import { applyStoredStudyCommand } from '../flashcards/stored-study-commands.ts';
import { createStudyRecovery } from '../../data/study-recovery.ts';
import { createDeckBackupRecovery } from '../../data/study-deck-backup-recovery.ts';
import { GuidedAccountSetup } from './GuidedAccountSetup';
import { AccountProfile } from './AccountProfile';
import { AccountHistoryPanel } from './AccountHistoryPanel.tsx';
import { SharedCopiesPanel } from './SharedCopiesPanel.tsx';
import { downloadStudyBackup } from './download-study-backup.ts';
import { useOfflineDeckEdits } from '../flashcards/use-offline-deck-edits.ts';
import { isOwnedRecording } from '../flashcards/music-file.ts';
import { variant, site } from '../../site.ts';
import { requestAdaptiveBatch,applyGeneratedQuestions } from '../flashcards/adaptive-generation';
import { bankSelection } from '../flashcards/adaptive-bank';
import { createStudyAiJson } from '../../data/study-ai-json';
import MathsHelper from '../assistant/MathsHelper';
import Sparky from '../assistant/Sparky';
import { Closet, ClosetGuest } from '../rewards/Closet';
import { applyClosetCommand } from '../rewards/closet-model';
import { FeatureRequests, FeatureRequestsGuest } from '../feedback/FeatureRequests';
import { createFeatureRequests, type FeatureRequestClient } from '../../data/feature-requests';
import { Community, CommunityGuest } from '../flashcards/Community';
import { PastPapers } from '../papers/PastPapers';
import { createPaperAnswerService, type PaperAnswerClient } from '../../data/paper-answer-service';
import { createStudyCommunity, type CommunityClient } from '../../data/study-community';

import { type StudyAccountConfig } from '../../data/account-config';
import { createLegacyCacheBaseline } from '../../data/legacy-cache-baseline';
import { StudyRecoveryPanel } from './StudyRecoveryPanel';
import { DeviceBackupPanel } from './DeviceBackupPanel';
import { LocalCopyReviewPanel } from './LocalCopyReviewPanel';

const emptyLegacyStorage:Pick<Storage,'getItem'|'setItem'> = { getItem: () => null, setItem:()=>{} };
type Session = ReturnType<typeof createStudySession>;
type RecoveryFetch=ReturnType<typeof createRecoveryFetch>;


export type AccountView='papers'|'assessments'|'planner'|'flashcards'|'review'|'recovery'|'insights'|'classes'|'cao'|'maths'|'sparky'|'community'|'requests'|'closet';
function AccountWorkspace({ client, session, recoveryFetch, storage, config, initialView, plannerView, viewRequest, plannerRequest, mobile=false }: { client: SupabaseClient; session: Session; recoveryFetch:RecoveryFetch; storage:Pick<Storage,'getItem'|'setItem'>; config:StudyAccountConfig; initialView:AccountView; plannerView?:PlannerView;viewRequest:number;plannerRequest:number;mobile?:boolean }) {
  const snapshot = useSyncExternalStore(session.subscribe, session.getSnapshot);
  const production=config.mode==='production';
  const recoveryKey=config.storageKey+':password-recovery';
  const baseline=useMemo(()=>production?createLegacyCacheBaseline(storage):undefined,[production,storage]);
  const writer = useMemo(() => createAccountStudyWriter(client as unknown as StudyStateWriteClient, session,
    storage,baseline), [client, session,storage,baseline]);
  const planner = useMemo(() => createAccountPlannerRepository(session, writer), [session, writer]);
  // The recovery ports validate PostgREST rows and use exact string cursors, including bigint IDs.
  const history = useMemo(() => createStudyHistory(client as unknown as StudyHistoryClient, session), [client, session]);
  const recovery = useMemo(() => createStudyRecovery(session, storage), [session,storage]);
  const deckRecovery = useMemo(() => createDeckBackupRecovery(client as unknown as StudyStateWriteClient, session,
    storage, recovery, history, writer), [client, session, storage,recovery, history, writer]);
  const shared = useMemo(() => createStudySharedCopies(client as unknown as SharedCopiesClient, session, writer), [client, session, writer]);
  const requests=useMemo(()=>createFeatureRequests(client as unknown as FeatureRequestClient,session),[client,session]);
  const community=useMemo(()=>createStudyCommunity(client as unknown as CommunityClient,session,writer),[client,session,writer]);
  const paperAnswers=useMemo(()=>createPaperAnswerService(client as unknown as PaperAnswerClient,session),[client,session]);
  const [paperDirty,setPaperDirty]=useState(false);
  const canLeavePaper=()=>!paperDirty||window.confirm('Leave these unsaved paper answers? Save or export them before continuing if you need them.');
  const [view, setView] = useState<AccountView>(mobile?'flashcards':initialView);
  const [setupTimetable,setSetupTimetable] = useState(false);
  useEffect(()=>{setView(mobile?'flashcards':initialView);setSetupTimetable(false);},[initialView,viewRequest,mobile]);
  useEffect(()=>setSetupTimetable(false),[plannerView,plannerRequest]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [studyStatus, setStudyStatus] = useState<{ owner: string; message: string; reload?: boolean } | null>(null);
  const [studyBusy, setStudyBusy] = useState(false);
  const saving = useRef(false);
  const [selection, setSelection] = useState<{ owner: string; id: string | null } | null>(null);
  const [remoteChange, setRemoteChange] = useState<object | null>(null);
  const account = snapshot.status === 'account' ? snapshot : null;
  const mathsRequest = useMemo(() => createStudyAiJson(client.functions, session), [client, session]);
  const courseSpecReader=useMemo(()=>createCourseSpecReader(client.functions,session),[client,session]);
  const courseSpecImporter=useMemo(()=>createCourseSpecImporter(client,session,courseSpecReader,mathsRequest),[client,session,courseSpecReader,mathsRequest]);
  const cloud = account?.cloud.status === 'ready' && account.cloud.ownerId === account.accountId ? account.cloud : null;
  const drafts = useOfflineDeckEdits(variant === 'jc' ? 'jc' : 'lc', snapshot, cloud);
  const activeOwner = cloud?.ownerId ?? drafts.offline?.ownerId;
  const displayedDecks = cloud?.snapshot ?? drafts.offlineData;
  const deckRevision = cloud?.revision ?? drafts.offline?.revision;

  useEffect(() => {
    if (!cloud) return;
    let active = true;
    let pending: AbortController | null = null;
    async function check() {
      if (!active || pending || !cloud || document.hidden) return;
      const request = new AbortController();
      pending = request;
      try {
        const { data, error } = await client.from('study_state').select('updated_at').eq('user_id', cloud.ownerId)
          .abortSignal(request.signal).maybeSingle();
        if (active && !request.signal.aborted && !error && session.getSnapshot() === account
          && (!data || data.updated_at !== cloud.revision)) setRemoteChange(cloud);
      } catch {
        // A failed check is not evidence that the remote revision changed.
      } finally { pending = null; }
    }
    const timer = window.setInterval(() => { void check(); }, 15000);
    const onFocus = () => { void check(); };
    window.addEventListener('focus', onFocus);
    return () => {
      active = false;
      pending?.abort();
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [account, client, cloud, session]);

  function refresh() {
    if(!canLeavePaper())return;
    setPaperDirty(false);
    if (!writer.refresh()) {
      if (account) setStudyStatus({ owner: account.accountId, message: 'Wait for the current save to finish.' });
      return;
    }
    setStudyStatus(null);
    setRemoteChange(null);
  }

  async function saveStudy(revision: string, change: StudyMutation) {
    if (!account || saving.current) return false;
    saving.current = true;
    setStudyBusy(true);
    setStudyStatus(null);
    const owner = account.accountId;
    try {
      const result = await writer.commit(revision, change);
      if (result.status === 'saved') {
        setStudyStatus({ owner, message: production?'Saved to your study account.':'Saved to your staging account.' });
        return true;
      }
      if (result.status === 'superseded') return false;
      if (result.status === 'unconfirmed' || result.status === 'reload' || result.status === 'conflict') {
        setStudyStatus({ owner, reload: true, message: result.status === 'conflict'
          ? 'The account changed elsewhere. Refresh and review the latest version.'
          : 'The save could not be confirmed. Refresh and check whether it was saved.' });
      } else setStudyStatus({ owner, message: 'message' in result ? result.message : 'Account data is unavailable.' });
      return false;
    } finally { saving.current = false; setStudyBusy(false); }
  }

  const checkCourseCoverage:CheckCoverage=async(subjectId,spec,record,signal,progress)=>{
    if(!cloud||!account)return 'Verified account required.';
    const result=await requestCourseCoverage(cloud.snapshot,subjectId,spec,record,mathsRequest,signal,progress);
    if(result.status==='error')return result.message;
    if(result.status==='empty')return 'No remaining supported cards can be matched in this check.';
    if(signal.aborted||session.getSnapshot()!==account)return 'The account changed or the check was cancelled.';
    progress('Saving verified card mappings…');
    const saved=await saveStudy(cloud.revision,current=>signal.aborted?{error:'Coverage check cancelled.'}:applyCourseCoverage(current,spec,result.batches));
    return saved?'Checked and saved '+result.total+' cards. Run another check if cards remain unchecked.':'Mappings were not confirmed saved. Review the account status.';
  };

  async function initializeAccount() {
    if (!account || saving.current || account.cloud.status !== 'absent') return;
    if (!window.confirm('Create an empty study workspace for this account? Existing saved accounts are never replaced.')) return;
    const owner=account.accountId;
    saving.current=true;
    setStudyBusy(true);
    setStudyStatus(null);
    setMessage('');
    try {
      const result=await writer.initialize();
      if(result.status==='saved') setStudyStatus({owner,message:'Your study workspace is ready.'});
      else if(result.status!=='superseded') setMessage('message' in result?result.message:'Workspace creation could not be confirmed. Refresh account data before trying again.');
    } finally {saving.current=false;setStudyBusy(false);}
  }

  async function changePassword(password:string){
    const baseline=session.getSnapshot(),owner=session.recoveryIdentity();
    if(baseline.status!=='password-recovery'||!owner||busy)return 'The recovery session is unavailable.';
    setBusy(true);setMessage('');
    try{
      const cached=await client.auth.getSession();
      const token=cached.data.session?.access_token;
      if(cached.error||!token||cached.data.session?.user.id!==owner||session.getSnapshot()!==baseline)return 'The recovery session changed. Open the reset link again.';
      const verified=await client.auth.getUser(token);
      if(verified.error||verified.data.user?.id!==owner||session.getSnapshot()!==baseline)return 'The recovery identity could not be verified.';
      const result=await recoveryFetch.bound(token,()=>client.auth.updateUser({password}));
      if(result.error||result.data.user?.id!==owner)return 'The password update could not be confirmed.';
      if(session.getSnapshot()!==baseline)return 'Password updated for the reviewed recovery account. Sign in again.';
      const out=await client.auth.signOut({scope:'local'});
      if(out.error)return 'Password updated. Sign out of this recovery session, then sign in again.';
      try{sessionStorage.removeItem(recoveryKey);}catch{/* The session is signed out. */}
      setMessage('Password updated. Sign in with your new password.');
      return '';
    }catch{return 'The password update could not be confirmed. Reopen the reset link if necessary.';}
    finally{setBusy(false);}
  }

  async function signOut() {
    if(!canLeavePaper())return;
    setPaperDirty(false);
    setBusy(true);
    setMessage('');
    try {
      const { error } = await client.auth.signOut({ scope: 'local' });
      if (error) setMessage('Could not complete sign-out. Try again.');
      else try{sessionStorage.removeItem(recoveryKey);}catch{/* Session is signed out. */}
    } catch {
      setMessage('Could not complete sign-out. Try again.');
    } finally { setBusy(false); }
  }

  const signedIn = snapshot.status === 'account' || snapshot.status === 'account-offline'
    || snapshot.status === 'account-loading' || snapshot.status === 'password-recovery';
  return (
    <>
      {message && <p role="status">{message}</p>}
      {snapshot.status==='guest'&&<StagingAuthForm client={client} mobile={mobile} onBusy={setBusy} production={production} beforeSessionChange={canLeavePaper}/>}
      {snapshot.status==='password-recovery'&&<RecoveryPasswordForm changePassword={changePassword} busy={busy}/>}
      {signedIn && (
        <div className="study-actions">
          <NativeButton type="button" disabled={busy} onClick={() => void signOut()}>{production?'Sign out':'Sign out of staging'}</NativeButton>
          {account && <NativeButton type="button" disabled={busy || studyBusy} onClick={refresh}>Refresh account data</NativeButton>}
        </div>
      )}
      {snapshot.status === 'auth-unavailable' && (
        <>
          <p role="status">{production?'The study session could not be verified.':'The staging session could not be verified.'}</p>
          <NativeButton type="button" onClick={() => session.retryAuth()}>Retry verification</NativeButton>
          <NativeButton type="button" disabled={busy} onClick={() => void signOut()}>{production?'Sign out':'Sign out of staging'}</NativeButton>
        </>
      )}
      {(snapshot.status === 'restoring' || snapshot.status === 'account-loading') && <p role="status">{production?'Verifying your study session…':'Verifying the staging session…'}</p>}
      {(snapshot.status === 'offline' || snapshot.status === 'account-offline') && <p role="status">{production?'Reconnect to view account data.':'Reconnect to view staging account data.'}</p>}
      {account && !cloud && <p role="status">{account.cloud.status === 'absent'
        ? (production?'This account has no saved study data.':'This staging account has no saved study data.') : 'Saved account data is unavailable.'}</p>}
      {account?.cloud.status==='absent'&&<NativeButton type="button" disabled={studyBusy||busy} onClick={()=>void initializeAccount()}>Create empty study workspace</NativeButton>}
      {view==='closet'&&!busy&&!cloud&&<ClosetGuest originalUrl={site.origin}/>}
      {view==='requests'&&!busy&&<FeatureRequests key={account?.accountId??'guest'} service={requests} session={session}/>}
      {view==='community'&&!busy&&<Community service={community} session={session} originalUrl={site.origin}/>}
      {view==='sparky'&&!busy&&<Sparky key={account?.accountId??'guest'} originalUrl={site.origin} {...(account?{request:mathsRequest}:{})} {...(cloud&&!studyBusy&&!studyStatus?.reload&&remoteChange!==cloud?{source:{snapshot:cloud.snapshot,revision:cloud.revision,commit:planner.commit}}:{})}/>}
      {view==='maths'&&!busy&&<MathsHelper key={account?.accountId??'guest'} initialCourse={variant==='jc'?'jc':'lc'} originalUrl={site.origin+'/maths-helper'} {...(account?{request:mathsRequest}:{})}/>}
      {production&&!busy&&<>{account&&<LocalCopyReviewPanel key={account.accountId} account={account} writer={writer} disabled={studyBusy||Boolean(studyStatus?.owner===account.accountId&&studyStatus?.reload)||remoteChange===cloud&&cloud!==null}/>}<StudyRecoveryPanel recovery={recovery} session={session}/><DeviceBackupPanel recovery={recovery} session={session} deckRecovery={deckRecovery}/></>}
      {view==='papers'&&snapshot.status==='guest'&&<PastPapers key="guest" onDirtyChange={setPaperDirty}/>}
      {view==='papers'&&account&&<PastPapers key={account.accountId} account={paperAnswers} onDirtyChange={setPaperDirty}/>}
      {activeOwner && !busy && view!=='papers' && (
        <div key={activeOwner}>
          {cloud && remoteChange === cloud && <p role="status">New account data is available. Refresh to review it.</p>}
          {studyStatus?.owner === activeOwner && <p role="status">{studyStatus.message}</p>}
          {drafts.notice && <p role="status">{drafts.notice}</p>}
          {drafts.unavailable && <p role="status">Saved offline edits could not be read from this browser.</p>}
          {drafts.pending && <div className="flashcard-face">
            <h3>Offline flashcard edits</h3>
            <ul>{drafts.pending.edits.map(edit => <li key={edit.next.id}>{String(edit.next.topic ?? 'Private deck')}</li>)}</ul>
            <div className="study-actions">
              {cloud && <NativeButton type="button" disabled={drafts.working || studyBusy || studyStatus?.reload}
                onClick={() => void drafts.sync(saveStudy)}>Sync offline edits</NativeButton>}
              <NativeButton type="button" onClick={() => downloadStudyBackup(JSON.stringify(drafts.pending), 'studylc-offline-edits.json')}>Download device copy</NativeButton>
              <NativeButton type="button" disabled={drafts.working} onClick={() => {
                if (window.confirm('Discard the offline flashcard edits saved on this device?')) void drafts.discard();
              }}>Discard device copy</NativeButton>
            </div>
          </div>}
          {cloud&&!mobile&&view==='recovery'&&cloud.snapshot.settings.onboarded===true&&<AccountProfile snapshot={cloud.snapshot} revision={cloud.revision} writer={writer} disabled={studyBusy||Boolean(studyStatus?.owner===activeOwner&&studyStatus?.reload)||remoteChange===cloud}/>}
          {cloud&&!mobile&&<GuidedAccountSetup key={cloud.ownerId} snapshot={cloud.snapshot} revision={cloud.revision} writer={writer} disabled={studyBusy||Boolean(studyStatus?.owner===activeOwner&&studyStatus?.reload)||remoteChange===cloud} onSaved={()=>{setStudyStatus({owner:cloud.ownerId,message:'Account setup saved. Build your timetable below.'});setSetupTimetable(true);setView('planner');}}/>}
          <nav className="study-actions workspace-nav" aria-label={production?'Study views':'Staging study views'}>
            {!mobile&&<><NativeButton type="button" disabled={!cloud} aria-pressed={view==='closet'} onClick={()=>setView('closet')}>Sparky’s Closet</NativeButton><NativeButton type="button" aria-pressed={view==='requests'} onClick={()=>setView('requests')}>Feature requests</NativeButton><NativeButton type="button" disabled={!account} aria-pressed={view==='community'} onClick={()=>setView('community')}>Community</NativeButton>
            <NativeButton type="button" disabled={!account} aria-pressed={view==='sparky'} onClick={()=>setView('sparky')}>Sparky</NativeButton>
            <NativeButton type="button" disabled={!account} aria-pressed={view==='maths'} onClick={()=>setView('maths')}>Maths Helper</NativeButton>
            <NativeButton type="button" disabled={!cloud} aria-pressed={view === 'planner'} onClick={() => setView('planner')}>Planner</NativeButton></>}
            <NativeButton type="button" aria-pressed={view === 'flashcards'} onClick={() => setView('flashcards')}>Flashcards</NativeButton>
            <NativeButton type="button" disabled={!cloud} aria-pressed={view === 'review'} onClick={() => setView('review')}>Saved study sessions</NativeButton>
            {!mobile&&<><NativeButton type="button" disabled={!cloud} aria-pressed={view==='assessments'} onClick={()=>setView('assessments')}>Tests and exams</NativeButton>
            {variant==='lc'&&<NativeButton type="button" disabled={!cloud} aria-pressed={view === 'cao'} onClick={()=>setView('cao')}>CAO planner</NativeButton>}
            <NativeButton type="button" disabled={!cloud} aria-pressed={view === 'classes'} onClick={()=>setView('classes')}>Classes</NativeButton>
            <NativeButton type="button" disabled={!cloud} aria-pressed={view === 'insights'} onClick={()=>setView('insights')}>Insights</NativeButton>
            <NativeButton type="button" disabled={!cloud} aria-pressed={view === 'recovery'} onClick={() => setView('recovery')}>Recovery copies</NativeButton></>}
          </nav>
          {view === 'planner' && cloud && <PlannerWorkspace repository={planner} {...(setupTimetable?{initialView:'Timetable' as const}:plannerView?{initialView:plannerView}:{})} viewRequest={plannerRequest}/>}
          {view === 'flashcards' && displayedDecks && deckRevision && <fieldset className="planner-workspace" aria-label="Account flashcards"
            disabled={studyBusy || drafts.working || (cloud
              ? studyStatus?.owner === activeOwner && studyStatus.reload : !drafts.offlineAvailable)}>
            {cloud&&<AccountDraftRecovery key={cloud.ownerId} session={session} writer={writer} snapshot={cloud.snapshot}/>}
            {!mobile&&<AccountFlashcardEditor snapshot={displayedDecks} revision={deckRevision}
              save={cloud ? saveStudy : drafts.saveOffline} offline={!cloud} uploadRecording={cloud ? async (file, duration) => {
                if (session.getSnapshot() !== account) return null;
                const path = cloud.ownerId + '/' + crypto.randomUUID() + '.mp3';
                const { data, error } = await client.storage.from('music-audio').upload(path, file, {
                  contentType: 'audio/mpeg', cacheControl: '0', upsert: false
                });
                return !error && data.path === path && session.getSnapshot() === account
                  ? { audioPath: path, audioName: file.name.slice(0, 200), durationSeconds: duration } : null;
              } : undefined} />}
            <FlashcardStudy mobile={mobile} snapshot={displayedDecks} {...(cloud ? { readRecording: async (path, signal) => {
              if (!isOwnedRecording(path, cloud.ownerId) || session.getSnapshot() !== account) return null;
              const { data, error } = await client.storage.from('music-audio').download(path, {}, { signal, cache: 'no-store' });
              return !error && !signal.aborted && session.getSnapshot() === account ? data : null;
            }, startSavedTest: async (deck, cards) => {
              const sessionId = crypto.randomUUID();
              if (await saveStudy(cloud.revision, current => applyStoredStudyCommand(current, {
                kind: 'start', sessionId, deckId: deck.id, cardIds: cards.map(card => card.id)
              }))) {
                setSelection({ owner: activeOwner, id: sessionId });
                setView('review');
              }
            }, startMixedSavedTest: async (refs,subjectId) => {
              const sessionId=crypto.randomUUID();
              if(await saveStudy(cloud.revision,current=>applyStoredStudyCommand(current,{
                kind:'start-mixed',sessionId,refs,...(subjectId?{subjectId}:{})
              }))){
                setSelection({owner:activeOwner,id:sessionId});
                setView('review');
              }
            }, startBankReview: async (deckIds,mode,subjectId) => {
              const sessionId=crypto.randomUUID();
              if(await saveStudy(cloud.revision,current=>applyStoredStudyCommand(current,{
                kind:'start-bank',sessionId,deckIds,mode,...(subjectId?{subjectId}:{})
              }))){setSelection({owner:activeOwner,id:sessionId});setView('review');}
            }, generateBank:async(deckIds,mode,signal)=>{
              const batch=await requestAdaptiveBatch(cloud.snapshot,deckIds,mode,mathsRequest,signal,variant==='lc'?courseSpecReader:undefined);
              if(batch.status==='error')return batch.message;
              if(session.getSnapshot()!==account)return 'The account changed. No questions were saved.';
              let added=0;
              const saved=await saveStudy(cloud.revision,current=>{
                if(signal.aborted)return {error:'Generation cancelled.'};
                const updated=applyGeneratedQuestions(current,batch.plan,batch.questions);
                if('error' in updated)return updated;
                added=updated.added;
                return {snapshot:updated.snapshot};
              });
              return saved?'Saved '+added+' new AI questions to your question bank.':'Questions were not confirmed saved. Review the account status.';
            }, startSmartReview:async(deckIds,mode,subjectId,signal)=>{
              const existing=bankSelection(cloud.snapshot,{deckIds,mode},Date.now()).length>0;
              const batch=existing?null:await requestAdaptiveBatch(cloud.snapshot,deckIds,mode,mathsRequest,signal,variant==='lc'?courseSpecReader:undefined);
              if(batch?.status==='error')return batch.message;
              if(signal.aborted||session.getSnapshot()!==account)return 'The account changed or generation was cancelled.';
              const sessionId=crypto.randomUUID();
              const saved=await saveStudy(cloud.revision,current=>{
                if(signal.aborted)return {error:'Generation cancelled.'};
                const next=batch?.status==='ready'?applyGeneratedQuestions(current,batch.plan,batch.questions):{snapshot:current};
                if('error' in next)return next;
                return applyStoredStudyCommand(next.snapshot,{kind:'start-bank',sessionId,deckIds,mode,aiFeed:true,...(subjectId?{subjectId}:{})});
              });
              if(saved){setSelection({owner:activeOwner,id:sessionId});setView('review');return 'Smart Test started.';}
              return 'The Smart Test could not be confirmed saved. Review the account status.';
            } } : {})} />
          </fieldset>}
          {view === 'review' && cloud && <fieldset className="planner-workspace" aria-label="Saved account tests"
            disabled={studyBusy || (studyStatus?.owner === activeOwner && studyStatus.reload)}>
            <AccountStudySessions snapshot={cloud.snapshot} revision={cloud.revision} save={saveStudy} request={mathsRequest} courseReader={variant==='lc'?courseSpecReader:undefined} readRecording={async(path,signal)=>{
                if(!isOwnedRecording(path,cloud.ownerId)||session.getSnapshot()!==account)return null;
                const {data,error}=await client.storage.from('music-audio').download(path,{}, {signal,cache:'no-store'});
                return !error&&!signal.aborted&&session.getSnapshot()===account?data:null;
              }}
              selected={selection?.owner === activeOwner ? selection.id : null}
              select={id => setSelection({ owner: activeOwner, id })} />
          </fieldset>}
          {view==='assessments'&&cloud&&<fieldset className="planner-workspace" aria-label="Account assessments" disabled={studyBusy||Boolean(studyStatus?.owner===activeOwner&&studyStatus?.reload)}><AssessmentsView key={cloud.ownerId} snapshot={cloud.snapshot} saveResult={command=>saveStudy(cloud.revision,current=>applyResultCommand(current,command))} saveCoursework={command=>saveStudy(cloud.revision,current=>applyCourseworkCommand(current,command))} saveTest={command=>saveStudy(cloud.revision,current=>applyTestCommand(current,command))} saveTopicOutcome={command=>saveStudy(cloud.revision,current=>applyTopicOutcomeCommand(current,command))} saveExamSetup={command=>saveStudy(cloud.revision,current=>applyExamSetup(current,command))} removeAssessment={id=>saveStudy(cloud.revision,current=>deleteAssessment(current,id))} photoRequest={mathsRequest}/></fieldset>}
          {variant==='lc'&&view==='cao'&&cloud&&<fieldset className="planner-workspace" aria-label="Account CAO planner" disabled={studyBusy||Boolean(studyStatus?.owner===activeOwner&&studyStatus?.reload)}><CaoView key={cloud.ownerId} snapshot={cloud.snapshot} saveCourse={command=>saveStudy(cloud.revision,current=>applyCourseCommand(current,command))}/></fieldset>}
          {view==='classes'&&cloud&&<fieldset className="planner-workspace" aria-label="Account classes" disabled={studyBusy||Boolean(studyStatus?.owner===activeOwner&&studyStatus?.reload)}><ClassesView key={cloud.ownerId} snapshot={cloud.snapshot} wordbankRequest={mathsRequest} saveEssay={command=>saveStudy(cloud.revision,current=>applyEssayMark(current,command))} courseSpecReader={courseSpecReader} courseSpecImporter={courseSpecImporter} checkCoverage={checkCourseCoverage} saveTopic={command=>saveStudy(cloud.revision,current=>applyTopicCommand(current,command))} saveWordbank={command=>saveStudy(cloud.revision,current=>applyWordbankCommand(current,command))} saveNote={command=>saveStudy(cloud.revision,current=>applyNoteCommand(current,command))}/></fieldset>}
          {view==='closet'&&cloud&&<fieldset className="planner-workspace" aria-label="Account closet" disabled={studyBusy||Boolean(studyStatus?.owner===activeOwner&&studyStatus?.reload)||remoteChange===cloud}><Closet key={cloud.ownerId} snapshot={cloud.snapshot} save={command=>saveStudy(cloud.revision,current=>applyClosetCommand(current,command))}/></fieldset>}
          {view==='insights'&&cloud&&<fieldset className="planner-workspace" aria-label="Account insights" disabled={studyBusy||Boolean(studyStatus?.owner===activeOwner&&studyStatus?.reload)}><InsightsView key={cloud.ownerId} snapshot={cloud.snapshot} courseSpecReader={courseSpecReader} courseSpecImporter={courseSpecImporter} checkCoverage={checkCourseCoverage}/></fieldset>}
          {view === 'recovery' && cloud && <>
            <p>Download your current account copy before restoring older work. Recovery adds independent private decks without replacing your existing records.</p>
            <NativeButton type="button" onClick={()=>downloadStudyBackup(JSON.stringify(cloud.snapshot,null,2),'studylc-account-current.json')}>Download current account backup</NativeButton>
            <AccountHistoryPanel history={history} session={session} deckRecovery={deckRecovery} />
            <SharedCopiesPanel service={shared} session={session} />
          </>}
        </div>
      )}
    </>
  );
}

export default function StagingAccount({ config, initialView='planner', plannerView, viewRequest=0, plannerRequest=0, mobile=false }: { config:StudyAccountConfig; initialView?:AccountView; plannerView?:PlannerView;viewRequest?:number;plannerRequest?:number;mobile?:boolean }) {
  const [connection,setConnection]=useState<{client:SupabaseClient;recoveryFetch:RecoveryFetch;recoveryId?:string}|null>(null);
  const [session,setSession]=useState<Session|null>(null);
  const [guestPaperDirty,setGuestPaperDirty]=useState(false);
  const [opening,setOpening]=useState(false),[openError,setOpenError]=useState('');
  const pending=useRef(false);
  const client=connection?.client??null;
  const production=config.mode==='production';
  const recoveryKey=config.storageKey+':password-recovery';
  const storage=useMemo<Pick<Storage,'getItem'|'setItem'>>(()=>production?{
    getItem:key=>window.localStorage.getItem(key),setItem:(key,value)=>window.localStorage.setItem(key,value)
  }:emptyLegacyStorage,[production]);

  async function open(){
    if(pending.current||connection)return;
    if(guestPaperDirty&&!window.confirm('Open the account? Export your unsaved paper draft first if you need it.'))return;
    setGuestPaperDirty(false);
    pending.current=true;setOpening(true);setOpenError('');
    const callback=readAuthReturn(window.location.href);
    try{
      const recoveryFetch=createRecoveryFetch(config.projectUrl,window.fetch.bind(window));
      const client=createClient(config.projectUrl,config.publicKey,{global:{fetch:recoveryFetch.fetch},
        auth:{storageKey:config.storageKey,detectSessionInUrl:false,flowType:'pkce'}});
      let recoveryId:string|undefined;
      if(callback){
        window.history.replaceState(null,'',window.location.pathname);
        if(callback.status!=='code')throw new Error('Invalid callback');
        const result=await client.auth.exchangeCodeForSession(callback.code);
        if(result.error||!result.data.user||!result.data.session)throw new Error('Callback failed');
        const redirectType='redirectType' in result.data?result.data.redirectType:null;
        if(callback.mode==='recovery'||redirectType==='recovery'){
          recoveryId=result.data.user.id;
          try{sessionStorage.setItem(recoveryKey,recoveryId);}catch{/* Keep the current tab locked even if persistence is unavailable. */}
        }
      }else{
        let marker:string|null=null;
        try{marker=sessionStorage.getItem(recoveryKey);}catch{/* Storage is unavailable. */}
        if(marker){
          const current=await client.auth.getSession();
          if(!current.error&&current.data.session?.user.id===marker)recoveryId=marker;
          else if(!current.error)sessionStorage.removeItem(recoveryKey);
          else throw new Error('Recovery session unavailable');
        }
      }
      setConnection({client,recoveryFetch,...(recoveryId?{recoveryId}:{})});
    }catch{
      setOpenError('The account session could not be opened. If this was an email or Google link, request a new link and open it in the same browser.');
    }finally{pending.current=false;setOpening(false);}
  }

  useEffect(()=>{
    if(production||readAuthReturn(window.location.href))void open();
  },[]);

  useEffect(() => {
    if (!connection) return;
    const next = createStudySession(connection.client as unknown as Parameters<typeof createStudySession>[0],
      storage, browserStudyConnectivity(window),connection.recoveryId);
    setSession(next);
    return () => next.close();
  }, [connection,storage]);


  return (
    <section className="study-panel" aria-labelledby="staging-account">
      <h2 id="staging-account" >{production?'Your study account':'Staging account'}</h2>
      <p>{production?'This release candidate opens the existing study account. Unsynced browser copies are protected from overwrite.':'Use a disposable staging account to open and edit supported study data. This does not connect to your production account.'}</p>
      {openError&&<p role="alert">{openError}</p>}
      {client && session && connection ? <AccountWorkspace client={client} session={session} recoveryFetch={connection.recoveryFetch} storage={storage} config={config} initialView={initialView} viewRequest={viewRequest} plannerRequest={plannerRequest} mobile={mobile} {...(plannerView?{plannerView}:{})}/>
        : client||opening ? <p role="status">{production?'Opening your study session…':'Opening the staging session…'}</p> : (
          <NativeButton type="button" onClick={()=>void open()}>{production?'Open study account':'Open staging account'}</NativeButton>
        )}
      {!client&&initialView==='papers'&&!opening&&<PastPapers onDirtyChange={setGuestPaperDirty}/>}
      {!client&&initialView==='closet'&&<ClosetGuest originalUrl={site.origin}/>}
      {!client&&initialView==='requests'&&<FeatureRequestsGuest originalUrl={site.origin}/>}
      {!client&&initialView==='community'&&<CommunityGuest originalUrl={site.origin}/>}
      {!client&&initialView==='sparky'&&<Sparky originalUrl={site.origin}/>}
      {!client&&initialView==='maths'&&<MathsHelper initialCourse={variant==='jc'?'jc':'lc'} originalUrl={site.origin+'/maths-helper'}/>}
    </section>
  );
}
