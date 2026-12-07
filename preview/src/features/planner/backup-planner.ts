import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';

type Row = Readonly<Record<string, unknown>> & { id: string };
type Segment = { eventId: string; slotIndex: number; start: number; end: number; title: string; kind: string; location: string };
export type BackupTask = { id: string; title: string; subject: string; due: string | null; minutes: number | null;
  done: boolean; kind: string; notes: string };

export const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const kinds = {
  class: 'Class', activity: 'Activity', sleep: 'Sleep', meal: 'Meal', travel: 'Travel',
  holiday: 'Holiday / day off', examSitting: 'Exam'
};

function distinctRecords(value: unknown): Row[] {
  if (!Array.isArray(value)) return [];
  const rows = new Map<string, Row | null>();
  for (const raw of value as unknown[]) {
    if (!isRecord(raw) || typeof raw.id !== 'string' || !raw.id.trim()) continue;
    rows.set(raw.id, rows.has(raw.id) ? null : { ...raw, id: raw.id });
  }
  return [...rows.values()].filter(row => row !== null);
}

function readTime(value: unknown): number | null {
  if (typeof value !== 'string') return null;
  const match = /^(\d{1,2}):([0-5]\d)$/.exec(value);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 24 || (hours === 24 && minutes !== 0)) return null;
  return hours * 60 + minutes;
}

function readDate(value: unknown) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : null;
}

/** Project the same regular weekly slots as the legacy timetable template. */
export function readWeeklyTimetable(snapshot: LegacyStudySnapshot) {
  const week = weekdays.map((): Segment[] => []);
  for (const event of distinctRecords(snapshot.events)) {
    if (event.date || event.examPeriodId || !Array.isArray(event.slots) || typeof event.name !== 'string' || !event.name.trim()) continue;
    const kind = event.type === 'study' ? (event.studyKind === 'supervised' ? 'Supervised study' : 'Self study')
      : typeof event.type === 'string' && Object.hasOwn(kinds, event.type) ? kinds[event.type as keyof typeof kinds] : 'Event';
    const details = {
      eventId: event.id, title: event.name, kind, location: typeof event.teacher === 'string' ? event.teacher : ''
    };
    (event.slots as unknown[]).forEach((slot, slotIndex) => {
      if (!isRecord(slot) || !Array.isArray(slot.days)) return;
      const start = readTime(slot.start);
      const end = readTime(slot.end);
      if (start === null || start === 1440 || end === null) return;
      for (const day of new Set<unknown>(slot.days)) {
        if (typeof day !== 'number' || !Number.isInteger(day) || day < 0 || day > 6) continue;
        week[day]?.push({ ...details, slotIndex, start, end: end <= start ? 1440 : end });
        if (end > 0 && end <= start) week[(day + 1) % 7]?.push({ ...details, slotIndex, start: 0, end });
      }
    });
  }
  return week.map(day => day.sort((left, right) => left.start - right.start || left.end - right.end));
}

export function readBackupTasks(snapshot: LegacyStudySnapshot): BackupTask[] {
  const subjects = new Map(distinctRecords(snapshot.subjects).flatMap(subject =>
    typeof subject.name === 'string' ? [[subject.id, subject.name] as const] : []));
  return distinctRecords(snapshot.tasks).flatMap((task): BackupTask[] => {
    if (typeof task.title !== 'string' || !task.title.trim()) return [];
    return [{
      id: task.id, title: task.title, subject: typeof task.subjectId === 'string' ? subjects.get(task.subjectId) ?? '' : '',
      due: readDate(task.due), minutes: typeof task.minutes === 'number' && Number.isFinite(task.minutes) && task.minutes > 0
        ? task.minutes : null, done: task.done === true, notes: typeof task.details === 'string' ? task.details : '',
      kind: task.type === 'homework' ? 'Homework' : task.type === 'project' ? 'Project' : task.type === 'test' ? 'Test' : 'Task'
    }];
  }).sort((left, right) => (left.due ?? '9999-12-31').localeCompare(right.due ?? '9999-12-31'));
}
