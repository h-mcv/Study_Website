import {StudyTodayList} from '../../features/exam-prep/StudyTodayList';
import {addDays} from '../../features/planner/planner-model';
import {CaoDeadlines,DashboardDialogs,RefreshPlan,WeekTimetable,WorkloadHelpButton,dayNames,daysBetween,longDate,mins,shortDate,time24,useDashboardModel,type DashboardModel,type DashboardProps} from '../dashboard-shared';
import {contours,mapSize,river,trail,trailPoint} from './terrain';

const percent=(point:{x:number;y:number})=>({left:point.x/mapSize.width*100+'%',top:point.y/mapSize.height*100+'%'});

function TrailMap({m}:{m:DashboardModel}){
 const exam=m.nextExam,away=exam?daysBetween(m.today,exam.sitting.date):null;
 // One marker a day when the exam is close, one a week when it is far off.
 const length=away??6,step=length<=12?1:length<=84?7:Math.max(28,Math.ceil(length/10));
 const marks=Array.from({length:Math.ceil(length/step)},(_,i)=>i*step).filter(day=>day===0||length-day>=step*.6);
 return <section className="summit-map" aria-label="Your route">
  <svg viewBox={'0 0 '+mapSize.width+' '+mapSize.height} preserveAspectRatio="none" aria-hidden="true">
   <rect className="summit-land" width={mapSize.width} height={mapSize.height}/>
   {contours.map(ring=><path key={ring.key} className="summit-contour" data-level={ring.level} d={ring.path}/>)}
   <path className="summit-river" d={river}/>
   <path className="summit-trail-bed" d={trail}/><path className="summit-trail" d={trail}/>
  </svg>
  <div className="summit-greeting page-header"><div><h1>{m.greeting}, {m.name}</h1><p className="muted">Here's how your week is shaping up.</p></div></div>
  <ol className="summit-marks">{marks.map(day=>{const date=addDays(m.today,day),due=m.data.tasks.filter(task=>!task.done&&task.due&&task.due>=date&&task.due<addDays(date,step)).length;return <li key={day} style={percent(trailPoint(day/Math.max(1,length)))} data-here={day===0}>
   <button type="button" onClick={()=>m.openCalendar(date)} aria-label={'Open '+longDate(date)+(due?', '+due+' task'+(due===1?'':'s')+' due':'')}>
    {due>0&&<b>{due}</b>}<span>{day===0?'You are here':shortDate(date)}</span>
   </button></li>;})}</ol>
  <a className="summit-peak" href="/tests-and-exams" style={percent(trailPoint(1))}>
   <svg viewBox="0 0 24 34" aria-hidden="true"><path d="M3 34V1h1.800l17 7.500-16.800 7.500V34z"/></svg>
   <span>{exam?<><strong>{exam.exam.name}</strong><small>{away===0?'today':away+(away===1?' day to go':' days to go')}</small></>:<><strong>No summit yet</strong><small>Add your exam dates</small></>}</span>
  </a>
 </section>;
}

function WeekProfile({m}:{m:DashboardModel}){
 const days=m.days.map(day=>({date:day.date,minutes:day.slots.filter(slot=>slot.event.type==='class'||slot.event.type==='study').reduce((sum,slot)=>sum+slot.end-slot.start,0)}));
 const top=Math.max(60,...days.map(day=>day.minutes));
 const points=days.map((day,i)=>[i*100+50,118-day.minutes/top*96] as const);
 const line=points.map(([x,y],i)=>(i?'L':'M0 118L')+x+' '+y.toFixed(1)).join('')+'L700 118';
 return <section className="summit-profile" aria-label="Week breakdown">
  <h2>Week breakdown</h2>
  <div className="summit-elevation">
   <svg viewBox="0 0 700 120" preserveAspectRatio="none" aria-hidden="true"><path d={line+'Z'}/></svg>
   <ol>{days.map(day=><li key={day.date} data-today={day.date===m.today}><button type="button" onClick={()=>m.openCalendar(day.date)} aria-label={longDate(day.date)+': '+mins(day.minutes)+' of class and study'}><span>{dayNames[new Date(day.date+'T00:00:00Z').getUTCDay()===0?6:new Date(day.date+'T00:00:00Z').getUTCDay()-1]}</span><small>{mins(day.minutes)}</small></button></li>)}</ol>
  </div>
  <ul>{m.breakdown.map(item=><li key={item.label}><i style={{background:item.color}}/>{item.label} <b>{mins(item.n)}</b> ({Math.round(item.share*100)}%)</li>)}</ul>
 </section>;
}

export function SummitHome(props:DashboardProps){
 const m=useDashboardModel(props);
 const agenda=m.agenda(m.today).filter(slot=>slot.end>m.now);
 const tomorrow=addDays(m.today,1),slots=agenda.length?agenda:m.agenda(tomorrow),date=agenda.length?m.today:tomorrow;
 const due=m.dueTasks.filter(task=>task.due!<=m.today);
 return <div className="parity-landing parity-dashboard summit-home">
  <TrailMap m={m}/>
  <div className="summit-columns">
   <section className="summit-route" aria-label="Today's route">
    <h2>Today's route</h2>
    <ol>
     {due.map(task=><li key={task.id} data-kind="task" data-done={task.done}>
      <button type="button" className="summit-check" disabled={!m.save||m.saving} aria-pressed={task.done} aria-label={'Mark '+task.title+(task.done?' incomplete':' complete')} onClick={()=>void m.toggleTask(task)}>{task.done?'✓':''}</button>
      <button type="button" className="summit-stop" disabled={!m.save} onClick={()=>m.setTask(task)}><strong>{task.title}</strong><small>{[task.subject,task.due!<m.today?'overdue':'due today',task.minutes===null?null:mins(task.minutes)].filter(Boolean).join(' · ')}</small></button>
     </li>)}
     {!agenda.length&&slots.length>0&&<li className="summit-later">Tomorrow</li>}
     {slots.map(slot=><li key={slot.event.id+slot.slotIndex+slot.start} data-now={date===m.today&&slot.start<=m.now}>
      <span className="summit-time">{time24(slot.start)}</span>
      <button type="button" className="summit-stop" onClick={()=>m.setSelected({day:m.dayView(date),slot})}><strong>{slot.title}</strong><small>until {time24(slot.end%1440)}{slot.location?' · '+slot.location:''}</small></button>
     </li>)}
    </ol>
    {!due.length&&!slots.length&&<p className="muted">A clear path. Nothing is timetabled or due.</p>}
   </section>
   <section className="summit-camp" aria-label="Base camp">
    <div className={'summit-gauge cushion-'+m.cushion}><h2>Workload check <WorkloadHelpButton m={m}/></h2><strong>{m.cushionLabel}</strong><span>{m.workloadDetail}</span></div>
    <div className="summit-gauge summit-streak"><h2>Study streak</h2><strong>{m.streakValue}</strong><span>{m.streakDetail}</span></div>
    <RefreshPlan m={m}/>
   </section>
  </div>
  <CaoDeadlines m={m}/>
  {m.data.subjects.length>0&&<section className="card study-today" aria-label="What should I study today?"><div className="weekbar"><h2>What should I study today?</h2><button type="button" className="button" onClick={m.openRecommended}>Plan a session</button></div><StudyTodayList data={m.data} date={m.today} limit={3}/></section>}
  <WeekProfile m={m}/>
  <WeekTimetable m={m}/>
  <DashboardDialogs m={m}/>
 </div>;
}
