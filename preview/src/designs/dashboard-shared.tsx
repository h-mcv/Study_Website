/** What every new home screen shows, computed exactly as the classic dashboard does. */
import {useContext,useEffect,useState,type ComponentProps} from 'react';
import {DashboardEvent,LegacyWeekGrid,type LegacyDashboard} from '../parity/LegacyDashboard';
import {LegacyDialog} from '../parity/LegacyDialog';
import {ParityContext} from '../parity/presentation';
import {variant} from '../site';
import {upcomingCaoDeadlines} from '../features/cao/cao-deadlines';
import {calendarSegments,holidayOn} from '../features/planner/planner-calendar';
import {studyStreak,workloadSummary,weekBreakdown} from '../features/planner/planner-summary';
import {addDays,weekday,type PlannerTask,type Segment} from '../features/planner/planner-model';
import {validTimetableColor,type TimetableDay} from '../features/planner/timetable-layout';
import {dateKey} from '../features/exam-prep/prep-model';
import {taskCushions} from '../features/planner/planner-availability';
import {LegacyTaskDialog} from '../features/planner/LegacyTaskDialog';
import {SelfStudyAutomation} from '../features/planner/SelfStudyAutomation';
import type {SavedStudyDay,SavedStudyItem} from '../features/planner/saved-study-plans';

export type DashboardProps=ComponentProps<typeof LegacyDashboard>&{
 /** The study plan's own projection, so a home screen can list what a block holds. */
 projectStudyDay?:((date:string)=>SavedStudyDay|null)|undefined;
};
export const categories={class:'#335CFF',study:'#2D9B6C',activity:'#E38A27',sleep:'#746B91',meal:'#FFC53D',travel:'#8B8D98',free:'#D1D0E0'};
export const dayNames=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
export const mins=(value:number)=>{
 const n=Math.max(0,Math.round(value)),hours=Math.floor(n/60),minutes=n%60;
 return hours&&minutes?hours+'h '+minutes+'m':hours?hours+'h':minutes+'m';
};
export const time24=(value:number)=>String(Math.floor(value/60)%24).padStart(2,'0')+':'+String(value%60).padStart(2,'0');
export const shortDate=(date:string)=>new Intl.DateTimeFormat('en-IE',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(date+'T00:00:00Z'));
export const longDate=(date:string)=>new Intl.DateTimeFormat('en-IE',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'}).format(new Date(date+'T00:00:00Z'));
export const daysBetween=(from:string,to:string)=>Math.round((Date.parse(to+'T00:00:00Z')-Date.parse(from+'T00:00:00Z'))/86400000);
const caoLabels:Readonly<Record<string,string>>={
 '2027-01-20':'Early-bird application deadline (discounted fee)',
 '2027-02-01':'Normal application closing date',
 '2027-05-01':'Late application closing date',
 '2027-07-01':'Change of Mind closes'
};
// Irish time, to match dateKey(): a device set to another zone must not mix two days.
const irishClock=new Intl.DateTimeFormat('en-IE',{timeZone:'Europe/Dublin',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const minuteOfDay=()=>{const [hours,minutes]=irishClock.format(new Date()).split(':').map(Number);return hours!*60+minutes!;};
export function useMinuteOfDay(){
 const [value,setValue]=useState(minuteOfDay);
 useEffect(()=>{const timer=window.setInterval(()=>setValue(minuteOfDay()),15000);return()=>window.clearInterval(timer);},[]);
 return value;
}

export function useDashboardModel(props:DashboardProps){
 const {data,save,refreshProposal,onTaskPendingChange}=props;
 const identity=useContext(ParityContext)?.identity;
 const now=useMinuteOfDay();
 const today=dateKey(),monday=addDays(today,-weekday(today));
 const [week,setWeek]=useState(monday),[zoom,setZoom]=useState(false),[proposalOpen,setProposalOpen]=useState(false);
 const [selected,setSelected]=useState<{day:TimetableDay;slot:Segment}|null>(null);
 const [task,setTask]=useState<PlannerTask|null>(null);
 const taskOpen=!!task;
 useEffect(()=>{onTaskPendingChange?.(taskOpen);return()=>onTaskPendingChange?.(false);},[taskOpen,onTaskPendingChange]);
 const [workloadHelp,setWorkloadHelp]=useState(false);
 const [refreshing,setRefreshing]=useState(false),[status,setStatus]=useState(''),[saving,setSaving]=useState(false);

 const streak=studyStreak(data,today),workload=workloadSummary(data,today),total=weekBreakdown(data,week).totals;
 const breakdown=[
  {label:'Class',n:total.class,color:categories.class},
  {label:'Study',n:total.supervised+total.selfStudy,color:categories.study},
  {label:'Activities',n:total.activity,color:categories.activity},
  {label:'Sleep',n:total.sleep,color:categories.sleep},
  {label:'Free',n:Math.max(0,10080-total.class-total.supervised-total.selfStudy-total.activity-total.sleep),color:categories.free}
 ].map(item=>({...item,share:item.n/10080}));
 const hour=Math.floor(now/60);
 const cushion=workload.kind==='overbooked'?'bad':workload.kind==='tight'?'tight':'good';
 const dayView=(date:string)=>({date,key:date,label:dayNames[weekday(date)]+' '+shortDate(date),slots:calendarSegments(data,date)});
 const days=Array.from({length:7},(_,index)=>dayView(addDays(week,index)));
 const agenda=(date:string)=>calendarSegments(data,date).filter(slot=>slot.event.type!=='sleep');
 const nextExam=data.exams.flatMap(exam=>exam.sittings.map(sitting=>({exam,sitting}))).filter(item=>item.sitting.date>=today)
  .sort((a,b)=>a.sitting.date.localeCompare(b.sitting.date)||(a.sitting.start??0)-(b.sitting.start??0))[0]??null;
 // Overdue work plus the coming week, including anything just ticked off.
 const horizon=addDays(today,7);
 const dueTasks=data.tasks.filter(item=>item.due&&item.due<=horizon&&(!item.done||item.due>=today))
  .sort((a,b)=>String(a.due).localeCompare(String(b.due))||a.title.localeCompare(b.title));

 async function setDone(item:PlannerTask,done:boolean){
  if(!save||saving)return false;
  setSaving(true);setStatus('');
  try{const ok=await save({kind:'complete-task',id:item.id,done});if(!ok)setStatus('The change was not confirmed. Review the current revision before retrying.');return ok;}
  catch{setStatus('The change could not be saved.');return false;}
  finally{setSaving(false);}
 }
 /** What the study plan has put in one timetabled study block. */
 function blockItems(date:string,slot:Segment):readonly SavedStudyItem[]{
  const slotId=slot.event.slots.find(item=>item.index===slot.slotIndex)?.id;
  const saved=data.studyDays?.find(day=>day.date===date);
  const plan=data.studyDays!==null&&saved?.readable!==false?props.projectStudyDay?.(date)??saved:saved;
  return plan?.blocks.find(block=>block.eventId===slot.event.id&&block.slotId===slotId)?.items??[];
 }
 const subjectColor=(id:string)=>validTimetableColor(data.subjectProfiles?.find(item=>item.id===id)?.color)?data.subjectProfiles!.find(item=>item.id===id)!.color:'#5b6472';
 const subjectName=(id:string)=>data.subjects.find(item=>item.id===id)?.name??'';

 return {
  ...props,identity,now,today,monday,week,setWeek,zoom,setZoom,proposalOpen,selected,setSelected,task,setTask,workloadHelp,setWorkloadHelp,refreshing,status,setStatus,saving,
  streak,workload,cushion,breakdown,days,dayView,agenda,nextExam,dueTasks,
  cushions:taskCushions(data,today),
  name:identity?.firstName||'there',
  greeting:hour<12?'Good morning':hour<18?'Good afternoon':'Good evening',
  cushionLabel:workload.kind==='overbooked'?'Overbooked':workload.kind==='tight'?'Tight':workload.kind==='clear'?'Clear':'On track',
  workloadDetail:workload.minutes===null?'No study-time estimates due.':workload.minutes<0?mins(-workload.minutes)+' short before a deadline':workload.kind==='tight'?'Only '+mins(workload.minutes)+' at the tightest point':mins(workload.minutes)+' minimum cushion',
  streakValue:streak?streak.current+' day'+(streak.current===1?'':'s'):'—',
  streakDetail:streak?(streak.current?'Best: '+streak.best+' day'+(streak.best===1?'':'s'):'Log a session today to start one'):'Saved study history needs review.',
  deadlines:variant==='lc'&&identity?.yearGroup==='6th'?upcomingCaoDeadlines(today).slice(0,2):[],
  setDone,blockItems,subjectColor,subjectName,
  async refresh(){
   setProposalOpen(true);setRefreshing(true);
   try{setStatus(await refreshProposal()?'Weekly proposal refreshed. Review it before applying changes.':'Could not refresh the current revision.');}
   finally{setRefreshing(false);}
  }
 };
}
export type DashboardModel=ReturnType<typeof useDashboardModel>;

export function RefreshPlan({m}:{m:DashboardModel}){
 return m.data.planningMode!=='none'?<button type="button" className="button" disabled={m.refreshing} onClick={()=>void m.refresh()}>↻ Refresh self-study plan</button>:null;
}
export function WorkloadHelpButton({m}:{m:DashboardModel}){
 return <button type="button" className="button dashboard-info" aria-label="How this works" title="How this works" onClick={()=>m.setWorkloadHelp(true)}>i</button>;
}
export function CaoDeadlines({m,title}:{m:DashboardModel;title?:string}){
 return m.deadlines.length>0?<div className="cao-deadline-strip">{title&&<h2>{title}</h2>}{m.deadlines.map(deadline=><div key={deadline.date} className={'cao-deadline-chip'+(deadline.hard?' hard':'')}><strong>{shortDate(deadline.date)}</strong><span>{caoLabels[deadline.date]??deadline.label}</span></div>)}<a className="cao-deadline-more" href="/university-tools?tab=resources">University tools →</a></div>:null;
}

export function WeekTimetable({m,title='This week'}:{m:DashboardModel;title?:string}){
 const {data,week,zoom,today,monday,setWeek,setZoom,setSelected}=m;
 return <section className="card timeline-card" aria-label="This week">
  <div className="weekbar"><h2>{title}</h2><div className="row"><div className="toolbar">
   <button type="button" className="button icon" aria-label="Previous week" onClick={()=>setWeek(value=>addDays(value,-7))}>‹</button>
   <button type="button" className="button" onClick={()=>setWeek(monday)}>Today</button>
   <button type="button" className="button icon" aria-label="Next week" onClick={()=>setWeek(value=>addDays(value,7))}>›</button>
   <span className="view-range">{shortDate(week)} – {shortDate(addDays(week,6))}</span></div>
   <button type="button" className="button icon" aria-label={zoom?'Zoom in':'Zoom out'} onClick={()=>setZoom(value=>!value)}>{zoom?'⊕':'⊖'}</button></div></div>
  {zoom?<div className="mw-overview">{Array.from({length:28},(_,index)=>m.dayView(addDays(week,index))).map(day=>{
    const classes=day.slots.filter(slot=>slot.event.type==='class').length,study=day.slots.filter(slot=>slot.event.type==='study').reduce((n,slot)=>n+slot.end-slot.start,0),holiday=holidayOn(data,day.date),exams=data.exams.filter(exam=>exam.sittings.some(sitting=>sitting.date===day.date));
    return <div key={day.key} className={'mw-day-row'+(day.date===today?' today':'')+(holiday?' off':'')}><div className="mw-day-date"><strong>{dayNames[weekday(day.date)]}</strong><span className="small">{shortDate(day.date)}</span></div><div className="mw-day-summary">{holiday&&<span className="pill">{holiday.name}</span>}{exams.map(exam=><span key={exam.id} className="pill attention">{exam.name}</span>)}{classes>0&&<span className="small">{classes} class{classes===1?'':'es'}</span>}{study>0&&<span className="small">{mins(study)} study</span>}{!holiday&&!classes&&!study&&!exams.length&&<span className="small">Nothing scheduled</span>}</div></div>;
   })}</div>
  :<><LegacyWeekGrid dashboard data={data} days={m.days} onOpen={(day,slot)=>setSelected({day,slot})}/><div className="legend">{(['class','activity','sleep','meal','study'] as const).map(kind=><span key={kind}><i style={{background:categories[kind]}}/>{kind[0]!.toUpperCase()+kind.slice(1)}</span>)}<span>Click an event to see more.</span></div></>}
 </section>;
}

export function DashboardDialogs({m}:{m:DashboardModel}){
 const {data,save,selected,setSelected,task,setTask}=m;
 return <>
  {m.workloadHelp&&<LegacyDialog label="How the workload check works" close={()=>m.setWorkloadHelp(false)}><h2>How the workload check works</h2><p>Your “cushion” is how much free time you have left before a task is due, after earlier deadlines have already claimed their share. Negative means you're realistically short on time, under two hours is tight, and more than that is comfortable.</p><button type="button" className="button primary" onClick={()=>m.setWorkloadHelp(false)}>Got it</button></LegacyDialog>}
  {selected&&<DashboardEvent data={data} entry={selected} save={save} close={()=>setSelected(null)} openCalendar={m.openCalendar} openTask={item=>{setSelected(null);setTask(item);}}/>}
  {task&&save&&<LegacyTaskDialog task={task} data={data} save={save} close={()=>setTask(null)} onSaved={m.setStatus}/>}
  {m.proposalOpen&&<div className="parity-proposal">{m.status&&<p role="status">{m.status}</p>}<SelfStudyAutomation data={data} save={save} refresh={m.refreshProposal}/></div>}
  {!m.proposalOpen&&m.status&&<p role="status">{m.status}</p>}
 </>;
}

/** Workload, streak and where the week's hours go: the classic dashboard's three tiles. */
export function WeekFacts({m}:{m:DashboardModel}){
 return <section className="week-facts" aria-label="Your week in numbers">
  <div className={'fact cushion-'+m.cushion}><h2>Workload check <WorkloadHelpButton m={m}/></h2><strong>{m.cushionLabel}</strong><p>{m.workloadDetail}</p></div>
  <div className="fact"><h2>Study streak</h2><strong>{m.streakValue}</strong><p>{m.streakDetail}</p></div>
  <div className="fact fact-wide"><h2>Week breakdown</h2>
   <div className="split" role="img" aria-label="Week time breakdown">{m.breakdown.filter(item=>item.n>0).map(item=><i key={item.label} style={{flexGrow:item.share,background:item.color}}/>)}</div>
   <ul>{m.breakdown.map(item=><li key={item.label}><i style={{background:item.color}}/>{item.label} {mins(item.n)} ({Math.round(item.share*100)}%)</li>)}</ul></div>
 </section>;
}

export function Tick({done}:{done?:boolean}){
 return <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" data-done={done||undefined}><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>;
}
