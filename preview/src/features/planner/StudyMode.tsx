import {TopicPractice} from '../papers/TopicPractice';
import {lazy,Suspense,useCallback,useContext,useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {ParityContext} from '../../parity/presentation';
import {LegacyDialog} from '../../parity/LegacyDialog';
import type {SavedStudyDay} from './saved-study-plans';
import {clearPracticeDraft,practiceDraftKey,readPracticeDraft} from '../learning/practice-draft';
import type {PracticeDraftBinding} from '../learning/usePracticeDraft';
import type {MaterialSelfCheck} from '../learning/material-self-check';
import {finalSessionActivities,sessionReviewSummary} from '../learning/session-review';
import {activityMeasurement,type ActivityLogRow} from '../learning/activity-history';
import {readCheckpoint,writeCheckpoint,clearCheckpoint,restoreStudyCheckpoint,checkpointActivityMatches,type StudyCheckpoint} from '../learning/study-checkpoint';
import type {createStudyAiJson} from '../../data/study-ai-json';
import type {ReviewSummary} from '../flashcards/review-summary';
import {studyActivityCandidates,chooseStudyActivity,studyActivityPresentation,coveredSectionForActivity,materialQuestionForActivity,workedExampleForActivity,type PreviousStudyActivity,type StudyActivity} from '../learning/study-activities';
import {StudyMaterialsEditor} from '../learning/StudyMaterialsEditor';
import {MATERIAL_ATTEMPT_LIMIT,independentMaterialAttempt,materialAttemptMatchesScope} from '../learning/study-materials';
import {MaterialQuestionActivity} from '../learning/MaterialQuestionActivity';
import {SavedPracticeActivity} from '../learning/SavedPracticeActivity';
import {ChapterReviewActivity} from '../learning/ChapterReviewActivity';
import {ClassCoverageEditor} from '../learning/ClassCoverageEditor';
import {assessmentTargetCurrent} from '../learning/assessment-scope';
import {ExamScopePracticePicker} from '../learning/ExamScopePracticePicker';
import {selectExamPractice} from '../learning/exam-scope-practice';
import {Button,Checkbox,SelectField,TextInput} from '../../ui/controls';
import {NativeButton} from '../../ui/native-controls';
import {TopicRecallActivity} from '../learning/TopicRecallActivity';
import {StudySpotifyEmbed} from './StudySpotifyEmbed';
import {calendarSegments} from './planner-calendar';
import {plannerClock} from './self-study-automation';
import {timeLabel,type PlannerData} from './planner-model';
import {Celebrate,CountUp,RollingText,TimeRing,useFancy} from '../../motion/react';
import {advanceStudyMode,observeStudyMode,canTakeBreak,createStudyMode,resolveGuidedNextTask,studyModeTime,type StudyModeAction,type StudyModeSession} from './study-mode';
import type {SavePlanner} from './PlannerWorkspace';
import './study-mode.css';

const BreakGamePicker=lazy(()=>import('../games/Games').then(module=>({default:module.BreakGamePicker})));
const suggestions=['Get up and stretch, or step outside for a minute of fresh air.','Get a glass of water and walk around.','Take your eyes away from the screen for a few minutes.','Listen to a song away from your desk.'];
const clock=(ms:number)=>{const seconds=Math.floor(Math.max(0,ms)/1000);return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');};
export type StudyReviewRenderer=(scope:{deckId:string;subjectId:string;reviewId:string;questionId?:string;onExitWarning?:(warning:string|undefined)=>void})=>ReactNode;
export type StudyEditorRenderer=(scope:import('../learning/guided-editor-scope').GuidedEditorScope)=>ReactNode;
export function StudyMode({data,review,visible,save,open,request,renderReview,renderEditor,checkpointKey,close,projectDay,onActiveChange,musicMount,blocked=false}:{data:PlannerData;musicMount?:((node:HTMLDivElement|null)=>void)|undefined;close?:()=>void;projectDay?:((date:string)=>SavedStudyDay|null)|undefined;onActiveChange?:((active:boolean)=>void)|undefined;blocked?:boolean;renderEditor?:StudyEditorRenderer|undefined;checkpointKey?:string|undefined;renderReview?:StudyReviewRenderer|undefined;request?:ReturnType<typeof createStudyAiJson>|undefined;review?:ReviewSummary|undefined;visible:boolean;save:SavePlanner|undefined;open:()=>void|boolean}){
 const parity=!!useContext(ParityContext);
 const [session,setSession]=useState<StudyModeSession|null>(null),[minutes,setMinutes]=useState('45'),[showCountdown,setShowCountdown]=useState(false),[showTaskClock,setShowTaskClock]=useState(false),[musicOpen,setMusicOpen]=useState(false),[spotifyEmbed,setSpotifyEmbed]=useState('');
 const [activity,setActivity]=useState<StudyActivity|null>(null),[handled,setHandled]=useState<string[]>([]),[previous,setPrevious]=useState<PreviousStudyActivity|undefined>(undefined),[sinceBreak,setSinceBreak]=useState(0),[scope,setScope]=useState(''),[allowUntracked,setAllowUntracked]=useState(true),[activityLog,setActivityLog]=useState<ActivityLogRow[]>([]);
 const [reviewId,setReviewId]=useState(''),[returningReviewId,setReturningReviewId]=useState('');
 const [checkedMethod,setCheckedMethod]=useState<string|undefined>(undefined),[materialCheck,setMaterialCheck]=useState<MaterialSelfCheck|undefined>(undefined);
 const [sessionDate,setSessionDate]=useState(''),[scheduledDeadline,setScheduledDeadline]=useState<number|null>(null),[recovery,setRecovery]=useState<StudyCheckpoint|null>(()=>{try{return checkpointKey?readCheckpoint(window.sessionStorage,checkpointKey):null;}catch{return null;}}),[checkpointFailed,setCheckpointFailed]=useState(false);
 const [taskIds,setTaskIds]=useState<string[]>([]),[topicIds,setTopicIds]=useState<string[]>([]),[saving,setSaving]=useState(false),[savingPilot,setSavingPilot]=useState(false),[pilotMessage,setPilotMessage]=useState(''),[budgetMessage,setBudgetMessage]=useState(''),[savingBudget,setSavingBudget]=useState(false);
 // Read the latest child warning directly in navigation handlers, without waiting for a parent render.
 const exitWarning=useRef<string|undefined>(undefined);
 const activityWarning=useRef<string|undefined>(undefined),bankDirty=useRef(false);
 const setExitWarning=useCallback((warning:string|undefined)=>{
  activityWarning.current=warning;
  exitWarning.current=[warning,bankDirty.current?'Your exam answer has unsaved edits. Save or export it before leaving.':''].filter(Boolean).join(' ')||undefined;
 },[]);
 const bankChange=useCallback((dirty:boolean)=>{bankDirty.current=dirty;setExitWarning(activityWarning.current);},[setExitWarning]);
 const [startMessage,setStartMessage]=useState(''),[endMessage,setEndMessage]=useState('');
 const [minimized,setMinimized]=useState(false),[awaySince,setAwaySince]=useState<number|null>(null);
 const [minimiseWarning,setMinimiseWarning]=useState<string|undefined>(undefined);
 function requestMinimise(){if(minimiseWarning){setMinimiseWarning(undefined);return;}if(exitWarning.current){setMinimiseWarning(exitWarning.current);return;}setMinimized(true);}
 const [advancedSetup,setAdvancedSetup]=useState(false);
 const [breakGames,setBreakGames]=useState(false),[scheduleNow,setScheduleNow]=useState(()=>new Date());
 const saveInFlight=useRef(false);
 const phase=session?.phase;
 const fancy=useFancy();
 const finalLog=useMemo(()=>finalSessionActivities(activityLog,session,activity,reviewId,handled),[activityLog,session,activity,reviewId,handled]);
 useEffect(()=>{if(phase!=='break'||!visible||minimized)setBreakGames(false);},[phase,visible,minimized]);
 const activeSession=!!session;
 useEffect(()=>{onActiveChange?.(activeSession);return()=>onActiveChange?.(false);},[activeSession,onActiveChange]);
 useEffect(()=>{if(!activeSession)return;const guard=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};window.addEventListener('beforeunload',guard);return()=>window.removeEventListener('beforeunload',guard);},[activeSession]);
 const holdAnswer=!!activity&&['material-question','chapter-review','saved-practice','flashcard-review','topic-review','flashcard-create','flashcard-audit'].includes(activity.kind);
 const compact=!!session&&(!visible||minimized);
 useEffect(()=>{setAwaySince(compact?performance.now():null);},[compact]);
 useEffect(()=>{if(compact&&reviewId)setReturningReviewId(reviewId);},[compact,reviewId]);
 useEffect(()=>{
  if(!phase||phase==='review')return;
  const tick=()=>{const now=performance.now();setSession(previous=>previous?observeStudyMode(previous,now,holdAnswer):previous);};
  const interval=window.setInterval(tick,1000);document.addEventListener('visibilitychange',tick);
  return ()=>{window.clearInterval(interval);document.removeEventListener('visibilitychange',tick);};
 },[phase,holdAnswer]);
 useEffect(()=>{
  if(!checkpointKey||!session||!sessionDate)return;
  try{const wallSavedAt=Date.now();const value:StudyCheckpoint={version:1,date:sessionDate,session,wallSavedAt,scheduledDeadline,activityId:activity?.id??null,...(activity?.kind==='material-question'&&activity.materialReviewedAt!==undefined&&activity.materialScopeKey?{materialIdentity:{reviewedAt:activity.materialReviewedAt,scopeKey:activity.materialScopeKey}}:{}),reviewId,handled,sinceBreak,scope,allowUntracked,taskIds,topicIds,rating:'',activityLog:finalLog};setCheckpointFailed(!writeCheckpoint(window.sessionStorage,checkpointKey,value));}catch{setCheckpointFailed(true);}
 },[checkpointKey,sessionDate,scheduledDeadline,session,activity,reviewId,handled,sinceBreak,scope,allowUntracked,taskIds,topicIds,finalLog]);
 useEffect(()=>{if(!visible||activeSession)return;const refresh=()=>setScheduleNow(new Date());refresh();const id=window.setInterval(refresh,1000);document.addEventListener('visibilitychange',refresh);return()=>{window.clearInterval(id);document.removeEventListener('visibilitychange',refresh);};},[visible,activeSession]);
 const current=plannerClock(activeSession?new Date():scheduleNow);
 const active=calendarSegments(data,current.date).filter(s=>s.sourceDate===current.date&&s.event.type==='study'&&s.start<=current.minute&&s.end>current.minute);
 const scheduled=active.length===1?active[0]:undefined;
 const automatic=data.planningMode!=='custom'&&data.planningMode!=='none';
 function candidates(date:string,planned:StudyModeSession['plannedItems']=[],subjectId=scope,untracked=allowUntracked){
  const base=studyActivityCandidates(data,review,{date,...(subjectId?{subjectId}:{}),allowUntrackedDecks:untracked});
  const plannedIds=new Set(planned.map(i=>i.learningActivityId).filter(Boolean));
  const result=base.map(a=>plannedIds.has(a.id)?{...a,priority:a.priority+8}:a);
  for(const item of planned){if(item.learningActivityId||item.logged||subjectId&&item.subjectId!==subjectId)continue;
   const matching=result.find(a=>a.subjectId===item.subjectId&&(a.title===item.label||'Homework: '+a.title===item.label||'Project: '+a.title===item.label));
   if(matching){matching.priority+=8;continue;}
   result.push({id:'manual:'+item.id,kind:'manual',subjectId:item.subjectId,title:item.label,minutes:item.minutes,minimum:5,priority:70,essential:false,reason:'Existing saved study activity',instructions:'Follow this saved activity using material you have covered. Do not treat the timer as evidence of mastery.',plannedItemId:item.id});
  }
  return result;
 }
 async function changePilot(enabled:boolean,format:'list'|'timeline'|'typed'='list'){
  if(!save||savingPilot)return;
  const label=format==='list'?'list recall':format==='timeline'?'timeline ordering':'approved exact typed answers';
  if(enabled&&!window.confirm('Enable the experimental scheduler for future deterministically marked '+label+' reviews? Other questions keep their current scheduling.'))return;
  setSavingPilot(true);setPilotMessage('');
  try{const ok=await save({kind:'set-recall-pilot',enabled,format});setPilotMessage(ok?'Scheduling preference saved. Existing due dates remain unchanged.':'Preference was not confirmed saved.');}catch{setPilotMessage('Preference was not confirmed saved.');}finally{setSavingPilot(false);}
 }
 async function changeBudget(minutes:number){
  if(!save||savingBudget)return;
  setSavingBudget(true);setBudgetMessage('');
  try{setBudgetMessage(await save({kind:'set-guided-review-budget',minutes})?'Review budget saved.':'Review budget was not confirmed saved.');}catch{setBudgetMessage('Review budget was not confirmed saved.');}finally{setSavingBudget(false);}
 }
 function clearAnswerDraft(){if(checkpointKey){try{clearPracticeDraft(window.sessionStorage,practiceDraftKey(checkpointKey));}catch{/* Storage unavailable. */}}}
 function discardCheckpoint(){clearAnswerDraft();if(checkpointKey){try{clearCheckpoint(window.sessionStorage,checkpointKey);}catch{/* Storage unavailable. */}}setRecovery(null);setSession(null);}
 function resumeCheckpoint(){
  if(!recovery||blocked)return;
  const restored=restoreStudyCheckpoint(recovery,plannerClock().date,performance.now(),Date.now());
  if(!restored)return;
  setStartMessage('');setEndMessage('');
  const fresh=candidates(restored.date,restored.session.plannedItems,restored.scope,restored.allowUntracked);
  const active=fresh.find(a=>checkpointActivityMatches(restored,a))??null;
  const next=restored.session.adaptive&&restored.session.phase==='task'&&!active?advanceStudyMode(restored.session,'skip-task',restored.session.observedAt):{...restored.session};
  if(!active&&next.phase==='break')delete next.pausedTaskMs;
  if(!active)clearAnswerDraft();
  setSessionDate(restored.date);setScheduledDeadline(restored.scheduledDeadline);setScope(restored.scope);setAllowUntracked(restored.allowUntracked);setActivity(active);
  setCheckedMethod(undefined);setMaterialCheck(undefined);setHandled(restored.handled);setSinceBreak(restored.sinceBreak);setReviewId(restored.reviewId);setReturningReviewId(restored.reviewId);
  setTaskIds(restored.taskIds.filter(id=>data.tasks.some(t=>t.id===id&&!t.done&&t.type!=='test')));
  setTopicIds(restored.topicIds.filter(id=>data.reviewTopics?.some(t=>t.id===id)));
  setActivityLog(restored.activityLog);const last=restored.activityLog.at(-1)?.outcome==='finished'?restored.activityLog.at(-1)?.measurement:undefined;setPrevious(last?{kind:last.kind,subjectId:last.subjectId,...(last.kind==='chapter-review'&&last.id.startsWith('section:')?{sectionId:last.id.slice(8),completedMethod:last.practiceMethod}: {})}:undefined);setMinimized(false);setRecovery(null);setSession(next);
 }
 function begin(mode:'open'|'timed'|'scheduled',manual=false){
  if(bankDirty.current&&!window.confirm(exitWarning.current))return;
  if(session||recovery||blocked)return;
  const now=plannerClock(),value=Number(minutes);
  const segment=mode==='scheduled'?calendarSegments(data,now.date).filter(s=>s.sourceDate===now.date&&s.event.type==='study'&&s.start<=now.minute&&s.end>now.minute):[];
  if(mode==='timed'&&(!Number.isInteger(value)||value<10||value>240)||mode==='scheduled'&&segment.length!==1)return;
  const event=segment[0],slot=event?.event.slots.find(s=>s.index===event.slotIndex);
  const day=projectDay?.(now.date)??data.studyDays?.find(d=>d.date===now.date&&d.readable);
  const block=event&&slot?.id?day?.blocks.find(b=>b.eventId===event.eventId&&b.slotId===slot.id&&b.start===event.start&&b.end===event.end):undefined;
  const wallNow=new Date();
  const remainingMs=mode==='scheduled'?Math.min(240*60000,(event!.end-now.minute)*60000-wallNow.getSeconds()*1000-wallNow.getMilliseconds()):null;
  if(remainingMs!==null&&remainingMs<=0)return;
  const duration=mode==='open'?null:remainingMs!==null?Math.ceil(remainingMs/60000):value;
  const guided=automatic&&!manual;
  const nextStart=performance.now(),initial=createStudyMode(crypto.randomUUID(),nextStart,duration,block?.items??[],mode==='scheduled',guided);
  const nextSession=remainingMs===null?initial:{...initial,endAt:nextStart+remainingMs};
  const first=guided?chooseStudyActivity(candidates(now.date,nextSession.plannedItems),duration??240,new Set()):null;
  if(guided&&!first){setStartMessage('No eligible activity fits this session. Choose another subject or start a manual timer.');return;}
  setStartMessage('');setEndMessage('');
  setSessionDate(now.date);setScheduledDeadline(remainingMs!==null?Date.now()+remainingMs:null);setTaskIds([]);setTopicIds([]);setShowCountdown(false);setShowTaskClock(false);setMusicOpen(false);setMinimized(false);
  clearAnswerDraft();
  setCheckedMethod(undefined);setMaterialCheck(undefined);setReviewId(crypto.randomUUID());setHandled([]);setPrevious(undefined);setSinceBreak(0);setActivityLog([]);
  setActivity(first);
  setSession(nextSession);
 }
 function startExamQuestion(sectionIds:string[]){
  if(!session||session.phase!=='task'||activity?.kind!=='exam-prep'||sessionDate!==plannerClock().date||activity.assessment&&!assessmentTargetCurrent(data,activity.assessment))return false;
  const now=Math.max(session.observedAt,performance.now());
  const allocated=activity.minutes*60000-Math.max(0,now-session.phaseStartedAt);
  const available=session.endAt===null?allocated:Math.min(allocated,session.endAt-now);
  const selected=selectExamPractice(data,activity.subjectId,sectionIds,sessionDate,Math.floor(available/60000),new Set(handled));
  if(!selected)return false;
  clearAnswerDraft();setHandled(old=>[...new Set([...old,activity.id])]);
  setCheckedMethod(undefined);setMaterialCheck(undefined);setReviewId(crypto.randomUUID());setActivity(selected);
  return true;
 }
 function action(value:StudyModeAction){
  if(!session)return;
  setMinimiseWarning(undefined);
  if(session.phase==='task'&&['finish-task','skip-task','finish'].includes(value)&&exitWarning.current&&!window.confirm(exitWarning.current))return;
  const now=performance.now();let next=advanceStudyMode(session,value,now);
  if(session.adaptive){
   let nextHandled=handled, nextPrevious=previous;
   if((value==='finish-task'||value==='skip-task')&&session.phase==='task'&&(next.phase==='deciding'||next.phase==='review')&&activity){
    clearAnswerDraft();nextHandled=[...new Set([...handled,activity.id])];setHandled(nextHandled);
    const outcome=value==='finish-task'?'finished':'skipped';
    const method=outcome==='finished'&&activity.kind==='chapter-review'&&coveredSectionForActivity(data.learningCoverage,activity.subjectId,activity.chapterId,activity.sectionId)&&activity.practiceMethods?.some(m=>m.id===checkedMethod)?checkedMethod:undefined;
    // Only a confirmed independent result or an explicit original-paper
    // comparison can carry a contrast into the next selection. A timer,
    // a skipped activity or an assisted mark is not sufficient.
    const completedIndependent=outcome==='finished'&&currentMaterial&&(
     currentMaterial.referenceOnly?materialCheck==='compared':
     !!data.studyMaterials?.attempts.some(a=>a.questionId===currentMaterial.id&&a.sessionId===session.id&&independentMaterialAttempt(a)&&materialAttemptMatchesScope(a,currentMaterial)&&a.feedback.earned/a.feedback.max>=.85)
    );
    nextPrevious=outcome==='finished'?{...activity,completedMethod:method,practiceContrasts:completedIndependent?activity.practiceContrasts:undefined}:undefined;setPrevious(nextPrevious);
    const checked=outcome==='finished'&&activity.kind==='material-question'&&currentMaterial?.referenceOnly&&materialCheck&&activity.materialReviewedAt!==undefined&&activity.materialScopeKey?{result:materialCheck,reviewedAt:activity.materialReviewedAt,scopeKey:activity.materialScopeKey}:undefined;
    const measurement=activityMeasurement(returningReviewId===reviewId?{...activity,timingLimited:true}:activity,Math.max(0,next.taskMs-session.taskMs)+(session.pausedTaskMs??0),outcome,method,checked);
    setActivityLog(old=>[...old,{title:activity.title,outcome,reviewId,...(measurement?{measurement}:{})}]);
    if(value==='finish-task'&&activity.classTopicId)setTopicIds(old=>[...new Set([...old,activity.classTopicId!])]);
   }
   const autoContinue=(value==='finish-task'||value==='skip-task')&&next.phase==='deciding'&&next.taskMs-sinceBreak<2700000;
   if(value==='next-task'&&session.phase==='break'&&session.pausedTaskMs!==undefined)setSinceBreak(next.taskMs);
   else if(autoContinue||value==='next-task'&&next.phase==='task'&&session.phase!=='task'){
    const remaining=next.endAt===null?240:Math.floor((next.endAt-next.observedAt)/60000);
    if(session.phase==='break')setSinceBreak(next.taskMs);
    else if(session.phase==='deciding'&&session.taskMs-sinceBreak>=2700000)setSinceBreak(Math.max(sinceBreak,session.taskMs-1800000));
    const chosen=chooseStudyActivity(candidates(plannerClock().date,next.plannedItems),remaining,new Set(nextHandled),nextPrevious);
    next=resolveGuidedNextTask(autoContinue?next:session,now,!!chosen);
    setCheckedMethod(undefined);setMaterialCheck(undefined);setReviewId(crypto.randomUUID());setActivity(chosen);
    if(!chosen)setEndMessage('No more activities fit. Review and save your session.');
   }
  }else if(value==='finish-task'&&session.phase==='task'&&next.completedTasks>session.completedTasks){
   const item=session.plannedItems[session.completedTasks];setActivityLog(old=>[...old,{title:item?.label??'Free study',outcome:'finished'}]);
  }
  setSession(next);
 }
 function toggle(id:string,checked:boolean,set:(update:(old:string[])=>string[])=>void){
  set(old=>checked?[...new Set([...old,id])]:old.filter(value=>value!==id));
 }
 async function log(){
  if(!session||session.phase!=='review'||!save||saving||blocked||saveInFlight.current)return;
  const summary=sessionReviewSummary(data,session,finalLog,taskIds,topicIds);
  saveInFlight.current=true;setSaving(true);setEndMessage('');
  try{if(sessionDate===plannerClock().date&&await save({kind:'save-study-session',sessionId:session.id,date:sessionDate,taskMs:session.taskMs,rating:null,taskIds:summary.taskIds,topicIds:summary.topicIds,activities:finalLog.flatMap(row=>row.measurement?[row.measurement]:[])})){discardCheckpoint();if(parity)close?.();}else setEndMessage('Session save was not confirmed. Your review is still here.');}
  catch{setEndMessage('Session save was not confirmed. Your review is still here.');}
  finally{saveInFlight.current=false;setSaving(false);}
 }
 const time=session?studyModeTime(session):null;
 const summary=session?.phase==='review'?sessionReviewSummary(data,session,finalLog,taskIds,topicIds):null;
 const chapterScope=useMemo(()=>activity?.kind==='chapter-review'?coveredSectionForActivity(data.learningCoverage,activity.subjectId,activity.chapterId,activity.sectionId):undefined,[activity,data.learningCoverage]);
 const savedPractice=data.savedPractice?.find(p=>p.id===activity?.practiceId);
 const currentMaterial=useMemo(()=>activity?.kind==='material-question'?materialQuestionForActivity(data,activity):undefined,[data,activity]);
 const workedModel=useMemo(()=>activity?workedExampleForActivity(data,activity,current.date):undefined,[data,activity,current.date]);
 const draftScope=chapterScope?JSON.stringify([activity?.subjectId,chapterScope.chapter.id,chapterScope.chapter.book,chapterScope.chapter.edition,chapterScope.chapter.title,chapterScope.section.id,chapterScope.section.title]):currentMaterial?JSON.stringify([activity?.subjectId,currentMaterial.materialId,activity?.materialReviewedAt,activity?.materialScopeKey]):null;
 const draftBinding:PracticeDraftBinding|undefined=checkpointKey&&session&&sessionDate&&activity&&reviewId&&draftScope?{key:practiceDraftKey(checkpointKey),identity:{date:sessionDate,sessionId:session.id,reviewId,activityId:activity.id,scope:draftScope,kind:chapterScope?'chapter':'material'}}:undefined;
 const endedDraft=(()=>{if(!draftBinding||session?.phase!=='review')return null;try{return readPracticeDraft(window.sessionStorage,draftBinding.key,draftBinding.identity);}catch{return null;}})();
 if(compact&&session&&time)return <section className="sl-ui sl-card sl-stack sl-guided-study-compact" aria-label="Active guided study">
 <strong>{phase==='review'?'Study session awaiting review':phase==='task'?'Task '+(session.completedTasks+1):phase==='break'?'Break':'Choosing next step'}</strong>
 {phase!=='review'&&<output role="timer" aria-label="Overall guided study clock">{clock(time.sessionTime)} {session.endAt===null?'elapsed':'remaining'}</output>}
 {phase!=='review'&&awaySince!==null&&session.observedAt-awaySince>=180000&&<p className="sl-help">Ready to return to your study session?</p>}
 <Button variant="outline" disabled={blocked||saving} onClick={()=>{if(open()!==false)setMinimized(false);}}>Return to guided study</Button></section>;
 if(!visible)return null;
 const planned=session?.plannedItems[session.completedTasks];
 const requestedMinutes=Number(minutes),validMinutes=Number.isInteger(requestedMinutes)&&requestedMinutes>=10&&requestedMinutes<=240;
 const presentation=activity?studyActivityPresentation(activity):null;
 const embeddedActivity=activity&&['material-question','saved-practice','chapter-review','flashcard-review','flashcard-create','flashcard-audit','topic-review','exam-prep'].includes(activity.kind);
 const firstRecommendation=!session&&!recovery&&automatic&&validMinutes?chooseStudyActivity(candidates(current.date),requestedMinutes,new Set()):null;
 const body=<section className={'sl-ui sl-tool sl-stack '+(session&&session.phase!=='review'?'sl-study-active':session?'sl-study-review':'sl-study-start')} aria-label="Guided study mode">
 <fieldset className="sl-stack sl-guided-fieldset" disabled={blocked}>
 {!session&&<div className="sl-row" style={{justifyContent:'space-between',alignItems:'center'}}><h3>Study Mode</h3>{parity&&close&&<Button variant="outline" size="sm" onClick={close}>Cancel</Button>}</div>}
 {!session&&<TopicPractice onDirty={bankChange}/>}
 {checkpointFailed&&<p role="status">Browser checkpoint storage is unavailable. Save before leaving Study Mode.</p>}
 {!session&&recovery?<div className="sl-card sl-stack"><h4>Recover your study session</h4><p>Last checkpoint: {recovery.date}. Time away from this page is not counted as study. Saved test answers remain in your account.</p>{restoreStudyCheckpoint(recovery,current.date,performance.now(),Date.now())?<Button onClick={resumeCheckpoint}>Resume session</Button>:<p>This checkpoint is expired or from another study day. It cannot be resumed as today's study.</p>}<Button variant="outline" onClick={()=>{if(window.confirm('Discard this unsaved timer checkpoint and its local answer draft? Saved test answers remain in your account.'))discardCheckpoint();}}>Discard checkpoint</Button></div>:!session?<>
 {parity&&<p className="sl-study-intro">Choose how long you want to study. We’ll choose what to work on next.</p>}
 {parity&&<div className="sl-study-duration" aria-label="Session duration">{[15,30,45,60,90].map(n=><Button key={n} variant={Number(minutes)===n?'primary':'outline'} aria-pressed={Number(minutes)===n} onClick={()=>{setMinutes(String(n));setStartMessage('');}}>{n} min</Button>)}</div>}
 {automatic&&<><SelectField label="Subjects for this session" options={[{id:'',label:'Automatically choose subjects'},...data.subjects.map(s=>({id:s.id,label:s.name}))]} value={scope} onChange={value=>{setScope(value);setStartMessage('');}}/>{!parity&&<details className="sl-disclosure"><summary>Study preferences</summary><Checkbox label="Include existing decks and practice for subjects without chapter tracking" checked={allowUntracked} onChange={value=>{setAllowUntracked(value);setStartMessage('');}}/></details>}</>}
 {scheduled&&<div className="sl-row"><Button onClick={()=>begin('scheduled')}>Start scheduled study · {timeLabel(scheduled.end)}</Button>{automatic&&<Button variant="outline" onClick={()=>begin('scheduled',true)}>Start scheduled manual timer</Button>}</div>}
 {automatic&&data.studyMaterials&&data.studyMaterials.attempts.length>=MATERIAL_ATTEMPT_LIMIT&&<p role="status">Saved material-assessment history is full. Automatic study will use other activities and original-paper self-checks instead; your previous results are retained.</p>}{automatic&&(!parity||!firstRecommendation)&&<section className="sl-card sl-stack" aria-label="Starting activity recommendation"><h4>{firstRecommendation?'Suggested starting activity':'Ready when you are'}</h4>{firstRecommendation?<><p><strong>{firstRecommendation.title}</strong> · {firstRecommendation.minutes} min suggested</p></>:<p className="sl-help">No eligible activity fits the selected subject and duration. Add or confirm class progress, choose another subject, or use a manual timer.</p>}</section>}
 <TextInput label="Study session minutes" type="number" min={10} max={240} step={5} value={minutes} onChange={event=>{setMinutes(event.target.value);setStartMessage('');}}/>
 <div className="sl-row"><Button disabled={!Number.isInteger(Number(minutes))||Number(minutes)<10||Number(minutes)>240} onClick={()=>begin('timed')}>Start timed study</Button><Button variant="outline" onClick={()=>begin('open')}>Just start — no countdown</Button><Button variant="outline" disabled={!validMinutes} onClick={()=>begin('timed',true)}>{parity?'Start free study':'Start manual timer instead'}</Button></div>
 {startMessage&&<p role="status">{startMessage}</p>}
 {parity&&<Button variant="outline" size="sm" onClick={()=>setAdvancedSetup(v=>!v)} aria-expanded={advancedSetup}>{advancedSetup?'Hide study settings':'Study settings'}</Button>}
 {(!parity||advancedSetup)&&<div className="sl-stack sl-study-advanced">{parity&&<Checkbox label="Include existing decks and practice for subjects without chapter tracking" checked={allowUntracked} onChange={value=>{setAllowUntracked(value);setStartMessage('');}}/>}
 {review?.status==='ready'&&review.admission&&<details className="sl-disclosure"><summary>Review workload and new questions</summary>{review.decks.some(d=>(d.unavailableDue??0)>0)&&<p className="sl-help">{review.decks.reduce((n,d)=>n+(d.unavailableDue??0),0)} saved due questions cannot currently be opened. Check their source cards or recordings; they remain in history and are not included in the playable workload.</p>}<p>{review.admission.dueMinutes} minutes of known due reviews · {review.admission.upcomingMinutes} minutes additionally scheduled in the next 14 days.</p>{save&&<SelectField label="Daily review budget" value={String(review.admission.budget)} disabled={savingBudget} options={[...new Set([10,15,20,30,45,60,90,120,review.admission.budget])].sort((a,b)=>a-b).map(n=>({id:String(n),label:n+' minutes'}))} onChange={v=>void changeBudget(Number(v))}/>}<p>{review.admission.remaining} additional new questions allowed in the rolling 24-hour window. {review.admission.reason==='backlog'?'Clear some due reviews before introducing more.':review.admission.reason==='reserve'?'Upcoming reviews already fill the estimated budget.':review.admission.reason==='unknown'?'Some review data is unavailable or unclassified; manual testing remains available.':review.admission.reason==='daily-limit'?'The current introduction limit has been reached.':'The engine will reassess after each saved response.'}</p><p className="sl-help">This is a conservative planning limit, not a complete future workload prediction. It does not prevent creating flashcards, alter dates, or restrict manual Smart Test.</p>{budgetMessage&&<p role="status">{budgetMessage}</p>}</details>}
 {save&&<details className="sl-disclosure"><summary>Experimental recall scheduling</summary><p>Optional, separate pilots for native list recall, timeline ordering and explicitly authored exact typed answers. They start from future first responses and do not migrate existing due dates. Timeline ordering is cued sequence practice, not free recall. Self-marked, AI-marked and other question types retain ordinary scheduling. Turning either pilot off restores ordinary scheduling for that format's subsequent reviews, not historical dates.</p><Checkbox label="Use experimental FSRS scheduling for eligible list recall" checked={data.recallPilotEnabled===true} disabled={savingPilot} onChange={enabled=>void changePilot(enabled)}/><Checkbox label="Use experimental FSRS scheduling for eligible timeline ordering" checked={data.timelinePilotEnabled===true} disabled={savingPilot} onChange={enabled=>void changePilot(enabled,'timeline')}/><Checkbox label="Use experimental FSRS scheduling for approved exact typed answers" checked={data.typedPilotEnabled===true} disabled={savingPilot} onChange={enabled=>void changePilot(enabled,'typed')}/>{pilotMessage&&<p role="status">{pilotMessage}</p>}</details>}

 {automatic&&<details className="sl-disclosure sl-study-setup"><summary>Manage study materials and class progress</summary><div className="sl-stack"><ClassCoverageEditor data={data} review={review} save={save} request={request}/><StudyMaterialsEditor data={data} save={save} request={request} ownerKey={checkpointKey}/></div></details>}</div>}</>:session.phase==='review'?<>
 {endedDraft?.response&&<details className="sl-disclosure"><summary>Copy remaining local answer before ending the session</summary><p className="sl-help">This is not a recorded practice result. Copy any text you want to keep before saving or discarding the session.</p><p style={{whiteSpace:'pre-wrap'}}>{endedDraft.response}</p></details>}
 {endMessage&&<p role="status">{endMessage}</p>}
 <Celebrate/><h4>Session summary</h4>
 <div className="study-review-metrics"><div><strong>{clock(session.taskMs)}</strong><span>Focused study</span></div><div><strong><CountUp value={session.completedTasks}/></strong><span>Activities finished</span></div><div><strong>{clock(session.breakMs)}</strong><span>Breaks</span></div></div>
 {finalLog.length>0&&<section aria-label="Activities recorded"><h5>Activities</h5><ul className="study-review-activities">{finalLog.map((item,i)=><li key={i}><span>{item.title}{item.measurement&&<small> · {data.subjects.find(s=>s.id===item.measurement?.subjectId)?.name??'Study'} · {clock(item.measurement.observedMs)}</small>}</span><span>{item.interrupted?'Unfinished':item.outcome==='finished'?'Completed':'Skipped'}</span></li>)}</ul></section>}
 {summary&&summary.answers>0&&<p><strong>Smart Test:</strong> {summary.answers} answers recorded · {summary.correct} correct</p>}
 {summary&&summary.materialAttempts>0&&<p><strong>Question practice:</strong> {summary.materialAttempts} marked attempts · {summary.earned}/{summary.maximum} recorded marks</p>}
 {summary&&summary.tasks.length>0&&<section><h5>Assignments completed</h5><ul className="planner-list">{summary.tasks.map(t=><li key={t.id}>{t.title}{t.done?' · Already saved':''}</li>)}</ul></section>}
 {summary&&summary.topics.length>0&&<section><h5>Topics studied</h5><ul className="planner-list">{summary.topics.map(t=><li key={t.id}>{t.label}</li>)}</ul></section>}
 {!session.adaptive&&<p className="sl-help">Free study time is recorded. Work completed outside the interactive activities is not automatically assessed.</p>}
 {sessionDate!==current.date&&<p role="status">This session belongs to an earlier study day and cannot be saved as today's study log.</p>}
 {save?<Button disabled={saving||sessionDate!==current.date||(!session.taskMs&&!summary?.taskIds.length&&!summary?.topicIds.length)} onClick={()=>void log()}>{saving?'Saving…':'Save study session log'}</Button>:<p className="sl-help">This source is read-only. You can use the timer, but cannot save a study log here.</p>}
 <div className="sl-row"><Button variant="outline" disabled={saving} onClick={()=>setMinimized(true)}>Minimise session review</Button><Button variant="outline" disabled={saving} onClick={()=>{if(window.confirm('Discard this unsaved study session and its local answer draft?')){discardCheckpoint();if(parity)close?.();}}}>Discard session</Button></div>
 </>:<div className="study-session-shell">
 {parity?<><header className="study-session-bar">
  <div className="study-session-brand"><strong>Study Mode</strong><span>Activity {session.completedTasks+1}</span></div>
  <div className="study-session-tools">
   <div className="study-clock-control">{fancy&&showCountdown&&session.endAt!==null?<TimeRing fraction={time!.sessionTime/(session.endAt-session.startedAt)}/>:<span aria-hidden="true">◷</span>}<output role="timer" aria-label="Overall guided study clock" className={showCountdown?'':'study-clock-hidden'}><RollingText value={clock(time!.sessionTime)}/></output><span className="study-clock-label">{session.endAt===null?'elapsed':'left'}</span><NativeButton unstyled type="button" className="study-clock-hit" aria-label="Show overall session clock" aria-pressed={showCountdown} title={showCountdown?'Hide session time':'Reveal session time'} onClick={()=>setShowCountdown(v=>!v)}/></div>
   {session.phase==='task'&&<div className="study-clock-control"><output role="timer" aria-label="Current task elapsed" className={showTaskClock?'':'study-clock-hidden'}><RollingText value={clock(time!.taskElapsed)}/></output><span className="study-clock-label">task</span><NativeButton unstyled type="button" className="study-clock-hit" aria-label="Show current task elapsed" aria-pressed={showTaskClock} title={showTaskClock?'Hide activity time':'Reveal activity time'} onClick={()=>setShowTaskClock(v=>!v)}/></div>}
   {session.phase==='task'&&<NativeButton unstyled type="button" className="study-session-icon" aria-label="Take a break" onClick={()=>action('take-break')}>Ⅱ <span>Take a break</span></NativeButton>}
   <NativeButton unstyled type="button" className="study-session-icon" aria-label="Study music" aria-expanded={musicOpen} title="Study music" onClick={()=>setMusicOpen(v=>!v)}>♫ <span>Music</span></NativeButton>
   <NativeButton unstyled type="button" className="study-session-icon" aria-label="Minimise guided study" title="Minimise study" onClick={requestMinimise}>↘ <span>Minimise</span></NativeButton>
   <NativeButton unstyled type="button" className="study-session-icon study-session-finish" aria-label="Finish guided session" title="Finish session" onClick={()=>{if(session.phase!=='task'||exitWarning.current||window.confirm('End this task and finish the session?'))action('finish');}}>Finish <span>session</span></NativeButton>
  </div>
 </header><aside role="region" className="study-music-panel" aria-label="Study music controls" hidden={!musicOpen}><div className="study-music-head"><strong>Study music</strong><NativeButton unstyled type="button" className="study-session-icon" aria-label="Close music panel" onClick={()=>setMusicOpen(false)}>×</NativeButton></div>{musicMount?<div ref={musicMount}/>:<><p className="sl-help">Spotify account playback is available on approved StudyLC and StudyJC releases. You can use a playlist link here in the meantime.</p><StudySpotifyEmbed value={spotifyEmbed} onChange={setSpotifyEmbed}/></>}</aside></>:<><div className="sl-row sl-study-toolbar"><Button variant="outline" size="sm" onClick={requestMinimise}>Minimise guided study</Button><Checkbox label="Show overall session clock" checked={showCountdown} onChange={setShowCountdown}/>{session.phase==='task'&&<Button variant="outline" onClick={()=>action('take-break')}>Take a break</Button>}<Button variant="outline" onClick={()=>{if(session.phase!=='task'||exitWarning.current||window.confirm('End this task and finish the session?'))action('finish');}}>Finish guided session</Button></div>{showCountdown&&<p>{clock(time!.sessionTime)} {session.endAt===null?'elapsed':'remaining'}</p>}</>}
 <div className={'study-session-content '+(session.phase==='task'?'study-session-task':'study-session-transition')}>
 {minimiseWarning&&<section className="sl-card sl-stack" aria-label="Confirm minimise study"><p role="alert">{minimiseWarning}</p><div className="sl-row" style={{flexWrap:'wrap'}}><Button variant="outline" onClick={()=>setMinimiseWarning(undefined)}>Keep studying</Button><Button onClick={()=>{setMinimiseWarning(undefined);setMinimized(true);}}>Minimise anyway</Button></div></section>}
 {(session.phase==='task'||session.phase==='break'&&session.pausedTaskMs!==undefined)&&<div style={session.phase==='break'?{display:'none'}:undefined}>
 {activity?.kind!=='flashcard-review'&&<TopicPractice onDirty={bankChange} subject={data.subjectProfiles?.find(s=>s.id===activity?.subjectId)?.taxonomyId}/>}
 <div className="study-activity-heading">{session.adaptive&&activity&&<p className="study-activity-subject">{data.subjects.find(s=>s.id===activity.subjectId)?.name??'Assigned work'} <span>· {activity.minutes} min suggested</span></p>}<h4>{session.adaptive?(activity?.title??'Choose covered material or finish for now'):planned?planned.label:'Task '+(session.completedTasks+1)}</h4></div>{session.adaptive&&activity&&<div className="sl-stack study-activity-workspace" aria-label="Current study activity">{presentation&&!embeddedActivity&&<p>{presentation.prompt}</p>}{activity.taskId&&<Checkbox label="I have actually completed this assignment" checked={taskIds.includes(activity.taskId)} onChange={checked=>toggle(activity.taskId!,checked,setTaskIds)}/>} {activity.kind==='flashcard-review'&&renderReview&&activity.deckId&&reviewId&&renderReview({deckId:activity.deckId,subjectId:activity.subjectId,reviewId,onExitWarning:setExitWarning})}{(activity.kind==='flashcard-create'||activity.kind==='flashcard-audit')&&renderEditor&&renderEditor({kind:activity.kind,subjectId:activity.subjectId,...(activity.deckId?{deckId:activity.deckId}:{}),...(activity.chapterId?{chapterId:activity.chapterId}:{}),...(activity.sectionId?{sectionId:activity.sectionId}:{})})}{((activity.kind==='flashcard-review'&&!renderReview)||!renderEditor&&(activity.kind==='flashcard-create'||activity.kind==='flashcard-audit'))&&<p role="status">This activity cannot open in this workspace. Skip it to continue.</p>}{activity.kind==='material-question'&&(currentMaterial?<MaterialQuestionActivity key={activity.id+':'+reviewId+':'+draftScope} question={currentMaterial} subjectName={data.subjects.find(s=>s.id===activity.subjectId)?.name??''} request={request} save={save} sessionId={session.id} draftBinding={draftBinding} uncertainRecovery={returningReviewId===reviewId} onSelfCheck={setMaterialCheck} onExitWarning={setExitWarning}/>:<p role="status">This question or its covered scope has changed. Skip this activity to continue.</p>)} {activity.kind==='chapter-review'&&(chapterScope?<ChapterReviewActivity key={activity.id+':'+reviewId+':'+draftScope} coverage={data.learningCoverage} subjectId={activity.subjectId} chapterId={activity.chapterId} sectionId={activity.sectionId} subjectName={data.subjects.find(s=>s.id===activity.subjectId)?.name??''} profile={data.subjectProfiles?.find(s=>s.id===activity.subjectId)} minutes={activity.minutes} practiceMethods={activity.practiceMethods} practiceReason={activity.practiceReason} onSelfCheck={setCheckedMethod} draftBinding={draftBinding} workedModel={workedModel} onWorkedExampleOpened={questionId=>setHandled(old=>[...new Set([...old,'material:'+questionId])])}/>:<p role="status">This section is no longer confirmed covered. Skip this activity.</p>)} {activity.kind==='topic-review'&&<TopicRecallActivity key={activity.id+':'+reviewId} topic={data.reviewTopics?.find(t=>t.id===activity.classTopicId)?.label??activity.title} onExitWarning={setExitWarning}/>} {activity.kind==='saved-practice'&&<SavedPracticeActivity key={activity.id+':'+reviewId} onExitWarning={setExitWarning} item={savedPractice} sessionId={session.id} request={request} subjectName={data.subjects.find(s=>s.id===activity.subjectId)?.name??''} {...(renderReview&&savedPractice?.smartQuestionId&&savedPractice.smartDeckId?{renderSmart:(warn:(warning:string|undefined)=>void)=>renderReview({deckId:savedPractice.smartDeckId!,questionId:savedPractice.smartQuestionId!,subjectId:activity.subjectId,reviewId,onExitWarning:warn})}:{})}/>} {activity.kind==='exam-prep'&&<><ExamScopePracticePicker key={activity.id+':'+reviewId} data={data} subjectId={activity.subjectId} onStart={startExamQuestion} target={activity.assessment} save={save} date={sessionDate} remaining={Math.floor(Math.min(activity.minutes*60000-time!.taskElapsed,session.endAt===null?Infinity:time!.sessionTime)/60000)} excluded={handled}/></>}</div>}{!parity&&<output role="timer" aria-label="Current task elapsed">{clock(time!.taskElapsed)}</output>}
 {session.endAt!==null&&time!.sessionTime===0?<p role="status">Time is up. Finish or skip this activity. Extra time is not counted.</p>:session.taskMs+time!.taskElapsed-sinceBreak>=2700000&&<p>Take a break at a suitable stopping point.</p>}

 </div>}{session.phase==='deciding'?<>
 <h4>{session.adaptive?'Time for a short break?':canTakeBreak(session)?'Ready for the next activity?':'Planned activities complete'}</h4>
 {session.adaptive&&<Button variant={session.taskMs-sinceBreak>=2700000?'outline':'primary'} onClick={()=>action('next-task')}>Continue studying</Button>}{canTakeBreak(session)&&<Button variant={session.adaptive&&session.taskMs-sinceBreak<2700000?'outline':'primary'} onClick={()=>action('take-break')}>{session.adaptive&&session.taskMs-sinceBreak>=2700000?'Recommended: take a break':'Take a break, then next task'}</Button>}
 <Button variant="outline" onClick={()=>action('finish')}>Finish session</Button>
 </>:session.phase==='break'?<>
 <h4>Take a breather</h4><p>{suggestions[Math.max(0,session.completedTasks-1)%suggestions.length]}</p>{(()=>{const left=<output role="timer" aria-label="Suggested break remaining"><RollingText value={time!.breakElapsed>300000?'+'+clock(time!.breakElapsed-300000):clock(300000-time!.breakElapsed)}/></output>;return fancy?<div className="motion-breathe"><TimeRing size={150} fraction={1-time!.breakElapsed/300000}>{left}</TimeRing></div>:left;})()}
 <Button onClick={()=>action('next-task')}>{session.pausedTaskMs!==undefined?'Resume activity':session.adaptive?'Continue studying':'Start Task '+(session.completedTasks+1)}</Button>
 {!breakGames?<Button variant="outline" onClick={()=>setBreakGames(true)}>Play a quick game</Button>:<Suspense fallback={<p role="status">Loading break games…</p>}><BreakGamePicker close={()=>setBreakGames(false)}/></Suspense>}
 </>:null}
 </div><footer className="study-session-footer">
  <div className="study-session-footer-progress"><p aria-live="polite">{session.completedTasks} {session.completedTasks===1?'task':'tasks'} finished.</p>
   {session.plannedItems.length>0&&<progress className="sl-progress" aria-label="Planned study activities finished" max={session.plannedItems.length} value={Math.min(session.completedTasks,session.plannedItems.length)}/>}</div>
  {session.phase==='task'&&<div className="study-session-activity-controls" role="group" aria-label="Activity controls">
   {session.adaptive&&<NativeButton unstyled={parity} className={parity?'button ghost study-footer-skip':'study-footer-skip'} type="button" onClick={()=>action('skip-task')}>Skip activity</NativeButton>}
   <NativeButton unstyled={parity} className={parity?'button ghost study-footer-finish':'study-footer-finish'} type="button" onClick={()=>action('finish-task')}>Finish task</NativeButton>
  </div>}
 </footer>
 {!parity&&<details className="sl-disclosure sl-study-utility"><summary>Leaving or resuming study</summary><p className="sl-help">Minimising keeps the timer running. Leaving the planner pauses the checkpoint when available. Local typed drafts may recover; photos, audio and unsaved AI feedback do not.</p></details>}
 </div>}
 </fieldset></section>;
 if(parity&&close)return <LegacyDialog label={session?'Study Mode':'Start Study Mode'} fullScreen={!!session&&session.phase!=='review'} wide={!!session&&session.phase==='review'} close={()=>{if(!saving){if(session)requestMinimise();else close();}}}>{body}</LegacyDialog>;
 return body;
}
