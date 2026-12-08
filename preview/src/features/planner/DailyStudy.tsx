import { useState, type FormEvent } from 'react';
import { dateKey } from '../../../../study-prep/model.js';
import { Button, Checkbox, SelectField, TextInput } from '../../ui/controls';
import { dailyStudyWindows, recommendDailyStudy } from './daily-study';
import { dayLabel, readTime, timeLabel, type PlannerData } from './planner-model';
import '../../ui/tokens.css';

const dublinClock=new Intl.DateTimeFormat('sv-SE',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Europe/Dublin'});
const minuteNow=(now:Date)=>readTime(dublinClock.format(now))??1440;
type Result=ReturnType<typeof recommendDailyStudy>;
export function DailyStudy({data,open}:{data:PlannerData;open:(view:'Tasks and study plan'|'Focus timer')=>void}){
 const now=new Date(),date=dateKey(now),nowMinute=minuteNow(now);
 const windows=dailyStudyWindows(data,date,nowMinute);
 const [windowKey,setWindowKey]=useState('');
 const selected=windows.find(w=>windowKey===String(w.end))??windows[0];
 const [priority,setPriority]=useState('');
 const [examRevision,setExamRevision]=useState(true);
 const [result,setResult]=useState<{data:PlannerData;date:string;plan:Result}|null>(null);
 const [error,setError]=useState('');
 const clear=()=>{setResult(null);setError('');};
 function build(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const fields=new FormData(event.currentTarget);
  const current=new Date(),currentDate=dateKey(current),minute=minuteNow(current);
  try{
   if(!selected||date!==currentDate)throw Error('The date or available window changed. Review your availability.');
   const plan=recommendDailyStudy(data,{date,nowMinute:minute,start:Math.max(minute,selected.start),end:selected.end,minutes:Number(fields.get('minutes')),blockMinutes:Number(fields.get('block')),breakMinutes:Number(fields.get('break')),prioritySubject:priority,includeExamRevision:examRevision});
   setResult({data,date,plan});setError('');
  }catch(reason){setResult(null);setError(reason instanceof Error?reason.message:'Unable to recommend a session.');}
 }
 const plan=result?.data===data&&result.date===date?result.plan:null;
 return <section className="sl-ui sl-tool sl-stack" aria-label="Daily study recommendations">
  <h3>What should I study today?</h3>
  <p>{dayLabel(date,'full')} · Ireland time</p>
  <p>Use your actual planner tasks and upcoming exams to suggest a realistic session. This preview does not yet read flashcard due counts, mastery or marked exam results, so it does not infer weaknesses from missing evidence.</p>
  {!selected?<p role="status">No free study window remains in today's planner. Keep your commitments and rest, or review the timetable.</p>:<form className="planner-form sl-stack" onSubmit={build} onChange={clear}>
   <SelectField label="Available study window" options={windows.map(w=>({id:String(w.end),label:timeLabel(w.start)+'–'+timeLabel(w.end)}))} value={String(selected.end)} onChange={value=>{setWindowKey(value);clear();}}/>
   <div className="planner-fields">
    <TextInput name="minutes" label="Session time including breaks (minutes)" type="number" min={5} max={480} defaultValue={60} required/>
    <TextInput name="block" label="Maximum study block (minutes)" type="number" min={5} max={90} defaultValue={25} required/>
    <TextInput name="break" label="Break between blocks (minutes)" type="number" min={0} max={30} defaultValue={5} required/>
   </div>
   <SelectField label="Prioritise a subject" options={[{id:'',label:'No additional priority'},...data.subjects.map(s=>({id:s.id,label:s.name}))]} value={data.subjects.some(s=>s.id===priority)?priority:''} onChange={value=>{setPriority(value);clear();}}/>
   <Checkbox label="Include optional revision for exams in the next 14 days" checked={examRevision} onChange={value=>{setExamRevision(value);clear();}}/>
   <Button type="submit">Recommend study session</Button>
  </form>}
  {error&&<p role="alert">{error}</p>}
  {result&&!plan&&<p role="status">Your planner changed. Generate a fresh recommendation.</p>}
  {plan&&<section className="sl-card sl-stack" aria-label="Recommended session">
   <h4>Recommended session</h4>
   <p>{plan.studyMinutes} study minutes · {plan.breakMinutes} break minutes · {plan.unusedMinutes} unused minutes</p>
   <progress className="sl-progress" aria-label="Study time allocated" value={plan.studyMinutes} max={plan.availableMinutes}/>
   {!plan.blocks.length?<p>No estimated activities to recommend in this window. Add tasks with time estimates or upcoming personal exams.</p>:<ol className="planner-list">{plan.blocks.map((block,i)=><li key={JSON.stringify([block.id,i])}>
    <strong>{block.title}</strong><span>{timeLabel(block.start)}–{timeLabel(block.end)} · {block.minutes} min · {block.subject}</span>
    <ul>{block.reasons.map(reason=><li key={reason}>{reason}</li>)}</ul>
   </li>)}</ol>}
   {plan.essentialMinutesUnscheduled>0&&<p>Due or overdue work still needs {plan.essentialMinutesUnscheduled} minutes. Consider reviewing deadlines and asking for support rather than cutting rest.</p>}
   {plan.unfinished.length>0&&<details><summary>Work not included in this session ({plan.unfinished.length})</summary><ul>{plan.unfinished.map(item=><li key={item.id}>{item.title} · {item.minutes} min remaining{item.source==='exam'?' (optional revision)':''}</li>)}</ul></details>}
   {plan.unestimated.length>0&&<details><summary>Tasks missing a positive time estimate ({plan.unestimated.length})</summary><ul>{plan.unestimated.map((title,i)=><li key={i}>{title}</li>)}</ul></details>}
   <p className="sl-help">Suggestions are not booked automatically. Fixed and supervised sessions remain untouched; only one currently free window is used. Exam revision is a heuristic allowance, not a mastery judgement.</p>
   <div className="sl-row"><Button variant="outline" onClick={()=>open('Tasks and study plan')}>Review tasks</Button><Button variant="outline" onClick={()=>open('Focus timer')}>Open focus timer</Button></div>
  </section>}
 </section>;
}
