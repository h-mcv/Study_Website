import {useMemo,useState} from 'react';
import {NativeButton} from '../../ui/native-controls';
import {LegacyDialog} from '../../parity/LegacyDialog';
import {LegacyWeekGrid} from '../../parity/LegacyDashboard';
import {type LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {readPlannerData} from '../planner/backup-planner';
import {addDays,dayLabel,timeLabel,type Segment} from '../planner/planner-model';
import {examScheduleBounds,examScheduleDays} from './exam-schedule-model';
import {examPoints} from './exam-points-model';
import {ExamPointsSummary} from './ExamPointsSummary';
import {variant} from '../../site';

export function ExamSchedule({snapshot,examId,close,onEdit,onAddStudy}:{snapshot:LegacyStudySnapshot;examId:string;close:()=>void;onEdit?:()=>void;onAddStudy?:()=>void}){
 const data=useMemo(()=>readPlannerData(snapshot),[snapshot]);
 const points=variant==='lc'?examPoints(snapshot,examId):null;
 const exam=data.exams.find(item=>item.id===examId),bounds=exam&&examScheduleBounds(exam);
 const [week,setWeek]=useState(bounds?.first??'');
 const [selected,setSelected]=useState<Segment|null>(null);
 const current=bounds?(week<bounds.first?bounds.first:week>bounds.last?bounds.last:week):'';
 const days=exam&&bounds?examScheduleDays(data,exam,current):[];
 // An exam schedule is its own calendar, not the ordinary weekly timetable.
 const display={...data,timetableStyle:'boxes' as const,holidays:[],tasks:[],reminders:[]};
 function move(amount:number){setSelected(null);setWeek(addDays(current,amount));}
 return <LegacyDialog wide label={exam?.name??'Exam timetable'} close={close}>
  <div className="sl-stack parity-dashboard">
   <h2>{exam?.name??'Exam timetable'}</h2>
   {points&&<ExamPointsSummary result={points}/>}
   {exam&&bounds&&days.length?<><div className="weekbar"><span>{dayLabel(exam.start!)} – {dayLabel(exam.end!)}</span><div className="toolbar">
    <NativeButton type="button" className="button icon" aria-label="Previous exam week" disabled={current<=bounds.first} onClick={()=>move(-7)}>‹</NativeButton>
    <span>{dayLabel(current)} – {dayLabel(addDays(current,6))}</span>
    <NativeButton type="button" className="button icon" aria-label="Next exam week" disabled={current>=bounds.last} onClick={()=>move(7)}>›</NativeButton>
   </div></div>
   <div className="timeline-card"><LegacyWeekGrid data={display} days={days} onOpen={(_,slot)=>setSelected(slot)}/></div>
   <p className="sl-help">Only exam sittings and timetable events linked to this period are shown. Select a block for details.</p>
   {selected&&<section className="sl-card sl-stack" aria-label="Selected exam timetable block"><strong>{selected.title}</strong><span>{dayLabel(selected.sourceDate,'full')} · {timeLabel(selected.start)} – {timeLabel(selected.end)}</span>{selected.event.notes&&<p>{selected.event.notes}</p>}</section>}
   <div className="study-actions">{onEdit&&<NativeButton type="button" onClick={onEdit}>Edit exam details</NativeButton>}{onAddStudy&&<NativeButton type="button" onClick={onAddStudy}>Add supervised study to this period</NativeButton>}</div>
   </>:<p>The saved exam dates need review before a timetable can be displayed.</p>}
   <NativeButton type="button" onClick={close}>Close exam timetable</NativeButton>
  </div>
 </LegacyDialog>;
}
