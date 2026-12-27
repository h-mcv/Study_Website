import {readSubjectProfile} from '../../data/subject-profile.ts';
import {readSessionReviewAnswers} from '../learning/session-review.ts';
import {readActivityTiming,readActivityRecency} from '../learning/activity-history.ts';
import {readRecallPilot} from '../learning/recall-pilot.ts';
import {readStudyMaterials} from '../learning/study-materials.ts';
import {readSavedPractice} from '../learning/saved-practice.ts';
import {readStudySignals} from '../exam-prep/study-signals.ts';
import {readAssessmentScopes} from '../learning/assessment-scope.ts';
import {readClassCoverage} from '../learning/class-coverage.ts';
import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { eventKinds, readDate, readTime, type ExamPeriod, type Holiday, type PlannerData,
  type PlannerEvent, type PlannerReminder, type PlannerTask, type Sitting, type Slot } from './planner-model.ts';

import { readSavedStudyPlans } from './saved-study-plans.ts';

import { readPlanningMode } from './study-plan-generation.ts';

import { readCustomStudyTemplate } from './custom-study-template.ts';
import {readSchoolPeriods} from './school-periods.ts';
import {readSchoolPresets} from './school-presets.ts';
import {schoolSyncPreview} from './school-schedule-sync.ts';
import {validTimetableStyle,validTimetableColor,defaultTimetableAccent} from './timetable-layout.ts';

type Row = Readonly<Record<string, unknown>> & { id: string };

export function distinctRecords(value: unknown): Row[] {
  if (!Array.isArray(value)) return [];
  const rows = new Map<string, Row | null>();
  for (const raw of value as unknown[]) {
    if (!isRecord(raw) || typeof raw.id !== 'string' || !raw.id.trim()) continue;
    rows.set(raw.id, rows.has(raw.id) ? null : { ...raw, id: raw.id });
  }
  return [...rows.values()].filter(row => row !== null);
}

const string = (value: unknown) => typeof value === 'string' ? value : '';
const array = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
const dates = (value: unknown) => array(value).map(readDate).filter(date => date !== null);
const days = (value: unknown) => [...new Set(array(value).filter(day =>
  typeof day === 'number' && Number.isInteger(day) && day >= 0 && day <= 6))] as number[];

function plannerEvents(value: unknown): PlannerEvent[] {
  return distinctRecords(value).flatMap(event => {
    const title = string(event.name);
    const date = readDate(event.date);
    if (!title.trim() || (event.date && !date)) return [];
    const type = string(event.type);
    const supervised = type === 'study' && (event.studyKind === 'supervised'
      || (event.studyKind == null && event.skippable === false));
    const slots = array(event.slots).flatMap((slot, index): Slot[] => {
      if (!isRecord(slot)) return [];
      const start = readTime(slot.start);
      const end = readTime(slot.end);
      if (start === null || start === 1440 || end === null) return [];
      return [{ id: string(slot.id) || null, index, start, end, days: days(slot.days) }];
    });
    if (!slots.length) return [];
    return [{
      id: event.id, title, type, ...(validTimetableColor(event.color)?{color:event.color}:{}), location: string(event.teacher), notes: string(event.details), date,
      kind: supervised ? 'Supervised study' : Object.hasOwn(eventKinds, type) ? eventKinds[type as keyof typeof eventKinds] : 'Event',
      subjectId: string(event.subjectId), examPeriodId: string(event.examPeriodId), inSchool: event.inSchool === true,
      supervised, ...(string(event.presetKey)?{schoolPresetKey:string(event.presetKey)}:{}), ...(string(event.replacesEventId)&&readDate(event.replacesDate)?{replacementOf:{eventId:string(event.replacesEventId),date:readDate(event.replacesDate)!}}:{}), managedSchedule: event.periodBased===true||!!event.presetKey||!!event.examPeriodId, skipDates: dates(event.skipDates), slots
    }];
  });
}

function plannerExams(value: unknown, subjects: Map<string, string>): ExamPeriod[] {
  return distinctRecords(value).filter(exam=>exam.historical!==true).map(exam => ({
    id: exam.id, name: string(exam.name) || ({christmas:'Christmas exams',summer:'Summer exams',mock:'Mock exams',lc:'Leaving Certificate',jc:'Junior Cycle'} as Record<string,string>)[string(exam.kind)] || 'Exam period', start: readDate(exam.start), end: readDate(exam.end),
    sittings: array(exam.sittings).flatMap((sitting, index): Sitting[] => {
      if (!isRecord(sitting)) return [];
      if(typeof exam.officialYear==='number'&&Array.isArray(sitting.officialSessions)){
        const papers=sitting.officialSessions.filter(isRecord);
        return papers.flatMap(p=>{
          const date=readDate(p.date),start=readTime(p.start),end=readTime(p.end);
          if(!date||start===null||end===null||start>=end||end>=1440)return [];
          return [{id:string(sitting.id)+'-'+string(p.id),date,subjectId:string(sitting.subjectId),editable:false,start,end,subject:string(p.title)||subjects.get(string(sitting.subjectId))||'Subject',notes:''}];
        });
      }
      const date = readDate(sitting.date);
      if (!date) return [];
      const start = readTime(sitting.time);
      const end = readTime(sitting.end) ?? (start === null ? null : Math.min(start + 120, 1440));
      return [{
        id: string(sitting.id) || JSON.stringify([exam.id, index]), date,
        subjectId: string(sitting.subjectId), editable: Boolean(string(sitting.id).trim()) && array(exam.sittings).filter(row => isRecord(row) && row.id === sitting.id).length === 1,
        start: start === 1440 ? null : start, end: start !== null && end !== null && end > start ? end : null,
        subject: string(sitting.subjectName) || subjects.get(string(sitting.subjectId)) || 'Subject', notes: string(sitting.notes)
      }];
    })
  }));
}

export function readPlannerData(snapshot: LegacyStudySnapshot): PlannerData {
  const subjectRows=distinctRecords(snapshot.subjects);
  const activeSubjectIds=new Set(subjectRows.filter(s=>s.active!==false).map(s=>s.id));
  const subjects = new Map(subjectRows.flatMap(subject =>
    typeof subject.name === 'string' && subject.name.trim() ? [[subject.id, subject.name] as const] : []));
  const tasks = distinctRecords(snapshot.tasks).flatMap((task): PlannerTask[] => {
    if (typeof task.title !== 'string' || !task.title.trim()) return [];
    const type = task.type === 'homework' || task.type === 'project' || task.type === 'test' ? task.type : 'other';
    const subjectId = string(task.subjectId);
    return [{
      id: task.id, title: task.title, subject: subjects.get(subjectId) ?? '', subjectId,
      due: readDate(task.due), minutes: typeof task.minutes === 'number' && Number.isFinite(task.minutes) && task.minutes > 0
        ? task.minutes : null, done: task.done === true, notes: string(task.details), type, online: task.online === true, important:task.important===true,
      kind: type === 'homework' ? 'Homework' : type === 'project' ? 'Project' : type === 'test' ? 'Test' : 'Task'
    }];
  }).sort((left, right) => (left.due ?? '9999-12-31').localeCompare(right.due ?? '9999-12-31'));
  const holidays = distinctRecords(snapshot.holidays).flatMap((holiday): Holiday[] => {
    const start = readDate(holiday.start);
    const end = readDate(holiday.end);
    if (!start || !end || end < start || (holiday.kind !== 'holiday' && holiday.kind !== 'dayoff')) return [];
    return [{ id: holiday.id, name: string(holiday.name) || 'Dates away', start, end, kind: holiday.kind }];
  });
  const start = readDate(snapshot.settings.termStart);
  const end = readDate(snapshot.settings.termEnd);
  const events=plannerEvents(snapshot.events);
  return {
    customTemplate:readCustomStudyTemplate(snapshot.settings,{events}),
    timetableStyle:validTimetableStyle(snapshot.settings.timetableStyle)?snapshot.settings.timetableStyle:'boxes',
    timetableAccent:validTimetableColor(snapshot.settings.timetableAccentColor)?snapshot.settings.timetableAccentColor:defaultTimetableAccent,
    ...(typeof snapshot.longestStudyStreak==='number'&&Number.isSafeInteger(snapshot.longestStudyStreak)&&snapshot.longestStudyStreak>=0?{bestStudyStreak:snapshot.longestStudyStreak}:{}),
    schoolPeriods:readSchoolPeriods(snapshot),
    schoolPresets:readSchoolPresets(snapshot),
    schoolSync:schoolSyncPreview(snapshot),
    learningCoverage:readClassCoverage(snapshot),assessmentScopes:readAssessmentScopes(snapshot.settings),savedPractice:readSavedPractice(snapshot),studySignals:readStudySignals(snapshot),studyMaterials:readStudyMaterials(snapshot),recallPilotEnabled:readRecallPilot(snapshot.settings)?.enabled===true,timelinePilotEnabled:readRecallPilot(snapshot.settings)?.timelineEnabled===true,typedPilotEnabled:readRecallPilot(snapshot.settings)?.typedEnabled===true,activityTiming:readActivityTiming(snapshot),activityRecency:readActivityRecency(snapshot),sessionReviewAnswers:readSessionReviewAnswers(snapshot),
    reviewTopics:distinctRecords(snapshot.classTopics).flatMap(t=>{const id=string(t.subjectId);return activeSubjectIds.has(id)&&t.status!=='paused'&&typeof t.label==='string'&&t.label.trim()?[{id:t.id,subjectId:id,label:t.label}]:[];}),
    studyDays: readSavedStudyPlans(snapshot.studyPlans), planningMode:readPlanningMode(snapshot.settings),
    subjects: [...subjects].map(([id, name]) => ({ id, name })), subjectProfiles:subjectRows.filter(s=>subjects.has(s.id)).map(readSubjectProfile), tasks, holidays,
    reminders: distinctRecords(snapshot.reminders).flatMap((r):PlannerReminder[]=>{const date=readDate(r.targetDate);return date&&(string(r.eventId)||r.general===true)&&string(r.text).trim()?[{id:r.id,eventId:string(r.eventId),date,text:string(r.text),important:r.importance===true,taskId:string(r.taskId),dismissed:r.dismissed===true,...(r.general===true?{general:true,...(typeof r.time==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(r.time)?{time:r.time}:{})}:{})}]:[];}),
    events, exams: plannerExams(snapshot.exams, subjects),
    term: start && end && start <= end ? { start, end } : null
  };
}
