import {subjectCategories,subjectLevels,subjectTaxonomy,type SubjectProfile,type SubjectCategory,type SubjectLevel} from '../../data/subject-profile.ts';
import { NativeButton, NativeInput, NativeSelect, NativeTextArea } from '../../ui/native-controls';
import { useState } from 'react';
import {dateKey} from '../exam-prep/prep-model.ts';
import {examCalendar} from '../exam-prep/calendar-export.ts';
import { dayLabel, timeLabel, type Holiday, type PlannerData, type ExamPeriod, type Sitting } from './planner-model.ts';
import { SubjectPicker } from './PlannerCalendar.tsx';
import { type SavePlanner } from './PlannerWorkspace.tsx';
import {timetableStyles,validTimetableStyle} from './timetable-layout.ts';

const valueOf = (form: FormData, key: string) => String(form.get(key) ?? '');

function HolidayForm({ holiday, save, close }: { holiday?: Holiday; save: SavePlanner; close: () => void }) {
  const today = dateKey();
  return (
    <form className="planner-form" onSubmit={async event => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      if (await save({
        kind: 'save-holiday', ...(holiday ? { id: holiday.id } : {}),
        title: valueOf(form, 'title'), start: valueOf(form, 'start'), end: valueOf(form, 'end'),
        category: form.get('category') === 'dayoff' ? 'dayoff' : 'holiday'
      })) close();
    }}>
      <h4>{holiday ? 'Edit dates away' : 'Add dates away'}</h4>
      <label>Holiday name<NativeInput name="title" defaultValue={holiday?.name} required maxLength={160} /></label>
      <div className="planner-fields">
        <label>Holiday start<NativeInput name="start" type="date" defaultValue={holiday?.start ?? today} required /></label>
        <label>Holiday end<NativeInput name="end" type="date" defaultValue={holiday?.end ?? today} required /></label>
      </div>
      <label>Pause<NativeSelect name="category" defaultValue={holiday?.kind ?? 'holiday'}>
        <option value="holiday">Holiday</option><option value="dayoff">School day off</option>
      </NativeSelect></label>
      <div className="study-actions"><NativeButton type="submit">Save dates away</NativeButton><NativeButton type="button" onClick={close}>Cancel</NativeButton></div>
    </form>
  );
}

function SubjectEditor({subject,save,close}:{subject:SubjectProfile;save:SavePlanner;close:()=>void}){
 const [taxonomy,setTaxonomy]=useState(subject.taxonomyId);
 const [category,setCategory]=useState<SubjectCategory>(subject.category);
 return <form className="planner-form" onSubmit={async e=>{e.preventDefault();const f=new FormData(e.currentTarget);if(await save({kind:'edit-subject',id:subject.id,changes:{name:valueOf(f,'name'),taxonomyId:taxonomy,category,level:valueOf(f,'level') as SubjectLevel,target:Number(valueOf(f,'target')),color:valueOf(f,'color'),active:f.has('active'),examSubject:f.has('exam')}}))close();}}>
 <h4>Edit {subject.name}</h4><label>Subject name<NativeInput name="name" defaultValue={subject.name} required maxLength={160}/></label>
 <label>Curriculum subject<NativeSelect value={taxonomy} onChange={e=>{setTaxonomy(e.target.value);const tax=subjectTaxonomy.find(t=>t.id===e.target.value);if(tax)setCategory(tax.category);}}><option value="">Custom / not selected</option>{taxonomy&&!subjectTaxonomy.some(t=>t.id===taxonomy)&&<option value={taxonomy}>Saved classification: {taxonomy}</option>}{subjectTaxonomy.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</NativeSelect></label>
 <label>Study category<NativeSelect value={category} onChange={e=>setCategory(e.target.value as SubjectCategory)}>{subjectCategories.map(c=><option key={c} value={c}>{c}</option>)}</NativeSelect></label>
 <label>Exam level<NativeSelect name="level" defaultValue={subject.level}>{subjectLevels.map(l=><option key={l} value={l}>{({'H':'Higher','O':'Ordinary','F':'Foundation','common':'Common','':'Not specified'})[l]}</option>)}</NativeSelect></label>
 <label>Weekly target (minutes)<NativeInput type="number" name="target" min={0} max={10080} step={1} required defaultValue={subject.target}/></label>
 <label>Subject colour<NativeInput name="color" type="color" defaultValue={subject.color}/></label>
 <label><NativeInput name="active" type="checkbox" defaultChecked={subject.active}/> Active subject</label><label><NativeInput name="exam" type="checkbox" defaultChecked={subject.examSubject}/> Exam subject</label>
 <p>Changes keep existing notes, decks, tasks and results. Linked class colours update, but class names and historical records do not change. Future unlogged study plans are recalculated.</p>
 <div className="study-actions"><NativeButton type="submit">Save subject details</NativeButton><NativeButton type="button" onClick={close}>Cancel</NativeButton></div></form>;
}

export function PlannerSettings({ data, save }: { data: PlannerData; save: SavePlanner }) {
  const [holiday, setHoliday] = useState<Holiday | 'new' | null>(null);
  const [subjectEdit,setSubjectEdit]=useState<string|null>(null);
  const editing=data.subjectProfiles?.find(s=>s.id===subjectEdit);
  return (
    <section>
      <h3>Planner settings</h3>
      <form className="planner-form" onSubmit={event=>{event.preventDefault();const fields=new FormData(event.currentTarget),style=valueOf(fields,'style');if(validTimetableStyle(style))void save({kind:'save-timetable-appearance',style,accent:valueOf(fields,'accent')});}}><h4>Timetable appearance</h4><label>Timetable style<NativeSelect aria-label="Timetable style" name="style" defaultValue={data.timetableStyle??'boxes'}>{timetableStyles.map(style=><option key={style.id} value={style.id}>{style.label}</option>)}</NativeSelect></label><label>Monochrome accent colour<NativeInput type="color" name="accent" defaultValue={data.timetableAccent??'#E93D82'}/></label><NativeButton type="submit">Save timetable appearance</NativeButton></form>
      <form className="planner-form" onSubmit={event => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        void save({ kind: 'set-term', start: valueOf(form, 'start'), end: valueOf(form, 'end') });
      }}>
        <h4>School term</h4>
        <p>Leave both dates blank for a timetable without term limits.</p>
        <div className="planner-fields">
          <label>Term start<NativeInput type="date" name="start" defaultValue={data.term?.start ?? ''} /></label>
          <label>Term end<NativeInput type="date" name="end" defaultValue={data.term?.end ?? ''} /></label>
        </div>
        <NativeButton type="submit">Save term dates</NativeButton>
      </form>
      <h4>Dates away</h4>
      {holiday ? <HolidayForm {...(holiday === 'new' ? {} : { holiday })} save={save} close={() => setHoliday(null)} />
        : <NativeButton type="button" onClick={() => setHoliday('new')}>Add holiday or day off</NativeButton>}
      {data.holidays.length > 0 && <ul className="planner-list">{data.holidays.map(row => (
        <li key={row.id}><strong>{row.name}</strong><span>{dayLabel(row.start)}–{dayLabel(row.end)}</span>
          {!holiday && <div className="study-actions"><NativeButton type="button" aria-label={'Edit ' + row.name} onClick={() => setHoliday(row)}>Edit</NativeButton><NativeButton type="button" aria-label={'Delete dates away '+row.name} onClick={()=>{if(window.confirm('Delete '+row.name+'? Its dates will no longer be marked away.'))void save({kind:'delete-holiday',id:row.id});}}>Delete</NativeButton></div>}
        </li>
      ))}</ul>}
      <form className="planner-form" onSubmit={async event => {
        event.preventDefault();
        const source = event.currentTarget;
        if (await save({ kind: 'save-subject', title: valueOf(new FormData(source), 'subject') })) source.reset();
      }}>
        <h4>Subjects</h4>
        {data.subjects.length > 0 && <ul>{data.subjects.map(subject => <li key={subject.id}><span>{subject.name}</span>{data.subjectProfiles?.some(s=>s.id===subject.id)&&<NativeButton type="button" aria-label={'Edit subject '+subject.name} onClick={()=>setSubjectEdit(subject.id)}>Edit</NativeButton>}</li>)}</ul>}
        <label>Subject name<NativeInput name="subject" required maxLength={160} /></label>
        <NativeButton type="submit">Add subject</NativeButton>
      </form>
      {editing&&<SubjectEditor key={editing.id} subject={editing} save={save} close={()=>setSubjectEdit(null)}/>}
    </section>
  );
}

type ExamEditor={period?:ExamPeriod;sitting?:Sitting};
export function PlannerExams({ data, save, editPeriods=false }: { data: PlannerData; save: SavePlanner | undefined; editPeriods?: boolean }) {
  const [form, showForm] = useState<ExamEditor|null>(null);
  const [periodForm,setPeriodForm]=useState<ExamPeriod|'new'|null>(null);
  const sittings = data.exams.flatMap(exam => exam.sittings.map(sitting => ({ ...sitting, exam })))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.start ?? 0) - (b.start ?? 0));
  function download() {
    const content = examCalendar(sittings.map(sitting => ({
      id: JSON.stringify([sitting.exam.id, sitting.id]), title: sitting.subject + ' · ' + sitting.exam.name,
      date: sitting.date, start: sitting.start === null ? '' : timeLabel(sitting.start),
      end: sitting.end === null || sitting.end === 1440 ? '' : timeLabel(sitting.end)
    })));
    const url = URL.createObjectURL(new Blob([content], { type: 'text/calendar;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'study-exams.ics';
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <section>
      <h3>Exam calendar</h3>
      <div className="study-actions">
        {save && data.subjects.length > 0 && !form && !periodForm && <NativeButton type="button" onClick={() => showForm({})}>Add exam sitting</NativeButton>}
        {sittings.length > 0 && <NativeButton type="button" onClick={download}>Download exam calendar</NativeButton>}
        {save && editPeriods && !form && !periodForm && <NativeButton type="button" onClick={()=>setPeriodForm('new')}>Add exam period</NativeButton>}
      </div>
      {save && !data.subjects.length && <p>Add a subject in Planner settings to schedule an exam.</p>}
      {save && editPeriods && periodForm && <form className="planner-form" onSubmit={async event=>{
        event.preventDefault();const fields=new FormData(event.currentTarget);
        if(await save({kind:'save-exam-period',...(periodForm==='new'?{}:{id:periodForm.id}),title:valueOf(fields,'periodName'),start:valueOf(fields,'periodStart'),end:valueOf(fields,'periodEnd')}))setPeriodForm(null);
      }}>
        <h4>{periodForm==='new'?'New exam period':'Edit exam period'}</h4>
        <label>Period name<NativeInput name="periodName" defaultValue={periodForm==='new'?'':periodForm.name} maxLength={160} required/></label>
        <div className="planner-fields">
          <label>Period start<NativeInput type="date" name="periodStart" defaultValue={periodForm==='new'?dateKey():periodForm.start??''} required/></label>
          <label>Period end<NativeInput type="date" name="periodEnd" defaultValue={periodForm==='new'?dateKey():periodForm.end??''} required/></label>
        </div>
        <div className="study-actions"><NativeButton type="submit">Save exam period</NativeButton><NativeButton type="button" onClick={()=>setPeriodForm(null)}>Cancel</NativeButton></div>
      </form>}
      {editPeriods && data.exams.length>0&&<section aria-label="Exam periods">
        <h4>Exam periods</h4>
        <ul className="planner-list">{data.exams.map(period=><li key={period.id}>
          <strong>{period.name}</strong><span>{period.start?dayLabel(period.start):'Start not set'} – {period.end?dayLabel(period.end):'End not set'} · {period.sittings.length} sittings</span>
          {save&&!form&&!periodForm&&<div className="study-actions">
            <NativeButton type="button" aria-label={'Edit exam period '+period.name} onClick={()=>setPeriodForm(period)}>Edit period</NativeButton>
            {data.subjects.length>0&&period.start&&period.end&&<NativeButton type="button" aria-label={'Add sitting to '+period.name} onClick={()=>showForm({period})}>Add sitting</NativeButton>}
          </div>}
        </li>)}</ul>
      </section>}
      {save && form && (
        <form className="planner-form" onSubmit={async event => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          if (await save({ kind: 'save-exam', title: form.period?.name ?? valueOf(fields, 'title'), subjectId: valueOf(fields, 'subject'),
            ...(form.period ? {periodId:form.period.id} : {}), ...(form.sitting ? {sittingId:form.sitting.id} : {}),
            date: valueOf(fields, 'date'), start: valueOf(fields, 'start'), end: valueOf(fields, 'end'), notes: valueOf(fields, 'notes')
          })) showForm(null);
        }}>
          {form.period?<p>{form.sitting?'Edit sitting in ':'Add sitting to '}{form.period.name}</p>:<label>Exam name<NativeInput name="title" required maxLength={160}/></label>}
          <SubjectPicker data={data} initial={form.sitting?.subjectId??''} required/>
          <label>Exam date<NativeInput name="date" type="date" min={form.period?.start??undefined} max={form.period?.end??undefined} defaultValue={form.sitting?.date??form.period?.start??dateKey()} required/></label>
          <div className="planner-fields">
            <label>Exam start<NativeInput name="start" type="time" required defaultValue={form.sitting?.start!=null?timeLabel(form.sitting.start):"09:30"} /></label>
            <label>Exam end<NativeInput name="end" type="time" required defaultValue={form.sitting?.end!=null&&form.sitting.end<1440?timeLabel(form.sitting.end):"11:30"} /></label>
          </div>
          <label>Exam notes<NativeTextArea name="notes" maxLength={3000} rows={2} defaultValue={form.sitting?.notes}/></label>
          <div className="study-actions"><NativeButton type="submit">Save exam sitting</NativeButton><NativeButton type="button" onClick={() => showForm(null)}>Cancel</NativeButton></div>
        </form>
      )}
      {sittings.length ? <ul className="planner-list">{sittings.map(sitting => (
        <li key={JSON.stringify([sitting.exam.id, sitting.id])}>
          <strong>{sitting.subject} · {sitting.exam.name}</strong>
          <span>{dayLabel(sitting.date)}{sitting.start !== null && ' · ' + timeLabel(sitting.start)}
            {sitting.end !== null && '–' + timeLabel(sitting.end)}</span>
          {sitting.notes && <details><summary>Exam notes</summary><p>{sitting.notes}</p></details>}
          {save&&editPeriods&&!form&&!periodForm&&sitting.editable&&sitting.exam.start&&sitting.exam.end&&sitting.end!==1440&&<NativeButton type="button" aria-label={'Edit sitting '+sitting.subject+' · '+sitting.exam.name} onClick={()=>showForm({period:sitting.exam,sitting})}>Edit sitting</NativeButton>}
        </li>
      ))}</ul> : <p>No exam sittings.</p>}
    </section>
  );
}
