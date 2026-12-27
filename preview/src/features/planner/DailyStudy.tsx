import { useState, type FormEvent } from 'react';
import { dateKey } from '../exam-prep/prep-model.ts';
import { StudyTodayList } from '../exam-prep/StudyTodayList';
import { Button, Checkbox, SelectField, TextInput } from '../../ui/controls';
import type { ReviewSummary } from '../flashcards/review-summary';
import { workloadEstimate } from '../learning/review-workload';
import { WeeklyAllocation } from '../learning/WeeklyAllocation';
import { dailyStudyFingerprint,dailyStudyWindows, recommendDailyStudy,type DailyStudyOptions } from './daily-study';
import { dayLabel, readTime, timeLabel, type PlannerData } from './planner-model';
import '../../ui/tokens.css';
import type {SavePlanner} from './PlannerWorkspace';

const dublinClock=new Intl.DateTimeFormat('sv-SE',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Europe/Dublin'});
const minuteNow=(now:Date)=>readTime(dublinClock.format(now))??1440;
type Result=ReturnType<typeof recommendDailyStudy>;
export function DailyStudy({data,review,open,save}:{data:PlannerData;review:ReviewSummary|undefined;open:(view:'Tasks and study plan'|'Focus timer')=>void;save?:SavePlanner}){
 const now=new Date(),date=dateKey(now),nowMinute=minuteNow(now);
 const windows=dailyStudyWindows(data,date,nowMinute);
 const [windowKey,setWindowKey]=useState('');
 const selected=windows.find(w=>windowKey===String(w.end))??windows[0];
 const [priority,setPriority]=useState('');
 const [examRevision,setExamRevision]=useState(true);
 const [dueReview,setDueReview]=useState(true);
 const [reviewBudget,setReviewBudget]=useState(15);
 const workload=review?.status==='ready'?workloadEstimate(review.decks,reviewBudget):null;
 const knownDue=review?.status==='ready'?review.decks.reduce((n,d)=>n+(d.playableDue??d.due),0):null;
 const [result,setResult]=useState<{data:PlannerData;review:ReviewSummary|undefined;date:string;plan:Result;options:DailyStudyOptions}|null>(null);
 const [error,setError]=useState('');
 const clear=()=>{setResult(null);setError('');};
 function build(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const fields=new FormData(event.currentTarget);
  const current=new Date(),currentDate=dateKey(current),minute=minuteNow(current);
  try{
   if(!selected||date!==currentDate)throw Error('The date or available window changed. Review your availability.');
   const options={date,nowMinute:minute,start:Math.max(minute,selected.start),end:selected.end,minutes:Number(fields.get('minutes')),blockMinutes:Number(fields.get('block')),breakMinutes:Number(fields.get('break')),prioritySubject:priority,includeExamRevision:examRevision,includeDueReview:dueReview};
   const plan=recommendDailyStudy(data,options,review);
   setResult({data,review,date,plan,options});setError('');
  }catch(reason){setResult(null);setError(reason instanceof Error?reason.message:'Unable to recommend a session.');}
 }
 const plan=result?.data===data&&result.review===review&&result.date===date?result.plan:null;
 return <section className="sl-ui sl-tool sl-stack" aria-label="Daily study recommendations">
  <h3>What should I study today?</h3>
  <p>{dayLabel(date,'full')} · Ireland time</p>
  <WeeklyAllocation data={data} review={review} date={date} nowMinute={nowMinute}/>
  <p>Use your actual planner tasks and upcoming exams to suggest a realistic session. When a saved review schedule is available in this same planner snapshot, optional flashcard revision can be included. Marked answers, mistake follow-ups and exam dates are included below. A topic you ticked is not treated as mastered until your answers show it.</p>
  <StudyTodayList data={data} date={date}/>
  {!selected?<p role="status">No free study window remains in today's planner. Keep your commitments and rest, or review the timetable.</p>:<form className="planner-form sl-stack" onSubmit={build} onChange={clear}>
   <SelectField label="Available study window" options={windows.map(w=>({id:String(w.end),label:timeLabel(w.start)+'–'+timeLabel(w.end)}))} value={String(selected.end)} onChange={value=>{setWindowKey(value);clear();}}/>
   <div className="planner-fields">
    <TextInput name="minutes" label="Session time including breaks (minutes)" type="number" min={5} max={480} defaultValue={60} required/>
    <TextInput name="block" label="Maximum study block (minutes)" type="number" min={5} max={90} defaultValue={25} required/>
    <TextInput name="break" label="Break between blocks (minutes)" type="number" min={0} max={30} defaultValue={5} required/>
   </div>
   <SelectField label="Prioritise a subject" options={[{id:'',label:'No additional priority'},...data.subjects.map(s=>({id:s.id,label:s.name}))]} value={data.subjects.some(s=>s.id===priority)?priority:''} onChange={value=>{setPriority(value);clear();}}/>
   <Checkbox label="Include optional revision for exams in the next 14 days" checked={examRevision} onChange={value=>{setExamRevision(value);clear();}}/>
   {knownDue===null?<p className="sl-help">No readable saved review schedule in this planner source. Open a study backup or verified account to include its recorded revision evidence. The local planner does not copy flashcard data.</p>:<>
    <p className="sl-help">{knownDue} playable due questions as of the loaded snapshot. Missing dates and unavailable sources are not included. Refresh or reopen the source to update its schedule.</p>
    <Checkbox label="Include optional due flashcard revision" checked={dueReview} onChange={value=>{setDueReview(value);clear();}}/>
    {dueReview&&workload&&<section className="sl-card sl-stack" aria-label="Review workload estimate"><h4>Review workload</h4><TextInput label="Usual daily flashcard review budget (minutes)" type="number" min={5} max={120} step={5} value={reviewBudget} onChange={event=>{const n=Number(event.target.value);if(Number.isInteger(n)&&n>=5&&n<=120)setReviewBudget(n);}}/><p>{workload.dueMinutes} estimated minutes due now · {workload.upcomingMinutes} additional minutes already scheduled in the next 14 days.</p><p>{workload.status==='recovery'||workload.status==='priority-review'?'Large review backlog: prioritise existing reviews and pause optional new learning where practical.':workload.status==='reduce-new'?'Review demand is high relative to your budget. Reduce optional new learning.':workload.status==='balance'?'Balance review and new learning within your available time.':'Known review demand is within your selected daily budget.'}</p><p className="sl-help">{workload.unknownDates} questions have no saved date. Estimates use question formats, adjusted by recorded foreground response durations where sufficient evidence is available. Future repeat reviews not yet scheduled are excluded. This budget is advisory and does not change your timetable or review dates.</p></section>}
   </>}
   <Button type="submit">Recommend study session</Button>
  </form>}
  {error&&<p role="alert">{error}</p>}
  {result&&!plan&&<p role="status">Your planner changed. Generate a fresh recommendation.</p>}
  {plan&&<section className="sl-card sl-stack" aria-label="Recommended session">
   <h4>Recommended session</h4>
   <p>{plan.studyMinutes} study minutes · {plan.breakMinutes} break minutes · {plan.unusedMinutes} unused minutes</p>
   {plan.reviewWorkload&&<p>{plan.reviewMinutes} minutes allocated to flashcard review; approximately {Math.max(0,plan.reviewWorkload.dueMinutes-plan.reviewMinutes)} minutes of known due review remain. The remaining questions keep their saved dates.</p>}
   <progress className="sl-progress" aria-label="Study time allocated" value={plan.studyMinutes} max={plan.availableMinutes}/>
   {!plan.blocks.length?<p>No estimated activities to recommend in this window. Add tasks with time estimates or upcoming personal exams, or include known due revision.</p>:<ol className="planner-list">{plan.blocks.map((block,i)=><li key={JSON.stringify([block.id,i])}>
    <strong>{block.title}</strong><span>{timeLabel(block.start)}–{timeLabel(block.end)} · {block.minutes} min · {block.subject}</span>
    <ul>{block.reasons.map(reason=><li key={reason}>{reason}</li>)}</ul>
   </li>)}</ol>}
   {plan.essentialMinutesUnscheduled>0&&<p>Due or overdue work still needs {plan.essentialMinutesUnscheduled} minutes. Consider reviewing deadlines and asking for support rather than cutting rest.</p>}
   {plan.unfinished.length>0&&<details><summary>Work not included in this session ({plan.unfinished.length})</summary><ul>{plan.unfinished.map(item=><li key={item.id}>{item.title} · {item.minutes} min remaining{item.source!=='task'?' (remaining suggested revision allowance)':''}</li>)}</ul></details>}
   {plan.unestimated.length>0&&<details><summary>Tasks missing a positive time estimate ({plan.unestimated.length})</summary><ul>{plan.unestimated.map((title,i)=><li key={i}>{title}</li>)}</ul></details>}
   <p className="sl-help">Suggestions are not booked automatically. If you choose to book them, each study block is saved as a manual self-study event and breaks remain free. Fixed and supervised sessions remain untouched; only one currently free window is used. Exam and flashcard revision time allowances are estimates. Classified evidence may influence review priority, but does not establish exam mastery. Open the existing flashcard library to practise; no question has been marked complete by this plan.</p>
   <div className="sl-row">{save&&result&&plan.blocks.length>0&&<Button onClick={async()=>{if(window.confirm('Book these exact study blocks? Tasks will remain unfinished until you complete them.')&&await save({kind:'book-daily-study',options:result.options,fingerprint:dailyStudyFingerprint(plan)}))clear();}}>Book reviewed study blocks</Button>}<Button variant="outline" onClick={()=>open('Tasks and study plan')}>Review tasks</Button><Button variant="outline" onClick={()=>open('Focus timer')}>Open focus timer</Button></div>
  </section>}
 </section>;
}
