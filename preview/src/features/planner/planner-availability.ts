import { calendarSegments, scheduledOn } from './planner-calendar.ts';
import { addDays, type PlannerData, type PlannerTask } from './planner-model.ts';

export function freeIntervals(data: PlannerData, date: string) {
  const segments = calendarSegments(data, date);
  const overnight = segments.filter(segment => segment.event.type === 'sleep');
  const wake = overnight.find(segment => segment.start === 0)?.end ?? 420;
  const bed = overnight.find(segment => segment.end === 1440)?.start ?? 1380;
  let cursor = bed > wake ? wake : 420;
  const end = bed > wake ? bed : 1380;
  const sittings = data.exams.flatMap(exam => exam.sittings).flatMap(sitting =>
    sitting.date === date && sitting.start !== null && sitting.end !== null ? [{ start: sitting.start, end: sitting.end }] : []);
  const busy = [...segments, ...sittings].sort((a, b) => a.start - b.start);
  const free: [number, number][] = [];
  for (const interval of busy) {
    if (interval.end <= cursor || interval.start >= end) continue;
    if (interval.start > cursor) free.push([cursor, interval.start]);
    cursor = Math.max(cursor, interval.end);
  }
  if (cursor < end) free.push([cursor, end]);
  return free;
}

function dueMinute(data: PlannerData, task: PlannerTask) {
  if (!task.due || task.online || !task.subjectId) return 1439;
  return Math.min(1439, ...data.events.filter(event => event.subjectId === task.subjectId && event.type === 'class'
    && !event.skipDates.includes(task.due!)).flatMap(event => event.slots.filter(slot =>
    scheduledOn(data, event, slot, task.due!)).map(slot => slot.start)));
}

/** Preserve the legacy deadline rule: use free study minutes less cumulative estimated work. */
export function taskCushions(data: PlannerData, today: string) {
  const maximum = addDays(today, 365);
  const deadlines = data.tasks.flatMap(task => !task.done && task.type !== 'test' && task.due && task.due <= maximum
    ? [{ task, date: task.due, minute: dueMinute(data, task) }] : []);
  deadlines.sort((a, b) => a.date.localeCompare(b.date) || a.minute - b.minute);
  const out = new Map<string, number>();
  let committed = 0;
  let date = today;
  let completeDays = 0;
  const intervalMinutes = (intervals: [number, number][], until: number) =>
    intervals.reduce((sum, [start, end]) => sum + Math.max(0, Math.min(end, until) - start), 0);
  let intervals: [number, number][] | null = null;
  for (const item of deadlines) {
    committed += item.task.minutes ?? 0;
    while (date < item.date) {
      completeDays += intervalMinutes(intervals ?? freeIntervals(data, date), 1440);
      date = addDays(date, 1);
      intervals = null;
    }
    const available = item.date < today ? 0
      : completeDays + intervalMinutes(intervals ??= freeIntervals(data, date), item.minute);
    out.set(item.task.id, available - committed);
  }
  return out;
}
