import {useContext,useEffect,useId,useMemo,useRef,useState,type FormEvent} from 'react';
import {NativeButton,NativeInput,NativeSelect,NativeTextArea} from '../../ui/native-controls';
import {LegacyWeekGrid} from '../../parity/LegacyDashboard';
import {ParityContext} from '../../parity/presentation';
import {dateKey} from '../exam-prep/prep-model';
import {weeklyTimetable} from './planner-calendar';
import {addDays,deleteTimeQuestion,weekday,type PlannerData,type Segment} from './planner-model';
import type {SavePlanner} from './PlannerWorkspace';
import {LegacySchoolPeriodBuilder} from './LegacySchoolPeriodBuilder';
import {schedulePrint,type SchedulePrintMode} from './schedule-print';
import {validTimetableColor} from './timetable-layout';
import {TimetableDialog} from './TimetableDialog';
import {TimetableEventEditor,timetableTypes,type TimetableEditor} from './TimetableEventEditor';
import {TimetableDateField,timetableClock,timetableDuration} from './TimetablePickers';
import './legacy-timetable.css';

const names=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const shortDate=(date:string)=>new Intl.DateTimeFormat('en-IE',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(date+'T00:00:00Z'));

export function LegacyTimetable({data,save,onPendingChange,openStudyEvent=false,openSchoolPeriods=false,onSchoolPeriodsClosed}:{data:PlannerData;save:SavePlanner|undefined;onPendingChange?:((pending:boolean)=>void)|undefined;openStudyEvent?:boolean;openSchoolPeriods?:boolean;onSchoolPeriodsClosed?:()=>void}){
 const today=dateKey(),monday=addDays(today,-weekday(today));
 const [selected,setSelected]=useState<{slot:Segment;date:string}|null>(null);
 const [editor,setEditor]=useState<TimetableEditor|null>(()=>openStudyEvent&&save?{date:today,type:'study'}:null);
 const [holiday,setHoliday]=useState(false),[periods,setPeriods]=useState(openSchoolPeriods),[print,setPrint]=useState(false);
 const [managed,setManaged]=useState<Segment|null>(null);
 const pending=!!editor||holiday||!!managed;
 useEffect(()=>{onPendingChange?.(pending);return()=>onPendingChange?.(false);},[pending,onPendingChange]);
 useEffect(()=>{if(openSchoolPeriods)setPeriods(true);},[openSchoolPeriods]);
 const days=useMemo(()=>weeklyTimetable(data).map((slots,index)=>({
  label:names[index]??'',date:addDays(monday,index),key:String(index),slots,
 })),[data,monday]);
 function closeEditor(){setEditor(null);setSelected(null);}
 if(periods&&data.schoolPeriods)return <LegacySchoolPeriodBuilder data={data} save={save} onPendingChange={onPendingChange} done={()=>{setPeriods(false);onSchoolPeriodsClosed?.();}}/>;
 return <section className="parity-landing parity-dashboard parity-timetable">
  <header className="page-header">
   <div><h1>Timetable</h1><p className="muted">Your regular weekly classes, activities, and study blocks.</p></div>
   <div className="toolbar">
    {data.schoolPeriods&&<NativeButton type="button" className="button" onClick={()=>setPeriods(true)}>Edit periods</NativeButton>}
    {save&&<NativeButton type="button" className="button primary tt-add-event" aria-label="Add to timetable" onClick={()=>setEditor({date:today})}>＋</NativeButton>}
   </div>
  </header>
  <section className="card timeline-card" aria-label="Weekly timetable">
   <div className="weekbar"><h2>Your weekly schedule</h2></div>
   <LegacyWeekGrid data={data} days={days} template onOpen={(day,slot)=>setSelected({slot,date:day.date??today})}/>
   <div className="legend" aria-label="Timetable legend"><span><i/>Class</span><span><i className="activity"/>Activity</span><span><i className="sleep"/>Sleep</span><span><i className="meal"/>Meal</span><span><i className="study"/>Study</span><span>Click a block to inspect, edit, or remove it.</span></div>
   <div className="tt-print-control"><NativeButton type="button" className="button" onClick={()=>setPrint(true)}>🖨 Print / Save as PDF</NativeButton></div>
  </section>
  <section className="card side-note tt-dates" aria-label="Dates away">
   <div className="section-title"><h2>Dates away</h2>{save&&<NativeButton type="button" className="button icon" aria-label="Add holiday or day off" onClick={()=>setHoliday(true)}>＋</NativeButton>}</div>
   <div className="tt-holidays">{data.holidays.length?[...data.holidays].sort((a,b)=>a.start.localeCompare(b.start)).map(item=><div className="tt-holiday" key={item.id}>
    <div><strong>{item.kind==='holiday'?'☼':'◌'} {item.name}</strong><span>{shortDate(item.start)} – {shortDate(item.end)} · {item.kind==='holiday'?'holiday':'day off'}</span></div>
    {save&&<NativeButton type="button" className="button ghost danger" aria-label={'Delete '+item.name} onClick={()=>{if(window.confirm('Delete '+item.name+'?'))void save({kind:'delete-holiday',id:item.id});}}>×</NativeButton>}
   </div>):<p className="empty">Add holidays or day-off dates here.</p>}</div>
  </section>
  {print&&<TimetablePrint data={data} date={today} close={()=>setPrint(false)}/>}
  {holiday&&save&&<TimetableHoliday save={save} close={()=>setHoliday(false)}/>}
  {selected&&!editor&&!managed&&<TimetableEventDetails slot={selected.slot} date={selected.date} data={data} save={save} close={()=>setSelected(null)} edit={timeOnly=>setEditor({segment:selected.slot,date:today,timeOnly})} editManaged={()=>setManaged(selected.slot)}/>}
  {editor&&save&&<TimetableEventEditor editor={editor} data={data} save={save} close={closeEditor}/>}
  {managed&&save&&<ManagedDetails slot={managed} save={save} close={()=>{setManaged(null);setSelected(null);}}/>}
 </section>;
}

function TimetableEventDetails({slot,date,data,save,edit,editManaged,close}:{slot:Segment;date:string;data:PlannerData;save:SavePlanner|undefined;edit:(timeOnly:boolean)=>void;editManaged:()=>void;close:()=>void}){
 const event=slot.event;
 const type=timetableTypes[event.type as keyof typeof timetableTypes];
 const subject=data.subjects.find(item=>item.id===event.subjectId),time=event.slots.find(item=>item.index===slot.slotIndex);
 const background=validTimetableColor(event.color)?event.color:event.supervised?'#1F8A7A':type?.color??'#335CFF';
 const [r,g,b]=[1,3,5].map(i=>parseInt(background.slice(i,i+2),16));
 const foreground=((r??0)*299+(g??0)*587+(b??0)*114)/1000>155?'#222238':'white';
 const hasMany=event.slots.length>1;
 const editable=!!save&&!event.managedSchedule&&!event.replacementOf&&!data.events.some(item=>item.replacementOf?.eventId===event.id&&((item.date??'9999-12-31')>=dateKey()||item.replacementOf.date>=dateKey()));
 const [busy,setBusy]=useState(false);
 const start=time?.start??slot.start,end=time?.end??slot.end;
 async function remove(slotId?:string){
  if(!save||busy||!window.confirm(slotId?deleteTimeQuestion(slot.title,timetableClock(start)+' – '+timetableClock(end),time?.days??[],hasMany):'Delete the entire series for '+slot.title+'?'))return;
  setBusy(true);
  try{if(await save({kind:'delete-event',id:event.id,...(slotId?{slotId}:{})}))close();}
  finally{setBusy(false);}
 }
 return <TimetableDialog label={slot.title} wide close={close} actions={editable?<>
  {time?.id&&<NativeButton type="button" className="button danger" disabled={busy} onClick={()=>void remove(time.id??undefined)}>Delete this time</NativeButton>}
  <NativeButton type="button" className="button danger" disabled={busy} onClick={()=>void remove()}>Delete series</NativeButton>
  {time?.id&&<NativeButton type="button" className="button" disabled={busy} onClick={()=>edit(true)}>Edit this time</NativeButton>}
  <NativeButton type="button" className="button primary" disabled={busy} onClick={()=>edit(false)}>Edit series</NativeButton>
 </>:<>{save&&event.managedSchedule&&!event.examPeriodId&&<NativeButton type="button" className="button" onClick={editManaged}>Edit teacher or notes</NativeButton>}<NativeButton type="button" className="button" onClick={close}>Close</NativeButton></>}>
  <div className="tt-event-preview" style={{background,color:foreground}}><strong>{type?.icon??'·'} {slot.title}</strong><span>{slot.kind}</span></div>
  <div className="tt-event-grid">
   <div><span>Time</span><strong>{timetableClock(start)} – {timetableClock(end)} · {timetableDuration(end>start?end-start:end-start+1440)}</strong></div>
   <div><span>When</span><strong>{new Intl.DateTimeFormat('en-IE',{weekday:'long',month:'long',day:'numeric',timeZone:'UTC'}).format(new Date(date+'T00:00:00Z'))}</strong></div>
   {subject&&<div><span>Subject</span><strong>{subject.name}</strong></div>}
   {slot.location&&<div><span>Teacher / room</span><strong>{slot.location}</strong></div>}
  </div>
  {event.notes&&<p className="tt-event-note">{event.notes}</p>}
  {hasMany&&<p className="tt-timing-note">This event has {event.slots.length} regular times. You can change or delete just this time, or the whole series.</p>}
  {event.managedSchedule&&<p className="small">Managed by school or exam schedule</p>}
 </TimetableDialog>;
}

function TimetableHoliday({save,close}:{save:SavePlanner;close:()=>void}){
 const formId=useId(),today=dateKey();
 const [start,setStart]=useState(today),[end,setEnd]=useState(today),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(!start||!end||end<start){setError('Enter a name and a valid date range.');return;}
  if(busy)return;
  const form=new FormData(event.currentTarget);
  setError('');setBusy(true);
  try{if(await save({kind:'save-holiday',title:String(form.get('title')??''),start,end,category:form.get('category')==='dayoff'?'dayoff':'holiday'}))close();else setError('The dates could not be saved. Check the planner message and try again.');}
  finally{setBusy(false);}
 }
 return <TimetableDialog label="Add dates away" close={close} actions={<><NativeButton type="button" className="button" onClick={close}>Cancel</NativeButton><NativeButton type="submit" form={formId} className="button primary" disabled={busy}>Save dates</NativeButton></>}>
  <form id={formId} className="tt-form-grid" onSubmit={submit}>
   <label className="tt-field tt-form-full">Name<NativeInput name="title" placeholder="e.g. October midterm" required maxLength={160}/></label>
   <TimetableDateField label="Start date" value={start} onChange={setStart}/>
   <TimetableDateField label="End date" value={end} onChange={setEnd}/>
   <label className="tt-field tt-form-full">What should be paused?<NativeSelect name="category" defaultValue="holiday"><option value="holiday">Holiday — hide regular classes and activities</option><option value="dayoff">Day off — hide school classes and in-school events</option></NativeSelect></label>
   {error&&<p role="status">{error}</p>}
  </form>
 </TimetableDialog>;
}

function ManagedDetails({slot,save,close}:{slot:Segment;save:SavePlanner;close:()=>void}){
 const formId=useId();
 return <TimetableDialog label="Edit school event details" close={close} actions={<><NativeButton type="button" className="button" onClick={close}>Cancel</NativeButton><NativeButton form={formId} type="submit" className="button primary">Save event details</NativeButton></>}>
  <form id={formId} className="tt-form-grid" onSubmit={async event=>{
   event.preventDefault();
   const form=new FormData(event.currentTarget);
   if(await save({kind:'save-managed-event-details',eventId:slot.eventId,location:String(form.get('room')??''),notes:String(form.get('notes')??'')}))close();
  }}>
   <label className="tt-field tt-form-full">Teacher / room<NativeInput name="room" defaultValue={slot.location} maxLength={160}/></label>
   <label className="tt-field tt-form-full">Details<NativeTextArea name="notes" defaultValue={slot.event.notes} maxLength={3000} rows={2}/></label>
  </form>
 </TimetableDialog>;
}

function TimetablePrint({data,date,close}:{data:PlannerData;date:string;close:()=>void}){
 const who=useContext(ParityContext)?.identity.firstName;
 const sheets=useRef(new Map<SchedulePrintMode,HTMLDivElement>());
 function print(mode:SchedulePrintMode){
  const sheet=sheets.current.get(mode);
  if(!sheet)return;
  sheet.setAttribute('data-print-active','true');
  try{window.print();}finally{sheet.removeAttribute('data-print-active');close();}
 }
 return <>
  <TimetableDialog label="Print timetable" close={close} actions={<><NativeButton type="button" className="button" onClick={close}>Cancel</NativeButton><NativeButton type="button" className="button" onClick={()=>print('pattern')}>Weekly pattern</NativeButton><NativeButton type="button" className="button primary" onClick={()=>print('dated')}>This week's schedule</NativeButton></>}>
   <p className="small">Print the standard weekly pattern, or this specific week's actual planned schedule — including what's actually planned in each study block, not just "Study".</p>
  </TimetableDialog>
  {(['pattern','dated'] as const).map(mode=>{
   const sheet=schedulePrint(data,date,mode);
   return <div key={mode} ref={element=>{if(element)sheets.current.set(mode,element);else sheets.current.delete(mode);}} className="tt-print-sheet">
    <h2>{who?who+' — ':''}{mode==='pattern'?'Weekly Timetable':"This Week's Schedule"}</h2>
    <p>{mode==='pattern'?'Standard weekly pattern':shortDate(sheet.monday)+' – '+shortDate(addDays(sheet.monday,6))}</p>
    <div className="tt-print-days">{sheet.days.map((day,index)=><section key={day.key}>
     <h3>{names[index]}{mode==='dated'?' · '+shortDate(day.key):''}</h3>
     <table><tbody>{day.entries.length?day.entries.map(entry=><tr key={entry.id}><td>{entry.time}</td><td>{entry.items.length?entry.items.map(item=>item.label).join('; '):entry.title}</td></tr>):<tr><td colSpan={2}>Nothing scheduled</td></tr>}</tbody></table>
    </section>)}</div>
   </div>;
  })}
 </>;
}
