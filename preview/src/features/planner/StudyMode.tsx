import {lazy,Suspense,useContext,useEffect,useRef,useState} from 'react';
import {ParityContext} from '../../parity/presentation';
import {LegacyDialog} from '../../parity/LegacyDialog';
import {Button,Checkbox,TextInput} from '../../ui/controls';
import {plannerClock} from './self-study-automation';
import {timeLabel,type PlannerData} from './planner-model';
import {advanceStudyMode,canTakeBreak,createScheduledStudyMode,createStudyMode,scheduledStudyAt,studyModeTime,type StudyModeAction,type StudyModeSession} from './study-mode';
import type {SavePlanner} from './PlannerWorkspace';
import './study-mode.css';

const BreakGamePicker=lazy(()=>import('../games/Games').then(module=>({default:module.BreakGamePicker})));
const suggestions=['Get up and stretch, or step outside for a minute of fresh air.','Grab a glass of water and walk around for a bit.','Do a few minutes of light movement — jumping jacks, a lap of the house.','Look out a window at something distant for 20 seconds to rest your eyes.','Put on one song and just listen, away from your desk.'];
const clock=(ms:number)=>{const seconds=Math.floor(Math.max(0,ms)/1000);return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');};
type Rating='good'|'ok'|'bad'|'';
export function StudyMode({data,visible,save,open,onActiveChange,blocked=false}:{data:PlannerData;visible:boolean;save:SavePlanner|undefined;open:()=>void|boolean;onActiveChange?:((active:boolean)=>void)|undefined;blocked?:boolean}){
 const parity=!!useContext(ParityContext);
 const [saveMessage,setSaveMessage]=useState('');
 const [session,setSession]=useState<StudyModeSession|null>(null),[minutes,setMinutes]=useState('45'),[showCountdown,setShowCountdown]=useState(false);
 const [rating,setRating]=useState<Rating>(''),[taskIds,setTaskIds]=useState<string[]>([]),[topicIds,setTopicIds]=useState<string[]>([]),[saving,setSaving]=useState(false);
 const [minimized,setMinimized]=useState(false),[awaySince,setAwaySince]=useState<number|null>(null);
 const [breakGames,setBreakGames]=useState(false);
 const saveInFlight=useRef(false);
 const phase=session?.phase;
 useEffect(()=>{if(phase!=='break'||!visible||minimized)setBreakGames(false);},[phase,visible,minimized]);
 const activeSession=session!==null;
 useEffect(()=>{onActiveChange?.(activeSession);return()=>onActiveChange?.(false);},[activeSession,onActiveChange]);
 useEffect(()=>{if(!activeSession)return;const guard=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};window.addEventListener('beforeunload',guard);return()=>window.removeEventListener('beforeunload',guard);},[activeSession]);
 const compact=!!session&&(!visible||minimized);
 useEffect(()=>{setAwaySince(compact?performance.now():null);},[compact]);
 useEffect(()=>{
  if(!phase||phase==='review')return;
  const tick=()=>{const now=performance.now();setSession(previous=>previous?advanceStudyMode(previous,'tick',now):previous);};
  const interval=window.setInterval(tick,1000);document.addEventListener('visibilitychange',tick);
  return ()=>{window.clearInterval(interval);document.removeEventListener('visibilitychange',tick);};
 },[phase]);
 const [scheduleNow,setScheduleNow]=useState(()=>new Date());
 useEffect(()=>{
  if(!visible||activeSession)return;
  const refresh=()=>setScheduleNow(new Date());
  refresh();
  const interval=window.setInterval(refresh,1000);
  document.addEventListener('visibilitychange',refresh);
  return ()=>{window.clearInterval(interval);document.removeEventListener('visibilitychange',refresh);};
 },[visible,activeSession]);
 const scheduled=scheduledStudyAt(data,scheduleNow);
 function begin(mode:'open'|'timed'|'scheduled'){
  if(session||blocked||saveInFlight.current)return;
  const value=Number(minutes),now=performance.now(),id=crypto.randomUUID();
  if(mode==='timed'&&(!Number.isInteger(value)||value<10||value>240))return;
  const next=mode==='scheduled'?createScheduledStudyMode(id,now,data,new Date()):createStudyMode(id,now,mode==='open'?null:value);
  if(!next){setScheduleNow(new Date());return;}
  setRating('');setTaskIds([]);setTopicIds([]);setShowCountdown(false);setMinimized(false);setSaveMessage('');
  setSession(next);
 }
 function action(value:StudyModeAction){
  const now=performance.now();
  setSession(previous=>previous?advanceStudyMode(previous,value,now):previous);
 }
 function toggle(id:string,checked:boolean,set:(update:(old:string[])=>string[])=>void){
  set(old=>checked?[...new Set([...old,id])]:old.filter(value=>value!==id));
 }
 async function log(){
  if(!session||session.phase!=='review'||!save||saving||blocked||saveInFlight.current||unavailableTaskIds.length||unavailableTopicIds.length)return;
  saveInFlight.current=true;setSaving(true);setSaveMessage('');
  try{if(await save({kind:'save-study-session',sessionId:session.id,date:plannerClock().date,taskMs:session.taskMs,rating:rating||null,taskIds,topicIds}))setSession(null);else setSaveMessage('Session save was not confirmed. Your review is still here. Minimise to check the account status before retrying.');}
  catch{setSaveMessage('Session save was not confirmed. Your review is still here. Minimise to check the account status before retrying.');}
  finally{saveInFlight.current=false;setSaving(false);}
 }
 const time=session?studyModeTime(session):null;
 if(compact&&session&&time)return <section className="sl-ui sl-card sl-stack sl-guided-study-compact" aria-label="Active guided study">
 <strong>{phase==='review'?'Study session awaiting review':phase==='task'?'Task '+(session.completedTasks+1):phase==='break'?'Break':'Choosing next step'}</strong>
 {phase!=='review'&&<output role="timer" aria-label="Overall guided study clock">{clock(time.sessionTime)} {session.endAt===null?'elapsed':'remaining'}</output>}
 {phase!=='review'&&awaySince!==null&&session.observedAt-awaySince>=180000&&<p className="sl-help">Ready to return to your study session?</p>}
 <Button variant="outline" disabled={blocked||saving} onClick={()=>{if(open()!==false)setMinimized(false);}}>Return to guided study</Button></section>;
 if(!visible)return null;
 const planned=session?.plannedItems[session.completedTasks];
 const plannedSubject=planned?data.subjects.find(subject=>subject.id===planned.subjectId):undefined;
 const outstandingTasks=data.tasks.filter(task=>!task.done&&task.type!=='test');
 const topicGroups=data.subjects.map(subject=>({...subject,topics:(data.reviewTopics??[]).filter(topic=>topic.subjectId===subject.id)})).filter(group=>group.topics.length).sort((a,b)=>a.name.localeCompare(b.name));
 const availableTaskIds=new Set(outstandingTasks.map(task=>task.id));
 const availableTopicIds=new Set(topicGroups.flatMap(group=>group.topics.map(topic=>topic.id)));
 const unavailableTaskIds=taskIds.filter(id=>!availableTaskIds.has(id)),unavailableTopicIds=topicIds.filter(id=>!availableTopicIds.has(id));
 const content=<section className={'sl-ui sl-tool sl-stack'+(session&&phase!=='review'?' guided-study-screen':'')} aria-label="Guided study mode">
 <h3>Guided study mode</h3>
 {!session?<><p>Work through tasks at your own pace, take optional breaks, and review what you actually completed before saving study evidence.</p>
 {scheduled&&<Button disabled={blocked} onClick={()=>begin('scheduled')}>Start scheduled study · {timeLabel(scheduled.segment.end)}</Button>}
 <TextInput label="Study session minutes" type="number" min={10} max={240} step={5} value={minutes} onChange={event=>setMinutes(event.target.value)}/>
 <div className="sl-row"><Button disabled={blocked||!Number.isInteger(Number(minutes))||Number(minutes)<10||Number(minutes)>240} onClick={()=>begin('timed')}>Start timed study</Button><Button variant="outline" disabled={blocked} onClick={()=>begin('open')}>Just start — no countdown</Button></div></>:session.phase==='review'?<>
 <h4>What did you study?</h4><p>{clock(session.taskMs)} focused · {session.completedTasks} tasks finished · {clock(session.breakMs)} on breaks</p>
 {save?<><fieldset className="sl-study-rating" disabled={saving}><legend>How did the session go?</legend><div className="sl-row">{([{id:'good',label:'Good',symbol:'🟢'},{id:'ok',label:'Okay',symbol:'🟡'},{id:'bad',label:'Tough',symbol:'🔴'}] as const).map(option=><Button key={option.id} variant={rating===option.id?'primary':'outline'} aria-pressed={rating===option.id} onClick={()=>setRating(previous=>previous===option.id?'':option.id)}><span aria-hidden="true">{option.symbol}</span> {option.label}</Button>)}</div><p className="sl-help">{rating?'Select the same rating again to clear it.':'Rating is optional.'}</p></fieldset>
 <h4>Homework or projects completed</h4>
 {outstandingTasks.length?outstandingTasks.map(task=><Checkbox key={task.id} label={task.title+(task.subject?' · '+task.subject:'')} checked={taskIds.includes(task.id)} disabled={saving} onChange={checked=>toggle(task.id,checked,setTaskIds)}/>):<p className="sl-help">No outstanding homework or projects to tick off.</p>}
 <h4>Topics actually studied</h4>
 {topicGroups.length?topicGroups.map(group=><fieldset key={group.id} className="sl-stack"><legend>{group.name}</legend>{group.topics.map(topic=><Checkbox key={topic.id} label={topic.label} checked={topicIds.includes(topic.id)} disabled={saving} onChange={checked=>toggle(topic.id,checked,setTopicIds)}/>)}</fieldset>):<p className="sl-help">No active topics tracked yet.</p>}
 <p className="sl-help">Saving completes only the selected homework, updates only selected topic review dates, records focused duration and awards {Math.round(session.taskMs/3600000*10)} coins. It does not infer a grade.</p>
 {(unavailableTaskIds.length>0||unavailableTopicIds.length>0)&&<div className="sl-stack"><p role="status">Some selected homework or topics are no longer available. Review the current checklist and remove the unavailable selections before saving.</p><Button variant="outline" disabled={saving} onClick={()=>{setTaskIds(ids=>ids.filter(id=>availableTaskIds.has(id)));setTopicIds(ids=>ids.filter(id=>availableTopicIds.has(id)));}}>Remove unavailable selections</Button></div>}
 <Button disabled={blocked||saving||unavailableTaskIds.length>0||unavailableTopicIds.length>0||(!session.taskMs&&!rating&&!taskIds.length&&!topicIds.length)} onClick={()=>void log()}>Save study session log</Button></>:<p className="sl-help">This source is read-only. You can use the timer, but cannot save a study log here.</p>}
 {saveMessage&&<p role="alert">{saveMessage}</p>}
 <div className="sl-row"><Button variant="outline" disabled={saving} onClick={()=>setMinimized(true)}>Minimise session review</Button><Button variant="outline" disabled={saving} onClick={()=>{if(window.confirm('Discard this unsaved study session?'))setSession(null);}}>Discard session</Button></div>
 </>:<>
 <div className="sl-row"><Button variant="outline" onClick={()=>setMinimized(true)}>Minimise guided study</Button><Checkbox label="Show overall session clock" checked={showCountdown} onChange={setShowCountdown}/><Button variant="outline" onClick={()=>{if(session.phase!=='task'||window.confirm('End this task and finish the session?'))action('finish');}}>Finish guided session</Button></div>
 {showCountdown&&<p>{clock(time!.sessionTime)} {session.endAt===null?'elapsed':'remaining'}</p>}
 {session.phase==='task'?<>
 {parity&&<p className="sl-study-stage-kind">{planned?'Planned activity':'Task '+(session.completedTasks+1)}</p>}
 <h4>{planned?planned.label:'Task '+(session.completedTasks+1)}</h4>
 {planned&&<p className="sl-help">{plannedSubject?plannedSubject.name+' · ':''}Follow the activity planned for this study block.</p>}
 <output role="timer" aria-label="Current task elapsed">{clock(time!.taskElapsed)}</output>
 {time!.taskElapsed>=3600000&&<p>You've been working for an hour. Consider a break soon.</p>}
 <Button onClick={()=>action('finish-task')}>Finish task</Button>
 </>:session.phase==='deciding'?<>
 <h4>{canTakeBreak(session)?'Next task, or finish for now?':'Planned activities complete'}</h4>
 {canTakeBreak(session)&&<Button onClick={()=>action('take-break')}>Take a break, then next task</Button>}
 <Button variant="outline" onClick={()=>action('finish')}>Finish session</Button>
 </>:<>
 <h4>Take a breather</h4><p className="sl-study-break-suggestion">{suggestions[(session.completedTasks-1)%suggestions.length]}</p><output role="timer" className={time!.breakElapsed>300000?'sl-study-overtime':undefined} aria-label="Suggested break remaining">{time!.breakElapsed>300000?'+'+clock(time!.breakElapsed-300000):clock(300000-time!.breakElapsed)}</output>
 <Button onClick={()=>action('next-task')}>Start Task {session.completedTasks+1}</Button>
 {!breakGames?<Button variant="outline" onClick={()=>setBreakGames(true)}>Play a quick game</Button>:<Suspense fallback={<p role="status">Loading break games…</p>}><BreakGamePicker close={()=>setBreakGames(false)}/></Suspense>}
 </>}
 <p aria-live="polite">{session.completedTasks} tasks finished.</p>
 {parity&&<div className="sl-study-progress-dots" aria-hidden="true">{Array.from({length:Math.min(session.completedTasks,19)+1},(_,index)=><span key={index} data-current={index===Math.min(session.completedTasks,19)} />)}</div>}
 {session.plannedItems.length>0&&<progress className="sl-progress" aria-label="Planned study activities finished" max={session.plannedItems.length} value={Math.min(session.completedTasks,session.plannedItems.length)}/>}
 <p className="sl-help">Minimise while you work. Finish and review the session to save study evidence. Reloading or leaving the website can discard this unsaved session.</p>
 </>}
 </section>;
 return parity&&session?<LegacyDialog label={phase==='review'?'Review study session':'Study Mode'} fullScreen={phase!=='review'} close={()=>{if(!saving)setMinimized(true);}}>{content}</LegacyDialog>:content;
}
