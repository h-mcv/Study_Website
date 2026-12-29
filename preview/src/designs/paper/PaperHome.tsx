import {StudyTodayList} from '../../features/exam-prep/StudyTodayList';
import {CaoDeadlines,DashboardDialogs,RefreshPlan,WeekTimetable,WorkloadHelpButton,daysBetween,longDate,mins,shortDate,time24,useDashboardModel,type DashboardProps} from '../dashboard-shared';

/** A hand-drawn examiner's tick. */
const Tick=()=><svg className="red-tick" viewBox="0 0 40 34" aria-hidden="true"><path pathLength="1" d="M4 19c4 2 7 6 9 11C19 18 27 9 37 3"/></svg>;

export function PaperHome(props:DashboardProps){
 const m=useDashboardModel(props);
 const questions=m.dueTasks,open=questions.filter(task=>!task.done),marks=open.reduce((sum,task)=>sum+(task.minutes??0),0);
 const agenda=m.agenda(m.today);
 const away=m.nextExam?daysBetween(m.today,m.nextExam.sitting.date):null;
 return <div className="parity-landing parity-dashboard paper-home">
  <header className="paper-cover">
   <div className="page-header"><div><h1>{m.greeting}, {m.name}</h1><p className="muted">{longDate(m.today)}. Here's how your week is shaping up.</p></div><div className="toolbar"><RefreshPlan m={m}/></div></div>
   <dl className="paper-facts">
    <div><dt>Time allowed</dt><dd>{away===null?<a href="/tests-and-exams">Add exam dates</a>:away===0?'Exam today':away+(away===1?' day':' days')}</dd><dd>{m.nextExam?'until '+m.nextExam.exam.name:'no exam set'}</dd></div>
    <div><dt>Questions</dt><dd>{open.length}</dd><dd>due this week</dd></div>
    <div><dt>Total marks</dt><dd>{marks}</dd><dd>one per minute</dd></div>
   </dl>
  </header>
  <section className="paper-questions" aria-label="Work due">
   <h2><span>Section A</span> Work due</h2>
   <p className="paper-instructions">Answer all questions. Tick a box when the work is done. Each mark is one minute.</p>
   {questions.length?<ol>{questions.map((task,index)=>{const cushion=m.cushions.get(task.id),late=!task.done&&task.due!<m.today;return <li key={task.id} data-done={task.done}>
    <span className="paper-number">{index+1}.</span>
    <button type="button" className="paper-box" disabled={!m.save||m.saving} aria-pressed={task.done} aria-label={'Mark '+task.title+(task.done?' incomplete':' complete')} onClick={()=>void m.toggleTask(task)}>{task.done&&<Tick/>}</button>
    <button type="button" className="paper-question" disabled={!m.save} onClick={()=>m.setTask(task)}><strong>{task.title}</strong><small>{[task.subject,late?'overdue since '+shortDate(task.due!):task.due===m.today?'due today':'due '+shortDate(task.due!),task.type==='test'?'test':null].filter(Boolean).join(' · ')}</small>
     {!task.done&&cushion!==undefined&&task.minutes!==null&&task.type!=='test'&&cushion<120&&<em className="red-note">{cushion<0?mins(-cushion)+' short!':'only '+mins(cushion)+' spare'}</em>}</button>
    <span className="paper-marks">{task.minutes===null?'(– marks)':'('+task.minutes+' marks)'}</span>
   </li>;})}</ol>:<p className="paper-blank">No questions this week. Add a task and it will appear here. <a href="/tasks">Open tasks</a></p>}
  </section>
  {m.data.subjects.length>0&&<section className="card study-today" aria-label="What should I study today?"><div className="weekbar"><h2><span>Section B</span> What should I study today?</h2><button type="button" className="button" onClick={m.openRecommended}>Plan a session</button></div><StudyTodayList data={m.data} date={m.today} limit={3}/></section>}
  <div className="paper-columns">
   <section className="paper-day" aria-label="Today's timetable">
    <h2><span>Section C</span> Today's timetable</h2>
    {agenda.length?<table><tbody>{agenda.map(slot=><tr key={slot.event.id+slot.slotIndex+slot.start} data-past={slot.end<=m.now} data-now={slot.start<=m.now&&slot.end>m.now}><th scope="row">{time24(slot.start)}</th><td><button type="button" onClick={()=>m.setSelected({day:m.dayView(m.today),slot})}>{slot.title}</button></td><td>{time24(slot.end%1440)}</td></tr>)}</tbody></table>:<p className="paper-blank">Nothing timetabled today.</p>}
   </section>
   <section className="examiner" aria-label="Examiner's report">
    <h2>Examiner's report</h2>
    <div className={'examiner-row cushion-'+m.cushion}><h3>Workload check <WorkloadHelpButton m={m}/></h3><strong className="red-grade">{m.cushionLabel}</strong><p className="red-note">{m.workloadDetail}</p></div>
    <div className="examiner-row"><h3>Study streak</h3><strong className="red-grade">{m.streakValue}</strong><p className="red-note">{m.streakDetail}</p></div>
    <table><caption>Week breakdown</caption><tbody>{m.breakdown.map(item=><tr key={item.label}><th scope="row"><i style={{background:item.color}}/>{item.label}</th><td>{mins(item.n)}</td><td>{Math.round(item.share*100)}%</td></tr>)}</tbody></table>
   </section>
  </div>
  <CaoDeadlines m={m} title="Important dates"/>
  <WeekTimetable m={m} title="Your week"/>
  <DashboardDialogs m={m}/>
 </div>;
}
