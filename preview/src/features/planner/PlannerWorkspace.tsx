import { NativeButton } from '../../ui/native-controls';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { type PlannerCommand } from './planner-commands.ts';
import { type LocalPlannerRepository, type PlannerRepository, type PlannerRead } from './planner-repository.ts';
import { PlannerCalendar } from './PlannerCalendar.tsx';
import { PlannerTasks } from './PlannerTasks.tsx';
import { PlannerSettings, PlannerExams } from './PlannerSettings.tsx';
import { PrintableTimetable } from './PrintableTimetable';
import {LegacyStudyPlan} from './LegacyStudyPlan';
import { SavedStudyPlan } from './SavedStudyPlan';
import { DailyStudy } from './DailyStudy';
import { FocusTimer } from './FocusTimer';
import {StudyMode} from './StudyMode';
import {EmbeddedSmartReview} from '../learning/EmbeddedSmartReview';
import {GuidedFlashcardActivity} from '../learning/GuidedFlashcardActivity';
import type {SaveAccountChange} from '../flashcards/AccountFlashcardEditor';
import { PlannerOverview } from './PlannerOverview.tsx';
import {useContext} from 'react';
import {ParityContext} from '../../parity/presentation';
import {Dashboard} from '../../designs/Dashboard';

export type SavePlanner = (command: PlannerCommand) => Promise<boolean>;
const views = ['Overview', 'Study plan', 'Recommended study', 'Calendar', 'Timetable', 'Tasks and study plan', 'Exams', 'Focus timer', 'Printable timetable', 'Planner settings'] as const;
export type PlannerView=(typeof views)[number];
const noSubscription = () => () => {};
const localSource = () => null;

export function PlannerWorkspace({ repository, initialView='Calendar', viewRequest=0,onViewActivity,onPendingChange,externalGuided=false,openInlineStudyMode,onOpenStudyTopic,openSchoolPeriods=false,onSchoolPeriodsClosed,checkpointKey }: { repository: PlannerRepository;checkpointKey?:string|undefined; initialView?: (typeof views)[number];viewRequest?:number;onViewActivity?:((view:PlannerView)=>void)|undefined;onPendingChange?:((pending:boolean)=>void)|undefined;externalGuided?:boolean;openInlineStudyMode?:()=>void;onOpenStudyTopic?:((subjectId:string,id:string)=>void)|undefined;openSchoolPeriods?:boolean;onSchoolPeriodsClosed?:()=>void }) {
  const parity=useContext(ParityContext)!==null;
  const source = useSyncExternalStore(repository.subscribe ?? noSubscription, repository.getSource ?? localSource);
  const [loaded, setLoaded] = useState<{ source: object | null; repository: PlannerRepository; result: PlannerRead } | null>(null);
  const [busy, setBusy] = useState(false);
  // Our own save replaces the source before it resolves. Keep the (disabled) view
  // mounted meanwhile, or the chosen week, filters and scroll position are lost.
  const read = loaded?.repository === repository && (loaded.source === source || busy) ? loaded.result : null;
  const [view, setView] = useState<(typeof views)[number]>(initialView);
  const [openStudyEvent,setOpenStudyEvent]=useState(false);
  const [calendarDate,setCalendarDate]=useState<string|undefined>(undefined);
  useEffect(()=>{setOpenStudyEvent(false);setView(initialView);},[initialView,viewRequest]);
  const lastReportedView=useRef<{view:PlannerView;request:number}|null>(null);
  useEffect(()=>{
    if(read?.status!=='ready'||!repository.account)return;
    const previous=lastReportedView.current;
    if(previous?.view===view&&previous.request===viewRequest)return;
    lastReportedView.current={view,request:viewRequest};
    onViewActivity?.(view);
  },[view,viewRequest,read?.status,repository,onViewActivity]);
  const [loadVersion, setLoadVersion] = useState(0);
  const [draftPending,setDraftPending]=useState(false);
  const pending=busy||draftPending;
  useEffect(()=>{onPendingChange?.(pending);return()=>onPendingChange?.(false);},[pending,onPendingChange]);
  const inFlight = useRef(false);
  const [feedback, setFeedback] = useState('');
  const [conflict, setConflict] = useState(false);

  useEffect(() => {
    let active = true;
    void repository.load().then(result => { if (active) setLoaded({ source, repository, result }); }, () => {
      if (active) setLoaded({ source, repository, result: { status: 'unavailable' } });
    });
    return () => { active = false; };
  }, [repository, source, loadVersion]);

  function reload() {
    repository.refresh?.();
    setFeedback('');
    setConflict(false);
    setLoaded(null);
    setLoadVersion(version => version + 1);
  }

  const save: SavePlanner = async command => {
    if (read?.status !== 'ready' || !repository.writable || inFlight.current || conflict) return false;
    inFlight.current = true;
    setBusy(true);
    setFeedback('');
    try {
      const result = await repository.commit(read.revision, command);
      if (result.status === 'saved') {
        setLoaded({ source: result.source ?? source, repository, result: { status: 'ready', data: result.data, revision: result.revision, ...(result.localSnapshot ? {localSnapshot:result.localSnapshot} : {}), ...(result.review ? {review:result.review} : {}), ...(result.projectStudyDay ? {projectStudyDay:result.projectStudyDay} : {}) } });
        setFeedback(repository.account ? 'Saved to your account.' : 'Saved on this device.');
        return true;
      }
      if (result.status === 'conflict' || result.status === 'unconfirmed') {
        setConflict(true);
        setFeedback(result.status === 'unconfirmed' ? 'The save could not be confirmed. Reload the planner and check whether it was saved.'
          : repository.account ? 'The account changed elsewhere. Reload the planner to review the latest version.'
            : 'The planner changed in another tab. Reload the planner to review the latest version.');
      } else {
        setFeedback(result.status === 'rejected' ? result.message : 'The planner could not save this change.');
      }
      return false;
    } catch {
      setFeedback('The planner could not save this change.');
      return false;
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  const localRepo='commitWorkspace' in repository?repository as LocalPlannerRepository:undefined;
  const saveLocalActivity:SaveAccountChange=async(expected,change)=>{
    if(!localRepo||read?.status!=='ready'||read.revision!==expected||inFlight.current||conflict)return false;
    inFlight.current=true;setBusy(true);setFeedback('');
    try{
      const result=await localRepo.commitWorkspace(expected,change);
      if(result.status!=='saved'){setFeedback(result.status==='rejected'?result.message:'The browser workspace changed. Reload before continuing.');if(result.status==='conflict'||result.status==='reload')setConflict(true);return false;}
      const next=await localRepo.load();
      if(next.status==='ready')setLoaded({source,repository,result:next});
      else{setConflict(true);setFeedback('Saved on this device. Reload the planner to continue.');}
      return true;
    }catch{setFeedback('The activity save could not be confirmed.');return false;}finally{inFlight.current=false;setBusy(false);}
  };
  const revision=read?.status==='ready'?read.revision:undefined;
  const refreshProposal=useCallback(async()=>{
    if(revision===undefined||conflict||inFlight.current)return false;
    try{
      const latest=await repository.load();
      if(inFlight.current||latest.status!=='ready'||latest.revision!==revision||repository.getSource&&repository.getSource()!==source)return false;
      setLoaded(current=>current?.repository===repository&&current.source===source&&current.result.status==='ready'&&current.result.revision===revision
       ?{source,repository,result:latest}:current);
      return true;
    }catch{return false;}
  },[repository,source,revision,conflict]);

  if (!read) return <p role="status">Loading planner…</p>;
  if (read.status !== 'ready') return (
    <>
      <p role="status">{read.status === 'invalid' ? 'Saved planner data is unreadable.' : 'Planner storage is unavailable.'}</p>
      <NativeButton type="button" onClick={reload}>Try again</NativeButton>
    </>
  );

  const commands = repository.writable ? save : undefined;
  const { data } = read;
  const navigation=<nav className="study-actions workspace-nav" aria-label="Planner views">
        {views.filter(item => item !== 'Planner settings' || repository.writable).map(item => (
          <NativeButton type="button" key={item} aria-pressed={view === item} disabled={pending} onClick={() => {
            setView(item);
            if (!conflict) setFeedback('');
          }}>{item}</NativeButton>
        ))}
      </nav>;
  return (
    <>
      {!parity?navigation:view!=='Overview'&&view!=='Study plan'&&view!=='Timetable'&&view!=='Tasks and study plan'&&<details className="parity-planner-tools"><summary>More planner tools</summary>{navigation}</details>}
      {feedback && <p role="status">{feedback}</p>}
      {conflict && <><p className="sl-help">Saving is paused. Cancel or copy your open form before reloading the latest planner.</p><NativeButton type="button" disabled={draftPending||busy} onClick={reload}>Reload planner</NativeButton></>}
      <fieldset className="planner-workspace" disabled={busy} aria-label={view}>
        {view==='Overview'&&parity&&<Dashboard data={data} save={commands} refreshProposal={refreshProposal} onTaskPendingChange={setDraftPending} openRecommended={()=>setView('Recommended study')} openCalendar={date=>{setCalendarDate(date);setView('Calendar');}} projectStudyDay={read.projectStudyDay}/>}
        {view === 'Overview' && !parity && <PlannerOverview data={data} open={setView} openCalendar={date=>{setCalendarDate(date);setView('Calendar');}} refreshProposal={refreshProposal} {...(commands?{save:commands}:{})} />}
        {view==='Study plan'&&(parity
          ?<LegacyStudyPlan data={data} save={commands} openGuided={openInlineStudyMode??(()=>setView('Focus timer'))} openTimetable={()=>{setOpenStudyEvent(true);setView('Timetable');}} onPendingChange={setDraftPending} projectStudyDay={read.projectStudyDay} openTopic={onOpenStudyTopic}/>
          :<SavedStudyPlan data={data} review={read.review} save={commands} refreshProposal={refreshProposal} openGuided={()=>setView('Focus timer')} openTimetable={()=>setView('Timetable')}/>)}
        {view === 'Recommended study' && <DailyStudy data={data} review={read.review} open={setView} {...(commands?{save:commands}:{})} />}
        {(view === 'Calendar' || view === 'Timetable') &&
          <PlannerCalendar key={view} data={data} save={commands} onPendingChange={setDraftPending} weekly={view === 'Timetable'} openStudyEvent={openStudyEvent} openSchoolPeriods={openSchoolPeriods} {...(onSchoolPeriodsClosed?{onSchoolPeriodsClosed}:{})} {...(view==='Calendar'&&calendarDate?{initialDate:calendarDate}:{})} />}
        {view === 'Tasks and study plan' && <PlannerTasks data={data} save={commands} onPendingChange={setDraftPending} />}
        {view === 'Planner settings' && commands && <PlannerSettings data={data} save={commands} onPendingChange={setDraftPending} />}
        {view === 'Exams' && <PlannerExams data={data} save={commands} onPendingChange={setDraftPending} editPeriods={!repository.account} />}
        {view === 'Printable timetable' && <PrintableTimetable planner={data} />}
        {!parity&&<FocusTimer data={data} visible={view === 'Focus timer'} />}
        {!externalGuided&&<StudyMode data={data} checkpointKey={checkpointKey} review={read.review} projectDay={read.projectStudyDay} visible={view==='Focus timer'} save={commands} open={()=>setView('Focus timer')} blocked={conflict} {...(localRepo&&read.localSnapshot&&read.revision?{renderReview:scope=><EmbeddedSmartReview autoStart key={scope.reviewId} {...scope} snapshot={read.localSnapshot!} revision={read.revision!} save={saveLocalActivity}/>,renderEditor:scope=><GuidedFlashcardActivity key={JSON.stringify(scope)} snapshot={read.localSnapshot!} revision={read.revision!} save={saveLocalActivity} scope={scope} owner="local-planner"/>}:{})} {...(parity?{close:()=>setView('Study plan')}:{})}/>}
      </fieldset>
    </>
  );
}
