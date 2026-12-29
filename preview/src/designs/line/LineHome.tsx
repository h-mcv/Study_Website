import {StudyTodayList} from '../../features/exam-prep/StudyTodayList';
import {addDays,type PlannerTask,type Segment} from '../../features/planner/planner-model';
import {CaoDeadlines,DashboardDialogs,RefreshPlan,WeekTimetable,WorkloadHelpButton,daysBetween,longDate,mins,shortDate,time24,useDashboardModel,type DashboardModel,type DashboardProps} from '../dashboard-shared';

const kindNames:Record<string,string>={class:'Class',study:'Study',activity:'Activity',meal:'Meal',travel:'Travel',examSitting:'Exam',free:'Free'};
function status(slot:Segment,now:number){
 if(slot.end<=now)return {text:'Departed',state:'gone'};
 if(slot.start<=now)return {text:'On now',state:'now'};
 return {text:'in '+mins(slot.start-now),state:'later'};
}
function Rows({m,date,slots}:{m:DashboardModel;date:string;slots:Segment[]}){
 const next=date===m.today?slots.find(slot=>slot.end>m.now):undefined;
 return <>{slots.map(slot=>{const info=date===m.today?status(slot,m.now):{text:'Tomorrow',state:'later'};return <li key={date+slot.event.id+slot.slotIndex+slot.start} data-state={info.state} data-next={slot===next}>
  <button type="button" onClick={()=>m.setSelected({day:m.dayView(date),slot})}>
   <span className="board-time">{time24(slot.start)}</span>
   <span className="board-to"><strong>{slot.title}</strong><small>{kindNames[slot.event.type]??slot.kind} until {time24(slot.end%1440)}</small></span>
   <span className="board-platform">{slot.location||'—'}</span>
   <span className="board-status">{info.text}</span>
  </button></li>;})}</>;
}
function TaskRow({m,task}:{m:DashboardModel;task:PlannerTask}){
 const late=!!task.due&&task.due<m.today;
 return <li data-state={late?'late':'later'}><button type="button" disabled={!m.save} onClick={()=>m.setTask(task)}>
  <span className="board-time">Task</span>
  <span className="board-to"><strong>{task.title}</strong><small>{[task.subject,task.minutes===null?null:mins(task.minutes)].filter(Boolean).join(' · ')}</small></span>
  <span className="board-platform">—</span>
  <span className="board-status">{late?'Overdue':'Due today'}</span>
 </button></li>;
}

export function LineHome(props:DashboardProps){
 const m=useDashboardModel(props);
 const all=m.agenda(m.today),upcoming=all.filter(slot=>slot.end>m.now);
 const departed=all.filter(slot=>slot.end<=m.now).slice(-1);
 const tomorrow=addDays(m.today,1),after=upcoming.length<4?m.agenda(tomorrow).slice(0,5-Math.min(4,upcoming.length)):[];
 const tasks=m.dueTasks.filter(task=>!task.done&&task.due!<=m.today);
 const away=m.nextExam?daysBetween(m.today,m.nextExam.sitting.date):null;
 const following=m.data.exams.flatMap(exam=>exam.sittings).filter(sitting=>sitting.date>=m.today&&sitting.id!==m.nextExam?.sitting.id).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,4);
 return <div className="parity-landing parity-dashboard line-home">
  <div className="page-header"><div><h1>{m.greeting}, {m.name}</h1><p className="muted">Here's how your week is shaping up.</p></div><div className="toolbar"><RefreshPlan m={m}/></div></div>
  <div className="line-top">
   <section className="board" aria-label="Departures">
    <header><h2>Departures</h2><span>{time24(m.now)}</span></header>
    <div className="board-columns" aria-hidden="true"><span>Time</span><span>Going to</span><span>Platform</span><span>Status</span></div>
    <ul>
     {tasks.map(task=><TaskRow key={task.id} m={m} task={task}/>)}
     <Rows m={m} date={m.today} slots={[...departed,...upcoming]}/>
     {after.length>0&&<li className="board-divider">Tomorrow</li>}
     <Rows m={m} date={tomorrow} slots={after}/>
    </ul>
    {!tasks.length&&!upcoming.length&&!after.length&&<p className="board-empty">No more departures. Add classes or study to your timetable.</p>}
   </section>
   <aside className="terminus" aria-label="Next exam">
    <h2>Next exam</h2>
    {m.nextExam?<><p className="terminus-count" data-long={away!>999}><strong>{away===0?'Today':away}</strong>{away!==0&&<span>{away===1?'day':'days'}</span>}</p><p className="terminus-name">{m.nextExam.sitting.subject||m.nextExam.exam.name}</p><p>{m.nextExam.exam.name} · {longDate(m.nextExam.sitting.date)}</p></>:<p>No exam dates yet. <a href="/tests-and-exams">Add your exams</a> to see the countdown.</p>}
    {following.length>0&&<ul aria-label="Following exams">{following.map(sitting=><li key={sitting.id}><span>{sitting.subject}</span><b>{shortDate(sitting.date)}</b></li>)}</ul>}
   </aside>
  </div>
  <section className="service" aria-label="Service status">
   <div className={'service-item cushion-'+m.cushion}><h2>Workload check <WorkloadHelpButton m={m}/></h2><strong>{m.cushionLabel}</strong><span>{m.workloadDetail}</span></div>
   <div className="service-item"><h2>Study streak</h2><strong>{m.streakValue}</strong><span>{m.streakDetail}</span></div>
   <div className="service-item service-week"><h2>Week breakdown</h2>
    <div className="line-split" role="img" aria-label="Week time breakdown">{m.breakdown.filter(item=>item.n>0).map(item=><i key={item.label} style={{flexGrow:item.n,background:item.color}}/>)}</div>
    <ul>{m.breakdown.map(item=><li key={item.label}><i style={{background:item.color}}/>{item.label} <b>{mins(item.n)}</b> ({Math.round(item.share*100)}%)</li>)}</ul></div>
  </section>
  <CaoDeadlines m={m}/>
  {m.data.subjects.length>0&&<section className="card study-today" aria-label="What should I study today?"><div className="weekbar"><h2>What should I study today?</h2><button type="button" className="button" onClick={m.openRecommended}>Plan a session</button></div><StudyTodayList data={m.data} date={m.today} limit={3}/></section>}
  <WeekTimetable m={m}/>
  <DashboardDialogs m={m}/>
 </div>;
}
