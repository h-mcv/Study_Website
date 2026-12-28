import {useState,type CSSProperties} from 'react';
import {Button,SelectField} from '../../ui/controls';
import {timeLabel,type Segment} from './planner-model';
import {timetableBoundaries,timetableGroups,timetableLanes,timetableSegmentKey,validTimetableColor,type TimetableDay,type TimetableStyle} from './timetable-layout';
import './timetable-visual.css';

const fallback:Record<string,string>={class:'#335CFF',study:'#2D9B6C',activity:'#8B5CF6',sleep:'#64748B',meal:'#FFC53D',travel:'#8B8D98'};
function eventColor(slot:Segment,style:TimetableStyle,accent:string){
 return style==='monochrome'?accent:slot.event.color??(slot.event.supervised?'#1F8A7A':fallback[slot.event.type]??'#64748B');
}
const vars=(color:string):CSSProperties=>({'--planner-event-color':color} as CSSProperties);
type Props={days:TimetableDay[];style:TimetableStyle;accent:string;onSelect:(day:TimetableDay,slot:Segment)=>void};
function EventChip({day,slot,style,accent,onSelect,position}:{day:TimetableDay;slot:Segment;style:TimetableStyle;accent:string;onSelect:Props['onSelect'];position?:CSSProperties}){
 const label=timeLabel(slot.start)+' to '+timeLabel(slot.end)+' · '+slot.title+(slot.skipped?' (skipped)':'');
 return <Button variant="outline" size="sm" className="sl-planner-event-chip" data-skipped={slot.skipped} data-layout={style} style={{...vars(eventColor(slot,style,accent)),...position}} title={day.label+' · '+label} aria-label={'View timetable details: '+day.label+' · '+label} onClick={()=>onSelect(day,slot)}>{style==='gantt'?(slot.end-slot.start>72?slot.title:''):label}</Button>;
}
function TimeGrid({days,style,accent,onSelect,horizontal=false}:Props&{horizontal?:boolean}){
 if(horizontal)return <div className="sl-planner-visual-scroll"><div className="sl-planner-gantt">
 <div className="sl-planner-gantt-row"><span>Time</span><div className="sl-planner-gantt-scale">{Array.from({length:8},(_,i)=><span key={i}>{timeLabel(i*180)}</span>)}</div></div>
 {days.map(day=>{const layout=timetableLanes(day.slots);return <div className="sl-planner-gantt-row" key={day.key}><strong>{day.label}</strong><div className="sl-planner-gantt-track" style={{height:Math.max(46,layout.lanes*36)+'px'}}>{layout.placements.map(({slot,lane})=><EventChip key={timetableSegmentKey(day,slot)} day={day} slot={slot} style={style} accent={accent} onSelect={onSelect} position={{position:'absolute',left:(slot.start/1440*100)+'%',width:((slot.end-slot.start)/1440*100)+'%',top:lane*36+'px',height:'34px'}}/>)}</div></div>;})}
 </div></div>;
 const hours=timetableBoundaries(days,false),start=hours[0]??480,end=hours.at(-1)??1020,scale=0.8,height=Math.max(48,(end-start)*scale);
 return <div className="sl-planner-visual-scroll"><div className="sl-planner-grid" style={{gridTemplateColumns:'56px repeat('+days.length+', minmax(124px, 1fr))'}}>
 <div className="sl-planner-visual-head">Time</div>{days.map(day=><div key={day.key} className="sl-planner-visual-head">{day.label}</div>)}
 <div className="sl-planner-time-track" style={{height}}>{hours.slice(0,-1).map(hour=><span key={hour} style={{position:'absolute',top:(hour-start)*scale+'px'}}>{timeLabel(hour)}</span>)}</div>
 {days.map(day=>{const layout=timetableLanes(day.slots);return <div key={day.key} className="sl-planner-vertical-track" style={{height}}>{layout.placements.map(({slot,lane})=><EventChip key={timetableSegmentKey(day,slot)} day={day} slot={slot} style={style} accent={accent} onSelect={onSelect} position={{position:'absolute',top:(slot.start-start)*scale+'px',height:Math.max(3,(slot.end-slot.start)*scale-1)+'px',left:(lane/layout.lanes*100)+'%',width:(100/layout.lanes)+'%'}}/>)}</div>;})}
 </div></div>;
}
function TableLayout({days,style,accent,onSelect}:Props){
 const hours=timetableBoundaries(days,style==='periods');
 return <div className="sl-planner-visual-scroll"><table className="sl-planner-visual-table"><thead><tr><th>Time</th>{days.map(day=><th key={day.key}>{day.label}</th>)}</tr></thead><tbody>{hours.slice(0,-1).map((start,index)=>{const end=hours[index+1]!;return <tr key={start}><th scope="row">{style==='periods'?'P'+(index+1)+' · ':''}{timeLabel(start)}</th>{days.map(day=><td key={day.key}>{day.slots.filter(s=>s.start<end&&s.end>start).map(slot=>slot.start>=start?<EventChip key={timetableSegmentKey(day,slot)} day={day} slot={slot} style={style} accent={accent} onSelect={onSelect}/>:<span key={timetableSegmentKey(day,slot)} className="sl-planner-continuation" style={vars(eventColor(slot,style,accent))} aria-label={slot.title+' continues'}>↳</span>)}</td>)}</tr>;})}</tbody></table></div>;
}
function ClockLayout({days,style,accent,onSelect}:Props){
 return <div className="sl-planner-clock-grid">{days.map(day=>{const layout=timetableLanes(day.slots);return <article className="sl-card sl-stack" key={day.key}><h4>{day.label} · 24-hour clock</h4>
 <svg viewBox="0 0 160 160" aria-hidden="true" className="sl-planner-clock-face"><circle cx="80" cy="80" r="63" fill="none" stroke="var(--sl-border)" strokeWidth="15"/>
 {layout.placements.map(({slot,lane})=><circle key={timetableSegmentKey(day,slot)} cx="80" cy="80" r={63-lane*Math.min(10,45/layout.lanes)} fill="none" stroke={eventColor(slot,style,accent)} strokeOpacity={slot.skipped?0.35:1} strokeWidth={Math.min(14,48/layout.lanes)} pathLength="1440" strokeDasharray={(slot.end-slot.start)+' '+(1440-slot.end+slot.start)} strokeDashoffset={-slot.start} transform="rotate(-90 80 80)"/>)}
 <text x="80" y="12" textAnchor="middle" fill="currentColor" fontSize="10">00</text><text x="148" y="83" textAnchor="middle" fill="currentColor" fontSize="10">06</text><text x="80" y="155" textAnchor="middle" fill="currentColor" fontSize="10">12</text><text x="12" y="83" textAnchor="middle" fill="currentColor" fontSize="10">18</text></svg>
 {day.slots.map(slot=><EventChip key={timetableSegmentKey(day,slot)} day={day} slot={slot} style={style} accent={accent} onSelect={onSelect}/>)}</article>;})}</div>;
}
export function TimetableVisual(props:Props){
 const [dayKey,setDayKey]=useState('');
 const {days,style,onSelect}=props,accent=validTimetableColor(props.accent)?props.accent:'#E93D82';
 if(!days.length)return null;
 const normalized={...props,accent};
 const selected=days.find(day=>day.key===dayKey)??days[0]!;
 return <section className="sl-planner-visual sl-ui sl-stack" aria-label="Visual timetable">
 <h4>Visual timetable</h4>
 {style==='table'||style==='periods'?<TableLayout {...normalized}/>:style==='gantt'?<TimeGrid {...normalized} horizontal/>:style==='clock'?<ClockLayout {...normalized}/>:style==='day'?<>
 {days.length>1&&<SelectField label="Visual timetable day" value={selected.key} options={days.map(day=>({id:day.key,label:day.label}))} onChange={setDayKey}/>}
 <TimeGrid {...normalized} days={[selected]} style="boxes"/>
 </>:style==='subject'?<div className="sl-planner-clock-grid">{timetableGroups(days).map(group=><article className="sl-card sl-stack" key={group.items[0]?timetableSegmentKey(group.items[0].day,group.items[0].slot):group.name}><h4>{group.name} · weekly entries</h4>{group.items.map(({day,slot})=><div key={timetableSegmentKey(day,slot)} className="sl-stack"><span>{day.label}</span><EventChip day={day} slot={slot} style={style} accent={accent} onSelect={onSelect}/></div>)}</article>)}</div>:style==='agenda'?<div className="sl-planner-clock-grid">{days.map(day=><article className="sl-card sl-stack" key={day.key}><h4>{day.label} · agenda</h4>{day.slots.map(slot=><EventChip key={timetableSegmentKey(day,slot)} day={day} slot={slot} style={style} accent={accent} onSelect={onSelect}/>)}</article>)}</div>:<TimeGrid {...normalized}/>}
 <p className="sl-help">Select an event to open its accessible details and actions. Overlapping events have separate lanes in grid and timeline views.</p>
 </section>;
}
