// Original dashboard layout with existing typed planner read/commit services.
import {useContext,useEffect,useRef,useState,type CSSProperties} from 'react';
import {NativeButton} from '../ui/native-controls';
import {ParityContext} from './presentation';
import {calendarSegments,holidayOn} from '../features/planner/planner-calendar';
import {studyStreak,workloadSummary,weekBreakdown} from '../features/planner/planner-summary';
import {addDays,dayLabel,timeLabel,weekday,type PlannerData,type Segment} from '../features/planner/planner-model';
import {timetableLanes,timetableSegmentKey,validTimetableColor,type TimetableDay} from '../features/planner/timetable-layout';
import {dateKey} from '../features/exam-prep/prep-model';
import {TimetableVisual} from '../features/planner/TimetableVisual';
import {SelfStudyAutomation} from '../features/planner/SelfStudyAutomation';
import type {SavePlanner} from '../features/planner/PlannerWorkspace';
const categories={class:'#335CFF',study:'#2D9B6C',activity:'#E38A27',sleep:'#746B91',meal:'#FFC53D',travel:'#8B8D98',free:'#D1D0E0',examSitting:'#E75866'};
const icons:Record<string,string>={class:'◫',activity:'◌',sleep:'☾',meal:'◒',study:'✦',travel:'✈',examSitting:'📝'};
const names=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const mins=(v:number)=>Math.floor(v/60)+'h '+v%60+'m';
const shortDate=(date:string)=>new Intl.DateTimeFormat('en-IE',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(date+'T00:00:00Z'));
function daysFor(data:PlannerData,week:string,count=7){return Array.from({length:count},(_,index)=>{const date=addDays(week,index);return {date,key:date,label:names[weekday(date)]+' '+shortDate(date),slots:calendarSegments(data,date)};});}
function contrast(color:string){if(!validTimetableColor(color))return '#fff';const rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));return ((rgb[0]??0)*299+(rgb[1]??0)*587+(rgb[2]??0)*114)/1000>155?'#222238':'#fff';}
export function LegacyWeekGrid({data,days,onOpen}:{data:PlannerData;days:ReturnType<typeof daysFor>;onOpen:(day:TimetableDay,slot:Segment)=>void}){
 const ref=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(ref.current)ref.current.scrollTop=6*36;},[]);
 const style=data.timetableStyle??'boxes';
 if(!['boxes','outline','monochrome'].includes(style))return <TimetableVisual days={days} style={style} accent={data.timetableAccent??'#E93D82'} onSelect={onOpen}/>;
 const hours=Array.from({length:25},(_,hour)=>hour);
 const lines=(labels:boolean)=>hours.map(hour=><div key={hour} className={'hour-line'+(hour===24?' end-day':'')} style={{top:hour*36}}>{labels&&<span className="hour-label">{timeLabel(hour%24*60)}</span>}</div>);
 return <div ref={ref} className="timetable-scroll dashboard" aria-label="Weekly schedule"><div className="timetable-grid" style={{'--table-height':'864px'} as CSSProperties}>
 <div className="timetable-head time-head"/>{days.map(day=>{const off=holidayOn(data,day.date);return <div key={day.key} className={'timetable-head day-head'+(day.date===dateKey()?' today':'')+(off?.kind==='holiday'?' holiday':off?' dayoff':'')}><div className="dow">{names[weekday(day.date)]}</div><div className="date">{Number(day.date.slice(-2))}</div></div>;})}
 <div className="time-body">{lines(true)}</div>{days.map(day=>{const off=holidayOn(data,day.date),layout=timetableLanes(day.slots);return <div key={day.key} className={'day-body'+(off?.kind==='holiday'?' holiday':off?' dayoff':'')}>{lines(false)}{layout.placements.map(({slot,lane})=>{
 const e=slot.event,height=(slot.end-slot.start)*.6,raw=style==='monochrome'?data.timetableAccent:e.color??(e.supervised?'#1F8A7A':categories[e.type as keyof typeof categories]);
 const color=validTimetableColor(raw)?raw:categories.class;
 const due=e.subjectId?data.tasks.filter(task=>!task.done&&task.subjectId===e.subjectId&&task.due===day.date).length:0;
 const important=e.type!=='sleep'&&e.type!=='study'&&(data.reminders??[]).some(r=>r.eventId===e.id&&r.date===day.date&&r.important&&!r.dismissed);
 return <NativeButton type="button" className={'event-block '+e.type+(style==='outline'?' variant-outline':'')} key={timetableSegmentKey(day,slot)} data-skipped={slot.skipped} title={slot.title+' · '+timeLabel(slot.start)+' – '+timeLabel(slot.end)} aria-label={'View timetable details: '+slot.title+' · '+timeLabel(slot.start)+' – '+timeLabel(slot.end)} onClick={()=>onOpen(day,slot)} style={{top:slot.start*.6,height,left:'calc('+lane/layout.lanes*100+'% + 2px)',width:'calc('+100/layout.lanes+'% - 4px)',background:style==='outline'?'color-mix(in srgb, '+color+' 16%, var(--surface))':color,color:style==='outline'?'var(--text)':contrast(color),...(style==='outline'?{borderColor:color}:{}),padding:height<15?0:'2px 4px'}}>
 {height<15?<span className="event-name event-icon-only">{icons[e.type]??'·'}</span>:<><span className="event-name"><span className="event-icon">{icons[e.type]??'·'}</span>{slot.title}{important&&<b className="due-badge important-badge">❗</b>}{due>0&&<b className="due-badge">{due}</b>}</span>{height>34&&<span className="event-time">{timeLabel(slot.start)} – {timeLabel(slot.end)}</span>}</>}
 </NativeButton>;
 })}</div>;})}</div></div>;
}
type Props={data:PlannerData;save:SavePlanner|undefined;refreshProposal:()=>Promise<boolean>;openRecommended:()=>void;openCalendar:(date:string)=>void};
export function LegacyDashboard({data,save,refreshProposal,openRecommended,openCalendar}:Props){
 const identity=useContext(ParityContext)?.identity;
 const today=dateKey(),monday=addDays(today,-weekday(today));
 const [week,setWeek]=useState(monday),[zoom,setZoom]=useState(false),[proposalOpen,setProposalOpen]=useState(false);
 const [selected,setSelected]=useState<{day:TimetableDay;slot:Segment}|null>(null);
 const [refreshing,setRefreshing]=useState(false),[status,setStatus]=useState('');
 const days=daysFor(data,week),streak=studyStreak(data,today),workload=workloadSummary(data,today),breakdown=weekBreakdown(data,week);
 const total=breakdown.totals;
 const values=[{label:'Class',n:total.class,color:categories.class},{label:'Study',n:total.supervised+total.selfStudy,color:categories.study},{label:'Activities',n:total.activity+total.travel+total.other+total.exam,color:categories.activity},{label:'Sleep',n:total.sleep,color:categories.sleep},{label:'Free',n:breakdown.free,color:categories.free}];
 const sum=values.reduce((n,x)=>n+x.n,0);
 let start=0;const segments=values.filter(x=>x.n>0).map(x=>{const end=start+x.n/Math.max(1,sum)*100;const part=x.color+' '+start+'% '+end+'%';start=end;return part;});
 const hour=new Date().getHours(),greeting=hour<12?'Good morning':hour<18?'Good afternoon':'Good evening';
 const cushion=workload.kind==='overbooked'?'bad':workload.kind==='tight'?'tight':'good';
 const cushionLabel=workload.kind==='overbooked'?'Overbooked':workload.kind==='tight'?'Tight':workload.kind==='clear'?'Clear':'On track';
 const detail=workload.minutes===null?'No study-time estimates due.':workload.minutes<0?mins(-workload.minutes)+' short before a deadline':workload.kind==='tight'?'Only '+mins(workload.minutes)+' at the tightest point':mins(workload.minutes)+' minimum cushion';
 return <div className="parity-landing parity-dashboard">
 <div className="page-header"><div><h1>{greeting}, {identity?.firstName||'there'}</h1><p className="muted">Here's how your week is shaping up.</p></div><div className="toolbar"><NativeButton type="button" className="button" disabled={refreshing} onClick={async()=>{setProposalOpen(true);setRefreshing(true);try{setStatus(await refreshProposal()?'Weekly proposal refreshed. Review it before applying changes.':'Could not refresh the current revision.');}finally{setRefreshing(false);}}}>↻ Refresh self-study plan</NativeButton></div></div>
 <div className="stats">
 <div className="card stat"><span className="label">Study streak 🔥</span><span className="value">{streak?streak.current+' day'+(streak.current===1?'':'s'):'—'}</span><span className="detail">{streak?(streak.current?'Best: '+streak.best+' day'+(streak.best===1?'':'s'):'Log a session today to start one'):'Saved study history needs review.'}</span></div>
 <div className={'card stat cushion-'+cushion}><span className="label">Workload check</span><span className="value">{cushionLabel}</span><span className="detail">{detail}</span></div>
 <div className="card stat pie-tile"><span className="label">Week breakdown</span><div className="pie-container"><div className="pie-chart" role="img" aria-label="Week time breakdown" style={{background:'conic-gradient('+segments.join(',')+')'}}/><div className="pie-legend">{values.map(item=><span key={item.label}><i style={{background:item.color}}/> {item.label} ({Math.round(item.n/Math.max(1,sum)*100)}%) · {mins(item.n)}</span>)}</div></div></div>
 </div>
 <p><NativeButton type="button" className="button primary" onClick={openRecommended}>What should I study today?</NativeButton></p>
 <section className="card timeline-card" aria-label="This week"><div className="weekbar"><h2>This week</h2><div className="row"><div className="toolbar"><NativeButton type="button" className="button icon" aria-label="Previous week" onClick={()=>setWeek(w=>addDays(w,-7))}>‹</NativeButton><NativeButton type="button" className="button" onClick={()=>setWeek(monday)}>Today</NativeButton><NativeButton type="button" className="button icon" aria-label="Next week" onClick={()=>setWeek(w=>addDays(w,7))}>›</NativeButton><span className="view-range">{shortDate(week)} – {shortDate(addDays(week,6))}</span></div><NativeButton type="button" className="button icon" aria-label={zoom?'Zoom in':'Zoom out'} onClick={()=>setZoom(v=>!v)}>{zoom?'⊕':'⊖'}</NativeButton></div></div>
 {zoom?<div className="mw-overview">{daysFor(data,week,28).map(day=>{const classes=day.slots.filter(s=>s.event.type==='class').length,study=day.slots.filter(s=>s.event.type==='study').reduce((n,s)=>n+s.end-s.start,0),holiday=holidayOn(data,day.date),exams=data.exams.filter(e=>e.sittings.some(s=>s.date===day.date));return <div key={day.key} className={'mw-day-row'+(day.date===today?' today':'')+(holiday?' off':'')}><div className="mw-day-date"><strong>{names[weekday(day.date)]}</strong><span className="small">{shortDate(day.date)}</span></div><div className="mw-day-summary">{holiday&&<span className="pill">{holiday.name}</span>}{exams.map(e=><span key={e.id} className="pill attention">{e.name}</span>)}{classes>0&&<span className="small">{classes} class{classes===1?'':'es'}</span>}{study>0&&<span className="small">{mins(study)} study</span>}{!holiday&&!classes&&!study&&!exams.length&&<span className="small">Nothing scheduled</span>}</div></div>;})}</div>:<><LegacyWeekGrid data={data} days={days} onOpen={(day,slot)=>setSelected({day,slot})}/><div className="legend">{[{label:'Class',color:categories.class},{label:'Activity',color:categories.activity},{label:'Sleep',color:categories.sleep},{label:'Meal',color:categories.meal},{label:'Study',color:categories.study}].map(item=><span key={item.label}><i style={{background:item.color}}/>{item.label}</span>)}<span>Click an event to see more.</span></div></>}
 </section>
 {selected&&<div className="parity-search" onKeyDown={e=>{if(e.key==='Escape')setSelected(null);}} onClick={e=>{if(e.target===e.currentTarget)setSelected(null);}}><section className="parity-search-panel" role="dialog" aria-modal="true" aria-label="Event details"><div className="page-header"><h2>{selected.slot.title}</h2><NativeButton type="button" className="button" onClick={()=>setSelected(null)}>Close</NativeButton></div><p>{selected.day.date?dayLabel(selected.day.date,'full'):selected.day.label} · {timeLabel(selected.slot.start)} – {timeLabel(selected.slot.end)}</p>{selected.slot.location&&<p>{selected.slot.location}</p>}{selected.slot.event.notes&&<p>{selected.slot.event.notes}</p>}<NativeButton type="button" className="button primary" onClick={()=>{const date=selected.day.date??today;setSelected(null);openCalendar(date);}}>Open event in planner</NativeButton></section></div>}
 {proposalOpen&&<div className="parity-proposal">{status&&<p role="status">{status}</p>}<SelfStudyAutomation data={data} save={save} refresh={refreshProposal}/></div>}
 </div>;
}
