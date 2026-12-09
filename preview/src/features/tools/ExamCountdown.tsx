import { useState, type FormEvent } from 'react';
import { dateKey } from '../../../../study-prep/model.js';
import { Button, Checkbox, TextInput } from '../../ui/controls';
import { countdown, revisionMilestones } from '../planner/exam-countdown';
import { dayLabel } from '../planner/planner-model';
import '../../ui/tokens.css';

export function ExamCountdown() {
  const [name,setName]=useState('');
  const [date,setDate]=useState('');
  const [milestones,setMilestones]=useState(true);
  const [result,setResult]=useState<{name:string;date:string;today:string;remaining:ReturnType<typeof countdown>}|null>(null);
  const [error,setError]=useState('');
  function clear(){setResult(null);setError('');}
  function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    try {
      if(name.trim().length>160)throw new Error('Keep the exam name under 160 characters.');
      const today=dateKey();
      setResult({name:name.trim()||'Your exam',date,today,remaining:countdown(date,today)});
      setError('');
    } catch(reason){setResult(null);setError(reason instanceof Error?reason.message:'Check the exam date.');}
  }
  return <>
    <h1>Exam countdown</h1>
    <p>Use your own confirmed exam date. This preview does not supply official examination timetables.</p>
    <form className="study-panel matrix-form sl-ui sl-tool" onSubmit={submit}>
      <TextInput label="Exam or subject name" value={name} maxLength={160} placeholder="e.g. Mathematics Paper 1" onChange={event=>{setName(event.target.value);clear();}}/>
      <TextInput label="Exam date" type="date" value={date} required onChange={event=>{setDate(event.target.value);clear();}}/>
      <Checkbox label="Show optional revision milestones" checked={milestones} onChange={setMilestones}/>
      <Button type="submit">Calculate countdown</Button>
    </form>
    <div aria-live="polite">
      {error&&<p role="alert">{error}</p>}
      {result&&<section className="study-panel sl-ui sl-tool sl-stack">
        <h2>{result.name}</h2><p>{dayLabel(result.date,'full')}</p>
        <div className="sl-card sl-stack">
          <span className="sl-help">Calendar days from {dayLabel(result.today)} (Ireland)</span>
          <strong className="sl-metric">{result.remaining.status==='past'?'Date has passed':result.remaining.status==='today'?'Today':result.remaining.days+' days remaining'}</strong>
          {result.remaining.status==='upcoming'&&<span>{result.remaining.weeks} weeks and {result.remaining.extraDays} days</span>}
        </div>
        {milestones&&result.remaining.status==='upcoming'&&<>
          <h3>Optional revision milestones</h3>
          {revisionMilestones(result.date,result.today).length?<ul className="planner-list">{revisionMilestones(result.date,result.today).map(item=><li key={item.before}><time dateTime={item.date}>{dayLabel(item.date)}</time><span>{item.label}</span></li>)}</ul>:<p>Focus on a manageable review of the most important topics and allow time for rest.</p>}
        </>}
        <p className="sl-help">These are planning suggestions, not deadlines or a prediction of exam performance. Recalculate to refresh today's date.</p>
      </section>}
    </div>
  </>;
}
