import {useEffect,useMemo,useRef,useState,type CSSProperties} from 'react';
import {NativeButton} from '../../ui/native-controls';
import {type LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {readPlannerData} from '../planner/backup-planner';
import {addDays,timeLabel,weekday,type Segment} from '../planner/planner-model';
import {timetableSegmentKey} from '../planner/timetable-layout';
import {TimetableEventEditor,type TimetableEditor} from '../planner/TimetableEventEditor';
import type {SavePlanner} from '../planner/PlannerWorkspace';
import {AssessmentDialog} from './AssessmentDialog';
import {examScheduleBounds,examScheduleDays} from './exam-schedule-model';
import {examPoints} from './exam-points-model';
import {variant} from '../../site';
import {gradeLabel,todayInIreland} from './assessment-model';
import {assessmentContrast,assessmentDate,assessmentSubjectColor,assessmentTime,sittingPassed,type Assessment,type Sitting} from './legacy-assessment-display';

const dayNames=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const scale=.6;
function ExamGrid({snapshot,assessment,days,open}:{snapshot:LegacyStudySnapshot;assessment:Assessment;days:ReturnType<typeof examScheduleDays>;open:(segment:Segment,sitting?:Sitting)=>void}){
 const ref=useRef<HTMLDivElement>(null);
 // The dialog opens in its parent's effect, after this one; scrolling a closed dialog does nothing.
 useEffect(()=>{const frame=requestAnimationFrame(()=>{if(ref.current)ref.current.scrollTop=6*60*scale;});return()=>cancelAnimationFrame(frame);},[]);
 const today=todayInIreland();
 const out=(date:string)=>!assessment.start||!assessment.end||date<assessment.start||date>assessment.end;
 const hourLines=(withLabels:boolean)=>Array.from({length:25},(_,hour)=><div key={hour} className="hour-line" style={{top:hour*60*scale}}>{withLabels&&<span className="hour-label">{assessmentTime(hour*60)}</span>}</div>);
 return <div ref={ref} className="timetable-scroll exam" aria-label="Exam timetable"><div className="timetable-grid" style={{'--table-height':1440*scale+'px'} as CSSProperties}>
  <div className="timetable-head time-head"/>{days.map((day,index)=><div key={day.date} className={'timetable-head day-head'+(day.date===today?' today':'')+(out(day.date)?' dayoff':'')}><div className="dow">{dayNames[index]}</div><div className="date">{Number(day.date.slice(-2))}</div></div>)}
  <div className="time-body">{hourLines(true)}</div>{days.map(day=><div key={day.date} className={'day-body'+(out(day.date)?' dayoff':'')}>{hourLines(false)}{day.slots.map(slot=>{
   const exam=slot.event.type==='examSitting';
   const sitting=exam?assessment.sittings.find(s=>s.subjectId===slot.event.subjectId&&(s.date===day.date||s.officialSessions.some(p=>p.date===day.date))):undefined;
   const color=exam?assessmentSubjectColor(snapshot,slot.event.subjectId):'#2D9B6C';
   const height=(slot.end-slot.start)*scale;
   return <NativeButton type="button" className={'event-block '+slot.event.type} key={timetableSegmentKey(day,slot)}
    aria-label={slot.title+' · '+timeLabel(slot.start)+' – '+timeLabel(slot.end)}
    onClick={()=>open(slot,sitting)} style={{top:slot.start*scale,height,background:color,color:assessmentContrast(color)}}>
    {height<15?<span className="event-icon-only" aria-hidden="true">{exam?'📝':'✦'}</span>:<><span className="event-name">{slot.title}{sitting?.result?' ✓':''}</span>{height>34&&<span className="event-time">{assessmentTime(slot.start)} – {assessmentTime(slot.end)}{exam?' · tap for result':''}</span>}</>}
   </NativeButton>;
  })}</div>)}
 </div></div>;
}

export function LegacyAssessmentSchedule({snapshot,assessment,close,edit,addStudy,openResult,saveEvent}:{snapshot:LegacyStudySnapshot;assessment:Assessment;close:()=>void;edit?:()=>void;addStudy?:()=>void;saveEvent?:SavePlanner;openResult?:(sitting:Sitting)=>void}){
 const data=useMemo(()=>readPlannerData(snapshot),[snapshot]);
 const exam=data.exams.find(item=>item.id===assessment.id),bounds=exam&&examScheduleBounds(exam);
 const [week,setWeek]=useState(bounds?.first??'');
 const [results,setResults]=useState(false);
 const [eventEditor,setEventEditor]=useState<TimetableEditor|null>(null),[deleting,setDeleting]=useState(false),[eventMessage,setEventMessage]=useState('');
 const [event,setEvent]=useState<Segment|null>(null);
 const points=variant==='lc'?examPoints(snapshot,assessment.id):null;
 const current=bounds?(week<bounds.first?bounds.first:week>bounds.last?bounds.last:week):'';
 const days=exam&&bounds?examScheduleDays(data,exam,current):[];
 const notes=assessment.sittings.filter(s=>s.notes);
 const ready=points?.status==='ready';
 if(eventEditor&&saveEvent)return <TimetableEventEditor editor={eventEditor} data={data} save={async command=>{
  const saved=await saveEvent(command);
  if(saved&&command.kind==='save-event-series'){
   setEvent(null);
   if(command.event.date)setWeek(addDays(command.event.date,-weekday(command.event.date)));
  }
  return saved;
 }} close={()=>setEventEditor(null)}/>;
 if(event)return <AssessmentDialog title={event.title} close={deleting?()=>{}:close} wide actions={<>
  <NativeButton type="button" className="button" disabled={deleting} onClick={()=>{setEvent(null);setEventMessage('');}}>← Back</NativeButton>
  {saveEvent&&event.event.examPeriodId===assessment.id&&<><NativeButton type="button" className="button" disabled={deleting}
   onClick={()=>setEventEditor({segment:event,date:event.event.date??event.sourceDate,examPeriodId:assessment.id})}>Edit event</NativeButton>
   <NativeButton type="button" className="button ghost danger" disabled={deleting} onClick={async()=>{
    if(!window.confirm('Delete '+event.title+' from this exam period?'))return;
    setDeleting(true);setEventMessage('');
    try{if(await saveEvent({kind:'delete-event',id:event.eventId,examPeriodId:assessment.id}))setEvent(null);else setEventMessage('Deletion was not confirmed.');}
    catch{setEventMessage('Deletion was not confirmed.');}
    finally{setDeleting(false);}
   }}>Delete</NativeButton></>}
 </>}>
  <div className="event-detail"><div className="small">{assessmentDate(event.sourceDate)} · {assessmentTime(event.start)} – {assessmentTime(event.end)}</div>{event.event.notes&&<p>{event.event.notes}</p>}</div>
  {eventMessage&&<p role="status">{eventMessage}</p>}
 </AssessmentDialog>;

 if(results&&points)return <AssessmentDialog title={assessment.name+' results'} close={close} wide actions={<NativeButton type="button" className="button" onClick={()=>setResults(false)}>← Back</NativeButton>}>
  {ready?<div className="assessment-points-total"><span className="small">Total CAO points (best 6)</span><h2>{points.total}</h2></div>:<p className="small assessment-points-note">{points.status==='pending'?"Waiting for results — "+points.done+" of "+points.rows.length+" subjects entered so far. Your best six will count once everything's in.":'Review the recorded grades before calculating CAO points.'}</p>}
  <div className="list">{points.rows.map((row,index)=>{
   const sitting=assessment.sittings.find(s=>s.subjectId===row.id),result=sitting?.result;
   return <div className={'topic-row'+(row.counted?' counted':'')} key={row.id+'-'+index}><span>{row.name}{row.bonus&&<span className="small"> (+25 Maths bonus)</span>}</span><span className="small">{row.grade||(!result?'Not entered yet':gradeLabel(result).split(' · ')[0])} · {result&&typeof result.percent==='number'&&!result.percentUnknown?result.percent+'%':result?'Unknown %':'—'}{row.points!==null?' · '+row.points+' pts':''}{row.counted?' · counted':''}</span></div>;
  })}</div>
  {ready&&<p className="small assessment-topics">Only your six highest-scoring subjects count toward the total — the rest are shown for reference.</p>}
 </AssessmentDialog>;
 return <AssessmentDialog title={assessment.name} close={close} wide actions={<>
  {edit&&<NativeButton type="button" className="button ghost" onClick={edit}>Edit exam details</NativeButton>}
  {openResult&&assessment.sittings.filter(s=>s.editable&&!s.result&&sittingPassed(s)).map(s=><NativeButton key={s.key} type="button" className="button primary" onClick={()=>openResult(s)}>Submit grade: {s.subject}</NativeButton>)}
  {(saveEvent&&bounds||addStudy)&&<NativeButton type="button" className="button primary" onClick={()=>{
   if(saveEvent&&assessment.start)setEventEditor({date:assessment.start,type:'study',examPeriodId:assessment.id});
   else addStudy?.();
  }}>＋ Add to this period</NativeButton>}
 </>}>
  {points&&<NativeButton type="button" className={'button assessment-results-link '+(ready?'primary':'ghost')} onClick={()=>setResults(true)}>{ready?'See results — '+points.total+' CAO points':points.status==='pending'?'See results — waiting ('+points.done+'/'+points.rows.length+' in)':'See results — review grades'}</NativeButton>}
  {!!notes.length&&<section className="card side-note assessment-exam-notes"><h3>Exam notes</h3><div className="list">{notes.map(s=><div className="topic-row" key={s.key}><span>{s.subject}</span><span className="small">{s.notes}</span></div>)}</div></section>}
  {bounds&&days.length?<div className="parity-dashboard">
   <div className="weekbar"><span className="small">{assessmentDate(assessment.start,{day:'numeric',month:'short'})} – {assessmentDate(assessment.end,{day:'numeric',month:'short',year:'numeric'})}</span><div className="toolbar">
    <NativeButton type="button" className="button icon" aria-label="Previous week" disabled={current<=bounds.first} onClick={()=>setWeek(addDays(current,-7))}>‹</NativeButton>
    <NativeButton type="button" className="button icon" aria-label="Next week" disabled={current>=bounds.last} onClick={()=>setWeek(addDays(current,7))}>›</NativeButton>
   </div></div>
   <section className="card timeline-card assessment-exam-calendar"><ExamGrid snapshot={snapshot} assessment={assessment} days={days} open={(s,sitting)=>{
    if(!sitting){setEvent(s);return;}
    if(sittingPassed(sitting)){if(sitting.editable)openResult?.(sitting);}
    else edit?.();
   }}/></section>
   <div className="legend"><span><i style={{background:'#2D9B6C'}}/> Study</span><span>Tap ＋ to add an event in this period. Submit the subject grade when all of its papers have finished.</span></div>
  </div>:<p className="empty">The saved exam dates need review before a timetable can be displayed.</p>}
 </AssessmentDialog>;
}
