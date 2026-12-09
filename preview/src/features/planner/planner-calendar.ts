import { addDays, weekday, type PlannerData, type PlannerEvent, type Segment, type Slot, weekdays } from './planner-model.ts';

const byTime = (a: Segment, b: Segment) => a.start - b.start || a.end - b.end;

export function holidayOn(data: PlannerData, date: string) {
  return data.holidays.find(holiday => date >= holiday.start && date <= holiday.end);
}

export function schoolWindow(data: PlannerData, event: PlannerEvent, date: string) {
  if (event.examPeriodId) {
    return data.exams.some(exam => exam.id === event.examPeriodId && exam.start && exam.end && date >= exam.start && date <= exam.end);
  }
  if (!data.term) return true;
  if (date < data.term.start) return false;
  if (date <= data.term.end) return true;
  return event.type === 'study' && data.exams.some(exam => (exam.end !== null && exam.end >= date)
    || exam.sittings.some(sitting => sitting.date >= date));
}

export function scheduledOn(data: PlannerData, event: PlannerEvent, slot: Slot, date: string) {
  if (event.examPeriodId && !schoolWindow(data, event, date)) return false;
  return event.date ? event.date === date : slot.days.includes(weekday(date)) && schoolWindow(data, event, date);
}

function visibleOn(data: PlannerData, event: PlannerEvent, date: string) {
  if (event.examPeriodId || event.type === 'sleep' || event.type === 'meal') return true;
  const holiday = holidayOn(data, date);
  if (holiday?.kind === 'holiday') return false;
  // The legacy school registry explicitly includes supervised Saturday study.
  // Its general weekend filter inadvertently hid this opted-in preset.
  if(holiday?.kind!=='dayoff'&&weekday(date)===5&&event.schoolPresetKey==='saturday-study'&&event.supervised)return true;
  return !((holiday?.kind === 'dayoff' || weekday(date) >= 5) && (event.type === 'class' || event.inSchool));
}

function segment(event: PlannerEvent, slot: Slot, sourceDate: string, start: number, end: number): Segment {
  return {
    eventId: event.id, slotIndex: slot.index, title: event.title, kind: event.kind, location: event.location,
    start, end, sourceDate, skipped: event.skipDates.includes(sourceDate), event
  };
}

/** A recurring overnight block is governed by the date it started on. */
export function calendarSegments(data: PlannerData, date: string, showSkipped = false) {
  const previous = addDays(date, -1);
  const result: Segment[] = [];
  for (const event of data.events) {
    const matches = (slot: Slot, source: string) => scheduledOn(data, event, slot, source) && visibleOn(data, event, source)
      && (showSkipped || !event.skipDates.includes(source));
    for (const slot of event.slots) {
      const overnight = slot.end <= slot.start;
      if (matches(slot, date)) result.push(segment(event, slot, date, slot.start, overnight ? 1440 : slot.end));
      if (overnight && slot.end > 0 && matches(slot, previous)) result.push(segment(event, slot, previous, 0, slot.end));
    }
  }
  return result.sort(byTime);
}

export function weeklyTimetable(data: PlannerData) {
  const week = weekdays.map((): Segment[] => []);
  for (const event of data.events) {
    if (event.date || event.examPeriodId) continue;
    for (const slot of event.slots) {
      const overnight = slot.end <= slot.start;
      for (const day of slot.days) {
        week[day]?.push(segment(event, slot, '', slot.start, overnight ? 1440 : slot.end));
        if (overnight && slot.end > 0) week[(day + 1) % 7]?.push(segment(event, slot, '', 0, slot.end));
      }
    }
  }
  return week.map(day => day.sort(byTime));
}
