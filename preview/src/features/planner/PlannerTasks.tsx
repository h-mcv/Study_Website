import { NativeButton, NativeInput, NativeSelect, NativeTextArea } from '../../ui/native-controls';
import { useContext, useEffect, useMemo, useState, type FormEvent } from 'react';
import { dateKey, daysTo, makeStudyPlan } from '../exam-prep/prep-model.ts';
import { freeIntervals, taskCushions } from './planner-availability.ts';
import { holidayOn } from './planner-calendar.ts';
import { dayLabel, timeLabel, readDate, type PlannerData, type PlannerTask, type PlannerReminder } from './planner-model.ts';
import { SubjectPicker } from './PlannerCalendar.tsx';
import { type SavePlanner } from './PlannerWorkspace.tsx';
import {ParityContext} from '../../parity/presentation';
import {LegacyTaskRow} from './LegacyTaskRow';
import {LegacyTaskDialog} from './LegacyTaskDialog';
import {TimetableDialog} from './TimetableDialog';
import {groupPlannerTasks} from './planner-task-groups';

type PlanItem = { id: string; title: string; minutes: number };
const timeInDublin = new Intl.DateTimeFormat('sv-SE', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Europe/Dublin' });

function TaskForm({ task, data, save, close }: { task: PlannerTask | null; data: PlannerData; save: SavePlanner; close: () => void }) {
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const saved = await save({
      kind: 'save-task', ...(task ? { id: task.id } : {}), title: String(form.get('title')),
      category: form.get('category') === 'project' ? 'project' : 'homework',
      subjectId: String(form.get('subject')), due: String(form.get('due')), minutes: Number(form.get('minutes')),
      notes: String(form.get('notes')), online: form.has('online'), important:form.has('important')
    });
    if (saved) close();
  }
  return (
    <form className="planner-form" onSubmit={submit}>
      <h4>{task ? 'Edit task' : 'Add task'}</h4>
      <label>Task name<NativeInput name="title" defaultValue={task?.title} maxLength={160} required /></label>
      <label>Task type<NativeSelect name="category" defaultValue={task?.type === 'project' ? 'project' : 'homework'}>
        <option value="homework">Homework</option><option value="project">Project</option>
      </NativeSelect></label>
      <SubjectPicker data={data} initial={task?.subjectId ?? ''} />
      <div className="planner-fields">
        <label>Due date<NativeInput name="due" type="date" defaultValue={task?.due ?? dateKey()} required /></label>
        <label>Time estimate (minutes)<NativeInput name="minutes" type="number" defaultValue={task?.minutes ?? 30} min={0} max={10000} required /></label>
      </div>
      <label className="planner-check"><NativeInput name="online" type="checkbox" defaultChecked={task?.online} /> Can submit online</label>
      <label className="planner-check"><NativeInput name="important" type="checkbox" defaultChecked={task?.important}/> Important / graded</label>
      <label>Task notes<NativeTextArea name="notes" rows={2} defaultValue={task?.notes} maxLength={3000} /></label>
      <div className="study-actions"><NativeButton type="submit">Save task</NativeButton><NativeButton type="button" onClick={close}>Cancel</NativeButton></div>
    </form>
  );
}

export function PlannerTasks({ data, save,onPendingChange }: { data: PlannerData; save: SavePlanner | undefined;onPendingChange?:((pending:boolean)=>void)|undefined }) {
  const parity=!!useContext(ParityContext);
  const [filter, setFilter] = useState<'open' | 'done' | 'all'>(parity?'all':'open');
  const [subjectFilter,setSubjectFilter]=useState('all'),[priorityOnly,setPriorityOnly]=useState(false),[search,setSearch]=useState('');
  const [rescheduling,setRescheduling]=useState<string|null>(null);
  const [budget, setBudget] = useState<number | null>(null);
  const [booked, setBooked] = useState<string[]>([]);
  const [cushionHelp,setCushionHelp]=useState(false),[receipt,setReceipt]=useState('');
  const [editor, setEditor] = useState<PlannerTask | 'new' | null>(null);
  const [reminder,setReminder]=useState<PlannerReminder|'new'|null>(null),[reminderBusy,setReminderBusy]=useState(false),[reminderError,setReminderError]=useState('');
  const draftPending=!!editor||!!rescheduling||!!reminder||reminderBusy;
  useEffect(()=>{onPendingChange?.(draftPending);return()=>onPendingChange?.(false);},[draftPending,onPendingChange]);
  const now = new Date();
  const today = dateKey(now);
  const cushions = useMemo(() => taskCushions(data, today), [data, today]);
  const visible = data.tasks.filter(task => (filter === 'all' || task.done === (filter === 'done'))&&(subjectFilter==='all'||task.subjectId===subjectFilter)&&(!priorityOnly||task.important)&&(!search.trim()||[task.title,task.subject,task.notes].some(text=>text.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()))));
  const groups=groupPlannerTasks(visible,today);
  const pending = data.tasks.filter(task => !task.done && task.type !== 'test' && !booked.includes(task.id));
  const plan: PlanItem[] | null = budget === null ? null : makeStudyPlan(pending.map(task => ({
    // Task deadlines affect urgency through days, not the numeric due-card count.
    id: task.id, title: task.title, days: task.due ? Math.max(0, daysTo(task.due, today)) : null,
    kind: task.type === 'project' ? 'Coursework' : task.kind,
    minutes: task.minutes == null ? 25 : Math.max(1, Math.ceil(task.minutes))
  })), budget);
  const [hour, minute] = timeInDublin.format(now).split(':').map(Number);
  let cursor = (hour ?? 0) * 60 + (minute ?? 0);
  const free = plan && save && holidayOn(data, today)?.kind !== 'holiday' ? freeIntervals(data, today) : [];
  const slots = plan?.map(item => {
    const interval = free.find(([start, end]) => end - Math.max(start, cursor) >= item.minutes);
    if (!interval) return { ...item, start: null };
    const start = Math.max(cursor, interval[0]);
    cursor = start + item.minutes;
    return { ...item, start };
  });

  async function book(item: PlanItem, start: number) {
    if (!save) return;
    const task = data.tasks.find(row => row.id === item.id);
    if (!task) return;
    const saved = await save({ kind: 'save-event', event: {
      slotIndex: 0, title: task.title, type: 'study', date: today, days: [], subjectId: task.subjectId,
      start: timeLabel(start), end: timeLabel(start + item.minutes), location: '', notes: '',
      inSchool: false, supervised: false
    } });
    if (saved) {
      setBudget(previous => previous === null ? null : Math.max(0, previous - item.minutes));
      setBooked(previous => [...previous, item.id]);
    }
  }

  const generalReminders=(data.reminders??[]).filter(r=>r.general&&!r.dismissed).sort((a,b)=>(a.date+' '+(a.time??'')).localeCompare(b.date+' '+(b.time??'')));
  async function saveReminder(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(!save||!reminder||reminderBusy)return;
    const form=new FormData(event.currentTarget);
    setReminderBusy(true);setReminderError('');
    try{
      if(await save({kind:'save-general-reminder',...(reminder==='new'?{}:{id:reminder.id}),text:String(form.get('text')??''),date:String(form.get('date')??''),time:String(form.get('time')??''),important:form.has('important')})){setReminder(null);setReceipt('Reminder saved.');}
      else setReminderError('Reminder not confirmed saved.');
    }catch{setReminderError('Reminder could not be saved.');}finally{setReminderBusy(false);}
  }
  async function dismissReminder(id:string){
    if(!save||reminderBusy)return;
    setReminderBusy(true);setReminderError('');
    try{if(!await save({kind:'dismiss-reminder',id}))setReminderError('Reminder not confirmed removed.');}
    catch{setReminderError('Reminder could not be removed.');}finally{setReminderBusy(false);}
  }
  const editingReminder=reminder&&reminder!=='new'?reminder:null;
  const reminderPanel=<section className="card task-group" aria-label="General reminders"><div className="group-head"><h2>Reminders</h2>{save&&<NativeButton type="button" className="button" disabled={reminderBusy||!!reminder} onClick={()=>{setReminderError('');setReminder('new');}}>+ Add reminder</NativeButton>}</div>
    {generalReminders.length?generalReminders.map(r=><div className="task-row" key={r.id}><div className="task-main"><strong>{r.text}</strong><div className="small">{dayLabel(r.date)}{r.time?' · '+r.time:''}{r.important?' · Important':''}</div></div>{save&&<><NativeButton type="button" className="button ghost" disabled={reminderBusy||!!reminder} aria-label={'Edit reminder '+r.text} onClick={()=>{setReminderError('');setReminder(r);}}>Edit</NativeButton><NativeButton type="button" className="button ghost" disabled={reminderBusy||!!reminder} aria-label={'Dismiss reminder '+r.text} onClick={()=>void dismissReminder(r.id)}>Done</NativeButton></>}</div>):<p className="empty">No reminders yet.</p>}
    {save&&reminder&&<form key={editingReminder?.id??'new'} className="planner-form" onSubmit={saveReminder}>
      <label>Reminder<NativeInput name="text" defaultValue={editingReminder?.text} required maxLength={160} disabled={reminderBusy}/></label>
      <label>Date<NativeInput name="date" type="date" defaultValue={editingReminder?.date??today} required disabled={reminderBusy}/></label>
      <label>Time (optional)<NativeInput name="time" type="time" defaultValue={editingReminder?.time??''} disabled={reminderBusy}/></label>
      <label className="planner-check"><NativeInput name="important" type="checkbox" defaultChecked={editingReminder?.important} disabled={reminderBusy}/> Important</label>
      <div className="study-actions"><NativeButton type="submit" disabled={reminderBusy}>Save reminder</NativeButton><NativeButton type="button" disabled={reminderBusy} onClick={()=>{setReminder(null);setReminderError('');}}>Cancel</NativeButton></div>
    </form>}{reminderError&&<p role="alert">{reminderError}</p>}
  </section>;
  if(parity){
    const labels:Record<string,string>={overdue:'Nothing overdue.',today:'Nothing due today.',week:'Nothing due in the next 7 days.',later:'No later tasks yet.',undated:'No undated tasks.',done:'No completed tasks.'};
    return <section className="parity-landing parity-tasks" aria-label="Tasks">
     <div className="page-header"><div><h1>Tasks</h1><p className="muted">Everything due, grouped by when it's due.</p></div>{save&&<NativeButton unstyled type="button" className="button primary" onClick={()=>setEditor('new')}>+ Add task</NativeButton>}</div>
     <div className="task-page-grid"><div>{groups.filter(group=>!['undated','done'].includes(group.id)||group.tasks.length).map(group=><section className="card task-group" key={group.id} aria-label={(group.id==='week'?'This week':group.title)+' tasks'}><div className="group-head"><h2>{group.id==='week'?'This week':group.title}</h2><span className="count">{group.tasks.length}</span></div><div className="list">{group.tasks.length?group.tasks.map(task=><LegacyTaskRow key={task.id} task={task} cushion={cushions.get(task.id)} disabled={!save}
       onOpen={()=>setEditor(task)} onToggle={()=>void save?.({kind:'complete-task',id:task.id,done:!task.done})}/>):<p className="empty">{labels[group.id]}</p>}</div></section>)}</div>
     <aside>{reminderPanel}<section className="card side-note"><div className="section-title"><h2>How the cushion works</h2><NativeButton unstyled type="button" className="button icon" aria-label="How the cushion works" onClick={()=>setCushionHelp(true)}>i</NativeButton></div><p className="small">Each task's pill shows how much free time you actually have before it's due.</p></section></aside></div>
     {receipt&&<p role="status">{receipt}</p>}
     {save&&editor&&<LegacyTaskDialog task={editor==='new'?null:editor} data={data} save={save} close={()=>setEditor(null)} onSaved={setReceipt}/>}
     {cushionHelp&&<TimetableDialog label="How the workload check works" close={()=>setCushionHelp(false)}><p>Your “cushion” is how much free time you have left before a task is due, after earlier deadlines have already claimed their share. Negative means you're realistically short on time, under two hours is tight, and more than that is comfortable.</p></TimetableDialog>}
    </section>;
  }
  return (
    <section>
      <h3>Tasks and study plan</h3>{reminderPanel}
      {save && !editor && <NativeButton type="button" onClick={() => setEditor('new')}>Add task</NativeButton>}
      {save && editor && <TaskForm task={editor === 'new' ? null : editor} data={data} save={save} close={() => setEditor(null)} />}
      {pending.length > 0 && (
        <form className="study-actions" onSubmit={event => {
          event.preventDefault();
          const minutes = Number(new FormData(event.currentTarget).get('minutes'));
          if (Number.isInteger(minutes) && minutes >= 5 && minutes <= 480) setBudget(minutes);
        }}>
          <label>Time available today (minutes)<NativeInput name="minutes" type="number" min={5} max={480} required defaultValue={60} /></label>
          <NativeButton type="submit">Build study plan</NativeButton>
        </form>
      )}
      {slots && (
        <div className="flashcard-face" aria-live="polite">
          <h4>Study blocks for today</h4>
          {slots.length ? <ol>{slots.map(item => (
            <li key={item.id}>
              <span>{item.title} · {item.minutes} min</span>
              {save && (item.start !== null
                ? <NativeButton type="button" onClick={() => void book(item, item.start!)}>Schedule at {timeLabel(item.start)}</NativeButton>
                : <span> · No schedulable slot today</span>)}
            </li>
          ))}</ol> : <p>No more blocks fit the selected time.</p>}
        </div>
      )}
      <label>Show tasks<NativeSelect aria-label="Show tasks" value={filter} onChange={event => {
        const value = event.currentTarget.value;
        if (value === 'open' || value === 'done' || value === 'all') setFilter(value);
      }}>
        <option value="open">Open tasks</option><option value="done">Completed tasks</option><option value="all">All tasks</option>
      </NativeSelect></label>
      <div className="planner-fields"><label>Filter by subject<NativeSelect aria-label="Filter by subject" value={subjectFilter} onChange={event=>setSubjectFilter(event.currentTarget.value)}><option value="all">All subjects</option>{data.subjects.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</NativeSelect></label><label>Search tasks<NativeInput type="search" value={search} onChange={event=>setSearch(event.currentTarget.value)}/></label></div>
      <label className="planner-check"><NativeInput aria-label="Important tasks only" type="checkbox" checked={priorityOnly} onChange={event=>setPriorityOnly(event.currentTarget.checked)}/> Important tasks only</label>
      <p className="sl-help">Deadline cushion is the unoccupied waking time before each deadline minus cumulative unfinished work. Exam sittings are busy time; missing estimates are not counted as known work.</p>
      {visible.length ? groups.filter(group=>group.tasks.length).map(group=><section key={group.id} aria-label={group.title+' tasks'}><h4>{group.title} · {group.tasks.length}</h4><ul className="planner-list">{group.tasks.map(task => {
        const cushion = cushions.get(task.id);
        return (
          <li key={task.id}>
            <strong>{task.title}{task.important?' · Important':''}</strong>
            <span>{task.kind}{task.subject && ' · ' + task.subject}{task.minutes !== null && ' · ' + task.minutes + ' min'}</span>
            {task.due && <span>{!task.done && task.due < today ? 'Overdue · ' : 'Due '}
              <time dateTime={task.due}>{dayLabel(task.due)}</time></span>}
            {cushion !== undefined && task.minutes !== null && <span>{Math.abs(cushion)} min {cushion < 0 ? 'short before deadline' : 'cushion'}</span>}
            {task.done && <span>Completed</span>}
            {task.important&&<span className="sl-help">Important / graded</span>}
            {!task.done&&task.type!=='test'&&task.minutes===null&&<span className="sl-help">No positive time estimate</span>}
            {task.notes && <details><summary>Task notes</summary><p className="card-text">{task.notes}</p></details>}
            {save&&!editor&&rescheduling===task.id&&<form className="planner-form" onSubmit={async event=>{event.preventDefault();const due=readDate(new FormData(event.currentTarget).get('due'));if(due&&await save({kind:'reschedule-task',id:task.id,due}))setRescheduling(null);}}><label>New due date<NativeInput aria-label="New due date" type="date" name="due" defaultValue={task.due??today} required/></label><div className="study-actions"><NativeButton type="submit">Save new deadline</NativeButton><NativeButton type="button" onClick={()=>setRescheduling(null)}>Cancel reschedule</NativeButton></div></form>}
            {save && !editor && !rescheduling && <div className="study-actions">
              {task.type !== 'test' && <NativeButton type="button" aria-label={'Edit ' + task.title} onClick={() => setEditor(task)}>Edit</NativeButton>}
              {!task.done&&task.type!=='test'&&<NativeButton type="button" aria-label={'Reschedule '+task.title} onClick={()=>setRescheduling(task.id)}>Reschedule</NativeButton>}
              {task.type!=='test'&&<NativeButton type="button" aria-label={'Delete task '+task.title} onClick={()=>{if(window.confirm('Delete '+task.title+'? Logged study history will be retained.'))void save({kind:'delete-task',id:task.id});}}>Delete</NativeButton>}
              <NativeButton type="button" aria-label={(task.done ? 'Reopen ' : 'Complete ') + task.title}
                onClick={() => void save({ kind: 'complete-task', id: task.id, done: !task.done })}>{task.done ? 'Reopen' : 'Complete'}</NativeButton>
            </div>}
          </li>
        );
      })}</ul></section>) : <p>No matching tasks.</p>}
    </section>
  );
}
