import { NativeSelect } from '../../ui/native-controls';
import { useEffect, useState } from 'react';
import { Button, Checkbox, TextInput } from '../../ui/controls';
import { createTimer, timerProgress, transitionTimer, type TimerAction } from '../../../design-system/subject-models/focus-timer';
import type { PlannerData } from './planner-model';
import '../../ui/tokens.css';

const now = () => Math.floor(performance.now());
function durationLabel(ms: number) {
  const seconds = Math.ceil(ms / 1000);
  return String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
}

/** Workspace-local timer; no persisted learning evidence or account mutations. */
export function FocusTimer({ data, visible }: { data: PlannerData; visible: boolean }) {
  const [timer, setTimer] = useState(() => createTimer({ focusMs: 25 * 60000, breakMs: 5 * 60000 }, now()));
  const [focusMinutes, setFocusMinutes] = useState('25');
  const [breakMinutes, setBreakMinutes] = useState('5');
  const [activity, setActivity] = useState('');
  const [activeLabel, setActiveLabel] = useState('');
  const [minimal, setMinimal] = useState(false);
  const [error, setError] = useState('');
  const tasks = data.tasks.filter(task => !task.done);
  const activities = [...data.subjects.map(subject => ({id: 'subject:' + subject.id, label: subject.name})),
    ...tasks.map(task => ({id: 'task:' + task.id, label: task.title}))];
  const apply = (action: TimerAction) => {
    const timestamp = now();
    setTimer(previous => transitionTimer(previous, action, Math.max(timestamp, previous.observedAtMs)).state);
  };
  useEffect(() => {
    if (timer.status !== 'running') return;
    const tick = () => {
      const timestamp = now();
      setTimer(previous => transitionTimer(previous, {type: 'tick'}, Math.max(timestamp, previous.observedAtMs)).state);
    };
    const interval = window.setInterval(tick, 250);
    document.addEventListener('visibilitychange', tick);
    return () => { window.clearInterval(interval); document.removeEventListener('visibilitychange', tick); };
  }, [timer.status]);

  function start() {
    const focus = Number(focusMinutes), rest = Number(breakMinutes);
    if (!Number.isInteger(focus) || focus < 1 || focus > 180 || !Number.isInteger(rest) || rest < 1 || rest > 60) {
      setError('Use a whole number of focus minutes (1–180) and break minutes (1–60).');
      return;
    }
    const timestamp = now();
    setTimer(previous => {
      if(previous.status !== 'ready') return previous;
      const configured = transitionTimer(previous, {type:'configure', config:{focusMs:focus*60000,breakMs:rest*60000}}, Math.max(timestamp, previous.observedAtMs)).state;
      return transitionTimer(configured,{type:'start'},configured.observedAtMs).state;
    });
    if (timer.phase === 'focus') setActiveLabel(activities.find(option=>option.id===activity)?.label ?? '');
    setError('');
  }

  if (!visible) return null;
  const progress = timerProgress(timer);
  const label = timer.phase === 'focus' ? 'Focus' : 'Break';
  return <section className="sl-ui sl-tool sl-stack focus-timer" aria-label="Focus session">
    <h3>Focus timer</h3>
    <p className="sl-help">Choose a study interval and take a break when it ends. This timer stays active while switching planner views, but resets when the workspace closes or reloads.</p>
    <Checkbox label="Minimal display" checked={minimal} onChange={setMinimal}/>
    {!minimal && timer.status==='ready' && <div className="sl-stack">
      <div className="planner-fields">
        <TextInput label="Focus minutes" type="number" min={1} max={180} step={1} value={focusMinutes} onChange={event=>setFocusMinutes(event.target.value)}/>
        <TextInput label="Break minutes" type="number" min={1} max={60} step={1} value={breakMinutes} onChange={event=>setBreakMinutes(event.target.value)}/>
      </div>
      {timer.phase==='focus' && <label>Associate with a subject or task<NativeSelect value={activities.some(option=>option.id===activity)?activity:''} onChange={event=>setActivity(event.target.value)}>
        <option value="">No association</option>
        {activities.map(option=><option key={option.id} value={option.id}>{option.label}</option>)}
      </NativeSelect></label>}
    </div>}
    <div className="focus-timer-clock">
      <span className="sl-help">{label}{activeLabel&&timer.phase==='focus'&&timer.status!=='ready'&&' · '+activeLabel}</span>
      <output aria-label="Time remaining" className="focus-timer-value" role="timer">{durationLabel(timer.remainingMs)}</output>
      <progress className="sl-progress" aria-label="Interval progress" value={progress.fraction} max={1}/>
      <p role="status">{timer.status==='finished'?label+' interval complete.':timer.status==='paused'?'Paused':timer.status==='running'?'Running':'Ready'}</p>
    </div>
    <div className="sl-row">
      {timer.status==='ready'&&<Button onClick={start}>Start {label.toLowerCase()}</Button>}
      {timer.status==='running'&&<Button onClick={()=>apply({type:'pause'})}>Pause timer</Button>}
      {timer.status==='paused'&&<Button onClick={()=>apply({type:'resume'})}>Resume timer</Button>}
      {(timer.status==='running'||timer.status==='paused')&&<Button variant="outline" onClick={()=>apply({type:'cancel'})}>Reset interval</Button>}
      {timer.status==='finished'&&<Button onClick={()=>apply({type:'advance'})}>Prepare {timer.phase==='focus'?'break':'focus'}</Button>}
    </div>
    {error&&<p role="alert" className="sl-error">{error}</p>}
    {!minimal&&<p className="sl-help">Completed focus intervals: {timer.completedFocusCount} · {Math.round(timer.completedFocusMs/60000)} minutes. Time is tracked only in this workspace and is not evidence of mastery.</p>}
  </section>;
}
