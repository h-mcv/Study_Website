// Original dashboard layout with existing typed planner read/commit services.
import {CountUp} from '../motion/react';
import {StudyTodayList} from '../features/exam-prep/StudyTodayList';
import {useContext,useEffect,useRef,useState,type CSSProperties} from 'react';
import {NativeButton} from '../ui/native-controls';
import {ParityContext} from './presentation';
import {LegacyDialog} from './LegacyDialog';
import {variant} from '../site';
import {upcomingCaoDeadlines} from '../features/cao/cao-deadlines';
import './legacy-dashboard.css';
import {calendarSegments,holidayOn} from '../features/planner/planner-calendar';
import {studyStreak,workloadSummary,weekBreakdown} from '../features/planner/planner-summary';
import {addDays,dayLabel,timeLabel,weekday,type PlannerData,type PlannerTask,type Segment} from '../features/planner/planner-model';
import {timetableLanes,timetableSegmentKey,validTimetableColor,type TimetableDay} from '../features/planner/timetable-layout';
import {dateKey} from '../features/exam-prep/prep-model';
import {taskCushions} from '../features/planner/planner-availability';
import {LegacyTaskRow} from '../features/planner/LegacyTaskRow';
import {LegacyTaskDialog} from '../features/planner/LegacyTaskDialog';
import {TimetableVisual} from '../features/planner/TimetableVisual';
import {SelfStudyAutomation} from '../features/planner/SelfStudyAutomation';
import type {SavePlanner} from '../features/planner/PlannerWorkspace';
import type {PlannerCommand} from '../features/planner/planner-commands';
const categories={class:'#335CFF',study:'#2D9B6C',activity:'#E38A27',sleep:'#746B91',meal:'#FFC53D',travel:'#8B8D98',free:'#D1D0E0',examSitting:'#E75866'};
const icons:Record<string,string>={class:'◫',activity:'◌',sleep:'☾',meal:'◒',study:'✦',travel:'✈',examSitting:'📝'};
const names=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const mins=(value:number)=>{
 const n=Math.max(0,Math.round(value)),hours=Math.floor(n/60),minutes=n%60;
 return hours&&minutes?hours+'h '+minutes+'m':hours?hours+'h':minutes+'m';
};
const clock=(value:number)=>{
 const hour=Math.floor(value/60)%24;
 return (hour%12||12)+':'+String(value%60).padStart(2,'0')+' '+(hour<12?'AM':'PM');
};
const caoLabels:Readonly<Record<string,string>>={
 '2027-01-20':'Early-bird application deadline (discounted fee)',
 '2027-02-01':'Normal application closing date',
 '2027-05-01':'Late application closing date',
 '2027-07-01':'Change of Mind closes',
};
const shortDate=(date:string)=>new Intl.DateTimeFormat('en-IE',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(date+'T00:00:00Z'));
function daysFor(data:PlannerData,week:string,count=7){return Array.from({length:count},(_,index)=>{const date=addDays(week,index);return {date,key:date,label:names[weekday(date)]+' '+shortDate(date),slots:calendarSegments(data,date)};});}
function contrast(color:string){if(!validTimetableColor(color))return '#fff';const rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));return ((rgb[0]??0)*299+(rgb[1]??0)*587+(rgb[2]??0)*114)/1000>155?'#222238':'#fff';}
export function LegacyWeekGrid({data,days,onOpen,dashboard=false,template=false}:{data:PlannerData;days:ReturnType<typeof daysFor>;onOpen:(day:TimetableDay,slot:Segment)=>void;dashboard?:boolean;template?:boolean}){
 const ref=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(ref.current)ref.current.scrollTop=(dashboard||template?Math.min(22,Math.max(0,new Date().getHours()-(dashboard?2:3))):6)*36;},[dashboard,template]);
 const style=data.timetableStyle??'boxes';
 if(!['boxes','outline','monochrome'].includes(style))return <TimetableVisual days={days} style={style} accent={data.timetableAccent??'#E93D82'} onSelect={onOpen}/>;
 const hours=Array.from({length:25},(_,hour)=>hour);
 const lines=(labels:boolean)=>hours.map(hour=><div key={hour} className={'hour-line'+(hour===24?' end-day':'')} style={{top:hour*36}}>{labels&&<span className="hour-label">{dashboard||template?clock(hour*60):timeLabel(hour%24*60)}</span>}</div>);
 return <div ref={ref} className={"timetable-scroll "+(template?"timetable":"dashboard")} aria-label="Weekly schedule"><div className="timetable-grid" style={{'--table-height':'864px'} as CSSProperties}>
 <div className="timetable-head time-head"/>{days.map(day=>{const off=template?undefined:holidayOn(data,day.date);return <div key={day.key} className={'timetable-head day-head'+(!template&&day.date===dateKey()?' today':'')+(off?.kind==='holiday'?' holiday':off||dashboard&&weekday(day.date)>=5?' dayoff':'')}><div className="dow">{names[weekday(day.date)]}</div>{!template&&<div className="date">{Number(day.date.slice(-2))}</div>}</div>;})}
 <div className="time-body">{lines(true)}</div>{days.map(day=>{const off=template?undefined:holidayOn(data,day.date),layout=timetableLanes(day.slots);return <div key={day.key} className={'day-body'+(off?.kind==='holiday'?' holiday':off||dashboard&&weekday(day.date)>=5?' dayoff':'')}>{lines(false)}{layout.placements.map(({slot,lane})=>{
 const e=slot.event,height=(slot.end-slot.start)*.6,raw=style==='monochrome'?data.timetableAccent:e.color??(e.supervised?'#1F8A7A':categories[e.type as keyof typeof categories]);
 const color=validTimetableColor(raw)?raw:categories.class;
 const due=!template&&e.subjectId?data.tasks.filter(task=>!task.done&&task.subjectId===e.subjectId&&task.due===day.date).length:0;
 const important=!template&&e.type!=='sleep'&&e.type!=='study'&&(data.reminders??[]).some(r=>r.eventId===e.id&&r.date===day.date&&r.important&&!r.dismissed);
 return <NativeButton type="button" className={'event-block '+e.type+(style==='outline'?' variant-outline':'')} key={timetableSegmentKey(day,slot)} data-skipped={slot.skipped} title={slot.title+' · '+timeLabel(slot.start)+' – '+timeLabel(slot.end)} aria-label={'View timetable details: '+slot.title+' · '+timeLabel(slot.start)+' – '+timeLabel(slot.end)} onClick={()=>onOpen(day,slot)} style={{top:slot.start*.6,height,left:'calc('+lane/layout.lanes*100+'% + 2px)',width:'calc('+100/layout.lanes+'% - 4px)',background:style==='outline'?'color-mix(in srgb, '+color+' 16%, var(--surface))':color,color:style==='outline'?'var(--text)':contrast(color),...(style==='outline'?{borderColor:color}:{}),padding:height<15?0:'2px 4px'}}>
 {height<15?<span className="event-name event-icon-only">{icons[e.type]??'·'}</span>:<><span className="event-name"><span className="event-icon">{icons[e.type]??'·'}</span>{slot.title}{important&&<b className="due-badge important-badge">❗</b>}{due>0&&<b className="due-badge">{due}</b>}</span>{height>34&&<span className="event-time">{dashboard||template?clock(slot.start):timeLabel(slot.start)} – {dashboard||template?clock(slot.end):timeLabel(slot.end)}</span>}</>}
 </NativeButton>;
 })}</div>;})}</div></div>;
}
type Props={data:PlannerData;save:SavePlanner|undefined;refreshProposal:()=>Promise<boolean>;openRecommended:()=>void;openCalendar:(date:string)=>void;onTaskPendingChange?:((pending:boolean)=>void)|undefined};
export function LegacyDashboard({data,save,refreshProposal,openRecommended,openCalendar,onTaskPendingChange}:Props){
 const identity=useContext(ParityContext)?.identity;
 const today=dateKey(),monday=addDays(today,-weekday(today));
 const [week,setWeek]=useState(monday),[zoom,setZoom]=useState(false),[proposalOpen,setProposalOpen]=useState(false);
 const [selected,setSelected]=useState<{day:TimetableDay;slot:Segment}|null>(null);
 const [task,setTask]=useState<PlannerTask|null>(null);
 const taskOpen=!!task;
 useEffect(()=>{onTaskPendingChange?.(taskOpen);return()=>onTaskPendingChange?.(false);},[taskOpen,onTaskPendingChange]);
 const [workloadHelp,setWorkloadHelp]=useState(false);
 const [refreshing,setRefreshing]=useState(false),[status,setStatus]=useState('');
 const days=daysFor(data,week),streak=studyStreak(data,today),workload=workloadSummary(data,today),breakdown=weekBreakdown(data,week);
 const total=breakdown.totals;
 const values=[{label:'Class',n:total.class,color:categories.class},{label:'Study',n:total.supervised+total.selfStudy,color:categories.study},{label:'Activities',n:total.activity,color:categories.activity},{label:'Sleep',n:total.sleep,color:categories.sleep},{label:'Free',n:Math.max(0,10080-total.class-total.supervised-total.selfStudy-total.activity-total.sleep),color:categories.free}];
 const sum=10080;
 const deadlines=variant==='lc'&&identity?.yearGroup==='6th'?upcomingCaoDeadlines(today).slice(0,2):[];
 let start=0;const segments=values.filter(x=>x.n>0).map(x=>{const end=start+x.n/Math.max(1,sum)*100;const part=x.color+' '+start+'% '+end+'%';start=end;return part;});
 const hour=new Date().getHours(),greeting=hour<12?'Good morning':hour<18?'Good afternoon':'Good evening';
 const cushion=workload.kind==='overbooked'?'bad':workload.kind==='tight'?'tight':'good';
 const cushionLabel=workload.kind==='overbooked'?'Overbooked':workload.kind==='tight'?'Tight':workload.kind==='clear'?'Clear':'On track';
 const detail=workload.minutes===null?'No study-time estimates due.':workload.minutes<0?mins(-workload.minutes)+' short before a deadline':workload.kind==='tight'?'Only '+mins(workload.minutes)+' at the tightest point':mins(workload.minutes)+' minimum cushion';
 return <div className="parity-landing parity-dashboard">
 <div className="page-header"><div><h1>{greeting}, {identity?.firstName||'there'}</h1><p className="muted">Here's how your week is shaping up.</p></div><div className="toolbar">{data.planningMode!=='none'&&<NativeButton type="button" className="button" disabled={refreshing} onClick={async()=>{setProposalOpen(true);setRefreshing(true);try{setStatus(await refreshProposal()?'Weekly proposal refreshed. Review it before applying changes.':'Could not refresh the current revision.');}finally{setRefreshing(false);}}}>↻ Refresh self-study plan</NativeButton>}</div></div>
 <div className="stats">
 <div className="card stat"><span className="label">Study streak 🔥</span><span className="value">{streak?<><CountUp value={streak.current}/>{' day'+(streak.current===1?'':'s')}</>:'—'}</span><span className="detail">{streak?(streak.current?'Best: '+streak.best+' day'+(streak.best===1?'':'s'):'Log a session today to start one'):'Saved study history needs review.'}</span></div>
 <div className={'card stat cushion-'+cushion}><span className="label">Workload check <button type="button" className="button dashboard-info" aria-label="How this works" title="How this works" onClick={()=>setWorkloadHelp(true)}>i</button></span><span className="value">{cushionLabel}</span><span className="detail">{detail}</span></div>
 <div className="card stat pie-tile"><span className="label">Week breakdown</span><div className="pie-container"><div className="pie-chart" role="img" aria-label="Week time breakdown" style={{background:'conic-gradient('+segments.join(',')+')'}}/><div className="pie-legend">{values.map(item=><span key={item.label}><i style={{background:item.color}}/> {item.label} ({Math.round(item.n/Math.max(1,sum)*100)}%) · {mins(item.n)}</span>)}</div></div></div>
 </div>
 {deadlines.length>0&&<div className="cao-deadline-strip">{deadlines.map(deadline=><div key={deadline.date} className={'cao-deadline-chip'+(deadline.hard?' hard':'')}><strong>{shortDate(deadline.date)}</strong><span>{caoLabels[deadline.date]??deadline.label}</span></div>)}<a className="cao-deadline-more" href="/university-tools?tab=resources">University tools →</a></div>}
 {data.subjects.length>0&&<section className="card study-today" aria-label="What should I study today?"><div className="weekbar"><h2>What should I study today?</h2><NativeButton type="button" className="button" onClick={openRecommended}>Plan a session</NativeButton></div><StudyTodayList data={data} date={today} limit={3}/></section>}
 {workloadHelp&&<LegacyDialog label="How the workload check works" close={()=>setWorkloadHelp(false)}><h2>How the workload check works</h2><p>Your “cushion” is how much free time you have left before a task is due, after earlier deadlines have already claimed their share. Negative means you're realistically short on time, under two hours is tight, and more than that is comfortable.</p><button type="button" className="button primary" onClick={()=>setWorkloadHelp(false)}>Got it</button></LegacyDialog>}
 <section className="card timeline-card" aria-label="This week"><div className="weekbar"><h2>This week</h2><div className="row"><div className="toolbar"><NativeButton type="button" className="button icon" aria-label="Previous week" onClick={()=>setWeek(w=>addDays(w,-7))}>‹</NativeButton><NativeButton type="button" className="button" onClick={()=>setWeek(monday)}>Today</NativeButton><NativeButton type="button" className="button icon" aria-label="Next week" onClick={()=>setWeek(w=>addDays(w,7))}>›</NativeButton><span className="view-range">{shortDate(week)} – {shortDate(addDays(week,6))}</span></div><NativeButton type="button" className="button icon" aria-label={zoom?'Zoom in':'Zoom out'} onClick={()=>setZoom(v=>!v)}>{zoom?'⊕':'⊖'}</NativeButton></div></div>
 {zoom?<div className="mw-overview">{daysFor(data,week,28).map(day=>{const classes=day.slots.filter(s=>s.event.type==='class').length,study=day.slots.filter(s=>s.event.type==='study').reduce((n,s)=>n+s.end-s.start,0),holiday=holidayOn(data,day.date),exams=data.exams.filter(e=>e.sittings.some(s=>s.date===day.date));return <div key={day.key} className={'mw-day-row'+(day.date===today?' today':'')+(holiday?' off':'')}><div className="mw-day-date"><strong>{names[weekday(day.date)]}</strong><span className="small">{shortDate(day.date)}</span></div><div className="mw-day-summary">{holiday&&<span className="pill">{holiday.name}</span>}{exams.map(e=><span key={e.id} className="pill attention">{e.name}</span>)}{classes>0&&<span className="small">{classes} class{classes===1?'':'es'}</span>}{study>0&&<span className="small">{mins(study)} study</span>}{!holiday&&!classes&&!study&&!exams.length&&<span className="small">Nothing scheduled</span>}</div></div>;})}</div>:<><LegacyWeekGrid dashboard data={data} days={days} onOpen={(day,slot)=>setSelected({day,slot})}/><div className="legend">{[{label:'Class',color:categories.class},{label:'Activity',color:categories.activity},{label:'Sleep',color:categories.sleep},{label:'Meal',color:categories.meal},{label:'Study',color:categories.study}].map(item=><span key={item.label}><i style={{background:item.color}}/>{item.label}</span>)}<span>Click an event to see more.</span></div></>}
 </section>
 {selected&&<DashboardEvent data={data} entry={selected} save={save} close={()=>setSelected(null)} openCalendar={openCalendar} openTask={task=>{setSelected(null);setTask(task);}}/>}
 {task&&save&&<LegacyTaskDialog task={task} data={data} save={save} close={()=>setTask(null)} onSaved={setStatus}/>}
 {proposalOpen&&<div className="parity-proposal">{status&&<p role="status">{status}</p>}<SelfStudyAutomation data={data} save={save} refresh={refreshProposal}/></div>}
 </div>;
}

function DashboardEvent({data,entry,save,close,openCalendar,openTask}:{data:PlannerData;entry:{day:TimetableDay;slot:Segment};save:SavePlanner|undefined;close:()=>void;openCalendar:(date:string)=>void;openTask:(task:PlannerTask)=>void}){
 const {day,slot}=entry,event=slot.event,date=day.date??slot.sourceDate;
 const subject=data.subjects.find(item=>item.id===event.subjectId);
 const [text,setText]=useState(''),[important,setImportant]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const remindable=event.type!=='sleep'&&event.type!=='study';
 const reminders=data.reminders?.filter(item=>item.eventId===event.id&&item.date===date&&!item.dismissed)??[];
 const tasks=event.subjectId?data.tasks.filter(task=>task.subjectId===event.subjectId&&task.due===date&&!task.done):[];
 const cushions=tasks.length?taskCushions(data,dateKey()):undefined;
 const block=data.studyDays?.find(item=>item.date===date)?.blocks.find(item=>item.eventId===event.id&&item.slotId===event.slots[slot.slotIndex]?.id);
 const color=validTimetableColor(event.color)?event.color:categories[event.type as keyof typeof categories]??categories.class;
 const formId='dashboard-reminder';
 async function apply(command:PlannerCommand){
  if(!save||busy)return false;
  setBusy(true);setError('');
  try{if(await save(command))return true;setError('The change was not confirmed. Review the current revision before retrying.');return false;}
  catch{setError('The change could not be saved.');return false;}
  finally{setBusy(false);}
 }
 return <LegacyDialog label={slot.title} wide close={()=>{if(!busy)close();}}>
  <div className="dashboard-event-head"><h2>{slot.title}</h2><button type="button" className="button icon" aria-label="Close dialog" disabled={busy} onClick={close}>×</button></div>
  <div className="dashboard-event-body">
   <div className="dashboard-event-preview" style={{background:color,color:contrast(color)}}><strong>{icons[event.type]??'·'} {slot.title}</strong><div>{slot.kind}</div></div>
   <div className="dashboard-event-grid">
    <div><span>Time</span><strong>{clock(slot.start)} – {clock(slot.end)} · {mins(slot.end-slot.start)}</strong></div>
    <div><span>When</span><strong>{dayLabel(date,'full')}</strong></div>
    {subject&&<div><span>Subject</span><strong>{subject.name}</strong></div>}
    {slot.location&&<div><span>Teacher / room</span><strong>{slot.location}</strong></div>}
   </div>
   {event.notes&&<p>{event.notes}</p>}
   {event.type==='class'&&<section><h3>Work due for this class</h3>{tasks.length?<div className="dashboard-class-task-list">{tasks.map(task=><LegacyTaskRow key={task.id} task={task} cushion={cushions?.get(task.id)} disabled={!save||busy}
    onOpen={()=>openTask(task)} onToggle={()=>void apply({kind:'complete-task',id:task.id,done:!task.done})}/>)}</div>:<p className="empty">Nothing is due the day of this class.</p>}</section>}
   {event.type==='study'&&<section><h3>What you'll be studying</h3>{block?.items.length?block.items.map((item,index)=><div className="dashboard-event-row" key={index}><span>{item.label}</span><span className="small">{mins(item.minutes)}</span></div>):<p className="empty">Nothing planned for this block yet.</p>}</section>}
   {remindable&&<section><h3>Reminders</h3>{reminders.length?reminders.map(item=><div className="dashboard-event-row" key={item.id}><span>{item.important?'❗ ':''}{item.text}</span>{save&&<button type="button" className="button ghost" aria-label={'Dismiss '+item.text} disabled={busy} onClick={()=>void apply({kind:'dismiss-reminder',id:item.id})}>×</button>}</div>):<p className="empty">No reminders yet.</p>}
    {save&&!slot.skipped&&<form id={formId} className="dashboard-reminder-form" onSubmit={async submit=>{submit.preventDefault();if(await apply({kind:'add-reminder',eventId:event.id,date,text,important})){setText('');setImportant(false);close();}}}>
     <input aria-label="Reminder" placeholder="e.g. Bring in project folder" required maxLength={160} value={text} onChange={change=>setText(change.target.value)}/>
     <label><input type="checkbox" checked={important} onChange={change=>setImportant(change.target.checked)}/> Mark as high importance</label>
    </form>}
   </section>}
   {error&&<p role="status">{error}</p>}
  </div>
  <div className="dashboard-event-foot">
   <button type="button" className="button" disabled={busy} onClick={close}>Close</button>
   {save&&remindable&&!slot.skipped&&<button type="submit" form={formId} className="button primary" disabled={busy}>＋ Add reminder</button>}
   {save&&event.type==='study'&&!event.supervised&&<button type="button" className="button danger" disabled={busy} onClick={async()=>{if(window.confirm('Delete this self study?')&&await apply({kind:'delete-event',id:event.id}))close();}}>Delete this self study</button>}
   {!save&&<button type="button" className="button" onClick={()=>{close();openCalendar(date);}}>Open event in planner</button>}
  </div>
 </LegacyDialog>;
}
