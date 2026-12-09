import {useState} from 'react';
import {Button,Checkbox,SelectField} from '../../ui/controls';
import {weekdays,type PlannerData} from './planner-model';
import type {SavePlanner} from './PlannerWorkspace';
import {schoolSyncFingerprint} from './school-schedule-sync';

export function SchoolPeriods({data,save}:{data:PlannerData;save:SavePlanner|undefined}){
 const school=data.schoolPeriods;
 const [subject,setSubject]=useState('');
 if(!school)return null;
 const dayKeys=Object.keys(school.periods).map(Number).sort((a,b)=>a-b);
 const canonical=dayKeys.reduce((best,d)=>school.periods[d]!.length>school.periods[best]!.length?d:best,dayKeys[0]!);
 const selected=subject==='__erase__'||school.subjects.some(s=>s.id===subject);
 const names=new Map(data.subjects.map(s=>[s.id,s.name]));
 return <details className="sl-card sl-disclosure"><summary>School period timetable · {school.name}</summary><div className="sl-stack">
 {school.assignments===null?<p role="status">Saved period assignments need recovery before editing. Existing timetable events have not been changed.</p>:<>
 {data.schoolSync&&(data.schoolSync.pending||data.schoolSync.matches.length>0)&&<section className="sl-card sl-stack"><h4>Match an existing timetable to your school</h4>
  <p>{data.schoolSync.matches.length} existing event{data.schoolSync.matches.length===1?'':'s'} can be matched without changing any times or IDs.</p>
  {data.schoolSync.matches.length>0&&<ul>{data.schoolSync.matches.map(m=><li key={m.eventId}>{m.name} · {m.kind==='class'?'School period':'School preset'}</li>)}</ul>}
  {data.schoolSync.unmatchedClasses>0&&<p>{data.schoolSync.unmatchedClasses} class series will remain freeform because they cannot be matched exactly without splitting, merging or overwriting another event.</p>}
  {save&&<Button onClick={()=>{const sync=data.schoolSync;if(sync&&window.confirm('Match the listed events to the school timetable? No times, event IDs or slot IDs will change.'))void save({kind:'sync-school-schedule',fingerprint:schoolSyncFingerprint(sync)});}}>{data.schoolSync.matches.length?'Apply school matches':'Acknowledge school timetable review'}</Button>}
 </section>}
 <p className="sl-help">Pick a class and select a period. Selecting the same class again clears it. Adjacent periods combine into a double or triple; repeated times share one recurring slot.</p>
 {save&&<SelectField label="Class to assign" value={selected?subject:''} options={[{id:'',label:'Choose a class'},{id:'__erase__',label:'Eraser'},...school.subjects.map(s=>({id:s.id,label:s.name}))]} onChange={setSubject}/>}
 <div style={{overflowX:'auto'}}><table><thead><tr><th>Period</th>{dayKeys.map(day=><th key={day}>{weekdays[day]}</th>)}</tr></thead><tbody>
 {school.periods[canonical]!.map(row=><tr key={row.id}><th scope="row">{row.label}<div className="sl-help">{row.start}–{row.end}</div></th>{dayKeys.map(day=>{
  const available=school.periods[day]!.find(p=>p.id===row.id);
  const assigned=school.assignments?.[String(day)]?.[row.id],name=assigned?names.get(assigned)??'Previous class':'Unassigned';
  return <td key={day}>{!available?'—':available.kind!=='period'?'':save?<Button size="sm" variant="outline" disabled={!selected} onClick={()=>void save({kind:'set-school-period',day,periodId:row.id,subjectId:subject==='__erase__'?null:subject})}>{weekdays[day]} {row.label}: {name}</Button>:name}</td>;
 })}</tr>)}
 </tbody></table></div>
 {!school.subjects.length&&<p>Add a subject in Planner settings before assigning classes.</p>}
 </>}
 <h4>School preset events</h4>
 {(data.schoolPresets??[]).map(preset=>{
  const days=[...new Set(preset.slots.flatMap(s=>s.days))].sort((a,b)=>a-b),enabled=preset.enabledDays;
  return <section className="sl-card sl-stack" key={preset.id}><strong>{preset.name}</strong><p>{preset.slots.map(s=>s.days.map(d=>weekdays[d]).join('/')+' '+s.start+'–'+s.end).join(' · ')}</p>
  {enabled===null?<p role="status">This preset needs recovery.</p>:save?<><Checkbox label={'Enable all '+preset.name+' days'} checked={days.every(d=>enabled.includes(d))} onChange={checked=>{if(checked||window.confirm('Remove this preset from all days? Existing study logs stay unchanged.'))void save({kind:'set-school-preset',presetId:preset.id,days:checked?days:[]});}}/>
  {days.map(day=><Checkbox key={day} label={preset.name+' · '+weekdays[day]} checked={enabled.includes(day)} onChange={checked=>void save({kind:'set-school-preset',presetId:preset.id,days:checked?[...enabled,day]:enabled.filter(d=>d!==day)})}/>)}</>:<p>{enabled.length?enabled.map(d=>weekdays[d]).join(', '):'Not enabled'}</p>}
  </section>;
 })}
 <p className="sl-help">Conflicting freeform events must be reviewed before a change can be saved.</p>
 </div></details>;
}
