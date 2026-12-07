import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { readPlannerData } from './backup-planner.ts';
import { calendarSegments, scheduledOn, weeklyTimetable } from './planner-calendar.ts';
import { addDays, eventKinds, readDate, readTime, type EventKind } from './planner-model.ts';

type EventDraft = {
  id?: string;
  slotIndex: number;
  title: string; type: EventKind; date: string; days: number[]; start: string; end: string;
  subjectId: string; location: string; notes: string; inSchool: boolean; supervised: boolean;
};
export type PlannerCommand =
  | { kind: 'save-event'; event: EventDraft }
  | { kind: 'skip-event'; id: string; date: string; skipped: boolean }
  | { kind: 'save-holiday'; id?: string; title: string; start: string; end: string; category: 'holiday' | 'dayoff' }
  | { kind: 'set-term'; start: string; end: string }
  | { kind: 'save-subject'; title: string }
  | { kind: 'save-task'; id?: string; title: string; category: 'homework' | 'project'; subjectId: string;
      due: string; minutes: number; notes: string; online: boolean }
  | { kind: 'complete-task'; id: string; done: boolean }
  | { kind: 'save-exam'; title: string; subjectId: string; date: string; start: string; end: string; notes: string };

type Result = { snapshot: LegacyStudySnapshot } | { error: string };
type Row = Readonly<Record<string, unknown>>;

function findUnique(rows: unknown[], id: string): Row | null {
  const found = rows.filter(row => isRecord(row) && row.id === id);
  return found.length === 1 && isRecord(found[0]) ? found[0] : null;
}

function upsert(rows: unknown[], prior: Row | null, item: Row) {
  return prior ? rows.map(row => row === prior ? item : row) : [...rows, item];
}

function validTitle(title: string) {
  return typeof title === 'string' && title.trim().length > 0 && title.length <= 160;
}

function validRange(start: string, end: string) {
  return !!readDate(start) && !!readDate(end) && start <= end;
}

const rowsOf = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
const overlap = (a: { start: number; end: number }, b: { start: number; end: number }) => a.start < b.end && b.start < a.end;
const newId = () => crypto.randomUUID();

function findEventClash(snapshot: LegacyStudySnapshot, eventId: string, sourceDate?: string) {
  const data = readPlannerData(snapshot);
  const event = data.events.find(row => row.id === eventId);
  if (!event) return null;
  const singleDate = sourceDate ?? event.date;
  const dates = new Set(singleDate ? [singleDate, addDays(singleDate, 1)] : data.events.flatMap(other =>
    other.date ? [other.date, addDays(other.date, 1)] : []));
  const days = [...dates].map(date => calendarSegments(data, date)).concat(singleDate ? [] : weeklyTimetable(data));
  for (const day of days) {
    for (const candidate of day.filter(row => row.eventId === eventId
      && (sourceDate === undefined || row.sourceDate === sourceDate))) {
      const other = day.find(row => row !== candidate && overlap(candidate, row));
      if (other) return other.title;
    }
  }
  for (const date of new Set([...dates, ...data.exams.flatMap(exam => exam.sittings.map(sitting => sitting.date))])) {
    const active = calendarSegments(data, date).filter(row => row.eventId === eventId
      && (sourceDate === undefined || row.sourceDate === sourceDate));
    const clash = data.exams.flatMap(exam => exam.sittings).find(sitting => sitting.date === date
      && sitting.start !== null && sitting.end !== null
      && active.some(row => overlap(row, { start: sitting.start!, end: sitting.end! })));
    if (clash) return clash.subject + ' exam';
  }
  return null;
}

export function applyPlannerCommand(snapshot: LegacyStudySnapshot, command: PlannerCommand): Result {
  switch (command.kind) {
    case 'save-event': {
      const { event } = command;
      const events = rowsOf(snapshot.events);
      const old = event.id ? findUnique(events, event.id) : null;
      const start = readTime(event.start);
      const end = readTime(event.end);
      if (!validTitle(event.title) || !Object.hasOwn(eventKinds, event.type) || ['holiday', 'examSitting'].includes(event.type)
        || (event.date && !readDate(event.date)) || start === null || start === 1440 || end === null || start === end
        || !Array.isArray(event.days) || event.days.some(day => !Number.isInteger(day) || day < 0 || day > 6)
        || (!event.date && !event.days.length) || (event.subjectId && !findUnique(rowsOf(snapshot.subjects), event.subjectId))
        || typeof event.notes !== 'string' || event.notes.length > 3000 || typeof event.location !== 'string' || event.location.length > 160) {
        return { error: 'Enter a name, valid times and a date or weekly days.' };
      }
      const slots = rowsOf(old?.slots);
      const originalSlot = slots[event.slotIndex];
      if (event.id && (!old || !isRecord(originalSlot) || old.examPeriodId)) return { error: 'This timetable slot is unavailable.' };
      const slot = { ...(isRecord(originalSlot) ? originalSlot : {}), id: isRecord(originalSlot) && originalSlot.id ? originalSlot.id : newId(),
        days: [...new Set(event.days)], start: event.start, end: event.end };
      const id = event.id ?? newId();
      const item = { ...old, id, type: event.type, name: event.title.trim(), date: event.date, subjectId: event.subjectId,
        details: event.notes, teacher: event.location, inSchool: event.inSchool === true,
        studyKind: event.supervised ? 'supervised' : 'self', skippable: !event.supervised,
        slots: old ? slots.map((value, index) => index === event.slotIndex ? slot : value) : [slot] };
      const next = { ...snapshot, events: upsert(events, old, item) };
      const clash = findEventClash(next, id);
      return clash ? { error: 'This time overlaps with ' + clash + '.' } : { snapshot: next };
    }
    case 'skip-event': {
      const data = readPlannerData(snapshot);
      const event = data.events.find(row => row.id === command.id);
      const events = rowsOf(snapshot.events);
      const old = findUnique(events, command.id);
      if (!event || !old || !readDate(command.date) || typeof command.skipped !== 'boolean'
        || !event.slots.some(slot => scheduledOn(data, event, slot, command.date))) return { error: 'This occurrence is unavailable.' };
      if (command.skipped && event.supervised) return { error: 'Supervised study cannot be skipped here.' };
      const dates = rowsOf(old.skipDates);
      const skipDates = command.skipped ? [...new Set([...dates, command.date])] : dates.filter(date => date !== command.date);
      const next = { ...snapshot, events: upsert(events, old, { ...old, skipDates }) };
      const clash = command.skipped ? null : findEventClash(next, event.id, command.date);
      return clash ? { error: 'Restoring this occurrence would overlap with ' + clash + '.' } : { snapshot: next };
    }
    case 'save-holiday': {
      const holidays = rowsOf(snapshot.holidays);
      const old = command.id ? findUnique(holidays, command.id) : null;
      if (!validTitle(command.title) || !validRange(command.start, command.end)
        || (command.category !== 'holiday' && command.category !== 'dayoff') || (command.id && !old)) {
        return { error: 'Enter a holiday name and valid date range.' };
      }
      const item = { ...old, id: command.id ?? newId(), name: command.title.trim(), start: command.start,
        end: command.end, kind: command.category };
      return { snapshot: { ...snapshot, holidays: upsert(holidays, old, item) } };
    }
    case 'set-term':
      if ((command.start || command.end) && !validRange(command.start, command.end)) return { error: 'Enter both term dates in order.' };
      return { snapshot: { ...snapshot, settings: { ...snapshot.settings, termStart: command.start, termEnd: command.end } } };
    case 'save-subject': {
      const subjects = rowsOf(snapshot.subjects);
      if (!validTitle(command.title) || subjects.some(row => isRecord(row) && typeof row.name === 'string'
        && row.name.trim().toLowerCase() === command.title.trim().toLowerCase())) return { error: 'Enter a new subject name.' };
      return { snapshot: { ...snapshot, subjects: [...subjects, { id: newId(), name: command.title.trim(), active: true }] } };
    }
    case 'save-task': {
      const tasks = rowsOf(snapshot.tasks);
      const old = command.id ? findUnique(tasks, command.id) : null;
      if (!validTitle(command.title) || !readDate(command.due) || !Number.isInteger(command.minutes)
        || command.minutes < 0 || command.minutes > 10_000 || (command.category !== 'homework' && command.category !== 'project')
        || typeof command.notes !== 'string' || command.notes.length > 3000
        || (command.subjectId && !findUnique(rowsOf(snapshot.subjects), command.subjectId))
        || (command.id && (!old || old.type === 'test'))) return { error: 'Enter a valid task, deadline and estimate.' };
      const item = { ...old, id: command.id ?? newId(), title: command.title.trim(), type: command.category,
        subjectId: command.subjectId, due: command.due, minutes: command.minutes, details: command.notes,
        done: old?.done === true, online: command.online === true };
      return { snapshot: { ...snapshot, tasks: upsert(tasks, old, item) } };
    }
    case 'complete-task': {
      const tasks = rowsOf(snapshot.tasks);
      const old = findUnique(tasks, command.id);
      if (!old || typeof command.done !== 'boolean') return { error: 'This task is unavailable.' };
      return { snapshot: { ...snapshot, tasks: upsert(tasks, old, { ...old, done: command.done }) } };
    }
    case 'save-exam': {
      const start = readTime(command.start);
      const end = readTime(command.end);
      const subject = findUnique(rowsOf(snapshot.subjects), command.subjectId);
      if (!validTitle(command.title) || !readDate(command.date) || start === null || end === null || end <= start
        || typeof subject?.name !== 'string' || typeof command.notes !== 'string' || command.notes.length > 3000) {
        return { error: 'Select a subject and enter a valid exam date and time.' };
      }
      const exams = rowsOf(snapshot.exams);
      const data = readPlannerData(snapshot);
      const clash = calendarSegments(data, command.date).find(row => overlap(row, { start, end }));
      if (clash) return { error: 'This exam overlaps with ' + clash.title + '.' };
      if (data.exams.some(exam => exam.sittings.some(sitting => sitting.date === command.date
        && sitting.start !== null && sitting.end !== null && overlap({ start, end }, { start: sitting.start, end: sitting.end })))) {
        return { error: 'This time overlaps with another exam.' };
      }
      return { snapshot: { ...snapshot, exams: [...exams, {
        id: newId(), name: command.title.trim(), start: command.date, end: command.date,
        sittings: [{ id: newId(), subjectId: command.subjectId, subjectName: subject.name, date: command.date,
          time: command.start, end: command.end, notes: command.notes }]
      }] } };
    }
  }
}
