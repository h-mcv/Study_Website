import { useMemo, useState, type FormEvent } from 'react';
import { dateKey } from '../../../../study-prep/model.js';
import { calendarSegments, holidayOn, weeklyTimetable } from './planner-calendar.ts';
import { addDays, dayLabel, eventKinds, readDate, timeLabel, weekday, weekdays, type EventKind,
  type PlannerData, type Segment } from './planner-model.ts';
import { type SavePlanner } from './PlannerWorkspace.tsx';

type EventEditor = { segment?: Segment; date: string; weekly: boolean };

export function SubjectPicker({ data, initial = '', required = false }: { data: PlannerData; initial?: string; required?: boolean }) {
  return <label>Subject<select name="subject" defaultValue={initial} required={required}>
    <option value="">{required ? 'Choose a subject' : 'No subject'}</option>
    {data.subjects.map(subject => <option key={subject.id} value={subject.id}>{subject.name}</option>)}
  </select></label>;
}

const availableKinds = Object.entries(eventKinds).filter(([key]) => key !== 'holiday' && key !== 'examSitting');
const valueOf = (form: FormData, key: string) => String(form.get(key) ?? '');

function EventForm({ editor, data, save, close }: { editor: EventEditor; data: PlannerData; save: SavePlanner; close: () => void }) {
  const event = editor.segment?.event;
  const slot = event?.slots.find(row => row.index === editor.segment?.slotIndex);
  const [recurring, setRecurring] = useState(event ? !event.date : editor.weekly);
  const [kind, setKind] = useState(event?.type ?? 'study');
  const initialDay = weekday(editor.date);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const success = await save({ kind: 'save-event', event: {
      ...(event ? { id: event.id } : {}), slotIndex: slot?.index ?? 0,
      title: valueOf(form, 'title'), date: recurring ? '' : valueOf(form, 'date'), type: kind as EventKind,
      days: form.getAll('day').map(Number), start: valueOf(form, 'start'), end: valueOf(form, 'end'),
      subjectId: valueOf(form, 'subject'), location: valueOf(form, 'room'), notes: valueOf(form, 'notes'),
      inSchool: form.has('school'), supervised: kind === 'study' && form.has('supervised')
    } });
    if (success) close();
  }
  return (
    <form className="planner-form" onSubmit={submit}>
      <h4>{event ? 'Edit timetable event' : 'Add timetable event'}</h4>
      <label>Name<input name="title" defaultValue={event?.title} maxLength={160} required /></label>
      <label>Event type<select value={kind} onChange={e => setKind(e.currentTarget.value)}>
        {availableKinds.map(([type, label]) => <option key={type} value={type}>{label}</option>)}
      </select></label>
      <SubjectPicker data={data} initial={event?.subjectId ?? ''} />
      {kind === 'study' && <label className="planner-check"><input name="supervised" type="checkbox" defaultChecked={event?.supervised} /> Supervised study</label>}
      <label className="planner-check"><input name="school" type="checkbox" defaultChecked={event?.inSchool} /> In school</label>
      <label className="planner-check"><input type="checkbox" checked={recurring} onChange={e => setRecurring(e.currentTarget.checked)} /> Repeat weekly</label>
      {recurring ? (
        <fieldset className="planner-weekdays"><legend>Repeat on</legend>
          {weekdays.map((day, index) => <label className="planner-check" key={day}>
            <input name="day" type="checkbox" value={index} defaultChecked={slot ? slot.days.includes(index) : index === initialDay} /> {day}
          </label>)}
        </fieldset>
      ) : <label>Event date<input name="date" type="date" required defaultValue={event?.date ?? editor.date} /></label>}
      <div className="planner-fields">
        <label>Start time<input name="start" type="time" required defaultValue={slot ? timeLabel(slot.start) : '16:00'} /></label>
        <label>End time<input name="end" type="time" required defaultValue={slot ? timeLabel(slot.end === 1440 ? 0 : slot.end) : '17:00'} /></label>
      </div>
      <label>Room or location<input name="room" defaultValue={event?.location} maxLength={160} /></label>
      <label>Event notes<textarea name="notes" defaultValue={event?.notes} maxLength={3000} rows={2} /></label>
      <div className="study-actions"><button type="submit">Save event</button><button type="button" onClick={close}>Cancel</button></div>
    </form>
  );
}

export function PlannerCalendar({ data, save, weekly }: { data: PlannerData; save: SavePlanner | undefined; weekly: boolean }) {
  const [date, setDate] = useState(dateKey);
  const [day, setDay] = useState('week');
  const [datedWeek, setDatedWeek] = useState(false);
  const [editor, setEditor] = useState<EventEditor | null>(null);
  const today = dateKey();
  const days = useMemo(() => {
    if (weekly) return weeklyTimetable(data).map((slots, index) => ({
      slots, key: weekdays[index]!, label: weekdays[index]!, date: null
    })).filter((_, index) => day === 'week' || Number(day) === index);
    const from = datedWeek ? addDays(date, -weekday(date)) : date;
    return Array.from({ length: datedWeek ? 7 : 1 }, (_, index) => {
      const date = addDays(from, index);
      return { slots: calendarSegments(data, date, true), key: date, label: dayLabel(date, 'full'), date };
    });
  }, [data, day, date, datedWeek, weekly]);

  return (
    <section>
      <h3>{weekly ? 'Weekly timetable' : 'Dated planner'}</h3>
      {weekly ? (
        <label>Timetable day<select value={day} onChange={event => setDay(event.currentTarget.value)}>
          <option value="week">Whole week</option>
          {weekdays.map((name, index) => <option value={index} key={name}>{name}</option>)}
        </select></label>
      ) : (
        <div className="study-actions">
          <button type="button" onClick={() => setDate(addDays(date, datedWeek ? -7 : -1))}>Previous {datedWeek ? 'week' : 'day'}</button>
          <label>Planner date<input type="date" value={date} onChange={event => {
            const next = readDate(event.currentTarget.value);
            if (next) setDate(next);
          }} /></label>
          <button type="button" onClick={() => setDate(addDays(date, datedWeek ? 7 : 1))}>Next {datedWeek ? 'week' : 'day'}</button>
          <button type="button" onClick={() => setDate(today)}>Today</button>
          <button type="button" aria-pressed={datedWeek} onClick={() => setDatedWeek(!datedWeek)}>Show week</button>
        </div>
      )}
      {save && !editor && <button type="button" onClick={() => setEditor({ date, weekly })}>Add event</button>}
      {editor && save && <EventForm editor={editor} data={data} save={save} close={() => setEditor(null)} />}
      <div className="timetable-days">
        {days.map(current => {
          const dayDate = current.date;
          const holiday = dayDate ? holidayOn(data, dayDate) : null;
          const sittings = dayDate ? data.exams.flatMap(exam => exam.sittings.filter(sitting => sitting.date === dayDate)
            .map(sitting => ({ ...sitting, examId: exam.id, period: exam.name }))) : [];
          const tasks = dayDate ? data.tasks.filter(task => task.due === dayDate && !task.done) : [];
          return (
            <section aria-label={current.label} key={current.key}>
              <h4>{current.label}</h4>
              {holiday && <p>{holiday.name} · {holiday.kind === 'holiday' ? 'Holiday' : 'Day off'}</p>}
              {current.slots.length ? <ul className="planner-list">{current.slots.map(slot => (
                <li key={JSON.stringify([slot.eventId, slot.slotIndex, slot.sourceDate, slot.start])}>
                  <span>{timeLabel(slot.start)}–{timeLabel(slot.end)}{slot.skipped ? ' · Skipped' : ''}</span>
                  <strong>{slot.title}</strong>
                  <span>{slot.kind}{slot.location && ' · ' + slot.location}</span>
                  {slot.event.notes && <details><summary>Event notes</summary><p>{slot.event.notes}</p></details>}
                  {save && !editor && <div className="study-actions">
                    {!slot.event.examPeriodId && <button type="button" aria-label={'Edit ' + slot.title}
                      onClick={() => setEditor({ segment: slot, date: slot.sourceDate || date, weekly })}>Edit</button>}
                    {!weekly && (!slot.event.supervised || slot.skipped) && <button type="button"
                      aria-label={(slot.skipped ? 'Restore ' : 'Skip ') + slot.title} onClick={() => void save({
                        kind: 'skip-event', id: slot.eventId, date: slot.sourceDate, skipped: !slot.skipped
                      })}>{slot.skipped ? 'Restore occurrence' : 'Skip occurrence'}</button>}
                  </div>}
                </li>
              ))}</ul> : <p>{weekly ? 'No regular slots.' : 'No timetable events.'}</p>}
              {!!sittings.length && <ul className="planner-list" aria-label="Exam sittings">{sittings.map(sitting => (
                <li key={JSON.stringify([sitting.examId, sitting.id])}>
                  <strong>{sitting.subject} exam</strong>
                  <span>{sitting.period}{sitting.start !== null && ' · ' + timeLabel(sitting.start)}</span>
                </li>
              ))}</ul>}
              {!!tasks.length && <ul className="planner-list" aria-label="Tasks due">{tasks.map(task => (
                <li key={task.id}><strong>{task.title}</strong><span>Due today{task.subject && ' · ' + task.subject}</span></li>
              ))}</ul>}
            </section>
          );
        })}
      </div>
    </section>
  );
}
