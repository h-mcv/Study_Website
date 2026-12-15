import {makeSubject,linkClassSubject,editSubjectProfile,subjectTaxonomy,type SubjectChanges} from '../../data/subject-profile.ts';
import {changeGuidedReviewBudget} from '../learning/guided-admission.ts';
import {changeRecallPilot} from '../learning/recall-pilot.ts';
import {applyMaterialCommand,type MaterialCommand} from '../learning/study-materials.ts';
import {applyAssessmentScope,type AssessmentScopeCommand} from '../learning/assessment-scope.ts';
import {applyClassCoverage,type ClassCoverageCommand} from '../learning/class-coverage.ts';
import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { readPlannerData } from './backup-planner.ts';
import { invalidatePlans } from '../classes/class-topic-commands.ts';
import { calendarSegments, scheduledOn, weeklyTimetable } from './planner-calendar.ts';
import { addDays, eventKinds, readDate, readTime, type EventKind } from './planner-model.ts';

import { applyStudyLog,editStudyPlan,type StudyPlanCommand } from './saved-study-plans.ts';

import { generateSavedStudyPlan,previewStudyPlan,readPlanningMode,type PlanningMode } from './study-plan-generation.ts';

import {saveCustomStudyTemplate,saveCustomStudyTimetable,updateCustomStudyTemplate,type TemplateChange,type TemplateEntry} from './custom-study-template.ts';
import {applySelfStudyPreview,plannerClock} from './self-study-automation.ts';
import {saveStudySession,type StudySessionLogCommand} from './study-session-log.ts';
import {applySchoolPeriod,type SchoolPeriodCommand} from './school-periods.ts';
import {applySchoolPreset,type SchoolPresetCommand} from './school-presets.ts';
import {applySchoolSync} from './school-schedule-sync.ts';
import {validTimetableStyle,validTimetableColor,type TimetableStyle} from './timetable-layout.ts';
import {bookDailyStudy,type DailyStudyBooking} from './daily-study-booking.ts';

export type EventDraft = {
  id?: string;
  slotIndex: number;
  title: string; type: EventKind; date: string; days: number[]; start: string; end: string;
  subjectId: string; location: string; notes: string; inSchool: boolean; supervised: boolean;
};
export type EventSlotDraft = {id?:string;start:string;end:string;days:number[]};
export type EventSeriesDraft = Omit<EventDraft,'slotIndex'|'start'|'end'|'days'>&{slots:EventSlotDraft[];color?:string;examSubject?:boolean};
export type PlannerCommand = AssessmentScopeCommand | MaterialCommand | ClassCoverageCommand | StudyPlanCommand | StudySessionLogCommand | SchoolPeriodCommand | SchoolPresetCommand | DailyStudyBooking
  | {kind:'save-timetable-appearance';style:TimetableStyle;accent:string}
  | {kind:'sync-school-schedule';fingerprint:string}
  | {kind:'save-managed-event-details';eventId:string;location:string;notes:string}
  | {kind:'move-study-occurrence';eventId:string;slotId:string;sourceDate:string;date:string;start:string;end:string}
  | {kind:'restore-study-occurrence';replacementId:string}
  | {kind:'save-event-series';event:EventSeriesDraft;yieldAutomatic?:boolean;examPeriodId?:string}
  | {kind:'import-event-series';events:EventSeriesDraft[]}
  | {kind:'save-event-slot';eventId:string;slot:EventSlotDraft&{id:string};yieldAutomatic?:boolean}
  | {kind:'generate-study-plan';date:string}
  | {kind:'regenerate-study-plan';date:string}
  | {kind:'apply-self-study-preview';date:string;cutoffMinute:number;fingerprint:string}
  | {kind:'update-custom-template';action:'fill-empty'|'clear'}
  | {kind:'save-custom-timetable';changes:TemplateChange[]}
  | {kind:'save-custom-template';key:string;entries:TemplateEntry[]}
  | {kind:'set-planning-mode';mode:PlanningMode}
  | {kind:'set-recall-pilot';enabled:boolean;format?:'list'|'timeline'|'typed'}
  | {kind:'set-guided-review-budget';minutes:number}
  | { kind: 'save-event'; event: EventDraft; yieldAutomatic?:boolean }
  | { kind: 'skip-event'; id: string; date: string; skipped: boolean }
  | { kind: 'delete-event'; id:string; slotId?:string; examPeriodId?:string }
  | { kind: 'delete-task'; id:string }
  | { kind: 'delete-holiday'; id:string }
  | { kind: 'save-holiday'; id?: string; title: string; start: string; end: string; category: 'holiday' | 'dayoff' }
  | { kind: 'set-term'; start: string; end: string }
  | { kind: 'save-period-class'; title: string; taxonomyId: string; color: string; examSubject: boolean }
  | { kind: 'save-subject'; title: string }
  | { kind: 'edit-subject'; id:string; changes:SubjectChanges }
  | { kind: 'save-task'; id?: string; title: string; category: 'homework' | 'project'; subjectId: string;
      due: string; minutes: number; notes: string; online: boolean; important?:boolean }
  | { kind: 'complete-task'; id: string; done: boolean }
  | { kind: 'add-reminder'; eventId:string; date:string; text:string; important:boolean }
  | { kind: 'save-general-reminder'; id?:string; date:string; text:string; time:string; important:boolean }
  | { kind: 'dismiss-reminder'; id:string }
  | { kind: 'reschedule-task'; id: string; due: string }
  | { kind: 'save-exam'; title: string; subjectId: string; date: string; start: string; end: string; notes: string; periodId?: string; sittingId?: string }
  | { kind: 'save-exam-period'; id?: string; title: string; start: string; end: string };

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

function findEventConflict(snapshot: LegacyStudySnapshot, eventId: string, sourceDate?: string):{title:string;eventId?:string}|null {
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
      if (other) return {title:other.title,eventId:other.eventId};
    }
  }
  for (const date of new Set([...dates, ...data.exams.flatMap(exam => exam.sittings.map(sitting => sitting.date))])) {
    const active = calendarSegments(data, date).filter(row => row.eventId === eventId
      && (sourceDate === undefined || row.sourceDate === sourceDate));
    const clash = data.exams.flatMap(exam => exam.sittings).find(sitting => sitting.date === date
      && sitting.start !== null && sitting.end !== null
      && active.some(row => overlap(row, { start: sitting.start!, end: sitting.end! })));
    if (clash) return {title:clash.subject + ' exam'};
  }
  return null;
}

function findEventClash(snapshot:LegacyStudySnapshot,eventId:string,sourceDate?:string){return findEventConflict(snapshot,eventId,sourceDate)?.title??null;}

function validateEventSlot(slot:EventSlotDraft,recurring:boolean){
  if(!slot||typeof slot!=='object')return false;
  const start=readTime(slot.start),end=readTime(slot.end);
  return start!==null&&end!==null&&start<1440&&start!==end&&!(start===0&&end===1440)
    &&Array.isArray(slot.days)&&slot.days.every(d=>Number.isInteger(d)&&d>=0&&d<=6)&&(!recurring||slot.days.length>0);
}
function decodeExistingSlots(event:Row){
  if(!Array.isArray(event.slots)||!event.slots.length||event.slots.length>100)return null;
  const result:Row[]=[];
  for(const slot of event.slots){
    if(!isRecord(slot)||typeof slot.id!=='string'||!slot.id||result.some(s=>s.id===slot.id))return null;
    result.push(slot);
  }
  return result;
}
function slotRecord(draft:EventSlotDraft,old:Row|null,recurring:boolean){
  return {...old,id:old?.id??newId(),start:draft.start,end:draft.end,days:recurring?[...new Set(draft.days)]:[]};
}
function validateSeriesMetadata(snapshot:LegacyStudySnapshot,event:EventSeriesDraft){
  return validTitle(event.title)&&Object.hasOwn(eventKinds,event.type)&&!['holiday','examSitting'].includes(event.type)
    &&typeof event.date==='string'&&(!event.date||!!readDate(event.date))
    &&typeof event.subjectId==='string'&&(!event.subjectId||!!findUnique(rowsOf(snapshot.subjects),event.subjectId))
    &&typeof event.notes==='string'&&event.notes.length<=3000&&typeof event.location==='string'&&event.location.length<=160
    &&typeof event.inSchool==='boolean'&&typeof event.supervised==='boolean'
    &&(event.color===undefined||validTimetableColor(event.color))
    &&(event.examSubject===undefined||event.type==='class'&&typeof event.examSubject==='boolean');
}
function examEventScope(row:Row,periodId:string){
 return row.examPeriodId===periodId&&row.type!=='examSitting'&&row.periodBased!==true&&!row.presetKey&&!isReplacement(row);
}

function examEventClash(snapshot:LegacyStudySnapshot,event:EventSeriesDraft,events:unknown[],old:Row|null){
 const intervals:{start:number;end:number}[]=[];
 const add=(start:number|null,end:number|null)=>{
  if(start===null||end===null||end<=start||intervals.some(item=>item.start<end&&start<item.end))return false;
  intervals.push({start,end});return true;
 };
 for(const slot of event.slots)if(!add(readTime(slot.start),readTime(slot.end)))return true;
 const overlaps=(start:number|null,end:number|null)=>start===null||end===null||end<=start||intervals.some(item=>item.start<end&&start<item.end);
 for(const other of events){
  if(other===old||!isRecord(other)||!other.examPeriodId||other.date!==event.date)continue;
  const slots=decodeExistingSlots(other);
  if(!slots||slots.some(slot=>overlaps(readTime(slot.start),readTime(slot.end))))return true;
 }
 for(const exam of rowsOf(snapshot.exams)){
  if(!isRecord(exam)||!Array.isArray(exam.sittings))return true;
  for(const sitting of exam.sittings){
   if(!isRecord(sitting))return true;
   if(sitting.date!==event.date)continue;
   const start=readTime(sitting.time);
   if(overlaps(start,readTime(sitting.end)??(start===null?null:Math.min(start+120,1440))))return true;
  }
 }
 return false;
}
function protectedStructure(row:Row){
 return !!row.examPeriodId||row.periodBased===true||!!row.presetKey;
}
function finishEventEdit(snapshot:LegacyStudySnapshot,events:unknown[],old:Row|null,item:Row,today:string,nowMinute:number,yieldAutomatic=false):Result{
 let next={...snapshot,events:upsert(events,old,item)};
 // All removals remain in the proposed snapshot until every clash is resolved.
 // A rejected edit must never delete an otherwise valid automatic study block.
 for(let i=0;i<=events.length;i++){
  const clash=findEventConflict(next,String(item.id));
  if(!clash)return {snapshot:next};
  if(!yieldAutomatic||!clash.eventId||clash.eventId===item.id)return {error:'This time overlaps with '+clash.title+'.'};
  const conflict=findUnique(next.events,clash.eventId);
  if(!conflict||!untouchedAutomaticStudy(snapshot,conflict,today,nowMinute))return {error:'This time overlaps with '+clash.title+'. Only untouched future automatic study can yield.'};
  next={...next,events:next.events.filter(row=>row!==conflict)};
 }
 return {error:'Timetable conflicts need review.'};
}

function occurrenceHasLinks(snapshot:LegacyStudySnapshot,eventId:string,date:string){
 if(snapshot.reminders!==undefined&&!Array.isArray(snapshot.reminders))return true;
 if(rowsOf(snapshot.reminders).some(r=>!isRecord(r)||r.eventId===eventId&&r.targetDate===date&&r.dismissed!==true))return true;
 if(snapshot.studyPlans!==undefined&&!isRecord(snapshot.studyPlans))return true;
 const day=isRecord(snapshot.studyPlans)?snapshot.studyPlans[date]:undefined;
 if(day===undefined)return false;
 return !isRecord(day)||!Array.isArray(day.blocks)||day.blocks.some(b=>!isRecord(b)||b.blockEventId===eventId&&(!Array.isArray(b.items)||b.items.length>0));
}
function isReplacement(row:Row){return !!row.replacesEventId||!!row.replacesDate;}
function hasReplacements(events:unknown[],eventId:unknown,today?:string){return events.some(r=>isRecord(r)&&r.replacesEventId===eventId&&(!today||!readDate(r.replacesDate)||!readDate(r.date)||String(r.replacesDate)>=today||String(r.date)>=today));}
function untouchedAutomaticStudy(snapshot:LegacyStudySnapshot,event:Row,today:string,nowMinute:number){
 const date=readDate(event.date),slots=decodeExistingSlots(event),slot=slots?.[0];
 if(!date||!slot||!slots||slots.length!==1||date<today||event.type!=='study'||event.autoGenerated!==true||event.studyKind!=='self'||event.skippable===false
   ||event.inSchool===true||protectedStructure(event)||isReplacement(event)||hasReplacements(rowsOf(snapshot.events),event.id)
   ||event.examId||event.locked===true||event.pinned===true||rowsOf(event.skipDates).length>0)return false;
 const start=readTime(slot.start),end=readTime(slot.end);
 if(start===null||end===null||end<=start||!Number.isInteger(nowMinute)||nowMinute<0||nowMinute>1440||date===today&&start<nowMinute)return false;
 if(snapshot.reminders!==undefined&&!Array.isArray(snapshot.reminders)||rowsOf(snapshot.reminders).some(r=>!isRecord(r)||r.eventId===event.id))return false;
 if(snapshot.studyPlans!==undefined&&!isRecord(snapshot.studyPlans))return false;
 if(isRecord(snapshot.studyPlans)&&Object.values(snapshot.studyPlans).some(day=>!isRecord(day)||!Array.isArray(day.blocks)||day.blocks.some(b=>!isRecord(b)||b.blockEventId===event.id)))return false;
 return true;
}
function safeMoveSource(row:Row){return row.type==='study'&&!row.date&&!row.examPeriodId&&!row.presetKey&&!row.periodBased&&row.studyKind!=='supervised'&&row.skippable!==false&&!isReplacement(row);}
function irelandToday(){const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Dublin',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());return ['year','month','day'].map(k=>parts.find(p=>p.type===k)?.value).join('-');}

export function applyPlannerCommand(snapshot: LegacyStudySnapshot, command: PlannerCommand, today=irelandToday(),nowMinute=plannerClock().minute): Result {
  switch (command.kind) {
    case 'set-assessment-scope': return applyAssessmentScope(snapshot,readPlannerData(snapshot),command,today);
    case 'import-event-series': {
      if(!Array.isArray(command.events)||!command.events.length||command.events.length>40||['events','subjects','tasks','holidays','exams'].some(key=>Object.hasOwn(snapshot,key)&&!Array.isArray(snapshot[key])))return {error:'Choose a valid batch of new timetable events.'};
      let current=snapshot;
      for(const event of command.events){
        if(!isRecord(event)||event.id!==undefined||!Array.isArray(event.slots)||event.slots.length!==1||event.slots.some(slot=>!isRecord(slot)||slot.id!==undefined||!Array.isArray(slot.days))||event.date&&(!readDate(event.date)||event.date<today||event.date===today&&(readTime(event.slots[0]?.start)??-1)<nowMinute)||event.slots.some(slot=>{const start=readTime(slot.start),end=readTime(slot.end);return start===null||end===null||end<=start||event.date&&slot.days.length>0;})||event.type!=='study'&&event.supervised)return {error:'Only valid new dated or weekly same-day events can be imported.'};
        const result=applyPlannerCommand(current,{kind:'save-event-series',event},today,nowMinute);
        if('error' in result)return {error:event.title+': '+result.error};
        current=result.snapshot;
      }
      return {snapshot:current};
    }
    case 'book-daily-study': return bookDailyStudy(snapshot,command,today,nowMinute);
    case 'save-timetable-appearance': {
      if(!validTimetableStyle(command.style)||!validTimetableColor(command.accent))return {error:'Choose a valid timetable style and accent colour.'};
      return {snapshot:{...snapshot,settings:{...snapshot.settings,timetableStyle:command.style,timetableAccentColor:command.accent}}};
    }
    case 'move-study-occurrence': {
      if(!Array.isArray(snapshot.events)||snapshot.events.some(r=>!isRecord(r)))return {error:'Saved timetable needs recovery.'};
      const events=snapshot.events,old=findUnique(events,command.eventId);
      if(!old||!safeMoveSource(old)||!readDate(command.sourceDate)||!readDate(command.date)||command.sourceDate<today||command.date<today
       ||!validateEventSlot({start:command.start,end:command.end,days:[]},false))return {error:'Choose a current or future self-study occurrence and valid destination time.'};
      const data=readPlannerData(snapshot),event=data.events.find(e=>e.id===old.id);
      if(!event||event.supervised||event.skipDates.includes(command.sourceDate))return {error:'This study occurrence cannot be moved.'};
      const due=event.slots.filter(s=>scheduledOn(data,event,s,command.sourceDate));
      const source=calendarSegments(data,command.sourceDate).filter(s=>s.eventId===event.id&&s.sourceDate===command.sourceDate);
      if(due.length!==1||source.length!==1||due[0]?.id!==command.slotId||hasReplacements(events.filter(r=>isRecord(r)&&r.replacesDate===command.sourceDate),old.id))return {error:'Only one visible, unambiguous time per day can be moved.'};
      if(occurrenceHasLinks(snapshot,event.id,command.sourceDate))return {error:'This occurrence contains saved activities or reminders. Review them before moving it.'};
      if(old.skipDates!==undefined&&(!Array.isArray(old.skipDates)||old.skipDates.some(d=>!readDate(d))))return {error:'Saved skipped dates need recovery.'};
      const rawSlot=decodeExistingSlots(old)?.find(s=>s.id===command.slotId);
      if(!rawSlot)return {error:'Original time identity needs recovery.'};
      const id=newId(),replacement={...old,id,date:command.date,slots:[{...rawSlot,id:newId(),days:[],start:command.start,end:command.end}],
       skipDates:[],replacesEventId:event.id,replacesDate:command.sourceDate,autoGenerated:false};
      const next={...snapshot,events:[...upsert(events,old,{...old,skipDates:[...rowsOf(old.skipDates),command.sourceDate]}),replacement]};
      if(!calendarSegments(readPlannerData(next),command.date).some(s=>s.eventId===id&&s.sourceDate===command.date))return {error:'The destination is hidden by a holiday or school-day rule.'};
      const clash=findEventClash(next,id);
      return clash?{error:'This move would overlap with '+clash+'.'}:{snapshot:next};
    }
    case 'restore-study-occurrence': {
      if(!Array.isArray(snapshot.events)||snapshot.events.some(r=>!isRecord(r)))return {error:'Saved timetable needs recovery.'};
      const events=snapshot.events,replacement=findUnique(events,command.replacementId);
      if(!replacement||replacement.type!=='study'||replacement.studyKind==='supervised'||replacement.skippable===false||typeof replacement.replacesEventId!=='string')return {error:'This moved study occurrence is unavailable.'};
      const date=readDate(replacement.replacesDate),movedDate=readDate(replacement.date);
      const old=findUnique(events,replacement.replacesEventId);
      if(!date||!movedDate||date<today||movedDate<today||!old||!safeMoveSource(old)||!Array.isArray(old.skipDates)||!old.skipDates.includes(date)
       ||events.filter(r=>isRecord(r)&&r.replacesEventId===old.id&&r.replacesDate===date).length!==1)return {error:'The original occurrence cannot be restored safely.'};
      if(occurrenceHasLinks(snapshot,String(replacement.id),movedDate)||occurrenceHasLinks(snapshot,String(old.id),date))return {error:'Review saved activities or reminders before restoring this occurrence.'};
      const next={...snapshot,events:upsert(events.filter(r=>r!==replacement),old,{...old,skipDates:old.skipDates.filter(d=>d!==date)})};
      const data=readPlannerData(next),active=calendarSegments(data,date).filter(s=>s.eventId===old.id&&s.sourceDate===date);
      if(active.length!==1)return {error:'The original time has changed or is hidden. Review the timetable first.'};
      const clash=findEventClash(next,String(old.id),date);
      return clash?{error:'Restoring this occurrence would overlap with '+clash+'.'}:{snapshot:next};
    }

    case 'save-managed-event-details': {
      if(!Array.isArray(snapshot.events))return {error:'Saved timetable needs recovery.'};
      const events=snapshot.events,old=findUnique(events,command.eventId);
      if(!old||old.examPeriodId||!protectedStructure(old)||typeof command.location!=='string'||command.location.length>160||typeof command.notes!=='string'||command.notes.length>3000)return {error:'Choose a managed school event and valid details.'};
      return {snapshot:{...snapshot,events:upsert(events,old,{...old,teacher:command.location,details:command.notes})}};
    }
    case 'sync-school-schedule':
    case 'set-school-period':
    case 'set-school-preset': {
      const result=command.kind==='sync-school-schedule'?applySchoolSync(snapshot,command.fingerprint):command.kind==='set-school-period'?applySchoolPeriod(snapshot,command,today):applySchoolPreset(snapshot,command,today);
      if('error' in result)return result;
      for(const id of result.changedEventIds){const clash=findEventClash(result.snapshot,id);if(clash)return {error:'The school timetable would overlap with '+clash+'. Review conflicting events first.'};}
      return {snapshot:result.snapshot};
    }
    case 'add-study-material':
    case 'add-material-batch':
    case 'add-material-question':
    case 'remap-material-question':
    case 'record-material-objective-attempt':
    case 'record-material-rubric-attempt':
    case 'record-material-attempt':
    case 'set-material-attempt-disputed':
    case 'set-material-teacher-comparison':
    case 'remove-material-question':
    case 'remove-study-material': return applyMaterialCommand(snapshot,command);
    case 'import-learning-outline':
    case 'add-learning-chapter':
    case 'set-learning-section':
    case 'set-learning-topic-tags':
    case 'set-section-dependency':
    case 'set-learning-frontier':
    case 'split-learning-section':
    case 'link-learning-deck':
    case 'unlink-learning-deck': return applyClassCoverage(snapshot,command);
    case 'save-study-session': return saveStudySession(snapshot,command,today,(state,id)=>applyPlannerCommand(state,{kind:'complete-task',id,done:true},today,nowMinute));
    case 'save-custom-timetable': return saveCustomStudyTimetable(snapshot,command.changes);
    case 'save-custom-template': return saveCustomStudyTemplate(snapshot,command.key,command.entries);
    case 'update-custom-template': return updateCustomStudyTemplate(snapshot,command.action);
    case 'generate-study-plan': return generateSavedStudyPlan(snapshot,command.date,today);
    case 'regenerate-study-plan': return generateSavedStudyPlan(snapshot,command.date,today,true);
    case 'apply-self-study-preview': return applySelfStudyPreview(snapshot,readPlannerData(snapshot),command,today,nowMinute);
    case 'set-guided-review-budget': return changeGuidedReviewBudget(snapshot,command.minutes);
    case 'set-recall-pilot': return changeRecallPilot(snapshot,command.enabled,command.format);
    case 'set-planning-mode': {
      if(!['topics','subject','custom','none'].includes(command.mode)||!readPlanningMode(snapshot.settings))return {error:'Choose a valid planning mode.'};
      return {snapshot:{...snapshot,settings:{...snapshot.settings,studyPlanningMode:command.mode,studyEngineDisabled:command.mode==='none'}}};
    }
    case 'log-study-item': {
      if(command.projected!==true)return applyStudyLog(snapshot,command,today);
      const existing=applyStudyLog(snapshot,command,today);
      if('snapshot' in existing)return existing;
      const preview=previewStudyPlan(snapshot,command.date,today);
      if(!preview)return existing;
      return applyStudyLog(preview.snapshot,command,today);
    }
    case 'add-study-item':
    case 'edit-study-item':
    case 'remove-study-item': return editStudyPlan(snapshot,command,today);
    case 'delete-event': {
      if(!Array.isArray(snapshot.events))return {error:'Saved timetable needs recovery.'};
      const events=snapshot.events,old=findUnique(events,command.id);
      if(!old||(command.examPeriodId?!examEventScope(old,command.examPeriodId):protectedStructure(old))||isReplacement(old)||hasReplacements(events,old.id,today)||!Array.isArray(old.slots)||old.slots.some(s=>!isRecord(s)))return {error:'This event is unavailable or belongs to a different exam period.'};
      const slot=command.slotId?findUnique(old.slots,command.slotId):null;
      if(command.slotId&&!slot)return {error:'This timetable slot is unavailable.'};
      const remaining=slot?old.slots.filter(s=>s!==slot):[];
      const next=remaining.length?upsert(events,old,{...old,slots:remaining}):events.filter(e=>e!==old);
      // Keep original reminders and historical log references rather than deleting
      // data that may belong to another occurrence of the series.
      if(old.type==='study'){
        const plans=invalidatePlans(snapshot.studyPlans,today);
        if('error' in plans)return {error:plans.error??'Study plans need review.'};
        return {snapshot:{...snapshot,events:next,...(plans.value!==undefined?{studyPlans:plans.value}:{})}};
      }
      return {snapshot:{...snapshot,events:next}};
    }
    case 'delete-task': {
      if(!Array.isArray(snapshot.tasks))return {error:'Saved tasks need recovery.'};
      const tasks=snapshot.tasks,old=findUnique(tasks,command.id);
      if(!old||old.type==='test')return {error:'This task is unavailable.'};
      if(snapshot.examTasks!==undefined&&!Array.isArray(snapshot.examTasks))return {error:'Coursework needs recovery.'};
      for(const course of rowsOf(snapshot.examTasks)){
        if(!isRecord(course)||course.milestones!==undefined&&!Array.isArray(course.milestones))return {error:'Coursework needs recovery.'};
        if(rowsOf(course.milestones).some(m=>!isRecord(m)||m.taskId===command.id))return {error:'Manage linked milestone tasks in Coursework instead.'};
      }
      const plans=invalidatePlans(snapshot.studyPlans,today);if('error' in plans)return {error:plans.error??'Study plans need review.'};
      return {snapshot:{...snapshot,tasks:tasks.filter(t=>t!==old),...(plans.value!==undefined?{studyPlans:plans.value}:{})}};
    }
    case 'delete-holiday': {
      if(!Array.isArray(snapshot.holidays))return {error:'Saved dates away need recovery.'};
      const old=findUnique(snapshot.holidays,command.id);
      if(!old)return {error:'This date range is unavailable.'};
      return {snapshot:{...snapshot,holidays:snapshot.holidays.filter(h=>h!==old)}};
    }
    case 'save-event-series': {
      const event=command.event,periodId=command.examPeriodId;
      if(snapshot.events!==undefined&&!Array.isArray(snapshot.events))return {error:'Saved timetable needs recovery.'};
      const events=rowsOf(snapshot.events),old=event.id?findUnique(events,event.id):null;
      if(periodId!==undefined){
        const period=findUnique(rowsOf(snapshot.exams),periodId);
        if(!period||period.assessmentType==='test'||typeof period.start!=='string'||typeof period.end!=='string'
         ||!readDate(period.start)||!readDate(period.end)||!readDate(event.date)||event.date<period.start||event.date>period.end)
         return {error:'Choose a date within this exam period.'};
      }
      if(event.id&&!old||old&&((periodId?!examEventScope(old,periodId):protectedStructure(old))||isReplacement(old)||hasReplacements(events,old.id,today)))return {error:'This timetable series is unavailable or managed by a school or exam schedule.'};
      const prior=old?decodeExistingSlots(old):[];
      if(!prior||!validateSeriesMetadata(snapshot,event)||!Array.isArray(event.slots)||!event.slots.length||event.slots.length>100
        ||event.slots.some(s=>!validateEventSlot(s,!event.date)))return {error:'Enter valid times, dates and series details.'};
      if(periodId&&examEventClash(snapshot,event,events,old))return {error:'The times overlap a scheduled assessment or another exam-linked event.'};
      const ids=event.slots.flatMap(s=>s.id?[s.id]:[]);
      if(new Set(ids).size!==ids.length||ids.some(id=>!prior.some(s=>s.id===id))||prior.some(s=>!ids.includes(String(s.id))))return {error:'Original slot identities must be retained. Use Delete time to remove an existing slot.'};
      if(old&&prior.length>1&&Boolean(old.date)!==Boolean(event.date))return {error:'Change recurrence only after reviewing the individual times.'};
      const slots=event.slots.map(s=>slotRecord(s,s.id?prior.find(p=>p.id===s.id)??null:null,!event.date));
      const supervised=event.type==='study'&&event.supervised;
      const item={...old,id:event.id??newId(),type:event.type,name:event.title.trim(),date:event.date,subjectId:event.subjectId,
        details:event.notes,teacher:event.location,inSchool:event.inSchool,studyKind:supervised?'supervised':'self',
        skippable:!supervised,slots,...(periodId?{examPeriodId:periodId}:{}),...(event.color===undefined?{}:{color:event.color}),
        ...(old?.autoGenerated===true?{autoGenerated:false}:{})};
      const linked=event.type==='class'?linkClassSubject(snapshot,event.title,event.subjectId):{snapshot,subjectId:event.subjectId};
      if('error' in linked)return {error:linked.error??'Subject needs review.'};
      let next=linked.snapshot;
      if(event.type==='class'&&(event.color!==undefined||event.examSubject!==undefined)){
        const subjects=rowsOf(next.subjects),subject=findUnique(subjects,linked.subjectId);
        if(!subject)return {error:'Saved subject identity needs recovery.'};
        next={...next,subjects:upsert(subjects,subject,{...subject,
          ...(event.color===undefined?{}:{color:event.color}),
          ...(event.examSubject===undefined?{}:{examSubject:event.examSubject}),
        })};
      }
      if(periodId)return {snapshot:{...next,events:upsert(events,old,{...item,subjectId:linked.subjectId})}};
      return finishEventEdit(next,events,old,{...item,subjectId:linked.subjectId},today,nowMinute,command.yieldAutomatic===true);
    }
    case 'save-event-slot': {
      if(!Array.isArray(snapshot.events))return {error:'Saved timetable needs recovery.'};
      const events=rowsOf(snapshot.events),old=findUnique(events,command.eventId);
      if(!old||protectedStructure(old)||isReplacement(old)||hasReplacements(events,old.id,today))return {error:'This timetable time is unavailable or managed by a school or exam schedule.'};
      const prior=decodeExistingSlots(old),draft=command.slot;
      if(!prior||!draft||!validateEventSlot(draft,!old.date))return {error:'Enter a valid time and recurring days.'};
      const selected=prior.find(s=>s.id===draft.id);
      if(!selected)return {error:'This timetable time is unavailable.'};
      return finishEventEdit(snapshot,events,old,{...old,slots:prior.map(s=>s===selected?slotRecord(draft,s,!old.date):s),...(old.autoGenerated===true?{autoGenerated:false}:{})},today,nowMinute,command.yieldAutomatic===true);
    }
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
      if (event.id && (!old || !isRecord(originalSlot) || protectedStructure(old) || isReplacement(old) || hasReplacements(events,old.id,today))) return { error: 'This timetable slot is unavailable.' };
      const slot = { ...(isRecord(originalSlot) ? originalSlot : {}), id: isRecord(originalSlot) && originalSlot.id ? originalSlot.id : newId(),
        days: [...new Set(event.days)], start: event.start, end: event.end };
      const id = event.id ?? newId();
      const item = { ...old, id, type: event.type, name: event.title.trim(), date: event.date, subjectId: event.subjectId,
        details: event.notes, teacher: event.location, inSchool: event.inSchool === true,
        studyKind: event.supervised ? 'supervised' : 'self', skippable: !event.supervised,
        slots: old ? slots.map((value, index) => index === event.slotIndex ? slot : value) : [slot] };
      const linked=event.type==='class'?linkClassSubject(snapshot,event.title,event.subjectId):{snapshot,subjectId:event.subjectId};
      if('error' in linked)return {error:linked.error??'Subject needs review.'};
      return finishEventEdit(linked.snapshot,events,old,{...item,subjectId:linked.subjectId},today,nowMinute,command.yieldAutomatic===true);
    }
    case 'skip-event': {
      const data = readPlannerData(snapshot);
      const event = data.events.find(row => row.id === command.id);
      const events = rowsOf(snapshot.events);
      const old = findUnique(events, command.id);
      if (!event || !old || !readDate(command.date) || typeof command.skipped !== 'boolean'
        || !event.slots.some(slot => scheduledOn(data, event, slot, command.date))) return { error: 'This occurrence is unavailable.' };
      if(isReplacement(old)||events.some(r=>isRecord(r)&&r.replacesEventId===old.id&&r.replacesDate===command.date))return {error:'Use Restore original time to undo a dated move.'};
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
    case 'save-period-class': {
      const taxonomy=subjectTaxonomy.find(row=>row.id===command.taxonomyId);
      if(!readPlannerData(snapshot).schoolPeriods||!validTitle(command.title)||!validTimetableColor(command.color)
        ||typeof command.examSubject!=='boolean'||command.taxonomyId&&taxonomy?.name!==command.title)return {error:'Choose a valid school subject and colour.'};
      const linked=linkClassSubject(snapshot,command.title,'');
      if('error' in linked)return {error:linked.error??'Saved subjects need review.'};
      const subjects=rowsOf(linked.snapshot.subjects),row=findUnique(subjects,linked.subjectId);
      const existing=findUnique(rowsOf(snapshot.subjects),linked.subjectId);
      if(!row)return {error:'Saved subject identity needs recovery.'};
      return {snapshot:{...linked.snapshot,subjects:upsert(subjects,row,{...row,active:true,examSubject:command.examSubject,
        color:existing?.color??command.color,
        ...(taxonomy?{taxonomyId:taxonomy.id,category:taxonomy.category}:{})})}};
    }
    case 'save-subject': {
      if(snapshot.subjects!==undefined&&!Array.isArray(snapshot.subjects))return {error:'Saved subjects need recovery.'};
      const subjects = rowsOf(snapshot.subjects);
      if (!validTitle(command.title) || subjects.some(row => isRecord(row) && typeof row.name === 'string'
        && row.name.trim().toLowerCase() === command.title.trim().toLowerCase())) return { error: 'Enter a new subject name.' };
      return { snapshot: { ...snapshot, subjects: [...subjects, makeSubject(command.title,newId())] } };
    }
    case 'edit-subject': {
      const edited=editSubjectProfile(snapshot,command.id,command.changes);if('error' in edited)return {error:edited.error??'Subject needs review.'};
      const plans=invalidatePlans(snapshot.studyPlans,today);if('error' in plans)return {error:plans.error??'Study plans need review.'};
      return {snapshot:{...edited.snapshot,...(plans.value!==undefined?{studyPlans:plans.value}:{})}};
    }
    case 'save-task': {
      const tasks = rowsOf(snapshot.tasks);
      const old = command.id ? findUnique(tasks, command.id) : null;
      if (!validTitle(command.title) || !readDate(command.due) || !Number.isInteger(command.minutes)
        || command.minutes < 0 || command.minutes > 10_000 || (command.category !== 'homework' && command.category !== 'project')
        || typeof command.notes !== 'string' || command.notes.length > 3000
        || (command.important!==undefined&&typeof command.important!=='boolean')
        || (command.subjectId && !findUnique(rowsOf(snapshot.subjects), command.subjectId))
        || (command.id && (!old || old.type === 'test'))) return { error: 'Enter a valid task, deadline and estimate.' };
      const item = { ...old, id: command.id ?? newId(), title: command.title.trim(), type: command.category,
        subjectId: command.subjectId, due: command.due, minutes: command.minutes, details: command.notes,
        done: old?.done === true, online: command.online === true,...(command.important===undefined?{}:{important:command.important}) };
      return { snapshot: { ...snapshot, tasks: upsert(tasks, old, item) } };
    }
    case 'complete-task': {
      const tasks = rowsOf(snapshot.tasks);
      const old = findUnique(tasks, command.id);
      if (!old || typeof command.done !== 'boolean') return { error: 'This task is unavailable.' };
      const updated={...snapshot,tasks:upsert(tasks,old,{...old,done:command.done})};
      if(!command.done||old.type==='test'||typeof old.subjectId!=='string'||!old.subjectId||typeof old.title!=='string')return {snapshot:updated};
      if(snapshot.reminders!==undefined&&!Array.isArray(snapshot.reminders))return {error:'Saved reminders need recovery.'};
      const reminders=rowsOf(snapshot.reminders);
      if(reminders.some(r=>isRecord(r)&&r.taskId===old.id))return {snapshot:updated};
      const data=readPlannerData(snapshot),subjectId=old.subjectId;
      const classEvents=data.events.filter(e=>e.type==='class'&&e.subjectId===subjectId);
      if(!classEvents.length||!readDate(today))return {snapshot:updated};
      // Unlike the legacy fallback, do not invent an occurrence when no actual
      // visible class can be found within the next 120 days.
      for(let offset=0;offset<=120;offset++){
        const date=addDays(today,offset);
        const occurrence=calendarSegments(data,date).find(s=>s.sourceDate===date&&s.event.type==='class'&&s.event.subjectId===subjectId);
        if(occurrence)return {snapshot:{...updated,reminders:[...reminders,{id:newId(),eventId:occurrence.eventId,targetDate:date,subjectId,text:'Bring in: '+old.title,importance:false,createdDate:today,taskId:old.id,dismissed:false}]}};
      }
      return {snapshot:updated};
    }
    case 'save-general-reminder': {
      if(!readDate(today)||!readDate(command.date)||!validTitle(command.text)||typeof command.important!=='boolean'||typeof command.time!=='string'||command.time!==''&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(command.time)||snapshot.reminders!==undefined&&!Array.isArray(snapshot.reminders))return {error:'Enter a valid reminder, date and optional time.'};
      const reminders=rowsOf(snapshot.reminders);
      const old=command.id?findUnique(reminders,command.id):null;
      if(command.id&&(!old||old.general!==true||old.dismissed===true))return {error:'This reminder is unavailable.'};
      const reminder={...old,id:old?.id??newId(),general:true,eventId:'',targetDate:command.date,time:command.time,subjectId:'',text:command.text.trim(),importance:command.important,createdDate:old?.createdDate??today,taskId:null,dismissed:false};
      return {snapshot:{...snapshot,reminders:upsert(reminders,old,reminder)}};
    }
    case 'add-reminder': {
      if(!readDate(today)||!readDate(command.date)||!validTitle(command.text)||typeof command.important!=='boolean'||snapshot.reminders!==undefined&&!Array.isArray(snapshot.reminders))return {error:'Enter a valid reminder for a scheduled occurrence.'};
      const occurrence=calendarSegments(readPlannerData(snapshot),command.date).find(s=>s.sourceDate===command.date&&s.eventId===command.eventId);
      if(!occurrence||['sleep','study'].includes(occurrence.event.type))return {error:'This event occurrence cannot accept a reminder.'};
      return {snapshot:{...snapshot,reminders:[...rowsOf(snapshot.reminders),{id:newId(),eventId:command.eventId,targetDate:command.date,subjectId:occurrence.event.subjectId,text:command.text.trim(),importance:command.important,createdDate:today,taskId:null,dismissed:false}]}};
    }
    case 'dismiss-reminder': {
      if(!Array.isArray(snapshot.reminders))return {error:'Saved reminders are unavailable.'};
      const old=findUnique(snapshot.reminders,command.id);
      if(!old||old.dismissed===true)return {error:'This reminder is unavailable.'};
      return {snapshot:{...snapshot,reminders:upsert(snapshot.reminders,old,{...old,dismissed:true})}};
    }
    case 'reschedule-task': {
      const tasks = rowsOf(snapshot.tasks);
      const old = findUnique(tasks, command.id);
      if (!old || old.done === true || (old.type !== 'homework' && old.type !== 'project') || !readDate(command.due) || old.due === command.due) return { error: 'Select an unfinished homework or project and a different valid deadline.' };
      return { snapshot: { ...snapshot, tasks: upsert(tasks, old, { ...old, due: command.due }) } };
    }
    case 'save-exam-period': {
      const exams = rowsOf(snapshot.exams);
      const old = command.id ? findUnique(exams, command.id) : null;
      if (!validTitle(command.title) || !validRange(command.start, command.end) || (command.id && !old)) {
        return { error: 'Enter an exam period name and valid date range.' };
      }
      if (old && old.sittings !== undefined && !Array.isArray(old.sittings)) return { error: 'This exam period needs recovery before editing.' };
      const sittings = rowsOf(old?.sittings);
      if (sittings.some(sitting => !isRecord(sitting) || !readDate(sitting.date)
        || String(sitting.date) < command.start || String(sitting.date) > command.end)) {
        return { error: 'The period must include every existing exam sitting.' };
      }
      if (old && (old.start !== command.start || old.end !== command.end)
        && rowsOf(snapshot.events).some(event => isRecord(event) && event.examPeriodId === old.id)) {
        return { error: 'This period has linked timetable events. Review the exam schedule and linked study blocks in Tests & Exams before changing its dates.' };
      }
      const item = { ...old, id: command.id ?? newId(), name: command.title.trim(), start: command.start, end: command.end, sittings };
      return { snapshot: { ...snapshot, exams: upsert(exams, old, item) } };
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
      const period = command.periodId ? findUnique(exams, command.periodId) : null;
      if ((command.periodId && !period) || (command.sittingId && !period)) return { error: 'This exam period is unavailable.' };
      if (period && (!readDate(period.start) || !readDate(period.end) || command.date < String(period.start) || command.date > String(period.end))) {
        return { error: 'Choose a sitting date within the exam period.' };
      }
      if (period && period.sittings !== undefined && !Array.isArray(period.sittings)) return { error: 'This exam period needs recovery before editing.' };
      const oldSittings = rowsOf(period?.sittings);
      const oldSitting = command.sittingId ? findUnique(oldSittings, command.sittingId) : null;
      if (command.sittingId && !oldSitting) return { error: 'This exam sitting is unavailable.' };
      const data = readPlannerData(snapshot);
      const clash = calendarSegments(data, command.date).find(row => overlap(row, { start, end }));
      if (clash) return { error: 'This exam overlaps with ' + clash.title + '.' };
      if (data.exams.some(exam => exam.sittings.some(sitting => !(oldSitting && exam.id === command.periodId && sitting.id === command.sittingId)
        && sitting.date === command.date && sitting.start !== null && sitting.end !== null
        && overlap({ start, end }, { start: sitting.start, end: sitting.end })))) {
        return { error: 'This time overlaps with another exam.' };
      }
      const sitting = { ...oldSitting, id: command.sittingId ?? newId(), subjectId: command.subjectId, subjectName: subject.name,
        date: command.date, time: command.start, end: command.end, notes: command.notes };
      const item = period ? { ...period, sittings: upsert(oldSittings, oldSitting, sitting) } : {
        id: newId(), name: command.title.trim(), start: command.date, end: command.date, sittings: [sitting]
      };
      return { snapshot: { ...snapshot, exams: upsert(exams, period, item) } };
    }
  }
}
