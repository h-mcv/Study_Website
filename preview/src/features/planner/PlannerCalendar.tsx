import { NativeButton, NativeInput, NativeSelect, NativeTextArea } from '../../ui/native-controls';
import { useContext, useEffect, useMemo, useState, type FormEvent } from 'react';
import { dateKey } from '../exam-prep/prep-model.ts';
import { calendarSegments, holidayOn, weeklyTimetable } from './planner-calendar.ts';
import { addDays, dayLabel, eventKinds, readDate, timeLabel, weekday, weekdays, type EventKind,
  type PlannerData, type Segment } from './planner-model.ts';
import { type SavePlanner } from './PlannerWorkspace.tsx';
import type {EventSlotDraft} from './planner-commands.ts';
import {SchoolPeriods} from './SchoolPeriods';
import {TimetableVisual} from './TimetableVisual';
import {timetableDetailId} from './timetable-layout';
import {SchedulePrint} from './SchedulePrint';
import {ParityContext} from '../../parity/presentation';
import {LegacyWeekGrid} from '../../parity/LegacyDashboard';
import {LegacyDialog} from '../../parity/LegacyDialog';
import {HolidayForm} from './HolidayForm';
import type {Holiday} from './planner-model';

type EventEditor = { segment?: Segment; date: string; weekly: boolean; timeOnly?:boolean };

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
  const event=editor.segment?.event;
  const selected=event?.slots.find(row=>row.index===editor.segment?.slotIndex);
  const timeOnly=!!editor.timeOnly&&!!event;
  const [recurring,setRecurring]=useState(event?!event.date:editor.weekly);
  const [kind,setKind]=useState(event?.type??'study');
  const initialDay=weekday(editor.date);
  const [slots,setSlots]=useState<EventSlotDraft[]>(()=>{
    const originals=timeOnly?(selected?[selected]:[]):event?.slots??[];
    return originals.length?originals.map(slot=>({...(slot.id?{id:slot.id}:{}),start:timeLabel(slot.start),end:slot.end===1440?'00:00':timeLabel(slot.end),days:slot.days.slice()})):
      [{start:'16:00',end:'17:00',days:[initialDay]}];
  });
  const update=(index:number,patch:Partial<EventSlotDraft>)=>setSlots(current=>current.map((slot,i)=>i===index?{...slot,...patch}:slot));
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    const form=new FormData(e.currentTarget);
    const first=slots[0];
    if(timeOnly){
      if(event&&first?.id&&await save({kind:'save-event-slot',eventId:event.id,slot:{...first,id:first.id},yieldAutomatic:form.has('yield-automatic')}))close();
      return;
    }
    if(await save({kind:'save-event-series',yieldAutomatic:form.has('yield-automatic'),event:{
      ...(event?{id:event.id}:{}),title:valueOf(form,'title'),date:recurring?'':valueOf(form,'date'),type:kind as EventKind,
      slots,subjectId:valueOf(form,'subject'),location:valueOf(form,'room'),notes:valueOf(form,'notes'),
      inSchool:form.has('school'),supervised:kind==='study'&&form.has('supervised')
    }}))close();
  }
  return <form className="planner-form" onSubmit={submit}>
    <h4>{timeOnly?'Edit this time':event?'Edit timetable event':'Add timetable event'}</h4>
    {timeOnly?<p>{event?.title} · Only this time changes; the series details stay the same.</p>:<>
      <label>Name<NativeInput name="title" defaultValue={event?.title} maxLength={160} required/></label>
      <label>Event type<NativeSelect value={kind} onChange={e=>setKind(e.currentTarget.value)}>
        {availableKinds.map(([type,label])=><option key={type} value={type}>{label}</option>)}
      </NativeSelect></label>
      <SubjectPicker data={data} initial={event?.subjectId??''}/><p className="sl-help">If a class has no selected subject, its name will match or create a subject automatically.</p>
      {kind==='study'&&<label className="planner-check"><NativeInput name="supervised" type="checkbox" defaultChecked={event?.supervised}/> Supervised study</label>}
      <label className="planner-check"><NativeInput name="school" type="checkbox" defaultChecked={event?.inSchool}/> In school</label>
      <label className="planner-check"><NativeInput type="checkbox" checked={recurring} disabled={!!event&&event.slots.length>1} onChange={e=>setRecurring(e.currentTarget.checked)}/> Repeat weekly</label>
      {!recurring&&<label>Event date<NativeInput name="date" type="date" required defaultValue={event?.date??editor.date}/></label>}
    </>}
    {slots.map((slot,index)=><fieldset key={slot.id??index} className="sl-stack"><legend>{slots.length===1?'Scheduled time':'Time '+(index+1)}</legend>
      {recurring&&<fieldset className="planner-weekdays"><legend>Repeat on</legend>{weekdays.map((day,dayIndex)=><label className="planner-check" key={day}>
        <NativeInput name={index===0?'day':'day-'+index} type="checkbox" value={dayIndex} checked={slot.days.includes(dayIndex)} onChange={e=>update(index,{days:e.currentTarget.checked?[...slot.days,dayIndex]:slot.days.filter(d=>d!==dayIndex)})}/> {day}
      </label>)}</fieldset>}
      <div className="planner-fields"><label>{slots.length===1?'Start time':'Start time '+(index+1)}<NativeInput name={index===0?'start':'start-'+index} type="time" required value={slot.start} onChange={e=>update(index,{start:e.currentTarget.value})}/></label>
      <label>{slots.length===1?'End time':'End time '+(index+1)}<NativeInput name={index===0?'end':'end-'+index} type="time" required value={slot.end} onChange={e=>update(index,{end:e.currentTarget.value})}/></label></div>
      {!timeOnly&&!slot.id&&slots.length>1&&<NativeButton type="button" onClick={()=>setSlots(current=>current.filter((_,i)=>i!==index))}>Remove new time</NativeButton>}
    </fieldset>)}
    {!timeOnly&&<>
      <NativeButton type="button" disabled={slots.length>=100} onClick={()=>setSlots(current=>[...current,{start:'16:00',end:'17:00',days:[initialDay]}])}>Add another time</NativeButton>
      <label>Room or location<NativeInput name="room" defaultValue={event?.location} maxLength={160}/></label>
      <label>Event notes<NativeTextArea name="notes" defaultValue={event?.notes} maxLength={3000} rows={2}/></label>
    </>}
    <label className="planner-check"><NativeInput type="checkbox" name="yield-automatic"/> Replace conflicting untouched future automatic self-study blocks if necessary</label>
    <div className="study-actions"><NativeButton type="submit">Save event</NativeButton><NativeButton type="button" onClick={close}>Cancel</NativeButton></div>
  </form>;
}

export function PlannerCalendar({ data, save, weekly:weeklyRequested,initialDate,onPendingChange }: { data: PlannerData; save: SavePlanner | undefined; weekly: boolean;initialDate?:string;onPendingChange?:((pending:boolean)=>void)|undefined }) {
  const parity=!!useContext(ParityContext)&&weeklyRequested;
  const weekly=weeklyRequested&&!parity;
  const [date, setDate] = useState(()=>readDate(initialDate)??dateKey());
  const [day, setDay] = useState('week');
  const [datedWeek, setDatedWeek] = useState(parity);
  const [selectedKey,setSelectedKey]=useState<string|null>(null);
  const [holiday,setHoliday]=useState<Holiday|'new'|null>(null);
  const [periodsOpen,setPeriodsOpen]=useState(false);
  const [printOpen,setPrintOpen]=useState(false);
  const [editor, setEditor] = useState<EventEditor | null>(null);
  const [moving,setMoving]=useState<Segment|null>(null);
  const [managed,setManaged]=useState<Segment|null>(null);
  const [reminder,setReminder]=useState<{eventId:string;date:string}|null>(null);
  const draftPending=!!editor||!!holiday||!!moving||!!managed||!!reminder;
  useEffect(()=>{onPendingChange?.(draftPending);return()=>onPendingChange?.(false);},[draftPending,onPendingChange]);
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

  const forms=<>
      {managed&&save&&<form className="planner-form" onSubmit={async e=>{e.preventDefault();const fields=new FormData(e.currentTarget);if(await save({kind:'save-managed-event-details',eventId:managed.eventId,location:valueOf(fields,'room'),notes:valueOf(fields,'notes')}))setManaged(null);}}><h4>Edit school event details · {managed.title}</h4><p>All scheduled times and school assignments stay unchanged.</p><label>Room or teacher<NativeInput name="room" defaultValue={managed.event.location} maxLength={160}/></label><label>Notes<NativeTextArea name="notes" defaultValue={managed.event.notes} maxLength={3000} rows={2}/></label><div className="study-actions"><NativeButton type="submit">Save event details</NativeButton><NativeButton type="button" onClick={()=>setManaged(null)}>Cancel</NativeButton></div></form>}
      {moving&&save&&<form className="planner-form" onSubmit={async e=>{e.preventDefault();const fields=new FormData(e.currentTarget),original=moving.event.slots.find(s=>s.index===moving.slotIndex);if(original?.id&&await save({kind:'move-study-occurrence',eventId:moving.eventId,slotId:original.id,sourceDate:moving.sourceDate,date:valueOf(fields,'move-date'),start:valueOf(fields,'move-start'),end:valueOf(fields,'move-end')}))setMoving(null);}}><h4>Move this study occurrence</h4><p>{moving.title} · Only {dayLabel(moving.sourceDate)} changes.</p><label>New date<NativeInput type="date" name="move-date" min={today} defaultValue={moving.sourceDate} required/></label><label>New start<NativeInput name="move-start" type="time" defaultValue={timeLabel(moving.event.slots.find(s=>s.index===moving.slotIndex)?.start??moving.start)} required/></label><label>New end<NativeInput name="move-end" type="time" defaultValue={timeLabel((moving.event.slots.find(s=>s.index===moving.slotIndex)?.end??moving.end)%1440)} required/></label><div className="study-actions"><NativeButton type="submit">Move occurrence</NativeButton><NativeButton type="button" onClick={()=>setMoving(null)}>Cancel move</NativeButton></div></form>}
      {editor && save && <EventForm editor={editor} data={data} save={save} close={() => setEditor(null)} />}
  </>;
  const eventDetails=<>
      <div className="timetable-days">
        {days.filter(current=>!parity||!selectedKey||current.slots.some(slot=>timetableDetailId(current,slot)===selectedKey)).map(current => {
          const dayDate = current.date;
          const holiday = dayDate ? holidayOn(data, dayDate) : null;
          const sittings = dayDate ? data.exams.flatMap(exam => exam.sittings.filter(sitting => sitting.date === dayDate)
            .map(sitting => ({ ...sitting, examId: exam.id, period: exam.name }))) : [];
          const tasks = dayDate ? data.tasks.filter(task => task.due === dayDate && !task.done) : [];
          return (
            <section aria-label={current.label} key={current.key}>
              <h4>{current.label}</h4>
              {holiday && <p>{holiday.name} · {holiday.kind === 'holiday' ? 'Holiday' : 'Day off'}</p>}
              {current.slots.length ? <ul className="planner-list">{current.slots.filter(slot=>!parity||!selectedKey||timetableDetailId(current,slot)===selectedKey).map(slot => (
                <li key={JSON.stringify([slot.eventId, slot.slotIndex, slot.sourceDate, slot.start])} id={timetableDetailId(current,slot)} tabIndex={-1}>
                  <span>{timeLabel(slot.start)}–{timeLabel(slot.end)}{slot.skipped ? ' · Skipped' : ''}</span>
                  <strong>{slot.title}</strong>
                  <span>{slot.kind}{slot.location && ' · ' + slot.location}</span>
                  {slot.event.notes && <details><summary>Event notes</summary><p>{slot.event.notes}</p></details>}
                  {!weekly&&<OccurrenceContext data={data} slot={slot} date={dayDate}/>}
                  {!weekly && slot.sourceDate && current.date===slot.sourceDate && (data.reminders??[]).filter(r=>r.eventId===slot.eventId&&r.date===slot.sourceDate&&!r.dismissed).length>0&&<div className="sl-stack" aria-label={'Reminders for '+slot.title}>{(data.reminders??[]).filter(r=>r.eventId===slot.eventId&&r.date===slot.sourceDate&&!r.dismissed).map(r=><div key={r.id} className="study-actions"><span>{r.important?'Important · ':''}{r.text}</span>{save&&<NativeButton type="button" aria-label={'Dismiss '+r.text} onClick={()=>void save({kind:'dismiss-reminder',id:r.id})}>Dismiss</NativeButton>}</div>)}</div>}
                  {save && !editor && !weekly && !slot.skipped && slot.sourceDate===current.date && !['sleep','study'].includes(slot.event.type) && (reminder?.eventId===slot.eventId&&reminder.date===slot.sourceDate?<form className="planner-form" onSubmit={async e=>{e.preventDefault();const fields=new FormData(e.currentTarget);if(await save({kind:'add-reminder',eventId:slot.eventId,date:slot.sourceDate,text:String(fields.get('text')??''),important:fields.has('important')}))setReminder(null);}}><label>Reminder text<NativeInput name="text" maxLength={160} required/></label><label className="planner-check"><NativeInput name="important" type="checkbox"/> Important reminder</label><div className="study-actions"><NativeButton type="submit">Save reminder</NativeButton><NativeButton type="button" onClick={()=>setReminder(null)}>Cancel reminder</NativeButton></div></form>:<NativeButton type="button" aria-label={'Add reminder for '+slot.title} onClick={()=>setReminder({eventId:slot.eventId,date:slot.sourceDate})}>Add reminder</NativeButton>)}
                  {save && !editor && !moving && !managed && <div className="study-actions">
                    {slot.event.replacementOf&&<><span>Moved from {dayLabel(slot.event.replacementOf.date)}</span>{!weekly&&slot.sourceDate>=today&&<NativeButton type="button" onClick={()=>{if(window.confirm('Restore the original study time?'))void save({kind:'restore-study-occurrence',replacementId:slot.eventId});}}>Restore original time</NativeButton>}</>}
                    {!weekly&&!slot.skipped&&!slot.event.date&&!slot.event.managedSchedule&&!slot.event.supervised&&slot.event.type==='study'&&slot.sourceDate>=today&&slot.sourceDate===dayDate&&slot.event.slots.filter(s=>s.days.includes(weekday(slot.sourceDate))).length===1&&<NativeButton type="button" onClick={()=>setMoving(slot)}>Move this occurrence</NativeButton>}
                    {!slot.event.managedSchedule && !slot.event.replacementOf && !data.events.some(e=>e.replacementOf?.eventId===slot.eventId&&((e.date??'9999-12-31')>=today||e.replacementOf.date>=today)) && <NativeButton type="button" aria-label={'Edit ' + slot.title}
                      onClick={() => setEditor({ segment: slot, date: slot.sourceDate || date, weekly, timeOnly:slot.event.slots.length>1 })}>{slot.event.slots.length>1?'Edit this time':'Edit'}</NativeButton>}
                    {!slot.event.managedSchedule&&!slot.event.replacementOf&&!data.events.some(e=>e.replacementOf?.eventId===slot.eventId&&((e.date??'9999-12-31')>=today||e.replacementOf.date>=today))&&slot.event.slots.length>1&&<NativeButton type="button" aria-label={'Edit series '+slot.title} onClick={()=>setEditor({segment:slot,date:slot.sourceDate||date,weekly})}>Edit series</NativeButton>}
                    {slot.event.managedSchedule&&<><span className="sl-help">Managed by school or exam schedule</span>{!slot.event.examPeriodId&&<NativeButton type="button" onClick={()=>setManaged(slot)}>Edit teacher or notes</NativeButton>}</>}
                    {!slot.event.managedSchedule && !slot.event.replacementOf && !data.events.some(e=>e.replacementOf?.eventId===slot.eventId&&((e.date??'9999-12-31')>=today||e.replacementOf.date>=today)) && <><NativeButton type="button" aria-label={'Delete series '+slot.title} onClick={()=>{if(window.confirm('Delete the entire series for '+slot.title+'?'))void save({kind:'delete-event',id:slot.eventId});}}>Delete series</NativeButton>{slot.event.slots.length>1&&slot.event.slots.find(s=>s.index===slot.slotIndex)?.id&&<NativeButton type="button" aria-label={'Delete time '+slot.title} onClick={()=>{const slotId=slot.event.slots.find(s=>s.index===slot.slotIndex)?.id;if(slotId&&window.confirm('Delete only this scheduled time for '+slot.title+'?'))void save({kind:'delete-event',id:slot.eventId,slotId});}}>Delete time</NativeButton>}</>}
                    {!weekly && !slot.event.replacementOf && !data.events.some(e=>e.replacementOf?.eventId===slot.eventId&&e.replacementOf.date===slot.sourceDate) && (!slot.event.supervised || slot.skipped) && <NativeButton type="button"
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
  </>;
  function closeEvent(){setSelectedKey(null);setEditor(null);setManaged(null);setMoving(null);setReminder(null);}
  if(parity){
    const datedDays=days.flatMap(day=>day.date?[{...day,date:day.date}]:[]);
    return <section className="parity-landing parity-dashboard parity-timetable">
      <div className="page-header"><p className="muted">Your regular weekly classes, activities, and study blocks.</p><div className="toolbar">
      <NativeButton type="button" className="button" onClick={()=>setPeriodsOpen(v=>!v)}>Edit periods</NativeButton>
      {save&&<NativeButton type="button" className="button primary" onClick={()=>setEditor({date,weekly:true})}>＋ Add event</NativeButton>}</div></div>
      {periodsOpen&&<div className="card section"><SchoolPeriods data={data} save={save}/></div>}
      <section className="card timeline-card" aria-label="Weekly timetable">
        <div className="weekbar"><h2>Timetable</h2><div className="toolbar">
          <NativeButton type="button" className="button icon" aria-label="Previous week" onClick={()=>setDate(addDays(date,-7))}>‹</NativeButton>
          <NativeButton type="button" className="button" onClick={()=>setDate(today)}>Today</NativeButton>
          <NativeButton type="button" className="button icon" aria-label="Next week" onClick={()=>setDate(addDays(date,7))}>›</NativeButton>
          <span className="view-range">{dayLabel(datedDays[0]?.date??date)} – {dayLabel(datedDays.at(-1)?.date??date)}</span>
        </div></div>
        <LegacyWeekGrid data={data} days={datedDays} onOpen={(day,slot)=>setSelectedKey(timetableDetailId(day,slot))}/>
        <div className="legend"><span>Click an event to inspect, edit or remove it.</span></div>
        <div className="toolbar" style={{justifyContent:'center',padding:12}}><NativeButton type="button" className="button" onClick={()=>setPrintOpen(v=>!v)}>🖨 Print / Save as PDF</NativeButton></div>
        {printOpen&&<SchedulePrint data={data} date={date} weekly={false}/>}
      </section>
      <section className="card section" style={{marginTop:18}} aria-label="Dates away">
        <div className="section-title"><h2>Dates away</h2>{save&&<NativeButton type="button" className="button icon" aria-label="Add holiday or day off" onClick={()=>setHoliday('new')}>＋</NativeButton>}</div>
        {data.holidays.length===0?<p className="empty">Add holidays or day-off dates here.</p>:<ul className="planner-list">{data.holidays.map(row=><li key={row.id}><strong>{row.name}</strong><span>{dayLabel(row.start)} – {dayLabel(row.end)}</span>{save&&<div className="study-actions"><NativeButton type="button" onClick={()=>setHoliday(row)}>Edit</NativeButton><NativeButton type="button" onClick={()=>{if(window.confirm('Delete '+row.name+'?'))void save({kind:'delete-holiday',id:row.id});}}>Delete</NativeButton></div>}</li>)}</ul>}
      </section>
      {holiday&&save&&<LegacyDialog label={holiday==='new'?'Add dates away':'Edit dates away'} close={()=>setHoliday(null)}><HolidayForm {...(holiday==='new'?{}:{holiday})} save={save} close={()=>setHoliday(null)}/></LegacyDialog>}
      {(selectedKey||editor||managed||moving)&&<LegacyDialog label={editor?'Edit timetable event':managed?'Edit school event details':moving?'Move study occurrence':'Event details'} close={closeEvent}>
        {editor||managed||moving?forms:eventDetails}
        <NativeButton type="button" onClick={closeEvent}>Close</NativeButton>
      </LegacyDialog>}
    </section>;
  }
  return <section>
      <h3>{weekly ? 'Weekly timetable' : 'Dated planner'}</h3>
      {weekly ? (
        <label>Timetable day<NativeSelect aria-label="Timetable day" value={day} onChange={event => setDay(event.currentTarget.value)}>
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
      <SchedulePrint data={data} date={date} weekly={weekly}/>
      {weekly&&!editor&&<SchoolPeriods data={data} save={save}/>}
      {save && !editor && <NativeButton type="button" onClick={() => setEditor({ date:weekly&&day!=='week'?addDays(date,Number(day)-weekday(date)):date, weekly })}>Add event</NativeButton>}
{forms}
      {data.timetableStyle!=='agenda'&&days.some(d=>d.slots.length>0)&&<TimetableVisual days={days} style={data.timetableStyle??'boxes'} accent={data.timetableAccent??'#E93D82'} onSelect={(day,slot)=>{const node=document.getElementById(timetableDetailId(day,slot));node?.scrollIntoView({block:'nearest'});node?.focus();}}/>}
{eventDetails}
  </section>;
}
