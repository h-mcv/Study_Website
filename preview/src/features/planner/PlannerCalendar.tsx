import { NativeButton, NativeInput, NativeSelect, NativeTextArea } from '../../ui/native-controls';
import { useMemo, useState, type FormEvent } from 'react';
import { dateKey } from '../../../../study-prep/model.js';
import { calendarSegments, holidayOn, weeklyTimetable } from './planner-calendar.ts';
import { addDays, dayLabel, eventKinds, readDate, timeLabel, weekday, weekdays, type EventKind,
  type PlannerData, type Segment } from './planner-model.ts';
import { type SavePlanner } from './PlannerWorkspace.tsx';

type EventEditor = { segment?: Segment; date: string; weekly: boolean };

export function SubjectPicker({ data, initial = '', required = false }: { data: PlannerData; initial?: string; required?: boolean }) {
  return <label>Subject<NativeSelect name="subject" defaultValue={initial} required={required}>
    <option value="">{required ? 'Choose a subject' : 'No subject'}</option>
    {data.subjects.map(subject => <option key={subject.id} value={subject.id}>{subject.name}</option>)}
  </NativeSelect></label>;
}

const availableKinds = Object.entries(eventKinds).filter(([key]) => key !== 'holiday' && key !== 'examSitting');
const valueOf = (form: FormData, key: string) => String(form.get(key) ?? '');

function OccurrenceContext({data,slot,date}:{data:PlannerData;slot:Segment;date:string|null}){
  if(!date||slot.sourceDate!==date||slot.skipped)return null;
  const due=slot.event.type==='class'&&slot.event.subjectId?data.tasks.filter(t=>!t.done&&t.subjectId===slot.event.subjectId&&t.due===date):[];
  const saved=data.studyDays?.find(d=>d.date===date&&d.readable);
  const slotId=slot.event.slots.find(s=>s.index===slot.slotIndex)?.id;
  const block=slot.event.type==='study'&&slotId?saved?.blocks.find(b=>b.eventId===slot.eventId&&b.slotId===slotId):undefined;
  return <>{due.length>0&&<details><summary>Work due for this class ({due.length})</summary><ul>{due.map(t=><li key={t.id}>{t.title}{t.minutes!==null?' · '+t.minutes+' min':''}</li>)}</ul></details>}{block&&block.items.length>0&&<details><summary>Saved study activities ({block.items.length})</summary><ul>{block.items.map(i=><li key={i.id}>{i.logged?(i.loggedLabel||i.label):i.label} · {i.minutes} min{i.logged?' · Logged':''}</li>)}</ul></details>}</>;
}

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
      <label>Name<NativeInput name="title" defaultValue={event?.title} maxLength={160} required /></label>
      <label>Event type<NativeSelect value={kind} onChange={e => setKind(e.currentTarget.value)}>
        {availableKinds.map(([type, label]) => <option key={type} value={type}>{label}</option>)}
      </NativeSelect></label>
      <SubjectPicker data={data} initial={event?.subjectId ?? ''} />
      {kind === 'study' && <label className="planner-check"><NativeInput name="supervised" type="checkbox" defaultChecked={event?.supervised} /> Supervised study</label>}
      <label className="planner-check"><NativeInput name="school" type="checkbox" defaultChecked={event?.inSchool} /> In school</label>
      <label className="planner-check"><NativeInput type="checkbox" checked={recurring} onChange={e => setRecurring(e.currentTarget.checked)} /> Repeat weekly</label>
      {recurring ? (
        <fieldset className="planner-weekdays"><legend>Repeat on</legend>
          {weekdays.map((day, index) => <label className="planner-check" key={day}>
            <NativeInput name="day" type="checkbox" value={index} defaultChecked={slot ? slot.days.includes(index) : index === initialDay} /> {day}
          </label>)}
        </fieldset>
      ) : <label>Event date<NativeInput name="date" type="date" required defaultValue={event?.date ?? editor.date} /></label>}
      <div className="planner-fields">
        <label>Start time<NativeInput name="start" type="time" required defaultValue={slot ? timeLabel(slot.start) : '16:00'} /></label>
        <label>End time<NativeInput name="end" type="time" required defaultValue={slot ? timeLabel(slot.end === 1440 ? 0 : slot.end) : '17:00'} /></label>
      </div>
      <label>Room or location<NativeInput name="room" defaultValue={event?.location} maxLength={160} /></label>
      <label>Event notes<NativeTextArea name="notes" defaultValue={event?.notes} maxLength={3000} rows={2} /></label>
      <div className="study-actions"><NativeButton type="submit">Save event</NativeButton><NativeButton type="button" onClick={close}>Cancel</NativeButton></div>
    </form>
  );
}

export function PlannerCalendar({ data, save, weekly }: { data: PlannerData; save: SavePlanner | undefined; weekly: boolean }) {
  const [date, setDate] = useState(dateKey);
  const [day, setDay] = useState('week');
  const [datedWeek, setDatedWeek] = useState(false);
  const [editor, setEditor] = useState<EventEditor | null>(null);
  const [reminder,setReminder]=useState<{eventId:string;date:string}|null>(null);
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
        <label>Timetable day<NativeSelect value={day} onChange={event => setDay(event.currentTarget.value)}>
          <option value="week">Whole week</option>
          {weekdays.map((name, index) => <option value={index} key={name}>{name}</option>)}
        </NativeSelect></label>
      ) : (
        <div className="study-actions">
          <NativeButton type="button" onClick={() => setDate(addDays(date, datedWeek ? -7 : -1))}>Previous {datedWeek ? 'week' : 'day'}</NativeButton>
          <label>Planner date<NativeInput type="date" value={date} onChange={event => {
            const next = readDate(event.currentTarget.value);
            if (next) setDate(next);
          }} /></label>
          <NativeButton type="button" onClick={() => setDate(addDays(date, datedWeek ? 7 : 1))}>Next {datedWeek ? 'week' : 'day'}</NativeButton>
          <NativeButton type="button" onClick={() => setDate(today)}>Today</NativeButton>
          <NativeButton type="button" aria-pressed={datedWeek} onClick={() => setDatedWeek(!datedWeek)}>Show week</NativeButton>
        </div>
      )}
      {save && !editor && <NativeButton type="button" onClick={() => setEditor({ date, weekly })}>Add event</NativeButton>}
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
                  {!weekly&&<OccurrenceContext data={data} slot={slot} date={dayDate}/>}
                  {!weekly && slot.sourceDate && current.date===slot.sourceDate && (data.reminders??[]).filter(r=>r.eventId===slot.eventId&&r.date===slot.sourceDate&&!r.dismissed).length>0&&<div className="sl-stack" aria-label={'Reminders for '+slot.title}>{(data.reminders??[]).filter(r=>r.eventId===slot.eventId&&r.date===slot.sourceDate&&!r.dismissed).map(r=><div key={r.id} className="study-actions"><span>{r.important?'Important · ':''}{r.text}</span>{save&&<NativeButton type="button" aria-label={'Dismiss '+r.text} onClick={()=>void save({kind:'dismiss-reminder',id:r.id})}>Dismiss</NativeButton>}</div>)}</div>}
                  {save && !editor && !weekly && !slot.skipped && slot.sourceDate===current.date && !['sleep','study'].includes(slot.event.type) && (reminder?.eventId===slot.eventId&&reminder.date===slot.sourceDate?<form className="planner-form" onSubmit={async e=>{e.preventDefault();const fields=new FormData(e.currentTarget);if(await save({kind:'add-reminder',eventId:slot.eventId,date:slot.sourceDate,text:String(fields.get('text')??''),important:fields.has('important')}))setReminder(null);}}><label>Reminder text<NativeInput name="text" maxLength={160} required/></label><label className="planner-check"><NativeInput name="important" type="checkbox"/> Important reminder</label><div className="study-actions"><NativeButton type="submit">Save reminder</NativeButton><NativeButton type="button" onClick={()=>setReminder(null)}>Cancel reminder</NativeButton></div></form>:<NativeButton type="button" aria-label={'Add reminder for '+slot.title} onClick={()=>setReminder({eventId:slot.eventId,date:slot.sourceDate})}>Add reminder</NativeButton>)}
                  {save && !editor && <div className="study-actions">
                    {!slot.event.examPeriodId && <NativeButton type="button" aria-label={'Edit ' + slot.title}
                      onClick={() => setEditor({ segment: slot, date: slot.sourceDate || date, weekly })}>Edit</NativeButton>}
                    {!slot.event.examPeriodId && <><NativeButton type="button" aria-label={'Delete series '+slot.title} onClick={()=>{if(window.confirm('Delete the entire series for '+slot.title+'?'))void save({kind:'delete-event',id:slot.eventId});}}>Delete series</NativeButton>{slot.event.slots.length>1&&slot.event.slots.find(s=>s.index===slot.slotIndex)?.id&&<NativeButton type="button" aria-label={'Delete time '+slot.title} onClick={()=>{const slotId=slot.event.slots.find(s=>s.index===slot.slotIndex)?.id;if(slotId&&window.confirm('Delete only this scheduled time for '+slot.title+'?'))void save({kind:'delete-event',id:slot.eventId,slotId});}}>Delete time</NativeButton>}</>}
                    {!weekly && (!slot.event.supervised || slot.skipped) && <NativeButton type="button"
                      aria-label={(slot.skipped ? 'Restore ' : 'Skip ') + slot.title} onClick={() => void save({
                        kind: 'skip-event', id: slot.eventId, date: slot.sourceDate, skipped: !slot.skipped
                      })}>{slot.skipped ? 'Restore occurrence' : 'Skip occurrence'}</NativeButton>}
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
