import {useState,useMemo} from 'react';
import {Checkbox,TextInput} from '../../ui/controls';
import {type PlannerData} from '../planner/planner-model';
import {type ReviewSummary} from '../flashcards/review-summary';
import {weeklySubjectAllocation} from './weekly-allocation';
export function WeeklyAllocation({data,review,date,nowMinute}:{data:PlannerData;review:ReviewSummary|undefined;date:string;nowMinute:number}){
 const [budget,setBudget]=useState('600'),[excluded,setExcluded]=useState<string[]>([]);
 const selected=data.subjects.filter(s=>!excluded.includes(s.id)).map(s=>s.id);
 const selection=JSON.stringify(selected);
 const allocation=useMemo(()=>{
  try{if(!budget.trim())return null;return weeklySubjectAllocation(data,review,date,nowMinute,Number(budget),JSON.parse(selection) as string[]);}
  catch{return null;}
 },[data,review,date,nowMinute,budget,selection]);
 return <section className="sl-card sl-stack" aria-label="Weekly subject allocation"><h4>Adaptive weekly subject allocation</h4>
  <p>Divide an additional study budget across your chosen subjects, using known review demand, classified weaknesses and approaching exams. Existing events, including supervised study and rest, remain untouched.</p>
  <TextInput label="Additional study minutes over the next seven days" type="number" min={0} max={10080} step={15} value={budget} onChange={event=>setBudget(event.target.value)}/>
  <details><summary>Choose included subjects ({selected.length})</summary>{data.subjects.map(s=><Checkbox key={s.id} label={s.name} checked={!excluded.includes(s.id)} onChange={checked=>setExcluded(old=>checked?old.filter(id=>id!==s.id):[...old,s.id])}/>)}</details>
  {allocation?<><p>{allocation.available} minutes allocated · {allocation.unallocated} requested minutes outside free planner windows.</p>
  <div className="sl-table-scroll" role="region" aria-label="Weekly subject time"><table className="sl-data-table"><thead><tr><th scope="col">Subject</th><th scope="col">Suggested time</th><th scope="col">Known due review</th><th scope="col">Next exam</th></tr></thead><tbody>{allocation.rows.map(row=><tr key={row.id}><th scope="row">{row.name}</th><td>{Math.floor(row.minutes/60)}h {row.minutes%60}m</td><td>{review?.status==='ready'?Math.ceil(row.dueMinutes)+'m estimated':'Unknown'}</td><td>{row.days===null?'Not recorded':row.days+' days'}</td></tr>)}</tbody></table></div></>:<p>Choose subjects and a valid study budget.</p>}
  <p className="sl-help">Thirty percent of the available budget is allocated equally; the remainder is weighted by known study needs. No grade prediction is used. This is a time-allocation preview, not automatic booking or a promise that all free time should be used for study.</p>
 </section>;
}
