import { useId, useMemo, useState } from 'react';
import { dateKey, daysTo, makeStudyPlan } from '../../../../study-prep/model.js';
import { type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { readWeeklyTimetable, readBackupTasks, weekdays } from './backup-planner.ts';

function formatMinutes(minutes: number) {
  return String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
}

export function BackupTimetable({ snapshot }: { snapshot: LegacyStudySnapshot }) {
  const [day, setDay] = useState<number | 'week'>('week');
  const week = useMemo(() => readWeeklyTimetable(snapshot), [snapshot]);
  const heading = useId();
  return (
    <section aria-labelledby={heading}>
      <h3 id={heading}>Weekly timetable</h3>
      <p>Your regular weekly slots. Dated events and exam periods are shown in the original calendar.</p>
      <label>Timetable day
        <select value={day} onChange={event => {
          const value = event.currentTarget.value;
          setDay(value === 'week' ? 'week' : Number(value));
        }}>
          <option value="week">Whole week</option>
          {weekdays.map((name, index) => <option value={index} key={name}>{name}</option>)}
        </select>
      </label>
      <div className="timetable-days">
        {week.map((slots, index) => day !== 'week' && day !== index ? null : (
          <section aria-label={weekdays[index]} key={weekdays[index]}>
            <h4>{weekdays[index]}</h4>
            {slots.length ? <ul className="planner-list">{slots.map(slot => (
              <li key={JSON.stringify([slot.eventId, slot.slotIndex, slot.start])}>
                <span>{formatMinutes(slot.start)}–{formatMinutes(slot.end)}</span>
                <strong>{slot.title}</strong>
                <span>{slot.kind}{slot.location && ' · ' + slot.location}</span>
              </li>
            ))}</ul> : <p>No regular slots.</p>}
          </section>
        ))}
      </div>
    </section>
  );
}

type PlanItem = { id: string; title: string; minutes: number };

export function BackupTasks({ snapshot }: { snapshot: LegacyStudySnapshot }) {
  const tasks = useMemo(() => readBackupTasks(snapshot), [snapshot]);
  const [filter, setFilter] = useState<'open' | 'done' | 'all'>('open');
  const [plan, setPlan] = useState<PlanItem[] | null>(null);
  const title = useId();
  const today = dateKey();
  const visible = tasks.filter(task => filter === 'all' || task.done === (filter === 'done'));
  const pending = tasks.filter(task => !task.done && task.kind !== 'Test');

  return (
    <section aria-labelledby={title}>
      <h3 id={title}>Tasks and study plan</h3>
      {pending.length > 0 && (
        <form className="study-actions" onSubmit={event => {
          event.preventDefault();
          const minutes = Number(new FormData(event.currentTarget).get('minutes'));
          if (!Number.isInteger(minutes) || minutes < 5 || minutes > 480) return;
          const candidates = pending.map(task => ({
            ...task, days: task.due ? Math.max(0, daysTo(task.due, today)) : null,
            kind: task.kind === 'Project' ? 'Coursework' : task.kind,
            ...(task.minutes != null ? { minutes: Math.max(1, Math.ceil(task.minutes)) } : {})
          }));
          setPlan(makeStudyPlan(candidates, minutes));
        }}>
          <label>Time available today (minutes)<input name="minutes" type="number" min={5} max={480} required defaultValue={60} /></label>
          <button type="submit">Build study plan</button>
        </form>
      )}
      {plan && (
        <div className="flashcard-face" aria-live="polite">
          <h4>Study blocks for today</h4>
          <ol>{plan.map(item => <li key={item.id}>{item.title} · {item.minutes} min</li>)}</ol>
        </div>
      )}
      <label>Show tasks
        <select value={filter} onChange={event => {
          const value = event.currentTarget.value;
          if (value === 'open' || value === 'done' || value === 'all') setFilter(value);
        }}>
          <option value="open">Open tasks</option>
          <option value="done">Completed tasks</option>
          <option value="all">All tasks</option>
        </select>
      </label>
      {visible.length ? <ul className="planner-list">{visible.map(task => (
        <li key={task.id}>
          <strong>{task.title}</strong>
          <span>{task.kind}{task.subject && ' · ' + task.subject}
            {task.minutes !== null && ' · ' + task.minutes + ' min'}</span>
          {task.due && <span>{!task.done && task.due < today ? 'Overdue · ' : 'Due '}
            <time dateTime={task.due}>{new Intl.DateTimeFormat('en-IE', { dateStyle: 'medium', timeZone: 'UTC' })
              .format(new Date(task.due + 'T00:00:00Z'))}</time></span>}
          {task.done && <span>Completed</span>}
          {task.notes && <details><summary>Task notes</summary><p className="card-text">{task.notes}</p></details>}
        </li>
      ))}</ul> : <p>No matching tasks in this backup.</p>}
    </section>
  );
}
