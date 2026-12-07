import { useState } from 'react';
import { dateKey, examCalendar } from '../../../../study-prep/model.js';
import { dayLabel, timeLabel, type Holiday, type PlannerData } from './planner-model.ts';
import { SubjectPicker } from './PlannerCalendar.tsx';
import { type SavePlanner } from './PlannerWorkspace.tsx';

const valueOf = (form: FormData, key: string) => String(form.get(key) ?? '');

function HolidayForm({ holiday, save, close }: { holiday?: Holiday; save: SavePlanner; close: () => void }) {
  const today = dateKey();
  return (
    <form className="planner-form" onSubmit={async event => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      if (await save({
        kind: 'save-holiday', ...(holiday ? { id: holiday.id } : {}),
        title: valueOf(form, 'title'), start: valueOf(form, 'start'), end: valueOf(form, 'end'),
        category: form.get('category') === 'dayoff' ? 'dayoff' : 'holiday'
      })) close();
    }}>
      <h4>{holiday ? 'Edit dates away' : 'Add dates away'}</h4>
      <label>Holiday name<input name="title" defaultValue={holiday?.name} required maxLength={160} /></label>
      <div className="planner-fields">
        <label>Holiday start<input name="start" type="date" defaultValue={holiday?.start ?? today} required /></label>
        <label>Holiday end<input name="end" type="date" defaultValue={holiday?.end ?? today} required /></label>
      </div>
      <label>Pause<select name="category" defaultValue={holiday?.kind ?? 'holiday'}>
        <option value="holiday">Holiday</option><option value="dayoff">School day off</option>
      </select></label>
      <div className="study-actions"><button type="submit">Save dates away</button><button type="button" onClick={close}>Cancel</button></div>
    </form>
  );
}

export function PlannerSettings({ data, save }: { data: PlannerData; save: SavePlanner }) {
  const [holiday, setHoliday] = useState<Holiday | 'new' | null>(null);
  return (
    <section>
      <h3>Planner settings</h3>
      <form className="planner-form" onSubmit={event => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        void save({ kind: 'set-term', start: valueOf(form, 'start'), end: valueOf(form, 'end') });
      }}>
        <h4>School term</h4>
        <p>Leave both dates blank for a timetable without term limits.</p>
        <div className="planner-fields">
          <label>Term start<input type="date" name="start" defaultValue={data.term?.start ?? ''} /></label>
          <label>Term end<input type="date" name="end" defaultValue={data.term?.end ?? ''} /></label>
        </div>
        <button type="submit">Save term dates</button>
      </form>
      <h4>Dates away</h4>
      {holiday ? <HolidayForm {...(holiday === 'new' ? {} : { holiday })} save={save} close={() => setHoliday(null)} />
        : <button type="button" onClick={() => setHoliday('new')}>Add holiday or day off</button>}
      {data.holidays.length > 0 && <ul className="planner-list">{data.holidays.map(row => (
        <li key={row.id}><strong>{row.name}</strong><span>{dayLabel(row.start)}–{dayLabel(row.end)}</span>
          {!holiday && <button type="button" aria-label={'Edit ' + row.name} onClick={() => setHoliday(row)}>Edit</button>}
        </li>
      ))}</ul>}
      <form className="planner-form" onSubmit={async event => {
        event.preventDefault();
        const source = event.currentTarget;
        if (await save({ kind: 'save-subject', title: valueOf(new FormData(source), 'subject') })) source.reset();
      }}>
        <h4>Subjects</h4>
        {data.subjects.length > 0 && <ul>{data.subjects.map(subject => <li key={subject.id}>{subject.name}</li>)}</ul>}
        <label>Subject name<input name="subject" required maxLength={160} /></label>
        <button type="submit">Add subject</button>
      </form>
    </section>
  );
}

export function PlannerExams({ data, save }: { data: PlannerData; save: SavePlanner | undefined }) {
  const [form, showForm] = useState(false);
  const sittings = data.exams.flatMap(exam => exam.sittings.map(sitting => ({ ...sitting, exam })))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.start ?? 0) - (b.start ?? 0));
  function download() {
    const content = examCalendar(sittings.map(sitting => ({
      id: JSON.stringify([sitting.exam.id, sitting.id]), title: sitting.subject + ' · ' + sitting.exam.name,
      date: sitting.date, start: sitting.start === null ? '' : timeLabel(sitting.start),
      end: sitting.end === null || sitting.end === 1440 ? '' : timeLabel(sitting.end)
    })));
    const url = URL.createObjectURL(new Blob([content], { type: 'text/calendar;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'study-exams.ics';
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <section>
      <h3>Exam calendar</h3>
      <div className="study-actions">
        {save && data.subjects.length > 0 && !form && <button type="button" onClick={() => showForm(true)}>Add exam sitting</button>}
        {sittings.length > 0 && <button type="button" onClick={download}>Download exam calendar</button>}
      </div>
      {save && !data.subjects.length && <p>Add a subject in Planner settings to schedule an exam.</p>}
      {save && form && (
        <form className="planner-form" onSubmit={async event => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          if (await save({ kind: 'save-exam', title: valueOf(fields, 'title'), subjectId: valueOf(fields, 'subject'),
            date: valueOf(fields, 'date'), start: valueOf(fields, 'start'), end: valueOf(fields, 'end'), notes: valueOf(fields, 'notes')
          })) showForm(false);
        }}>
          <label>Exam name<input name="title" required maxLength={160} /></label>
          <SubjectPicker data={data} required />
          <label>Exam date<input name="date" type="date" defaultValue={dateKey()} required /></label>
          <div className="planner-fields">
            <label>Exam start<input name="start" type="time" required defaultValue="09:30" /></label>
            <label>Exam end<input name="end" type="time" required defaultValue="11:30" /></label>
          </div>
          <label>Exam notes<textarea name="notes" maxLength={3000} rows={2} /></label>
          <div className="study-actions"><button type="submit">Save exam sitting</button><button type="button" onClick={() => showForm(false)}>Cancel</button></div>
        </form>
      )}
      {sittings.length ? <ul className="planner-list">{sittings.map(sitting => (
        <li key={JSON.stringify([sitting.exam.id, sitting.id])}>
          <strong>{sitting.subject} · {sitting.exam.name}</strong>
          <span>{dayLabel(sitting.date)}{sitting.start !== null && ' · ' + timeLabel(sitting.start)}
            {sitting.end !== null && '–' + timeLabel(sitting.end)}</span>
          {sitting.notes && <details><summary>Exam notes</summary><p>{sitting.notes}</p></details>}
        </li>
      ))}</ul> : <p>No exam sittings.</p>}
    </section>
  );
}
