import {PracticeServices,TopicPractice} from '../papers/TopicPractice';
import {GoogleBackgroundPanel} from './GoogleBackgroundPanel';
import {useGoogleBackground} from './use-google-background';
import {applyBackgroundGoogle} from './google-background-model';
import {GoogleTasksSync} from './GoogleTasksSync';
import {applyGoogleTaskCompletion} from './google-tasks-sync';
import {GoogleClassroomGrades} from './GoogleClassroomGrades';
import {applyGoogleGradeChanges} from './google-grades';
import {GoogleCalendarExport} from './GoogleCalendarExport';
import {GoogleImportPanel} from './GoogleImportPanel';
import {applyGoogleImport} from './google-import';
import {SettingsHelp} from './SettingsHelp';
import {folderSubjects} from '../flashcards/folder-commands';
import {SettingsProfile,StudyPreferencesSettings,StudyPreferencesDialog,settingsProfileForm} from './SettingsProfile';
import {SettingsDialog} from './SettingsDialog';
import {MotionSetting} from '../../motion/MotionSetting';
import {SettingsSection} from './SettingsSection';
import {createAccountActivity,accountViewEvent,plannerViewEvent,plannerSaveEvent} from '../../data/account-activity';
import {SocialNotifications,emptySocialBadges,type SocialBadgeState} from './SocialNotifications';
import {StudyNotifications} from './StudyNotifications';
import {readAccountAppearance,type AccountAppearance} from './account-appearance';
import {createAnnouncements,dismissAnnouncement,applyAnnouncementAction} from '../../data/announcements';
import {Announcements} from './Announcements';
import {AdminWorkspace} from './AdminWorkspace';
import {spotifyReleaseEnabled,type SpotifyReturn} from '../../data/spotify-auth';
import {SpotifyConnectionPanel} from './SpotifyConnectionPanel';
import {createPortal} from 'react-dom';
import { NativeButton } from '../../ui/native-controls';
import { lazy, Suspense, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { StagingAuthForm, RecoveryPasswordForm } from './StagingAuthForm';
import { createRecoveryFetch, readAuthReturn, readLegacyAuthReturn, createRecoveryLock, recoveryOwner, runExclusiveRecovery } from './auth-lifecycle';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { browserStudyConnectivity } from '../../data/study-connectivity.ts';
import { createStudySession } from '../../data/study-session.ts';
import { createAccountStudyWriter, type StudyMutation } from '../../data/account-study-writer.ts';
import { type StudyStateWriteClient } from '../../data/study-state-write.ts';
import { createStudyHistory, type StudyHistoryClient } from '../../data/study-history.ts';
import { createStudySharedCopies, type SharedCopiesClient } from '../../data/study-shared-copies.ts';
import { createAccountPlannerRepository } from '../planner/planner-repository.ts';
import { AssessmentsView } from '../assessments/AssessmentsView';
import {applyHistoricalResults} from '../assessments/historical-results';
import {applyMarkedExamImport} from '../assessments/marked-exam-model';
import { applyResultCommand, applyTopicOutcomeCommand, deleteAssessment } from '../assessments/assessment-model.ts';
import { applyCourseworkCommand } from '../assessments/coursework-model.ts';
import { applyTestCommand } from '../assessments/test-model.ts';
import { applyExamSetup } from '../assessments/exam-setup-model.ts';
import { Games } from '../games/Games';
import { applyGameProgressCommand } from '../games/game-progress';
import { applyNoteCommand } from '../classes/note-commands.ts';
import { applyEssayMark } from '../classes/essay-marking.ts';
import { applyWordbankCommand } from '../classes/wordbank-commands.ts';
import { applyTopicCommand } from '../classes/class-topic-commands.ts';
import { CaoView } from '../cao/CaoView';
import { applyCourseCommand } from '../cao/cao-records.ts';
import { ClassesView } from '../classes/ClassesView';
import {StudyRecordSearch} from '../../parity/StudyRecordSearch';
import type {StudySearchRecord} from '../../parity/study-record-search';
import {StudyRecordTarget} from '../../parity/StudyRecordTarget';
import {TimetableDialog} from '../planner/TimetableDialog';
import {applyDuplicateClassCleanup} from '../classes/duplicate-classes';
import type {NotebookMathsDraft} from '../classes/NotebookOutput';
import {lookupNotebookNote} from '../classes/notebook-blocks';
import { createCourseSpecReader } from '../classes/course-spec-reader';
import { createCourseSpecImporter } from '../classes/course-spec-importer';
import { requestCourseCoverage,applyCourseCoverage } from '../classes/course-mapping';
import { type CheckCoverage } from '../classes/CourseSpecView';
import { InsightsView } from '../insights/InsightsView';
import { PlannerWorkspace, type PlannerView, type SavePlanner } from '../planner/PlannerWorkspace.tsx';
import {StudyMode} from '../planner/StudyMode';
import {studyCheckpointKey} from '../learning/study-checkpoint';
import {EmbeddedSmartReview} from '../learning/EmbeddedSmartReview';
import {GuidedFlashcardActivity} from '../learning/GuidedFlashcardActivity';
import {readReviewSummary} from '../flashcards/review-summary';
import {previewStudyPlan} from '../planner/study-plan-generation';
import {readPlannerData} from '../planner/backup-planner';
import {applyPlannerCommand} from '../planner/planner-commands';
import { FlashcardStudy } from '../flashcards/FlashcardStudy.tsx';
import { AccountDraftRecovery } from '../flashcards/AccountDraftRecovery';
import {DesktopFlashcards, type DeckEditorRequest} from '../flashcards/DesktopFlashcards';
import {GeneratedCards} from '../flashcards/GeneratedCards';
import {ShareDeck, ImportSharedDeck, createDeckShareCode, readSharedDeck} from '../flashcards/DeckSharing';
import {importCommunityDeck, publicDeckDraft, setDeckCommunityVisibility} from '../flashcards/community-model';
import {readMusicAnalysis,validMusicExtract} from '../flashcards/music-analysis';
import { AccountFlashcardEditor } from '../flashcards/AccountFlashcardEditor.tsx';
import { MobileFlashcardWorkspace } from '../mobile/MobileFlashcardWorkspace';
import { useMobileDraftGuard } from '../mobile/use-mobile-draft-guard';
import { AccountStudySessions } from '../flashcards/AccountStudySessions.tsx';
import { applyStoredStudyCommand,backgroundReview } from '../flashcards/stored-study-commands.ts';
import {reviewScopeKind} from '../flashcards/background-review.ts';
import { createStudyRecovery,sameStudyData } from '../../data/study-recovery.ts';
import { createDeckBackupRecovery } from '../../data/study-deck-backup-recovery.ts';
import { GuidedAccountSetup } from './GuidedAccountSetup';
import {LegacySetupAssistant} from './LegacySetupAssistant';
import { AccountProfile } from './AccountProfile';
import { SchoolChoicePanel } from './SchoolChoicePanel';
import { SchoolYearPanel } from './SchoolYearPanel';
import {LegacyPrivacy} from '../../parity/LegacyLanding';
import {WorkspaceMaintenancePanel} from './WorkspaceMaintenancePanel';
import { AccountPreferencesPanel,AccountPlanningModePanel,LegacyAccountPreferencesPanel } from './AccountPreferencesPanel';
import { AccountConnectionsPanel } from './AccountConnectionsPanel';
import { createStudyUltimateOnline } from '../../data/study-game-online.ts';
import { createStudyChat } from '../../data/study-chat.ts';
import { ChatWorkspace } from '../chat/ChatWorkspace';
import { createAccountConnections } from '../../data/account-connections.ts';
import { AccountHistoryPanel } from './AccountHistoryPanel.tsx';
import { SharedCopiesPanel } from './SharedCopiesPanel.tsx';
import { downloadStudyBackup } from './download-study-backup.ts';
import { useOfflineDeckEdits } from '../flashcards/use-offline-deck-edits.ts';
import { isOwnedRecording } from '../flashcards/music-file.ts';
import { variant, site } from '../../site.ts';
import {ParityContext,initialIdentity} from '../../parity/presentation';
import { requestAdaptiveBatch,applyGeneratedQuestions } from '../flashcards/adaptive-generation';
import { bankSelection,isAdaptiveReview } from '../flashcards/adaptive-bank';
import { readLegacyReviewSessions } from '../flashcards/legacy-review-sessions';
import { createStudyAiJson } from '../../data/study-ai-json';
import MathsHelper from '../assistant/MathsHelper';
import Sparky from '../assistant/Sparky';
import {applyAssistantTool} from '../assistant/assistant-tools';
import {SparkyDock} from '../assistant/SparkyDock';
import { Closet, ClosetGuest } from '../rewards/Closet';
import { applyClosetCommand } from '../rewards/closet-model';
import { FeatureRequests, FeatureRequestsGuest } from '../feedback/FeatureRequests';
import { createFeatureRequests, type FeatureRequestClient } from '../../data/feature-requests';
import { Community, CommunityGuest } from '../flashcards/Community';
import {applyPaperResult} from '../papers/paper-results.ts';
import type {PracticeSection} from '../../workspace-navigation';
import {readLegacyPaperDevice,readLegacyPaperRecents} from '../../data/legacy-paper-device';
import {applyPrepProjectCommand} from '../exam-prep/prep-projects';
import {applyExamPrepCommand,type ExamPrepCommand} from '../exam-prep/exam-prep-history.ts';
import {applyMockCommand} from '../papers/mock-commands.ts';
import { PastPapers } from '../papers/PastPapers';
import {PracticeStoreReportContext} from '../practice/practice';
import {createAiPaperCloud} from '../papers/generated-exam-cloud';
import { createPaperAnswerService, type PaperAnswerClient } from '../../data/paper-answer-service';
import { createStudyCommunity, type CommunityClient } from '../../data/study-community';

import { type StudyAccountConfig } from '../../data/account-config';
import { createLegacyCacheBaseline } from '../../data/legacy-cache-baseline';
import { StudyRecoveryPanel } from './StudyRecoveryPanel';
import { DeviceBackupPanel } from './DeviceBackupPanel';
import { LocalCopyReviewPanel } from './LocalCopyReviewPanel';
import { ForeignCachePanel } from './ForeignCachePanel';
import { FileBackupPanel } from './FileBackupPanel';
import {MaterialContext,type MaterialServices} from '../materials/MaterialServices';
import {createMaterialFileStore} from '../materials/material-files';
import type {PracticeRequest} from '../study/session-plan';

const LegacyWorkspaceDemo=lazy(()=>import('./LegacyWorkspaceDemo').then(module=>({default:module.LegacyWorkspaceDemo})));
const AccountFormulaBook=variant==='lc'?lazy(()=>import('../formula/FormulaBook')):null;
const emptyLegacyStorage:Pick<Storage,'getItem'|'setItem'> = { getItem: () => null, setItem:()=>{} };
type Session = ReturnType<typeof createStudySession>;
type RecoveryFetch=ReturnType<typeof createRecoveryFetch>;


export type AccountView='settings'|'papers'|'assessments'|'planner'|'flashcards'|'review'|'recovery'|'insights'|'classes'|'cao'|'maths'|'sparky'|'community'|'requests'|'closet'|'games'|'formula'|'chat'|'tools';
function AccountWorkspace({ client, session, recoveryFetch, storage, config, initialView, plannerView, viewRequest, plannerRequest, practiceSection,recoveryCurrent, finishRecovery, onPendingChange, onNotebookMaths, onOpenGuidedStudy, onAppearanceChange, onStudyFocusChange, spotifyReturn=null, mobile=false,adminOpen=false,onCloseAdmin }: { spotifyReturn?:SpotifyReturn|null;client: SupabaseClient; session: Session; recoveryFetch:RecoveryFetch; storage:Pick<Storage,'getItem'|'setItem'>; config:StudyAccountConfig; initialView:AccountView; practiceSection?:PracticeSection|null|undefined;plannerView?:PlannerView;viewRequest:number;plannerRequest:number;recoveryCurrent:()=>boolean;finishRecovery:()=>boolean;onPendingChange?:((pending:boolean)=>void)|undefined;onNotebookMaths?:(()=>void)|undefined;onOpenGuidedStudy?:(()=>boolean)|undefined;onAppearanceChange?:((appearance:AccountAppearance|null)=>void)|undefined;onStudyFocusChange?:((active:boolean)=>void)|undefined;mobile?:boolean;adminOpen?:boolean;onCloseAdmin?:(()=>void)|undefined }) {
  const snapshot = useSyncExternalStore(session.subscribe, session.getSnapshot);
  const presentation=useContext(ParityContext);
  const settingsDialog=!!presentation?.settingsOpen&&!mobile;
  const reportIdentity=presentation?.reportIdentity;
  const production=config.mode==='production';
  const baseline=useMemo(()=>production?createLegacyCacheBaseline(storage):undefined,[production,storage]);
  const writer = useMemo(() => createAccountStudyWriter(client as unknown as StudyStateWriteClient, session,
    storage,baseline,production), [client, session,storage,baseline,production]);
  const activity=useMemo(()=>createAccountActivity(client.auth,session,config,recoveryFetch.fetch),[client,session,config,recoveryFetch]);
  const adminActive=useRef(adminOpen);adminActive.current=adminOpen;
  const record=useCallback((event:string|undefined)=>{
    const current=session.getSnapshot();
    if(event&&!adminActive.current&&current.status==='account'&&current.cloud.status==='ready')void activity.record(current.accountId,event);
  },[activity,session]);
  const planner = useMemo(() => createAccountPlannerRepository(session, writer,kind=>record(plannerSaveEvent(kind))), [session, writer,record]);
  // The recovery ports validate PostgREST rows and use exact string cursors, including bigint IDs.
  const history = useMemo(() => createStudyHistory(client as unknown as StudyHistoryClient, session), [client, session]);
  const recovery = useMemo(() => createStudyRecovery(session, storage), [session,storage]);
  const deckRecovery = useMemo(() => createDeckBackupRecovery(client as unknown as StudyStateWriteClient, session,
    storage, recovery, history, writer), [client, session, storage,recovery, history, writer]);
  const shared = useMemo(() => createStudySharedCopies(client as unknown as SharedCopiesClient, session, writer), [client, session, writer]);
  const requests=useMemo(()=>createFeatureRequests(client as unknown as FeatureRequestClient,session),[client,session]);
  const community=useMemo(()=>createStudyCommunity(client as unknown as CommunityClient,session,writer),[client,session,writer]);
  const connections=useMemo(()=>createAccountConnections(client.auth,session,config,recoveryFetch.fetch),[client,session,config,recoveryFetch]);
  const announcementReader=useMemo(()=>createAnnouncements(client.auth,session,config,recoveryFetch.fetch),[client,session,config,recoveryFetch]);
  const chat=useMemo(()=>createStudyChat(client.auth,session,config,recoveryFetch.fetch),[client,session,config,recoveryFetch]);
  const [chatPending,setChatPending]=useState(false);
  const [privacyOpen,setPrivacyOpen]=useState(false);
  const [searchTarget,setSearchTarget]=useState<{owner:string;record:StudySearchRecord}|null>(null);
  const [inlineProfilePending,setInlineProfilePending]=useState(false),[studyPrefsPending,setStudyPrefsPending]=useState(false);
  const [profilePending,setProfilePending]=useState(false),[schoolPending,setSchoolPending]=useState(false),[yearPending,setYearPending]=useState(false),[setupPending,setSetupPending]=useState(false),[appearancePending,setAppearancePending]=useState(false),[planningPending,setPlanningPending]=useState(false),[maintenancePending,setMaintenancePending]=useState(false);
  const paperAnswers=useMemo(()=>createPaperAnswerService(client as unknown as PaperAnswerClient,session),[client,session]);
   const aiPaperCloud=useMemo(()=>snapshot.status==='account'?createAiPaperCloud(client,session,snapshot.accountId):undefined,[client,session,snapshot.status,snapshot.status==='account'?snapshot.accountId:null]);
  const [paperDirty,setPaperDirty]=useState(false),[gradePending,setGradePending]=useState(false),[markingPending,setMarkingPending]=useState(false),[mockPending,setMockPending]=useState(false),[practicePending,setPracticePending]=useState(false),[sparkyPending,setSparkyPending]=useState(false),[generatedPending,setGeneratedPending]=useState(false),[communityPending,setCommunityPending]=useState(false),[tutorPending,setTutorPending]=useState(false),[prepProjectPending,setPrepProjectPending]=useState(false),[coursePending,setCoursePending]=useState(false);
  const [languagePending,setLanguagePending]=useState(false);
  const [desktopFlashcardPending,setDesktopFlashcardPending]=useState(false);
  const [gamePending,setGamePending]=useState(false),[notebookPending,setNotebookPending]=useState(false),[plannerPending,setPlannerPending]=useState(false);
  const [notebookMaths,setNotebookMaths]=useState<{owner:string;id:string;draft:NotebookMathsDraft}|null>(null);
  const canLeavePaper=()=>!paperDirty||window.confirm('Leave these unsaved paper answers? Save or export them before continuing if you need them.');
  const [view, setView] = useState<AccountView>(mobile?'flashcards':initialView);
  const [activeChatRoom,setActiveChatRoom]=useState<string|null>(null);
  const [socialBadges,setSocialBadges]=useState<SocialBadgeState>(emptySocialBadges);
  const reportSocialBadges=presentation?.reportSocialBadges;
  const receiveSocialBadges=useCallback((value:SocialBadgeState)=>{setSocialBadges(value);reportSocialBadges?.({chat:value.roomIds.length+value.chatInvites,games:value.games});},[reportSocialBadges]);
  const [mobileTool,setMobileTool]=useState<'study'|'edit'|'recover'>('study');
  const [setupTimetable,setSetupTimetable] = useState(false);
  const [setupPeriods,setSetupPeriods]=useState<string|null>(null);
  const [demo,setDemo]=useState<{owner:string;chapter:string;onboarding:boolean}|null>(null);
  const [setupWelcomeRequest,setSetupWelcomeRequest]=useState(0),[setupPhotoRequest,setSetupPhotoRequest]=useState(0),[setupPrefsOpen,setSetupPrefsOpen]=useState(false);

  const [setupGuided,setSetupGuided]=useState(false),[guidedVisible,setGuidedVisible]=useState(false),[guidedActive,setGuidedActive]=useState(false),[practice,setPractice]=useState<{owner:string;request:PracticeRequest}>();
  useEffect(()=>{setSetupGuided(false);setGuidedVisible(false);},[initialView,viewRequest,plannerView,plannerRequest,mobile]);
  useEffect(()=>{setView(mobile?'flashcards':initialView);setSetupTimetable(false);setSetupPeriods(null);},[initialView,viewRequest,mobile]);
  useEffect(()=>setSetupTimetable(false),[plannerView,plannerRequest]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [studyStatus, setStudyStatus] = useState<{ owner: string; message: string; reload?: boolean } | null>(null);
  const [studyBusy, setStudyBusy] = useState(false);
  const saving = useRef(false);
  const [importedDeck,setImportedDeck]=useState<{owner:string;id:string;subjectId:string}|null>(null);
  const [selection, setSelection] = useState<{ owner: string; id: string | null } | null>(null);
  const [remoteChange, setRemoteChange] = useState<object | null>(null);
  const account = snapshot.status === 'account' ? snapshot : null;
  const [spotifyHost]=useState(()=>document.createElement('div'));
  const spotifyHome=useRef<HTMLDivElement|null>(null);
  const mountSpotifyHome=useCallback((node:HTMLDivElement|null)=>{spotifyHome.current=node;if(node&&!spotifyHost.isConnected)node.appendChild(spotifyHost);},[spotifyHost]);
  const mountStudySpotify=useCallback((node:HTMLDivElement|null)=>{if(node)node.appendChild(spotifyHost);else spotifyHome.current?.appendChild(spotifyHost);},[spotifyHost]);
  const spotifyEnabled=spotifyReleaseEnabled({approved:import.meta.env.VITE_STUDY_SPOTIFY_APPROVED==='1',production,origin:window.location.origin});
  const mathsRequest = useMemo(() => createStudyAiJson(client.functions, session), [client, session]);
  const courseSpecReader=useMemo(()=>createCourseSpecReader(client.functions,session),[client,session]);
  const courseSpecImporter=useMemo(()=>createCourseSpecImporter(client,session,courseSpecReader,mathsRequest),[client,session,courseSpecReader,mathsRequest]);
  const gameOnline=useMemo(()=>account?createStudyUltimateOnline(client.auth,session,config,recoveryFetch.fetch,account.accountId,writer):undefined,[account?.accountId,client,session,config,recoveryFetch,writer]);
  const selectedSearch=searchTarget?.owner===account?.accountId?searchTarget?.record:null;
  useEffect(()=>{setSearchTarget(null);},[account?.accountId,initialView,viewRequest]);
  useEffect(()=>{setSetupWelcomeRequest(0);setSetupPhotoRequest(0);setSetupPrefsOpen(false);},[account?.accountId]);
  const closeSearchTarget=useCallback(()=>setSearchTarget(null),[]);
  const cloud = account?.cloud.status === 'ready' && account.cloud.ownerId === account.accountId ? account.cloud : null;
  useEffect(()=>{
    if(!reportIdentity)return;
    const status=snapshot.status==='account'||snapshot.status==='account-offline'?'account':snapshot.status==='guest'?'guest':snapshot.status==='password-recovery'?'recovery':snapshot.status==='restoring'||snapshot.status==='account-loading'?'loading':'unavailable';
    const rawSubjects=cloud?.snapshot.subjects;
    const subjectNames=Array.isArray(rawSubjects)?rawSubjects.slice(0,200).flatMap(subject=>{
      if(!subject||typeof subject!=='object'||Array.isArray(subject)||subject.active===false||typeof subject.name!=='string')return [];
      return [subject.name.slice(0,160)];
    }):[];
    reportIdentity({status,subjectNames,yearGroup:typeof cloud?.snapshot.settings.yearGroup==='string'?cloud.snapshot.settings.yearGroup:'',firstName:typeof cloud?.snapshot.settings.firstName==='string'?cloud.snapshot.settings.firstName:''});
  },[reportIdentity,snapshot.status,cloud]);
  const reportPractice=useContext(PracticeStoreReportContext),practiceOwner=cloud?.ownerId;
  useEffect(()=>{
    if(!practiceOwner)return;
    reportPractice({owner:practiceOwner,repository:planner,ai:mathsRequest,snapshot:async()=>{
      const current=session.getSnapshot();
      return current.status==='account'&&current.accountId===practiceOwner&&current.cloud.status==='ready'?current.cloud.snapshot:null;
    }});
    return()=>reportPractice(null);
  },[reportPractice,practiceOwner,planner,mathsRequest,session]);
  const lastActivity=useRef<{owner:string;event:string}|null>(null);
  const recordView=useCallback((event:string|undefined)=>{
    const current=session.getSnapshot();if(!event||adminActive.current||current.status!=='account'||current.cloud.status!=='ready')return;
    if(lastActivity.current?.owner===current.accountId&&lastActivity.current.event===event)return;
    lastActivity.current={owner:current.accountId,event};record(event);
  },[record,session]);
  // The full-screen study overlay is independent of the planner tab in the native shell.
  // Repository notifications after saving a response can re-report the underlying tab.
  // Only an explicit navigation request or the study controls should close the overlay.
  const nativeStudyShell=!!presentation;
  const recordPlannerView=useCallback((view:PlannerView)=>{if(view==='Focus timer')setGuidedVisible(true);else if(!nativeStudyShell)setGuidedVisible(false);recordView(plannerViewEvent(view));},[recordView,nativeStudyShell]);
  useEffect(()=>{if(!cloud){lastActivity.current=null;return;}if(view!=='planner'&&!adminOpen)recordView(accountViewEvent(view));},[view,cloud?.ownerId,adminOpen,recordView]);
  useLayoutEffect(()=>{
    onAppearanceChange?.(cloud?readAccountAppearance(cloud.snapshot):null);
    return ()=>onAppearanceChange?.(null);
  },[cloud,onAppearanceChange]);
  const mathsDraft=account&&notebookMaths?.owner===account.accountId?notebookMaths:null;
  useEffect(()=>{if(notebookMaths&&(view!=='maths'||!account||notebookMaths.owner!==account.accountId))setNotebookMaths(null);},[view,account,notebookMaths]);
  function handoffNotebookMaths(draft:NotebookMathsDraft){
    if(!account||!cloud||session.getSnapshot()!==account||view!=='classes'||studyBusy||!canLeaveAccountWork(true)||!canLeavePaper()||!lookupNotebookNote(cloud.snapshot,draft.subjectId,draft.noteId))throw Error('The saved note or verified account changed. Prepare the question again.');
    if(!draft.question.trim()||draft.question.length>6000||draft.image&&(draft.image.type!=='image/jpeg'||draft.image.size>8000000))throw Error('Choose a supported question crop.');
    setNotebookMaths({owner:cloud.ownerId,id:crypto.randomUUID(),draft});
    setView('maths');onNotebookMaths?.();
  }
  const drafts = useOfflineDeckEdits(variant === 'jc' ? 'jc' : 'lc', snapshot, cloud);
  const activeOwner = cloud?.ownerId ?? drafts.offline?.ownerId;
  const displayedDecks = cloud?.snapshot ?? drafts.offlineData;
  const focusCallback=cloud?.snapshot.settings.flashcardFocusMode===true?onStudyFocusChange:undefined;
  useLayoutEffect(()=>{setMobileTool('study');},[activeOwner,view]);
  const deckRevision = cloud?.revision ?? drafts.offline?.revision;
  const {guard:mobileDraft,status:mobileDraftStatus}=useMobileDraftGuard(mobile?activeOwner:undefined);
  const mobileDraftPending=mobile&&(mobileDraftStatus.dirty||mobileDraftStatus.saving);
  const otherPending=!!selectedSearch||desktopFlashcardPending||plannerPending||profilePending||inlineProfilePending||studyPrefsPending||schoolPending||yearPending||setupPending||appearancePending||planningPending||maintenancePending||mobileDraftPending||gamePending||notebookPending||languagePending||paperDirty||chatPending||gradePending||markingPending||mockPending||practicePending||generatedPending||communityPending||tutorPending||prepProjectPending||coursePending;
  const protectedPending=otherPending||sparkyPending;
  useEffect(()=>{onPendingChange?.(protectedPending);},[protectedPending,onPendingChange]);
  useEffect(()=>()=>onPendingChange?.(false),[onPendingChange]);
  function canLeaveAccountWork(allowNotebookCrop=false){
    if(desktopFlashcardPending){setMessage('Keep the unfinished flashcard form open or export it before continuing.');return false;}
    if(profilePending||inlineProfilePending||studyPrefsPending||schoolPending||yearPending||setupPending||appearancePending||planningPending||maintenancePending){setMessage('Save or cancel the open account settings before continuing.');return false;}
    if(prepProjectPending){setMessage('Save or discard the coursework project draft before continuing.');return false;}
    if(tutorPending){setMessage('Cancel or finish the deck tutoring request before continuing.');return false;}
    if(communityPending){setMessage('Finish the current Community operation before continuing.');return false;}
    if(generatedPending){setMessage('Save or discard the generated flashcard draft before continuing.');return false;}
    if(sparkyPending){setMessage('Confirm or discard the open Sparky proposal before continuing.');return false;}
    if(coursePending){setMessage('Save or discard the reviewed course specification before continuing.');return false;}
    if(practicePending){setMessage('Save or discard the unfinished practice entry before continuing.');return false;}
    if(mockPending){setMessage('Wait for the current mock save to finish.');return false;}
    if(markingPending){setMessage('Clear the open AI marking form before continuing.');return false;}
    if(plannerPending){setMessage('Save or cancel the open planner form before continuing.');return false;}
    if(gradePending){setMessage('Save or cancel the open assessment or grade draft before continuing.');return false;}
    if(chatPending){setMessage('Finish or discard the current chat changes before continuing.');return false;}
    if(gamePending||(!allowNotebookCrop&&notebookPending)||languagePending){setMessage('Save or cancel the open notebook, language or game changes before continuing.');return false;}
    return canLeaveMobileEditor();
  }
  function chooseView(next:AccountView){
    if(next===view)return;
    if(!canLeaveAccountWork()||!canLeavePaper())return;
    setPaperDirty(false);setMessage('');setView(next);
  }
  function canLeaveMobileEditor(){
    const status=mobileDraft.getSnapshot();
    if(!mobile||(!status.dirty&&!status.saving))return true;
    setMessage(status.saving?'Keep the flashcard workspace open until the save finishes.':'Save or cancel the open flashcard form before continuing.');
    return false;
  }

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
    if(guidedActive){setMessage('Finish or discard the active guided study session before refreshing account data.');return;}
    if(!canLeaveAccountWork()||!canLeavePaper())return;
    setPaperDirty(false);
    if (!writer.refresh()) {
      if (account) setStudyStatus({ owner: account.accountId, message: 'Wait for the current save to finish.' });
      return;
    }
    setStudyStatus(null);
    setRemoteChange(null);
  }

  async function saveStudy(revision: string, change: StudyMutation) {
    if (!account || session.getSnapshot()!==account || saving.current || studyStatus?.owner===account.accountId&&studyStatus.reload) return false;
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

  // Refresh in the background only when no editor, save or study session can
  // be interrupted. A known remote change still blocks writes while editing.
  useEffect(()=>{
    if(!production||!cloud||!account||remoteChange!==cloud||busy||studyBusy||protectedPending||guidedActive||adminOpen||studyStatus?.reload||drafts.working||writer.isBusy()||session.getSnapshot()!==account)return;
    if(writer.refresh())setRemoteChange(null);
  },[production,cloud,account,remoteChange,busy,studyBusy,protectedPending,guidedActive,adminOpen,studyStatus?.reload,drafts.working,writer,session]);

  // The offline deck journal already checks the original per-deck baseline
  // and uses compare-and-swap on both the server and the local journal.
  // Try once per owner/draft/revision; genuine conflicts keep both copies.
  const automaticDeckAttempt=useRef<string|null>(null);
  useEffect(()=>{
    if(!production||!cloud||!account||!drafts.pending||drafts.working||busy||studyBusy||protectedPending||guidedActive||adminOpen||studyStatus?.reload||remoteChange===cloud||writer.isBusy()||session.getSnapshot()!==account)return;
    const key=JSON.stringify([cloud.ownerId,drafts.pending.id,cloud.revision]);
    if(automaticDeckAttempt.current===key)return;
    automaticDeckAttempt.current=key;
    void drafts.sync(saveStudy);
  },[production,cloud,account,drafts.pending,drafts.working,busy,studyBusy,protectedPending,guidedActive,adminOpen,studyStatus?.reload,remoteChange,writer,session,drafts.sync,saveStudy]);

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
    if(baseline.status!=='password-recovery'||!owner||busy||!recoveryCurrent())return 'The recovery session is unavailable.';
    setBusy(true);setMessage('');
    try{
      const cached=await client.auth.getSession();
      const token=cached.data.session?.access_token;
      if(cached.error||!token||cached.data.session?.user.id!==owner||session.getSnapshot()!==baseline)return 'The recovery session changed. Open the reset link again.';
      const verified=await client.auth.getUser(token);
      if(verified.error||verified.data.user?.id!==owner||session.getSnapshot()!==baseline)return 'The recovery identity could not be verified.';
      const result=await recoveryFetch.bound(token,()=>client.auth.updateUser({password}),()=>recoveryCurrent()&&session.getSnapshot()===baseline);
      if(result.error||result.data.user?.id!==owner)return 'The password update could not be confirmed.';
      if(session.getSnapshot()!==baseline||!recoveryCurrent())return 'Password updated for the reviewed recovery account. Sign in again.';
      const out=await client.auth.signOut({scope:'local'});
      if(out.error)return 'Password updated. Sign out of this recovery session, then sign in again.';
      const signedOut=await client.auth.getSession();
      if(signedOut.error||signedOut.data.session||!finishRecovery())return 'Password updated. The shared recovery lock remains; reopen the account to finish signing out.';
      setMessage('Password updated. Sign in with your new password.');
      return '';
    }catch{return 'The password update could not be confirmed. Reopen the reset link if necessary.';}
    finally{setBusy(false);}
  }

  async function signOut() {
    if(guidedActive){setMessage('Finish or discard the active guided study session before signing out.');return;}
    if(studyBusy||writer.isBusy()){setMessage('Wait for the current study save to finish before signing out.');return;}
    if(!canLeaveAccountWork()||!canLeavePaper())return;
    if(drafts.pending&&!window.confirm('Offline flashcard edits are still on this device. Sign out and keep the device copy for your next session?'))return;
    setPaperDirty(false);
    setBusy(true);
    setMessage('');
    try {
      const { error } = await client.auth.signOut({ scope: 'local' });
      if (error) setMessage('Could not complete sign-out. Try again.');
      else {
        const after=await client.auth.getSession();
        if(after.error||after.data.session||!finishRecovery())setMessage('Sign-out could not be confirmed or the recovery lock changed; reopen the account.');
      }
    } catch {
      setMessage('Could not complete sign-out. Try again.');
    } finally { setBusy(false); }
  }

  const guidedData=useMemo(()=>cloud&&!mobile?readPlannerData(cloud.snapshot):null,[cloud?.snapshot,mobile]);
  const guidedReview=useMemo(()=>cloud&&!mobile?readReviewSummary(cloud.snapshot,Date.now()):undefined,[cloud?.snapshot,mobile]);
  const plannerAiRequest=useMemo(()=>cloud?createStudyAiJson(client.functions,session,cloud.ownerId):undefined,[client,session,cloud?.ownerId]);
  function openStudyTopic(subjectId:string,id:string){
    if(cloud)setSearchTarget({owner:cloud.ownerId,record:{kind:'topic',id,subjectId,label:'',description:''}});
  }
  function searchOverlay(){
    if(!cloud||!presentation||!selectedSearch||!guidedData)return null;
    return <StudyRecordTarget snapshot={cloud.snapshot} data={guidedData} target={selectedSearch} close={closeSearchTarget}
      save={change=>saveStudy(cloud.revision,change)} onSaved={setMessage} photoRequest={mathsRequest}/>;
  }
  const projectGuidedDay=useCallback((date:string)=>cloud?previewStudyPlan(cloud.snapshot,date,date)?.day??null:null,[cloud]);
  // Material library: used on subject pages and inside Study Mode.
  const materialStore=useMemo(()=>cloud?createMaterialFileStore(cloud.ownerId,client.storage):null,[cloud?.ownerId,client]);
  function practise(request:PracticeRequest){
    if(cloud&&returnGuided()!==false)setPractice({owner:cloud.ownerId,request});
  }
  function materialServices(withPractice:boolean):MaterialServices|null{
    return cloud&&materialStore?{snapshot:cloud.snapshot,store:materialStore,request:plannerAiRequest,save:change=>saveStudy(cloud.revision,change),...(withPractice&&!mobile?{practise}:{})}:null;
  }
  function returnGuided(){
    if(!canLeaveAccountWork()||!canLeavePaper()||studyBusy||adminOpen)return false;
    if(presentation){setGuidedVisible(true);return true;}
    if(onOpenGuidedStudy?.())return true;
    setSetupTimetable(false);setSetupGuided(true);setGuidedVisible(true);setView('planner');return true;
  }
  const guidedSave:SavePlanner=async command=>{
    if(!cloud||protectedPending||studyBusy||adminOpen)return false;
    const ok=await saveStudy(cloud.revision,current=>applyPlannerCommand(current,command));
    if(ok)record(plannerSaveEvent(command.kind));return ok;
  };
  const originalFlashcards=!!presentation;
  const selectedReview=originalFlashcards&&view==='review'&&cloud&&selection&&selection.owner===activeOwner&&selection.id
    ?readLegacyReviewSessions(cloud.snapshot):null;
  const adaptiveReview=selectedReview?.status==='ready'&&selectedReview.entries.some(entry=>entry.status==='ready'&&entry.id===selection?.id&&isAdaptiveReview(entry.raw,entry.queue));
  const initialFlashcardSubject=originalFlashcards?new URLSearchParams(window.location.search).get('subject')??'':'';
  const renderFlashcardEditor=(desktop?:DeckEditorRequest|null,onClose?:()=>void)=>activeOwner&&displayedDecks&&deckRevision?<AccountFlashcardEditor snapshot={displayedDecks} revision={deckRevision}
              {...(desktop!==undefined?{desktop}:{} )} {...(onClose?{onClose}:{} )}
              save={cloud ? saveStudy : drafts.saveOffline} offline={!cloud} {...(cloud?{aiRequest:createStudyAiJson(client.functions,session,activeOwner)}:{})} onGeneratedPendingChange={setGeneratedPending} {...(cloud&&!mobile&&presentation?{analyseMusic:async(input,signal)=>{
               if(signal.aborted||session.getSnapshot()!==account||!validMusicExtract(input,cloud.ownerId))return null;
               const result=await client.functions.invoke('music-analysis',{body:{...input,questionCount:4},signal});
               return result.error||signal.aborted||session.getSnapshot()!==account?null:readMusicAnalysis(result.data);
              },readRecording:async(path,signal)=>{
               if(!isOwnedRecording(path,cloud.ownerId)||signal.aborted||session.getSnapshot()!==account)return null;
               const {data,error}=await client.storage.from('music-audio').download(path,{}, {signal,cache:'no-store'});
               return !error&&!signal.aborted&&session.getSnapshot()===account?data:null;
              }}:{})} guard={mobile?mobileDraft:undefined} draftOwner={activeOwner} {...(variant==='lc'||variant==='jc'?{draftBrand:variant}:{})} uploadRecording={cloud ? async (file, duration) => {
                if (session.getSnapshot() !== account) return null;
                const path = cloud.ownerId + '/' + crypto.randomUUID() + '.mp3';
                const { data, error } = await client.storage.from('music-audio').upload(path, file, {
                  contentType: 'audio/mpeg', cacheControl: '0', upsert: false
                });
                return !error && data.path === path && session.getSnapshot() === account
                  ? { audioPath: path, audioName: file.name.slice(0, 200), durationSeconds: duration } : null;
              } : undefined} />:null;
  /** Continue the hidden saved review behind a Smart Test button. */
  async function reopenReview(sessionId:string){
    if(!cloud||!activeOwner)return false;
    const next=applyStoredStudyCommand(cloud.snapshot,{kind:'reopen-bank',sessionId});
    if('error' in next)return false;
    const unchanged=sameStudyData(next.snapshot,cloud.snapshot);
    if(!unchanged&&!await saveStudy(cloud.revision,current=>applyStoredStudyCommand(current,{kind:'reopen-bank',sessionId})))return false;
    setSelection({owner:activeOwner,id:sessionId});
    setView('review');
    return true;
  }
  const flashcardPanels=activeOwner&&displayedDecks&&deckRevision?{
    recovery:cloud?<AccountDraftRecovery key={cloud.ownerId} session={session} writer={writer} snapshot={cloud.snapshot}/>:undefined,
    editor:renderFlashcardEditor(),
    study:<FlashcardStudy mobile={mobile} importedDeck={importedDeck?.owner===activeOwner?importedDeck:null} onImportedDeckOpened={()=>setImportedDeck(null)} snapshot={displayedDecks} initialSubject={initialFlashcardSubject} speechEnabled={!!cloud&&cloud.snapshot.settings.flashcardTtsEnabled!==false} visible={originalFlashcards||!mobile||mobileTool==='study'} onStudyActiveChange={focusCallback} onTutorPendingChange={setTutorPending} {...(cloud ? {tutorRequest:mathsRequest,readRecording: async (path, signal) => {
              if (!isOwnedRecording(path, cloud.ownerId) || session.getSnapshot() !== account) return null;
              const { data, error } = await client.storage.from('music-audio').download(path, {}, { signal, cache: 'no-store' });
              return !error && !signal.aborted && session.getSnapshot() === account ? data : null;
            }, startSavedTest: async (deck, cards) => {
              if(!canLeaveAccountWork())return;
              const sessionId = crypto.randomUUID();
              if (await saveStudy(cloud.revision, current => applyStoredStudyCommand(current, {
                kind: 'start', sessionId, deckId: deck.id, cardIds: cards.map(card => card.id)
              }))) {
                setSelection({ owner: activeOwner, id: sessionId });
                setView('review');
              }
            }, startMixedSavedTest: async (refs,subjectId) => {
              if(!canLeaveAccountWork())return;
              const sessionId=crypto.randomUUID();
              if(await saveStudy(cloud.revision,current=>applyStoredStudyCommand(current,{
                kind:'start-mixed',sessionId,refs,...(subjectId?{subjectId}:{})
              }))){
                setSelection({owner:activeOwner,id:sessionId});
                setView('review');
              }
            }, startBankReview: async (deckIds,mode,subjectId,localRecall) => {
              if(!canLeaveAccountWork())return;
              const open=backgroundReview(cloud.snapshot,{deckIds,mode,scopeKind:reviewScopeKind(deckIds,subjectId)},false);
              if(open){await reopenReview(open.id);return;}
              const sessionId=crypto.randomUUID();
              if(await saveStudy(cloud.revision,current=>applyStoredStudyCommand(current,{
                kind:'start-bank',sessionId,deckIds,mode,...(subjectId?{subjectId}:{}),...(localRecall===true?{localRecall:true}:{})
              }))){setSelection({owner:activeOwner,id:sessionId});setView('review');}
            }, generateBank:async(deckIds,mode,signal)=>{
              if(!canLeaveAccountWork())return 'Save or discard the open flashcard work first.';
              const batch=await requestAdaptiveBatch(cloud.snapshot,deckIds,mode,mathsRequest,signal,variant==='lc'?courseSpecReader:undefined);
              if(batch.status==='error')return batch.message;
              if(session.getSnapshot()!==account||!canLeaveAccountWork())return 'The account or editor state changed. No questions were saved.';
              let added=0;
              const saved=await saveStudy(cloud.revision,current=>{
                if(signal.aborted)return {error:'Generation cancelled.'};
                const updated=applyGeneratedQuestions(current,batch.plan,batch.questions);
                if('error' in updated)return updated;
                added=updated.added;
                return {snapshot:updated.snapshot};
              });
              return saved?'Saved '+added+' new AI questions to your question bank.':'Questions were not confirmed saved. Review the account status.';
            }, startSmartReview:async(deckIds,mode,subjectId,signal,scopeKind)=>{
              if(!canLeaveAccountWork())return 'Save or discard the open flashcard work first.';
              const open=backgroundReview(cloud.snapshot,{deckIds,mode,scopeKind:reviewScopeKind(deckIds,subjectId,scopeKind)},true);
              if(open)return await reopenReview(open.id)?'Smart Test started.':'The Smart Test could not be opened. Review the account status.';
              const existing=bankSelection(cloud.snapshot,{deckIds,mode},Date.now()).length>0;
              const batch=existing?null:await requestAdaptiveBatch(cloud.snapshot,deckIds,mode,mathsRequest,signal,variant==='lc'?courseSpecReader:undefined);
              if(batch?.status==='error')return batch.message;
              if(signal.aborted||session.getSnapshot()!==account||!canLeaveAccountWork())return 'The account or editor state changed or generation was cancelled.';
              const sessionId=crypto.randomUUID();
              const saved=await saveStudy(cloud.revision,current=>{
                if(signal.aborted)return {error:'Generation cancelled.'};
                const next=batch?.status==='ready'?applyGeneratedQuestions(current,batch.plan,batch.questions):{snapshot:current};
                if('error' in next)return next;
                return applyStoredStudyCommand(next.snapshot,{kind:'start-bank',sessionId,deckIds,mode,aiFeed:true,...(subjectId?{subjectId}:{}),...(scopeKind?{scopeKind}:{})});
              });
              if(saved){setSelection({owner:activeOwner,id:sessionId});setView('review');return 'Smart Test started.';}
              return 'The Smart Test could not be confirmed saved. Review the account status.';
            } } : {})} />
  }:null;
  const accountProfile=cloud&&!mobile&&cloud.snapshot.settings.onboarded===true&&<AccountProfile onPendingChange={setProfilePending} snapshot={cloud.snapshot} revision={cloud.revision} writer={writer} disabled={studyBusy||Boolean(studyStatus?.owner===activeOwner&&studyStatus?.reload)||remoteChange===cloud}/>;
  const schoolChoice=cloud&&!mobile&&cloud.snapshot.settings.onboarded===true&&<SchoolChoicePanel onPendingChange={setSchoolPending} key={'schoolchoicepanel:' + (cloud.ownerId)} snapshot={cloud.snapshot} revision={cloud.revision} writer={writer} disabled={studyBusy||Boolean(studyStatus?.owner===activeOwner&&studyStatus?.reload)||remoteChange===cloud} onSaved={schoolId=>{setStudyStatus({owner:cloud.ownerId,message:'School choice saved. Review the timetable and school periods.'});setSetupTimetable(true);setView('planner');if(presentation&&schoolId==='st-andrews-college')setSetupPeriods(cloud.ownerId);presentation?.onCloseSettings?.();}}/>;
  const settingsBlocked=studyBusy||Boolean(studyStatus?.owner===activeOwner&&studyStatus?.reload)||remoteChange===cloud;
  const googleBackground=useGoogleBackground(client,cloud?.ownerId??null);
  const lastGoogleApply=useRef('');
  useEffect(()=>{
   if(!googleBackground.enabled||!cloud||!account||cloud.snapshot.settings.onboarded!==true||!googleBackground.connections.length||settingsBlocked||busy||protectedPending||adminOpen||guidedActive||writer.isBusy()||session.getSnapshot()!==account)return;
   const fingerprint=cloud.ownerId+':'+cloud.revision+':'+googleBackground.connections.map(row=>row.generation+':'+row.updated_at+':'+row.status).join(',');
   if(lastGoogleApply.current===fingerprint)return;
   const prepared=applyBackgroundGoogle(cloud.snapshot,googleBackground.connections);
   lastGoogleApply.current=fingerprint;
   if('error' in prepared||prepared.snapshot===cloud.snapshot)return;
   void saveStudy(cloud.revision,current=>applyBackgroundGoogle(current,googleBackground.connections));
  },[googleBackground.connections,googleBackground.enabled,cloud,account,settingsBlocked,busy,protectedPending,adminOpen,guidedActive,writer,session]);
  async function reviewGoogleBackground(review:Parameters<typeof applyGoogleImport>[1]){
   if(!cloud||!account||session.getSnapshot()!==account||!canLeaveAccountWork())return 'Account data changed or another editor is open. Review the suggestions again.';
   const result=await writer.commit(cloud.revision,current=>applyGoogleImport(current,review));
   return result.status==='saved'?'':'message' in result?result.message:'The Google additions could not be confirmed. Refresh account data before retrying.';
  }
  const settingsPanelPending=schoolPending||appearancePending||planningPending||maintenancePending||studyPrefsPending;
  const profileInSettings=settingsDialog&&cloud&&cloud.snapshot.settings.onboarded===true;
  const studySettings=<>
   {profileInSettings&&presentation?.onCloseSettings&&<StudyPreferencesSettings snapshot={cloud.snapshot} revision={cloud.revision} writer={writer}
    disabled={!!settingsBlocked||schoolPending||appearancePending||planningPending||maintenancePending}
    onPendingChange={setStudyPrefsPending} onClose={presentation.onCloseSettings}/>}
   {presentation&&cloud&&!mobile&&<AccountPlanningModePanel key={'planning-mode:'+cloud.ownerId} snapshot={cloud.snapshot} revision={cloud.revision} writer={writer} onPendingChange={setPlanningPending} disabled={!!settingsBlocked||appearancePending}/>}
  </>;
  const googleAdvancedTools=<>
   {cloud&&!mobile&&<GoogleCalendarExport key={'google-export:'+cloud.ownerId} snapshot={cloud.snapshot} disabled={!!settingsBlocked||appearancePending||protectedPending} isCurrent={()=>!!account&&session.getSnapshot()===account}/>}
   {cloud&&!mobile&&<GoogleClassroomGrades key={'google-grades:'+cloud.ownerId} snapshot={cloud.snapshot} disabled={!!settingsBlocked||appearancePending||protectedPending} onSave={async(add,remove)=>{
    if(!account||session.getSnapshot()!==account||!canLeaveAccountWork())return 'Account data changed or another editor is open. Reopen this import.';
    const result=await writer.commit(cloud.revision,current=>applyGoogleGradeChanges(current,add,remove));
    return result.status==='saved'?'':'message' in result?result.message:'The grades could not be confirmed. Refresh account data before retrying.';
   }}/>}
   {cloud&&!mobile&&<GoogleTasksSync key={'google-task-sync:'+cloud.ownerId} snapshot={cloud.snapshot} disabled={!!settingsBlocked||appearancePending||protectedPending} isCurrent={()=>!!account&&session.getSnapshot()===account} onPull={async review=>{
    if(!account||session.getSnapshot()!==account||!canLeaveAccountWork())return 'Account data changed or another editor is open. Compare again.';
    const result=await writer.commit(cloud.revision,current=>applyGoogleTaskCompletion(current,review));
    return result.status==='saved'?'':'message' in result?result.message:'The task updates could not be confirmed. Refresh account data before retrying.';
   }}/>}
   {cloud&&!mobile&&<GoogleImportPanel key={'google-import:'+cloud.ownerId} disabled={!!settingsBlocked||appearancePending||protectedPending} onImport={async review=>{
     if(!account||session.getSnapshot()!==account||!canLeaveAccountWork())return 'Account data changed or another editor is open. Reopen this import.';
     const result=await writer.commit(cloud.revision,current=>applyGoogleImport(current,review));
     return result.status==='saved'?'':'message' in result?result.message:'The Google import could not be confirmed. Refresh account data before retrying.';
   }}/>}
  </>;
  const connectionSettings=<SettingsSection title="Connected apps">
   {cloud&&!mobile&&<AccountConnectionsPanel key={'accountconnectionspanel:' + (cloud.ownerId)} connections={connections} spotifyManaged={spotifyEnabled} disabled={!!settingsBlocked||appearancePending}/>}
   {cloud&&!mobile&&googleBackground.enabled&&<GoogleBackgroundPanel background={googleBackground} snapshot={cloud.snapshot} stage="settings" disabled={!!settingsBlocked||protectedPending} onImport={reviewGoogleBackground}/>}
   {googleBackground.enabled?<details><summary>Advanced Google tools</summary>{googleAdvancedTools}</details>:googleAdvancedTools}
  </SettingsSection>;
  const helpSettings=<SettingsSection title="Help and feedback">
   {presentation&&cloud&&!mobile&&<section className="card section parity-settings-section"><div className="settings-title"><h3>Feature requests</h3></div><a className="button ghost" href="/feature-requests">View feature requests</a></section>}
  </SettingsSection>;
  const recoveryPanels=<>{account&&<LocalCopyReviewPanel key={'localcopyreviewpanel:' + (account.accountId)} account={account} writer={writer} disabled={studyBusy||Boolean(studyStatus?.owner===account.accountId&&studyStatus?.reload)||remoteChange===cloud&&cloud!==null}/>}<StudyRecoveryPanel recovery={recovery} session={session}/><DeviceBackupPanel recovery={recovery} session={session} deckRecovery={deckRecovery}/></>;
  const accountSettings=<>
   <SettingsSection title="Account and profile">
   {settingsDialog&&<div className="settings-row card section"><div className="settings-title"><strong>Account &amp; sync</strong></div><NativeButton type="button" className="button" disabled={busy||studyBusy||protectedPending} onClick={refresh}>Refresh account data</NativeButton></div>}
   {profileInSettings&&presentation?.onCloseSettings?<SettingsProfile snapshot={cloud.snapshot} revision={cloud.revision}
    writer={writer} disabled={!!settingsBlocked||settingsPanelPending} onPendingChange={setInlineProfilePending} onSaved={presentation.onCloseSettings}/>:accountProfile}
   </SettingsSection>
   <fieldset className="settings-other-controls" disabled={inlineProfilePending}>
   {settingsDialog&&cloud&&!mobile?<LegacyAccountPreferencesPanel snapshot={cloud.snapshot} revision={cloud.revision}
    writer={writer} onPendingChange={setAppearancePending} disabled={!!settingsBlocked||schoolPending||planningPending||maintenancePending||studyPrefsPending}
    grouped between={<>{schoolChoice}{studySettings}</>}/>:<><SettingsSection title="School and study settings">{schoolChoice}{studySettings}</SettingsSection>
   {cloud&&!mobile&&<AccountPreferencesPanel onPendingChange={setAppearancePending} snapshot={cloud.snapshot} revision={cloud.revision} writer={writer} disabled={studyBusy||Boolean(studyStatus?.owner===activeOwner&&studyStatus?.reload)||remoteChange===cloud}/>}
   </>}
   {!mobile&&account&&<MotionSetting/>}
   {cloud&&!mobile&&connectionSettings}
   {cloud&&!mobile&&helpSettings}
   <SettingsSection title="Data and privacy">
   {presentation&&cloud&&!mobile&&<WorkspaceMaintenancePanel key={'workspace-maintenance:'+cloud.ownerId} snapshot={cloud.snapshot} revision={cloud.revision} writer={writer} onPendingChange={setMaintenancePending} disabled={studyBusy||Boolean(studyStatus?.owner===activeOwner&&studyStatus?.reload)||remoteChange===cloud}/>}
   {presentation&&cloud&&!mobile&&<section className="card section parity-settings-section" aria-label="Privacy settings"><div className="settings-row"><div className="settings-title"><strong>Privacy</strong></div><NativeButton type="button" aria-expanded={privacyOpen} onClick={()=>setPrivacyOpen(value=>!value)}>{privacyOpen?'Close privacy notice':'View privacy notice'}</NativeButton></div>{privacyOpen&&<LegacyPrivacy embedded onBack={()=>setPrivacyOpen(false)}/>}</section>}
   {(cloud||account&&!busy)&&!mobile&&<details className="card section settings-disclosure"><summary>Backups</summary><div className="settings-disclosure-body">
   {cloud&&!mobile&&<div className="settings-row"><div className="settings-title"><strong>Account backup</strong><SettingsHelp label="Account backup">Download a JSON copy of the saved study workspace. Separate service records such as chat messages or PDF answers are not included.</SettingsHelp></div><NativeButton type="button" onClick={()=>downloadStudyBackup(JSON.stringify(cloud.snapshot,null,2),'studylc-account-backup.json')}>Export account backup</NativeButton></div>}
   {account&&!busy&&!mobile&&<FileBackupPanel key={'filebackuppanel:' + (account.accountId)} account={account} writer={writer} disabled={studyBusy||Boolean(studyStatus?.owner===account.accountId&&studyStatus?.reload)||remoteChange===cloud&&cloud!==null}/>}
   </div></details>}
   {production&&account&&!busy&&!mobile&&<details className="card section"><summary>Advanced recovery</summary>{recoveryPanels}</details>}
   </SettingsSection>
   {settingsDialog&&<SettingsSection title="Session"><div className="settings-row card section"><div className="settings-title"><strong>Sign out</strong></div><NativeButton type="button" className="button" disabled={busy||studyBusy||protectedPending} onClick={()=>void signOut()}>{production?'Sign out':'Sign out of staging'}</NativeButton></div></SettingsSection>}
   </fieldset>
  </>;
  const signedIn = snapshot.status === 'account' || snapshot.status === 'account-offline'
    || snapshot.status === 'account-loading' || snapshot.status === 'password-recovery';
  return (
    <PracticeServices.Provider value={{account:paperAnswers,request:plannerAiRequest,...(account&&cloud?{scope:account.accountId,snapshot:cloud.snapshot,save:(command:ExamPrepCommand)=>saveStudy(cloud.revision,current=>applyExamPrepCommand(current,command))}:{})}}>
      {message && <p role="status">{message}</p>}
      {settingsDialog&&account&&presentation?.onCloseSettings&&<SettingsDialog close={presentation.onCloseSettings} busy={busy||studyBusy||appearancePending} pending={protectedPending} form={profileInSettings?settingsProfileForm:undefined} formBlocked={!!settingsBlocked||settingsPanelPending}>{accountSettings}{message&&<p role="status">{message}</p>}</SettingsDialog>}
      {!mobile&&(snapshot.status==='guest'||account)&&<Announcements key={'announcements:' + (account?.accountId??'guest')} session={snapshot} reader={announcementReader} settings={cloud?.snapshot.settings??(snapshot.status==='guest'&&snapshot.local.status==='ready'?snapshot.local.snapshot.settings:{})} blocked={busy||studyBusy||protectedPending||Boolean(studyStatus?.reload)} canPopup={snapshot.status==='guest'||cloud?.snapshot.settings.onboarded===true} onDismiss={cloud? id=>saveStudy(cloud.revision,current=>dismissAnnouncement(current,id)):undefined} onApply={cloud?(item,index)=>saveStudy(cloud.revision,current=>applyAnnouncementAction(current,item,index)):undefined}/>}
      {account&&cloud&&!mobile&&<StudyNotifications key={'studynotifications:' + (account.accountId)} account={account} session={session} blocked={busy||studyBusy||protectedPending||adminOpen} showPermission={view==='settings'} onOpen={()=>chooseView('assessments')}/>}
      {account&&cloud&&!mobile&&(presentation||cloud.snapshot.settings.chatNotificationsEnabled===true)&&<SocialNotifications key={'socialnotifications:' + (account.accountId)} owner={account.accountId} session={session} service={activity} activeRoom={view==='chat'?activeChatRoom:null} view={view} blocked={busy||studyBusy||protectedPending||adminOpen} showPermission={view==='settings'} desktopEnabled={cloud.snapshot.settings.chatNotificationsEnabled===true} {...(presentation?{storageKey:(production?'simple-study-chat-last-seen:':'study-react-chat-seen:'+variant+':')+account.accountId}:{})} onBadges={receiveSocialBadges} openChat={()=>chooseView('chat')} openGames={()=>chooseView('games')}/>}
      {snapshot.status==='guest'&&<StagingAuthForm client={client} mobile={mobile} onBusy={setBusy} production={production} beforeSessionChange={canLeavePaper}/>}
      {snapshot.status==='password-recovery'&&<RecoveryPasswordForm changePassword={changePassword} busy={busy}/>}
      {signedIn && (!presentation||view==='settings') && (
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
      {adminOpen&&!mobile&&<>{account&&!busy&&onCloseAdmin?<AdminWorkspace key={'adminworkspace:' + (account.accountId)} auth={client.auth} session={session} account={account} config={config} transport={recoveryFetch.fetch} onClose={onCloseAdmin} request={mathsRequest}/>:<p role="status">Sign in with an authorized account to open admin.</p>}</>}
      {account && !cloud && <p role="status">{account.cloud.status === 'absent'
        ? (production?'This account has no saved study data.':'This staging account has no saved study data.') : 'Saved account data is unavailable.'}</p>}
      {account&&!busy&&!mobile&&(account.cloud.status==='absent'&&view!=='settings'||view==='recovery')&&<FileBackupPanel key={'filebackuppanel:' + (account.accountId)} account={account} writer={writer} disabled={studyBusy||Boolean(studyStatus?.owner===account.accountId&&studyStatus?.reload)||remoteChange===cloud&&cloud!==null}/>}
      {account?.cloud.status==='absent'&&<NativeButton type="button" disabled={studyBusy||busy} onClick={()=>void initializeAccount()}>Create empty study workspace</NativeButton>}
      {view==='formula'&&!busy&&AccountFormulaBook&&<Suspense fallback={<p role="status">Loading formula book…</p>}><AccountFormulaBook key={'accountformulabook:' + (account?.accountId??'guest')} {...(account?{request:mathsRequest}:{})}/></Suspense>}
      {view==='games'&&!busy&&!cloud&&(!presentation||snapshot.status!=='guest')&&(snapshot.status==='guest'||!!account)&&<><h1>Fun</h1><details className="card section"><summary>Sparky’s Closet</summary><ClosetGuest originalUrl={site.origin}/></details><Games key={'games:' + (account?.accountId??'guest')}/></>}
      {account&&!mobile&&spotifyEnabled&&<><div ref={mountSpotifyHome} hidden={guidedVisible&&guidedActive}/>{createPortal(<SpotifyConnectionPanel key={'spotifyconnectionpanel:' + (account.accountId)} owner={account.accountId} auth={client.auth} session={session} config={config} transport={recoveryFetch.fetch} returned={spotifyReturn} disabled={busy||studyBusy||protectedPending} inStudy={guidedActive}/>,spotifyHost)}</>}
      {spotifyReturn&&!spotifyEnabled&&!mobile&&<p role="status">Spotify authorization is unavailable in this build. No connection was changed.</p>}
      {view==='closet'&&!busy&&!cloud&&(!presentation||snapshot.status!=='guest')&&<ClosetGuest originalUrl={site.origin}/>}
      {view==='requests'&&!busy&&<FeatureRequests key={'featurerequests:' + (account?.accountId??'guest')} service={requests} session={session}/>}
      {view==='chat'&&!busy&&(account?<ChatWorkspace key={'chatworkspace:' + (account.accountId)} service={chat} owner={account.accountId} unreadRooms={socialBadges.roomIds} ownName={[cloud?.snapshot.settings.firstName,cloud?.snapshot.settings.lastName].filter((value):value is string=>typeof value==='string'&&value.trim().length>0).join(' ')} onPendingChange={setChatPending} onRoomChange={setActiveChatRoom}/>:variant==='lc'&&snapshot.status==='guest'&&!mobile?null:<p>Sign in to open chat rooms.</p>)}
      {view==='community'&&!busy&&<Community service={community} session={session} originalUrl={site.origin} onPendingChange={setCommunityPending}/>}
      {(!mobile||presentation)&&account&&!busy&&<SparkyDock key={'sparkydock:' + (account.accountId)} inline={view==='sparky'} legacyStyle={!!presentation} blocked={protectedPending||studyBusy||adminOpen||Boolean(studyStatus?.reload)} pending={sparkyPending} openRequest={setupPhotoRequest}><Sparky originalUrl={site.origin} onUsed={()=>record('ai_study_assistant_chat')} onPendingChange={setSparkyPending} {...(!otherPending?{request:mathsRequest}:{})} {...(cloud&&!studyBusy&&!studyStatus?.reload&&remoteChange!==cloud&&!otherPending?{source:{snapshot:cloud.snapshot,revision:cloud.revision,commit:planner.commit,allowCao:variant!=='jc',commitTool:(revision,call,today)=>saveStudy(revision,current=>applyAssistantTool(current,call,today,variant!=='jc'))}}:{})}/></SparkyDock>}
      {view==='sparky'&&!account&&!busy&&<Sparky key="sparky:guest" originalUrl={site.origin}/>}
      {view==='maths'&&!busy&&<MathsHelper key={(account?.accountId??'guest')+':'+(mathsDraft?.id??'new')} {...(mathsDraft?{initialDraft:mathsDraft.draft}:{})} initialCourse={variant==='jc'?'jc':'lc'} originalUrl={site.origin+'/maths-helper'} {...(account?{request:mathsRequest}:{})}/>}
      {production&&!busy&&<>{account&&account.cloud.status!=='ready'&&<ForeignCachePanel key={'foreign-'+account.accountId} account={account} writer={writer} disabled={studyBusy||Boolean(studyStatus?.owner===account.accountId&&studyStatus?.reload)||remoteChange===cloud&&cloud!==null}/>}</>}
      {production&&!busy&&!settingsDialog&&view==='recovery'&&recoveryPanels}
      {production&&!busy&&snapshot.status==='account-offline'&&view!=='recovery'&&<details><summary>Advanced recovery</summary>{recoveryPanels}</details>}
      {view==='assessments'&&snapshot.status==='guest'&&!presentation&&<p>Set up your exam year and subjects to receive your official exam timetable automatically.</p>}
      {view==='papers'&&snapshot.status==='guest'&&<PastPapers key="papers:guest" onDirtyChange={setPaperDirty} {...(production?{legacyDeviceRead:document=>session.getSnapshot().status==='guest'?readLegacyPaperDevice(storage,document,null):{status:'changed' as const},legacyRecentsRead:documents=>session.getSnapshot().status==='guest'?readLegacyPaperRecents(storage,documents,null):{status:'changed' as const}}:{})}/>}
      {view==='papers'&&account&&<PastPapers key={'pastpapers:' + (account.accountId)} account={paperAnswers} recentScope={account.accountId} {...(aiPaperCloud?{aiPaperCloud}:{})} {...(production?{legacyDeviceRead:document=>session.getSnapshot()===account?readLegacyPaperDevice(storage,document,account.accountId):{status:'changed' as const},legacyRecentsRead:documents=>session.getSnapshot()===account?readLegacyPaperRecents(storage,documents,account.accountId):{status:'changed' as const}}:{})} onDirtyChange={setPaperDirty} onGradePendingChange={setGradePending} markingRequest={mathsRequest} onMarkingPendingChange={setMarkingPending} onMockPendingChange={setMockPending} {...(cloud?{snapshot:cloud.snapshot,savePaperResult:command=>saveStudy(cloud.revision,current=>applyPaperResult(current,command)),savePracticeResult:command=>saveStudy(cloud.revision,current=>applyExamPrepCommand(current,command)),saveMock:(command,documents)=>saveStudy(cloud.revision,current=>applyMockCommand(current,command,documents))}:{})}/>}
      {activeOwner && !busy && view!=='papers' && (
        <div key={'account-content:'+activeOwner} className={presentation&&view==='settings'?'parity-settings':undefined}>
          {cloud && remoteChange === cloud && <p role="status">New account data is available. Refresh to review it.</p>}
          {studyStatus?.owner === activeOwner && (!adaptiveReview||studyStatus.reload) && <p role="status">{studyStatus.message}</p>}
          {drafts.notice && <p role="status">{drafts.notice}</p>}
          {drafts.unavailable && <p role="status">Saved offline edits could not be read from this browser.</p>}
          {drafts.pending && <div className="flashcard-face">
            <h3>Offline flashcard edits</h3>
            <ul>{drafts.pending.edits.map(edit => <li key={edit.next.id}>{String(edit.next.topic ?? 'Private deck')}</li>)}</ul>
            <div className="study-actions">
              {cloud && <NativeButton type="button" disabled={drafts.working || studyBusy || studyStatus?.reload || mobileDraftPending}
                onClick={() => void drafts.sync(saveStudy)}>Sync offline edits</NativeButton>}
              <NativeButton type="button" onClick={() => downloadStudyBackup(JSON.stringify(drafts.pending), 'studylc-offline-edits.json')}>Download device copy</NativeButton>
              <NativeButton type="button" disabled={drafts.working||mobileDraftPending} onClick={() => {
                if (window.confirm('Discard the offline flashcard edits saved on this device?')) void drafts.discard();
              }}>Discard device copy</NativeButton>
            </div>
          </div>}
          {!settingsDialog&&view==='recovery'&&accountProfile}
          {cloud&&!mobile&&<SchoolYearPanel onPendingChange={setYearPending} key={'schoolyearpanel:' + (cloud.ownerId)} snapshot={cloud.snapshot} revision={cloud.revision} writer={writer} disabled={studyBusy||Boolean(studyStatus?.owner===activeOwner&&studyStatus?.reload)||remoteChange===cloud} onSaved={()=>{setStudyStatus({owner:cloud.ownerId,message:'School year saved. Existing records were retained; review the new timetable.'});setSetupTimetable(true);setView('planner');}}/>}
          {!settingsDialog&&view!=='settings'&&cloud&&!cloud.snapshot.settings.schoolId&&schoolChoice}
          {view==='settings'&&!mobile&&!settingsDialog&&accountSettings}
          {cloud&&!mobile&&<GuidedAccountSetup googleBackground={googleBackground} googleIdentity={{client,owner:cloud.ownerId}} onPendingChange={setSetupPending} key={'guidedaccountsetup:' + (cloud.ownerId)} snapshot={cloud.snapshot} revision={cloud.revision} writer={writer} disabled={studyBusy||Boolean(studyStatus?.owner===activeOwner&&studyStatus?.reload)||remoteChange===cloud} onSaved={schoolId=>{setStudyStatus({owner:cloud.ownerId,message:'Account setup saved. Build your timetable below.'});setSetupTimetable(true);setView('planner');if(presentation){if(schoolId==='st-andrews-college')setSetupPeriods(cloud.ownerId);else setDemo({owner:cloud.ownerId,chapter:'welcome',onboarding:true});}}}/>}
          {!presentation?<nav className="study-actions workspace-nav" aria-label={production?'Study views':'Staging study views'}>
            {!mobile&&<><NativeButton type="button" aria-pressed={view==='requests'} onClick={()=>chooseView('requests')}>Feature requests</NativeButton><NativeButton type="button" disabled={!account} aria-pressed={view==='community'} onClick={()=>chooseView('community')}>Community</NativeButton><NativeButton type="button" disabled={!account} aria-pressed={view==='chat'} onClick={()=>chooseView('chat')}>Chat rooms</NativeButton>
            <NativeButton type="button" disabled={!account} aria-pressed={view==='sparky'} onClick={()=>chooseView('sparky')}>Sparky</NativeButton>
            <NativeButton type="button" disabled={!account} aria-pressed={view==='maths'} onClick={()=>chooseView('maths')}>Maths Helper</NativeButton>
            <NativeButton type="button" disabled={!cloud} aria-pressed={view === 'planner'} onClick={() => chooseView('planner')}>Planner</NativeButton></>}
            <NativeButton type="button" aria-pressed={view === 'flashcards'} onClick={() => chooseView('flashcards')}>Flashcards</NativeButton>
            <NativeButton type="button" disabled={!cloud||mobileDraftPending} aria-pressed={view === 'review'} onClick={()=>chooseView('review')}>Saved study sessions</NativeButton>
            {!mobile&&<><NativeButton type="button" disabled={!cloud} aria-pressed={view==='games'} onClick={()=>chooseView('games')}>Fun</NativeButton><NativeButton type="button" disabled={!cloud} aria-pressed={view==='assessments'} onClick={()=>chooseView('assessments')}>Tests and exams</NativeButton>
            {variant==='lc'&&<NativeButton type="button" disabled={!cloud} aria-pressed={view === 'cao'} onClick={()=>chooseView('cao')}>CAO planner</NativeButton>}
            <NativeButton type="button" disabled={!cloud} aria-pressed={view === 'classes'} onClick={()=>chooseView('classes')}>Classes</NativeButton>
            <NativeButton type="button" disabled={!cloud} aria-pressed={view === 'insights'} onClick={()=>chooseView('insights')}>Insights</NativeButton>
            <NativeButton type="button" disabled={!cloud} aria-pressed={view==='settings'} onClick={()=>chooseView('settings')}>Account settings</NativeButton><NativeButton type="button" disabled={!cloud} aria-pressed={view === 'recovery'} onClick={() => chooseView('recovery')}>Recovery copies</NativeButton></>}
          </nav>:!adaptiveReview&&(!originalFlashcards||view!=='flashcards')&&['flashcards','review','community','recovery','settings'].includes(view)&&<nav className="study-actions workspace-nav" aria-label="Flashcard and recovery tools">
          {view!=='flashcards'&&<NativeButton type="button" onClick={()=>chooseView('flashcards')}>Flashcards</NativeButton>}
          {view!=='community'&&<NativeButton type="button" disabled={!account} onClick={()=>chooseView('community')}>Community</NativeButton>}
          {view!=='review'&&<NativeButton type="button" disabled={!cloud||mobileDraftPending} onClick={()=>chooseView('review')}>Saved study sessions</NativeButton>}
          {view!=='recovery'&&<NativeButton type="button" disabled={!cloud} onClick={()=>chooseView('recovery')}>Recovery copies</NativeButton>}
          </nav>}
          {view==='planner'&&cloud&&!mobile&&cloud.snapshot.settings.onboarded===true&&googleBackground.enabled&&<GoogleBackgroundPanel background={googleBackground} snapshot={cloud.snapshot} stage="timetable" disabled={!!settingsBlocked||protectedPending} onImport={reviewGoogleBackground}/>}
          {view === 'planner' && cloud && <PlannerWorkspace key={'planner:'+cloud.ownerId} repository={planner} externalGuided openSchoolPeriods={setupPeriods===cloud.ownerId} onSchoolPeriodsClosed={()=>setSetupPeriods(null)} {...(presentation?{openInlineStudyMode:()=>setGuidedVisible(true),onOpenStudyTopic:openStudyTopic}:{})} onPendingChange={setPlannerPending} onViewActivity={recordPlannerView} {...(setupTimetable?{initialView:'Timetable' as const}:setupGuided?{initialView:'Focus timer' as const}:plannerView?{initialView:plannerView}:{})} viewRequest={plannerRequest}/>}
          {view === 'flashcards' && flashcardPanels && <fieldset className="planner-workspace" aria-label="Account flashcards"
            disabled={studyBusy || drafts.working || (cloud
              ? studyStatus?.owner === activeOwner && studyStatus.reload : !drafts.offlineAvailable)}>
            {originalFlashcards&&deckRevision?<DesktopFlashcards mobile={mobile} courseSpecReader={cloud&&variant==='lc'?courseSpecReader:undefined} defaultSubject={folderSubjects(displayedDecks!)[0]?.id} key={activeOwner+':'+initialFlashcardSubject} offline={!cloud} revision={deckRevision} save={cloud?saveStudy:drafts.saveOffline}
              locked={studyBusy||communityPending} onUnbackedFormChange={setDesktopFlashcardPending} renderEditor={renderFlashcardEditor} recovery={flashcardPanels.recovery}
              {...(cloud?{
                renderGeneration:(desktopMode,subjectId,deckId,onSaved)=><GeneratedCards snapshot={displayedDecks!} revision={deckRevision} save={saveStudy}
                  request={mathsRequest} onPendingChange={setGeneratedPending}
                  draftOwner={activeOwner} draftBrand={variant==='lc'||variant==='jc'?variant:undefined} desktopMode={desktopMode} destination={{subjectId,deckId}} onSaved={onSaved}/>,
                renderShare:deckId=><ShareDeck draft={publicDeckDraft(cloud.snapshot,deckId,'Student')} onPendingChange={setCommunityPending} create={async(draft,signal)=>{
                  if(!account||session.getSnapshot()!==account||signal.aborted)return null;
                  const latest=publicDeckDraft(cloud.snapshot,deckId,'Student');
                  if(!latest||JSON.stringify(latest)!==JSON.stringify(draft))return null;
                  const code=createDeckShareCode();
                  const result=await client.from('shared_flashcard_sets').insert({
                    share_code:code, topic:draft.deck.topic, subject_name:draft.subject,
                    deck_snapshot:draft.deck.snapshot
                  }).select('share_code').abortSignal(signal).single();
                  return !signal.aborted&&session.getSnapshot()===account&&!result.error&&result.data?.share_code===code?code:null;
                }}/>,
                renderShared:subjectId=><ImportSharedDeck snapshot={cloud.snapshot} subjectId={subjectId} onPendingChange={setCommunityPending}
                  load={async(code,signal)=>{
                    if(!account||session.getSnapshot()!==account||signal.aborted)return null;
                    const result=await client.rpc('get_shared_flashcard_set',{p_code:code}).abortSignal(signal).maybeSingle();
                    return !result.error&&!signal.aborted&&session.getSnapshot()===account?readSharedDeck(result.data):null;
                  }}
                  save={(deck,title,id)=>saveStudy(cloud.revision,current=>importCommunityDeck(current,deck.snapshot,title,id))}/>,
                renderVisibility:deckId=><><NativeButton type="button" className="button ghost" disabled={studyBusy||communityPending} onClick={async()=>{
                  if(!account||!window.confirm('Make this deck private? Independent copies already made by classmates will remain.'))return;
                  const prepared=await community.preparePublish(deckId,'Student');
                  if(session.getSnapshot()!==account||prepared.status!=='ready')return;
                  if(prepared.review.existing){setMessage('Open your published deck below and choose Make private and unpublish.');return;}
                  await saveStudy(cloud.revision,current=>setDeckCommunityVisibility(current,deckId,true));
                }}>Keep this deck private</NativeButton>
                  <Community service={community} session={session} originalUrl={site.origin} onPendingChange={setCommunityPending} initialPublishId={deckId}/></>,
              }:{})}
              community={cloud?<Community service={community} session={session} originalUrl={site.origin} onPendingChange={setCommunityPending}
               onOpenImported={(id,subjectId)=>setImportedDeck({owner:cloud.ownerId,id,subjectId})}/>:undefined}
              utility={mobile?<details className="mobile-flashcard-account" data-no-card-swipe><summary>Account &amp; sync</summary>
                <div className="study-actions"><NativeButton type="button" className="button" disabled={!cloud||studyBusy||busy} onClick={refresh}>Refresh account data</NativeButton>
                  <NativeButton type="button" className="button" disabled={!cloud||mobileDraftPending} onClick={()=>chooseView('review')}>Saved study sessions</NativeButton>
                  <NativeButton type="button" className="button" disabled={!cloud} onClick={()=>chooseView('recovery')}>Recovery copies</NativeButton>
                  <NativeButton type="button" className="button" disabled={busy} onClick={()=>void signOut()}>{production?'Sign out':'Sign out of staging'}</NativeButton></div>
              </details>:undefined}>
              {flashcardPanels.study}
            </DesktopFlashcards>:mobile?<MobileFlashcardWorkspace key={'mobileflashcardworkspace:' + (activeOwner)} onViewChange={setMobileTool} {...(mobile?{draftStatus:mobileDraftStatus}:{})} study={flashcardPanels.study} editor={undefined} recovery={flashcardPanels.recovery&&<fieldset disabled={mobileDraftPending}>{flashcardPanels.recovery}</fieldset>}/>:<>{flashcardPanels.recovery}{flashcardPanels.editor}{flashcardPanels.study}</>}
          </fieldset>}
          {view === 'review' && cloud && <fieldset className="planner-workspace" aria-label="Saved account tests"
            disabled={studyBusy || (studyStatus?.owner === activeOwner && studyStatus.reload)}>
            <AccountStudySessions {...(presentation?{onPause:()=>{setSelection({owner:activeOwner,id:null});setView('flashcards');}}:{})} onStudyActiveChange={focusCallback} snapshot={cloud.snapshot} revision={cloud.revision} save={saveStudy} request={mathsRequest} courseReader={variant==='lc'?courseSpecReader:undefined} readRecording={async(path,signal)=>{
                if(!isOwnedRecording(path,cloud.ownerId)||session.getSnapshot()!==account)return null;
                const {data,error}=await client.storage.from('music-audio').download(path,{}, {signal,cache:'no-store'});
                return !error&&!signal.aborted&&session.getSnapshot()===account?data:null;
              }}
              selected={selection?.owner === activeOwner ? selection.id : null}
              select={id => setSelection({ owner: activeOwner, id })} />
            <TopicPractice key={cloud.ownerId} onDirty={setPaperDirty}/>
          </fieldset>}
          {view==='assessments'&&cloud&&<fieldset className="planner-workspace" aria-label="Account assessments" disabled={studyBusy}><AssessmentsView key={'assessmentsview:' + (cloud.ownerId)} snapshot={cloud.snapshot} saveEvent={command=>saveStudy(cloud.revision,current=>applyPlannerCommand(current,command))} onGradePendingChange={setGradePending} onPrepProjectPendingChange={setPrepProjectPending} savePrepProject={command=>saveStudy(cloud.revision,current=>applyPrepProjectCommand(current,command))} saveResult={command=>saveStudy(cloud.revision,current=>applyResultCommand(current,command))} saveCoursework={command=>saveStudy(cloud.revision,current=>applyCourseworkCommand(current,command))} saveTest={command=>saveStudy(cloud.revision,current=>applyTestCommand(current,command))} saveTopicOutcome={command=>saveStudy(cloud.revision,current=>applyTopicOutcomeCommand(current,command))} saveExamSetup={command=>saveStudy(cloud.revision,current=>applyExamSetup(current,command))} removeAssessment={id=>saveStudy(cloud.revision,current=>deleteAssessment(current,id))} saveHistoricalResults={input=>saveStudy(cloud.revision,current=>applyHistoricalResults(current,input))} saveMarkedExam={input=>saveStudy(cloud.revision,current=>applyMarkedExamImport(current,input))} photoRequest={mathsRequest}/></fieldset>}
          {variant==='lc'&&view==='cao'&&cloud&&<fieldset className="planner-workspace" aria-label="Account CAO planner" disabled={studyBusy||Boolean(studyStatus?.owner===activeOwner&&studyStatus?.reload)}><CaoView key={'caoview:' + (cloud.ownerId)} snapshot={cloud.snapshot} aiRequest={createStudyAiJson(client.functions,session,cloud.ownerId)} saveCourse={command=>saveStudy(cloud.revision,current=>applyCourseCommand(current,command))}/></fieldset>}
          {view==='games'&&cloud&&<h1>Fun</h1>}
           {view==='games'&&cloud&&<details className="card section"><summary>Sparky’s Closet</summary><fieldset className="planner-workspace" disabled={studyBusy||Boolean(studyStatus?.owner===activeOwner&&studyStatus?.reload)||remoteChange===cloud||gamePending}><Closet key={'fun-closet:'+cloud.ownerId} snapshot={cloud.snapshot} save={command=>saveStudy(cloud.revision,current=>applyClosetCommand(current,command))}/></fieldset></details>}
           {view==='games'&&cloud&&<fieldset className="planner-workspace" aria-label="Account games" disabled={studyBusy||Boolean(studyStatus?.owner===activeOwner&&studyStatus?.reload)||remoteChange===cloud}><Games key={'games:' + (cloud.ownerId)} online={gameOnline} leaderboards={gameOnline} pokerClient={client} snapshot={cloud.snapshot} save={command=>saveStudy(cloud.revision,current=>applyGameProgressCommand(current,command))} onPendingChange={setGamePending}/></fieldset>}
          {view==='classes'&&cloud&&<fieldset className="planner-workspace" aria-label="Account classes" disabled={studyBusy||Boolean(studyStatus?.owner===activeOwner&&studyStatus?.reload)}><MaterialContext.Provider value={materialServices(true)}><ClassesView key={'classesview:' + (cloud.ownerId)} snapshot={cloud.snapshot} saveDuplicateCleanup={command=>saveStudy(cloud.revision,current=>applyDuplicateClassCleanup(current,command))} onPendingChange={setNotebookPending} onGradePendingChange={setGradePending} onCoursePendingChange={setCoursePending} onLanguagePendingChange={setLanguagePending} mathsHandoff={handoffNotebookMaths} wordbankRequest={mathsRequest} saveEssay={command=>saveStudy(cloud.revision,current=>applyEssayMark(current,command))} savePaperResult={command=>saveStudy(cloud.revision,current=>applyPaperResult(current,command))} courseSpecReader={courseSpecReader} courseSpecImporter={courseSpecImporter} checkCoverage={checkCourseCoverage} saveTopic={command=>saveStudy(cloud.revision,current=>applyTopicCommand(current,command))} saveWordbank={command=>saveStudy(cloud.revision,current=>applyWordbankCommand(current,command))} saveNote={command=>saveStudy(cloud.revision,current=>applyNoteCommand(current,command))}/></MaterialContext.Provider></fieldset>}
          {view==='closet'&&cloud&&<fieldset className="planner-workspace" aria-label="Account closet" disabled={studyBusy||Boolean(studyStatus?.owner===activeOwner&&studyStatus?.reload)||remoteChange===cloud}><Closet key={'closet:' + (cloud.ownerId)} snapshot={cloud.snapshot} save={command=>saveStudy(cloud.revision,current=>applyClosetCommand(current,command))}/></fieldset>}
          {view==='insights'&&cloud&&<fieldset className="planner-workspace" aria-label="Account insights" disabled={studyBusy||Boolean(studyStatus?.owner===activeOwner&&studyStatus?.reload)}><InsightsView key={'insightsview:' + (cloud.ownerId)} snapshot={cloud.snapshot} practiceSection={practiceSection} viewRequest={viewRequest} onPracticePendingChange={setPracticePending} onCoursePendingChange={setCoursePending} saveExamPrep={command=>saveStudy(cloud.revision,current=>applyExamPrepCommand(current,command))} courseSpecReader={courseSpecReader} courseSpecImporter={courseSpecImporter} checkCoverage={checkCourseCoverage}/></fieldset>}
          {view === 'recovery' && cloud && <>
            <p>Download your current account copy before restoring older work. Recovery adds independent private decks without replacing your existing records.</p>
            <NativeButton type="button" onClick={()=>downloadStudyBackup(JSON.stringify(cloud.snapshot,null,2),'studylc-account-current.json')}>Download current account backup</NativeButton>
            <AccountHistoryPanel history={history} session={session} deckRecovery={deckRecovery} />
            <SharedCopiesPanel service={shared} session={session} />
          </>}
        </div>
      )}
      {cloud&&!mobile&&cloud.snapshot.settings.onboarded===true&&presentation?.navigateSetupTour&&!adminOpen&&demo?.owner!==cloud.ownerId&&setupPeriods!==cloud.ownerId&&<LegacySetupAssistant key={cloud.ownerId}
       snapshot={cloud.snapshot} welcomeRequest={setupWelcomeRequest} disabled={protectedPending||studyBusy||Boolean(studyStatus?.reload)}
       openPhoto={()=>{setSetupPhotoRequest(request=>request+1);}} openPreferences={()=>setSetupPrefsOpen(true)} navigate={presentation.navigateSetupTour}/>}
      {cloud&&!mobile&&demo?.owner===cloud.ownerId&&<Suspense fallback={<p role="status">Loading walkthrough…</p>}><LegacyWorkspaceDemo key={demo.owner} firstName={typeof cloud.snapshot.settings.firstName==='string'?cloud.snapshot.settings.firstName:''}
       yearGroup={typeof cloud.snapshot.settings.yearGroup==='string'?cloud.snapshot.settings.yearGroup:''} slow={cloud.snapshot.settings.dyslexiaMode===true} initialChapter={demo.chapter}
       close={()=>{setDemo(null);if(demo.onboarding)setSetupWelcomeRequest(request=>request+1);}}/></Suspense>}
      {cloud&&!mobile&&setupPrefsOpen&&<StudyPreferencesDialog snapshot={cloud.snapshot} revision={cloud.revision}
       writer={writer} disabled={!!settingsBlocked} onPendingChange={setStudyPrefsPending} onClose={()=>setSetupPrefsOpen(false)}/>}
      {cloud&&presentation?.searchOpen&&presentation.onCloseSearch&&!mobile&&<StudyRecordSearch snapshot={cloud.snapshot} includeCao={variant==='lc'} close={presentation.onCloseSearch}
       {...(presentation.onSearchAdmin?{openAdmin:presentation.onSearchAdmin}:{})} select={record=>{
        presentation.onCloseSearch?.();
        if(record.kind==='subject')presentation.onSearchSubject?.(record.id);
        else setSearchTarget({owner:cloud.ownerId,record});
       }}/>}
      {!cloud&&presentation?.searchOpen&&presentation.onCloseSearch&&!mobile&&<TimetableDialog label="Search" close={presentation.onCloseSearch}
       actions={<NativeButton type="button" className="button" onClick={presentation.onCloseSearch}>Close</NativeButton>}>
       <p className="empty">Reconnect to load your study records.</p>
      </TimetableDialog>}
      {selectedSearch&&!mobile&&searchOverlay()}
      {cloud&&guidedData&&!busy&&!mobile&&<MaterialContext.Provider value={materialServices(false)}><StudyMode requested={practice?.owner===cloud.ownerId?practice.request:undefined} onRequested={()=>setPractice(undefined)} key={'guided-study:'+cloud.ownerId} musicMount={spotifyEnabled?mountStudySpotify:undefined} data={guidedData} review={guidedReview} checkpointKey={studyCheckpointKey(cloud.ownerId,variant??'hub')??undefined} request={plannerAiRequest} renderEditor={scope=><GuidedFlashcardActivity key={JSON.stringify(scope)} snapshot={cloud.snapshot} revision={cloud.revision} save={saveStudy} scope={scope} owner={cloud.ownerId} {...(variant==='lc'||variant==='jc'?{brand:variant}:{})}/>} renderReview={scope=><EmbeddedSmartReview autoStart key={scope.reviewId} {...scope} snapshot={cloud.snapshot} revision={cloud.revision} save={saveStudy} request={plannerAiRequest} courseReader={variant==='lc'?courseSpecReader:undefined} readRecording={async(path,signal)=>{if(!isOwnedRecording(path,cloud.ownerId)||session.getSnapshot()!==account)return null;const {data,error}=await client.storage.from('music-audio').download(path,{}, {signal,cache:'no-store'});return !error&&!signal.aborted&&session.getSnapshot()===account?data:null;}}/>} visible={(!!presentation||view==='planner')&&guidedVisible&&!adminOpen} save={guidedSave} open={returnGuided} close={()=>setGuidedVisible(false)} projectDay={projectGuidedDay} onActiveChange={setGuidedActive} blocked={protectedPending||studyBusy||adminOpen}/></MaterialContext.Provider>}
    </PracticeServices.Provider>
  );
}

export default function StagingAccount({ config, initialView='planner', plannerView, viewRequest=0, plannerRequest=0, practiceSection,onPendingChange, onNotebookMaths, onOpenGuidedStudy, onAppearanceChange, onStudyFocusChange, spotifyReturn=null, mobile=false,adminOpen=false,onCloseAdmin }: { spotifyReturn?:SpotifyReturn|null;config:StudyAccountConfig; initialView?:AccountView; practiceSection?:PracticeSection|null|undefined;plannerView?:PlannerView;viewRequest?:number;plannerRequest?:number;onPendingChange?:((pending:boolean)=>void)|undefined;onNotebookMaths?:(()=>void)|undefined;onOpenGuidedStudy?:(()=>boolean)|undefined;onAppearanceChange?:((appearance:AccountAppearance|null)=>void)|undefined;onStudyFocusChange?:((active:boolean)=>void)|undefined;mobile?:boolean;adminOpen?:boolean;onCloseAdmin?:(()=>void)|undefined }) {
  const presentation=useContext(ParityContext);
  const reportIdentity=presentation?.reportIdentity;
  const [connection,setConnection]=useState<{client:SupabaseClient;recoveryFetch:RecoveryFetch;recoveryId?:string;recoveryMarker?:string}|null>(null);
  const [sessionState,setSessionState]=useState<{client:SupabaseClient;marker:string|null;session:Session}|null>(null);
  const activeSession=useRef<{marker:string|null;session:Session}|null>(null);
  const [guestPaperDirty,setGuestPaperDirty]=useState(false);
  const [opening,setOpening]=useState(false),[openError,setOpenError]=useState('');
  const pending=useRef(false);
  const client=connection?.client??null;
  const production=config.mode==='production';
  const recoveryKey=config.storageKey+':password-recovery';
  const sharedRecoveryKey=recoveryKey+':shared';
  const recoveryMutex=sharedRecoveryKey+':operation';
  const lock=useMemo(()=>createRecoveryLock({
    getItem:key=>window.localStorage.getItem(key),
    setItem:(key,value)=>window.localStorage.setItem(key,value),
    removeItem:key=>window.localStorage.removeItem(key)
  },sharedRecoveryKey),[sharedRecoveryKey]);
  const [marker,setMarker]=useState(()=>lock.read());
  const [clearing,setClearing]=useState(false);
  const blocked=marker!==null&&(!connection?.recoveryId||connection.recoveryMarker!==marker||recoveryOwner(marker)!==connection.recoveryId);
  const session=sessionState&&sessionState.client===client&&sessionState.marker===marker&&!blocked?sessionState.session:null;
  useEffect(()=>{
    const sync=()=>{
      const next=lock.read();
      if(activeSession.current&&activeSession.current.marker!==next)activeSession.current.session.close();
      setMarker(next);
    };
    const changed=(event:StorageEvent)=>{
      if(event.key!==sharedRecoveryKey&&event.key!==null)return;
      if(event.key===sharedRecoveryKey&&event.newValue===null&&recoveryOwner(event.oldValue)){
        try{if(sessionStorage.getItem(recoveryKey)===recoveryOwner(event.oldValue))sessionStorage.removeItem(recoveryKey);}catch{/* Best effort for old marker. */}
      }
      sync();
    };
    window.addEventListener('storage',changed);window.addEventListener('focus',sync);
    sync();
    return ()=>{window.removeEventListener('storage',changed);window.removeEventListener('focus',sync);};
  },[lock,sharedRecoveryKey,recoveryKey]);

  function finishRecovery(){
    if(marker===null)return lock.read()===null;
    if(!connection?.recoveryId||connection.recoveryMarker!==marker||recoveryOwner(marker)!==connection.recoveryId||!lock.clear(marker))return false;
    try{sessionStorage.removeItem(recoveryKey);}catch{/* Old tab-only marker is best effort. */}
    setMarker(lock.read());return true;
  }

  async function abandonRecovery(){
    if(!client||!marker||clearing||lock.read()!==marker||!window.confirm('Sign out and abandon this password recovery attempt? You can request a new recovery link.'))return;
    setClearing(true);setOpenError('');
    try{
      await runExclusiveRecovery(navigator.locks,recoveryMutex,async()=>{
      const cached=await client.auth.getSession();
      if(cached.error||lock.read()!==marker)throw Error('Recovery changed');
      if(cached.data.session){
        const result=await client.auth.signOut({scope:'local'});
        if(result.error)throw Error('Sign-out failed');
      }
      const after=await client.auth.getSession();
      if(after.error||after.data.session||!lock.clear(marker))throw Error('Recovery changed');
      try{sessionStorage.removeItem(recoveryKey);}catch{/* Old marker is best effort. */}
      setMarker(lock.read());
      });
    }catch{setOpenError('The recovery session could not be safely cleared. Request a new link or try signing out again.');}
    finally{setClearing(false);}
  }
  const storage=useMemo<Pick<Storage,'getItem'|'setItem'>>(()=>production?{
    getItem:key=>window.localStorage.getItem(key),setItem:(key,value)=>window.localStorage.setItem(key,value)
  }:emptyLegacyStorage,[production]);

  useEffect(()=>{
    if(!reportIdentity)return;
    if(blocked)reportIdentity({...initialIdentity,status:'recovery'});
    else if(openError&&!connection)reportIdentity({...initialIdentity,status:'unavailable'});
  },[reportIdentity,blocked,openError,connection]);
  async function open(){
    if(pending.current||connection)return;
    if(guestPaperDirty&&!window.confirm('Open the account? Export your unsaved paper draft first if you need it.'))return;
    setGuestPaperDirty(false);
    pending.current=true;setOpening(true);setOpenError('');
    const callback=readAuthReturn(window.location.href);
    const legacy=readLegacyAuthReturn(window.location.href);
    let opened: {client:SupabaseClient;recoveryFetch:RecoveryFetch;recoveryId?:string;recoveryMarker?:string}|null=null;
    try{
      // Remove callback credentials before any further network activity.
      if(callback||legacy)window.history.replaceState(null,'',window.location.pathname);
      const recoveryFetch=createRecoveryFetch(config.projectUrl,window.fetch.bind(window),()=>lock.read()!==null);
      const client=createClient(config.projectUrl,config.publicKey,{global:{fetch:recoveryFetch.fetch},
        auth:{storageKey:config.storageKey,detectSessionInUrl:false,flowType:'pkce'}});
      opened={client,recoveryFetch};
      let recoveryId:string|undefined;
      let recoveryMarker:string|undefined;
      if(callback||legacy){
        await runExclusiveRecovery(navigator.locks,recoveryMutex,async()=>{
        if(callback&&callback.status!=='code'||legacy&&(!production||legacy.status!=='tokens')||callback&&legacy)throw Error('Invalid callback');
        if(lock.read()!==null)throw Error('Another recovery is active');
        let verifiedLegacyId:string|undefined;
        if(legacy?.status==='tokens'){
          const verified=await client.auth.getUser(legacy.accessToken);
          if(verified.error||!verified.data.user?.id||!verified.data.user.email)throw Error('Legacy identity unavailable');
          if(!window.confirm('Continue with this older sign-in link for '+verified.data.user.email+'? Only continue if you requested this link.')){
            return;
          }
          verifiedLegacyId=verified.data.user.id;
        }
        const pendingLock=lock.begin(crypto.randomUUID());
        if(!pendingLock)throw Error('Recovery lock unavailable');
        setMarker(pendingLock);
        let mode:string|undefined;
        let result;
        if(callback?.status==='code'){
          mode=callback.mode;
          result=await client.auth.exchangeCodeForSession(callback.code);
        }else if(legacy?.status==='tokens'){
          mode=legacy.mode;
          result=await client.auth.setSession({access_token:legacy.accessToken,refresh_token:legacy.refreshToken});
        }else throw Error('Invalid callback');
        if(result.error||!result.data.user||!result.data.session||lock.read()!==pendingLock||
          (verifiedLegacyId&&result.data.user.id!==verifiedLegacyId))throw Error('Callback failed');
        const verified=await client.auth.getUser(result.data.session.access_token);
        if(verified.error||verified.data.user?.id!==result.data.user.id||lock.read()!==pendingLock)throw Error('Callback identity unavailable');
        const redirectType='redirectType' in result.data?result.data.redirectType:null;
        if(mode==='recovery'||redirectType==='recovery'){
          recoveryId=result.data.user.id;
          const confirmed=lock.confirm(pendingLock,recoveryId);
          if(!confirmed)throw Error('Recovery lock changed');
          recoveryMarker=confirmed;
          setMarker(confirmed);
          try{sessionStorage.setItem(recoveryKey,recoveryId);}catch{/* Shared marker is authoritative. */}
        }else{
          if(!lock.clear(pendingLock))throw Error('Recovery lock changed');
          setMarker(null);
        }
        });
      }else{
        // Upgrade the earlier per-tab marker without opening an unlocked account.
        const oldMarker=sessionStorage.getItem(recoveryKey);
        let shared=lock.read();
        if(oldMarker&&shared===null){
          await runExclusiveRecovery(navigator.locks,recoveryMutex,async()=>{
          const current=await client.auth.getSession();
          if(current.error)throw Error('Recovery identity unavailable');
          if(current.data.session?.user.id===oldMarker){
            const pendingLock=lock.begin(crypto.randomUUID());
            if(!pendingLock)throw Error('Recovery lock unavailable');
            shared=lock.confirm(pendingLock,oldMarker);
            if(!shared)throw Error('Recovery lock unavailable');
          }else sessionStorage.removeItem(recoveryKey);
          });
        }
        setMarker(lock.read());
        if(shared){
          const owner=recoveryOwner(shared);
          const current=await client.auth.getSession();
          if(owner&&!current.error&&current.data.session?.user.id===owner){
            const verified=await client.auth.getUser(current.data.session.access_token);
            if(!verified.error&&verified.data.user?.id===owner&&lock.read()===shared){recoveryId=owner;recoveryMarker=shared;}
          }
        }
      }
      setConnection({...opened,...(recoveryId&&recoveryMarker?{recoveryId,recoveryMarker}:{})});
    }catch{
      setMarker(lock.read());
      if(opened&&lock.read()!==null)setConnection(opened);
      setOpenError('The account session could not be opened. If this was an email or Google link, request a new link and open it in the same browser. An unfinished recovery must be cleared before continuing.');
    }finally{pending.current=false;setOpening(false);}
  }

  useEffect(()=>{
    if(production||presentation||readAuthReturn(window.location.href)||readLegacyAuthReturn(window.location.href))void open();
  },[]);

  useEffect(() => {
    if (!connection||blocked||lock.read()!==marker) return;
    const next = createStudySession(connection.client as unknown as Parameters<typeof createStudySession>[0],
      storage, browserStudyConnectivity(window),marker?connection.recoveryId:undefined);
    activeSession.current={marker,session:next};
    setSessionState({client:connection.client,marker,session:next});
    return () => {next.close();if(activeSession.current?.session===next)activeSession.current=null;};
  }, [connection,storage,blocked,marker,lock]);


  return (
    <section className={presentation?'parity-account-content':'study-panel'} aria-label={presentation?'Study account':undefined} aria-labelledby={presentation?undefined:'staging-account'}>
      {!presentation&&<><h2 id="staging-account" >{production?'Your study account':'Staging account'}</h2>
      <p>{production?'This release candidate opens the existing study account. Unsynced browser copies are protected from overwrite.':'Use a disposable staging account to open and edit supported study data. This does not connect to your production account.'}</p></>}
      {presentation?.authVisible&&!production&&<p className="parity-staging-notice" role="note">Test environment — use a disposable staging account, not your production account.</p>}
      {openError&&<p role="alert">{openError}</p>}
      {client&&blocked?<div role="status"><p>Account access is locked while a password recovery attempt is active in this browser.</p><NativeButton type="button" disabled={clearing} onClick={()=>void abandonRecovery()}>Sign out and clear unfinished recovery</NativeButton></div>:client && session && connection ? <AccountWorkspace spotifyReturn={spotifyReturn} client={client} session={session} recoveryFetch={connection.recoveryFetch} recoveryCurrent={()=>marker!==null&&connection.recoveryMarker===marker&&recoveryOwner(marker)===connection.recoveryId&&lock.read()===marker} finishRecovery={finishRecovery} storage={storage} config={config} initialView={initialView} practiceSection={practiceSection} viewRequest={viewRequest} plannerRequest={plannerRequest} mobile={mobile} onPendingChange={onPendingChange} onNotebookMaths={onNotebookMaths} onOpenGuidedStudy={onOpenGuidedStudy} onAppearanceChange={onAppearanceChange} onStudyFocusChange={onStudyFocusChange} adminOpen={adminOpen} onCloseAdmin={onCloseAdmin} {...(plannerView?{plannerView}:{})}/>
        : client||opening ? <p role="status">{production?'Opening your study session…':'Opening the staging session…'}</p> : (
          <NativeButton type="button" onClick={()=>void open()}>{production?'Open study account':'Open staging account'}</NativeButton>
        )}
      {!client&&initialView==='assessments'&&!opening&&!presentation&&<p>Open your study workspace to see your personal examinations.</p>}
      {!client&&initialView==='papers'&&!opening&&<PastPapers onDirtyChange={setGuestPaperDirty}/>}
      {!client&&initialView==='games'&&<><h1>Fun</h1><details className="card section"><summary>Sparky’s Closet</summary><ClosetGuest originalUrl={site.origin}/></details><Games/></>}
      {!client&&initialView==='formula'&&AccountFormulaBook&&<Suspense fallback={<p role="status">Loading formula book…</p>}><AccountFormulaBook/></Suspense>}
      {!client&&initialView==='closet'&&<ClosetGuest originalUrl={site.origin}/>}
      {!client&&initialView==='requests'&&<FeatureRequestsGuest originalUrl={site.origin}/>}
      {!client&&initialView==='community'&&<CommunityGuest originalUrl={site.origin}/>}
      {!client&&initialView==='sparky'&&<Sparky originalUrl={site.origin}/>}
      {!client&&initialView==='maths'&&<MathsHelper initialCourse={variant==='jc'?'jc':'lc'} originalUrl={site.origin+'/maths-helper'}/>}
    </section>
  );
}
