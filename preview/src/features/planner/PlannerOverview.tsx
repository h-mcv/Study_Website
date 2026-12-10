import { NativeButton } from '../../ui/native-controls';
import {SelfStudyAutomation} from './SelfStudyAutomation';
import {studyStreak,workloadSummary,weekBreakdown} from './planner-summary';
import type {SavePlanner} from './PlannerWorkspace';
import { dateKey } from '../../../../study-prep/model.js';
import { nextPersonalExam } from './exam-countdown';
import { calendarSegments, holidayOn } from './planner-calendar.ts';
import {TimetableVisual} from './TimetableVisual';
import { addDays,weekday,dayLabel, timeLabel, type PlannerData } from './planner-model.ts';

type Destination = 'Recommended study' | 'Calendar' | 'Tasks and study plan' | 'Exams' | 'Focus timer';

export function PlannerOverview({ data, open,save,refreshProposal,openCalendar }: { data: PlannerData; open: (view: Destination) => void;save?:SavePlanner;refreshProposal?:()=>Promise<boolean>;openCalendar?:(date:string)=>void }) {
  const today = dateKey();
  const schedule = calendarSegments(data, today);
  const weekStart=addDays(today,-weekday(today)),weekDays=Array.from({length:7},(_,i)=>{const date=addDays(weekStart,i);return {date,key:date,label:dayLabel(date,'full'),slots:calendarSegments(data,date,true)};});
  const streak=studyStreak(data,today),workload=workloadSummary(data,today),breakdown=weekBreakdown(data,today);
  const minutes=(value:number)=>Math.floor(value/60)+'h '+value%60+'m';
  const nextExam = nextPersonalExam(data,today);
  const holiday = holidayOn(data, today);
  const openTasks = data.tasks.filter(task => !task.done);
  const overdue = openTasks.filter(task => task.due && task.due < today).length;
  const exams = data.exams.flatMap(exam => exam.sittings.map(sitting => ({ ...sitting, examId: exam.id, period: exam.name })))
    .filter(sitting => sitting.date >= today)
    .sort((left, right) => left.date.localeCompare(right.date) || (left.start ?? 0) - (right.start ?? 0));

  return (
    <section>
      <h3>Study overview</h3>
      <div className="study-actions"><NativeButton type="button" onClick={()=>open('Recommended study')}>What should I study today?</NativeButton><NativeButton type="button" onClick={()=>open('Focus timer')}>Open guided study</NativeButton></div>
      <p>{dayLabel(today, 'full')}</p>
      <div className="timetable-days">
        <section className="sl-card sl-stack" aria-label="Study streak"><h4>Study streak</h4>{streak?<><strong>{streak.current} day{streak.current===1?'':'s'}</strong><p>Best: {streak.best} day{streak.best===1?'':'s'}</p></>:<p>Saved study history needs review.</p>}</section>
        <section className="sl-card sl-stack" aria-label="Workload check"><h4>Workload check</h4><strong>{workload.kind==='clear'?'Clear':workload.kind==='tight'?'Tight':workload.kind==='overbooked'?'Overbooked':'On track'}</strong><p>{workload.minutes===null?'No dated outstanding work with a calculated cushion.':minutes(Math.abs(workload.minutes))+(workload.minutes<0?' short before the tightest deadline':' minimum deadline cushion')}</p>{workload.unestimated>0&&<p>{workload.unestimated} unfinished tasks lack positive time estimates.</p>}</section>
        <section className="sl-card sl-stack" aria-label="Week breakdown"><h4>Week breakdown</h4><p>Week beginning {dayLabel(breakdown.week)}</p><ul>{Object.entries(breakdown.totals).filter(([,n])=>n>0).map(([key,n])=><li key={key}>{({class:'Classes',supervised:'Supervised study',selfStudy:'Self study',activity:'Activities / meals',sleep:'Sleep',travel:'Travel',other:'Other events',exam:'Exams'} as Record<string,string>)[key]}: {minutes(n)}</li>)}<li>Unscheduled: {minutes(breakdown.free)}</li></ul>{breakdown.overlap>0&&<p className="sl-help">{minutes(breakdown.overlap)} of commitments overlap. Category totals can overlap; unscheduled time is counted only once.</p>}</section>
      </div>
      <SelfStudyAutomation data={data} save={save} {...(refreshProposal?{refresh:refreshProposal}:{})}/>
      {weekDays.some(d=>d.slots.length>0)&&<TimetableVisual days={weekDays} style={data.timetableStyle??'boxes'} accent={data.timetableAccent??'#E93D82'} onSelect={day=>{if(day.date&&openCalendar)openCalendar(day.date);else open('Calendar');}}/>}
      <div className="timetable-days">
        <section aria-label="Today's agenda">
          <h4>Today's agenda</h4>
          {holiday && <p>{holiday.name} · {holiday.kind === 'holiday' ? 'Holiday' : 'School day off'}</p>}
          {schedule.length > 0 ? <ul className="planner-list">{schedule.slice(0, 5).map(slot => (
            <li key={JSON.stringify([slot.eventId, slot.slotIndex, slot.sourceDate, slot.start])}>
              <span>{timeLabel(slot.start)}–{timeLabel(slot.end)}</span><strong>{slot.title}</strong><span>{slot.kind}</span>
            </li>
          ))}</ul> : <p>No timetable events today.</p>}
          <NativeButton type="button" onClick={() => open('Calendar')}>Open dated planner</NativeButton>
        </section>
        <section aria-label="Task deadlines">
          <h4>Task deadlines</h4>
          {overdue > 0 && <p>{overdue} overdue</p>}
          {openTasks.length > 0 ? <ul className="planner-list">{openTasks.slice(0, 4).map(task => (
            <li key={task.id}>
              <strong>{task.title}</strong>
              {task.due && <time dateTime={task.due}>{dayLabel(task.due)}</time>}
            </li>
          ))}</ul> : <p>No open tasks.</p>}
          <NativeButton type="button" onClick={() => open('Tasks and study plan')}>Open tasks and study plan</NativeButton>
        </section>
        <section aria-label="Upcoming exams">
          <h4>Upcoming exams</h4>
          {nextExam && <p className="planner-countdown"><strong>{nextExam.days===0?'Today':nextExam.days+' days remaining'}</strong> · {nextExam.title}</p>}
          {exams.length > 0 ? <ul className="planner-list">{exams.slice(0, 4).map(exam => (
            <li key={JSON.stringify([exam.examId, exam.id])}>
              <strong>{exam.subject} · {exam.period}</strong>
              <time dateTime={exam.date}>{dayLabel(exam.date)}{exam.start !== null && ' · ' + timeLabel(exam.start)}</time>
            </li>
          ))}</ul> : <p>No upcoming exams.</p>}
          <NativeButton type="button" onClick={() => open('Exams')}>Open exam calendar</NativeButton>
        </section>
      </div>
    </section>
  );
}
