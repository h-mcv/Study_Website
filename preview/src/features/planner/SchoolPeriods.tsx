import {useState} from 'react';
import {Button,SelectField} from '../../ui/controls';
import {weekdays,type PlannerData} from './planner-model';
import type {SavePlanner} from './PlannerWorkspace';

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
 <p className="sl-help">Conflicting freeform events must be reviewed before a change can be saved.</p>
 </div></details>;
}
