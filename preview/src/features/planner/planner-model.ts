import type {SubjectProfile} from '../../data/subject-profile.ts';
import type {StudyMaterials} from '../learning/study-materials.ts';
import type {SavedPracticeItem} from '../learning/saved-practice.ts';
import type {ClassCoverage} from '../learning/class-coverage.ts';
import type { SavedStudyDay } from './saved-study-plans.ts';

import type { PlanningMode } from './study-plan-generation.ts';

import type { TemplateSlot } from './custom-study-template.ts';
import type { SelfStudyPreview } from './self-study-automation.ts';
import type {SchoolPeriodView} from './school-periods.ts';
import type {SchoolPresetView} from './school-presets.ts';
import type {SchoolSyncView} from './school-schedule-sync.ts';
import type {TimetableStyle} from './timetable-layout.ts';

export const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const eventKinds = {
  class: 'Class', activity: 'Activity', sleep: 'Sleep', meal: 'Meal', travel: 'Travel',
  study: 'Self study', holiday: 'Holiday / day off', examSitting: 'Exam'
};
export type EventKind = Exclude<keyof typeof eventKinds, 'holiday' | 'examSitting'>;
export type Slot = { id: string | null; index: number; start: number; end: number; days: number[] };
export type PlannerEvent = {
  id: string; title: string; type: string; kind: string; location: string; notes: string;
  subjectId: string; date: string | null; examPeriodId: string; inSchool: boolean; supervised: boolean;
  skipDates: string[]; slots: Slot[]; color?:string; schoolPresetKey?:string; managedSchedule?:boolean; replacementOf?:{eventId:string;date:string};
};
export type PlannerTask = {
  id: string; title: string; subjectId: string; subject: string; due: string | null; minutes: number | null;
  done: boolean; type: 'homework' | 'project' | 'test' | 'other'; kind: string; notes: string; online: boolean; important?: boolean;
};
export type Holiday = { id: string; name: string; start: string; end: string; kind: 'holiday' | 'dayoff' };
export type Sitting = { id: string; subjectId?: string; editable?: boolean; subject: string; date: string; start: number | null; end: number | null; notes: string };
export type ExamPeriod = { id: string; name: string; start: string | null; end: string | null; sittings: Sitting[] };
export type PlannerReminder = {id:string;eventId:string;date:string;text:string;important:boolean;taskId:string;dismissed:boolean;general?:boolean;time?:string};
export type PlannerData = {
  learningCoverage?:ClassCoverage|null;
  assessmentScopes?:import('../learning/assessment-scope.ts').AssessmentScope[]|null;
  savedPractice?:SavedPracticeItem[];
  studySignals?:import('../exam-prep/study-signals.ts').StudySignals;
  studyMaterials?:StudyMaterials|null;
  recallPilotEnabled?:boolean;
  timelinePilotEnabled?:boolean;
  typedPilotEnabled?:boolean;
  sessionReviewAnswers?:import('../learning/session-review.ts').SessionReviewAnswer[];
  activityTiming?:import('../learning/activity-history.ts').ActivityTiming[];
  activityRecency?:import('../learning/activity-history.ts').ActivityRecency[];
  reminders?: PlannerReminder[];
  timetableStyle?:TimetableStyle;
  timetableAccent?:string;
  bestStudyStreak?:number;
  schoolPeriods?: SchoolPeriodView|null;
  schoolPresets?: SchoolPresetView[];
  schoolSync?:SchoolSyncView|null;
  reviewTopics?: {id:string;subjectId:string;label:string}[];
  selfStudyPreview?: SelfStudyPreview;
  studyDays?: SavedStudyDay[]|null;
  planningMode?: PlanningMode|null;
  customTemplate?: TemplateSlot[]|null;
  events: PlannerEvent[]; tasks: PlannerTask[]; holidays: Holiday[]; exams: ExamPeriod[];
  subjects: { id: string; name: string }[]; subjectProfiles?:SubjectProfile[]; term: { start: string; end: string } | null;
};
export type Segment = {
  eventId: string; slotIndex: number; start: number; end: number; title: string; kind: string; location: string;
  sourceDate: string; skipped: boolean; event: PlannerEvent;
};

export function readDate(value: unknown): string | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : null;
}

/** A regular time can repeat on several days, so name every day that deleting it removes. */
export function deleteTimeQuestion(title:string,time:string,days:readonly number[],hasMany:boolean){
  const named=[...days].sort((a,b)=>a-b).map(day=>weekdays[day]).join(', ');
  return 'Delete the '+time+' time for '+title+(named?' ('+named+')':'')+'?'+(hasMany?'':' It is the only time, so this removes the whole entry.');
}

export function addDays(date: string, days: number) {
  const utc = new Date(date + 'T00:00:00Z');
  utc.setUTCDate(utc.getUTCDate() + days);
  return utc.toISOString().slice(0, 10);
}

export function weekday(date: string) {
  return (new Date(date + 'T00:00:00Z').getUTCDay() + 6) % 7;
}

export function readTime(value: unknown): number | null {
  if (typeof value !== 'string') return null;
  const match = /^(\d{1,2}):([0-5]\d)$/.exec(value);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 24 || (hours === 24 && minutes !== 0)) return null;
  return hours * 60 + minutes;
}

export function timeLabel(minutes: number) {
  return String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
}

export function dayLabel(date: string, dateStyle: 'medium' | 'full' = 'medium') {
  return new Intl.DateTimeFormat('en-IE', { dateStyle, timeZone: 'UTC' }).format(new Date(date + 'T00:00:00Z'));
}
