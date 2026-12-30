/** One thing to do now, in its subject's colour, with everything after it in a queue. */
import {useState,type CSSProperties} from 'react';
import {addDays} from '../../features/planner/planner-model';
import {calendarSegments,holidayOn} from '../../features/planner/planner-calendar';
import {buildQueue,nearDate,orderQueue,type QueueItem} from '../home-model';
import {linkFor} from '../DesignNavigation';
import {CaoDeadlines,DashboardDialogs,mins,RefreshPlan,Tick,time24,useDashboardModel,WeekFacts,WeekTimetable,type DashboardModel,type DashboardProps} from '../dashboard-shared';

const taskKinds={homework:'Homework',project:'Project',test:'Test',other:'Task'};

/** Where the student is in the timetable right now, in a sentence. */
function whereNow(m:DashboardModel){
 const holiday=holidayOn(m.data,m.today);
 const slots=m.agenda(m.today).filter(slot=>!slot.skipped).sort((a,b)=>a.start-b.start);
 const current=slots.find(slot=>slot.start<=m.now&&slot.end>m.now),next=slots.find(slot=>slot.start>m.now);
 if(current)return current.title+' until '+time24(current.end)+(current.location?', '+current.location:'')+'.';
 if(next)return 'Free until '+next.title+' at '+time24(next.start)+'.';
 if(holiday)return holiday.name+'. Nothing else timetabled today.';
 for(let ahead=1;ahead<=7;ahead++){
  const date=addDays(m.today,ahead),first=calendarSegments(m.data,date).filter(slot=>!slot.skipped&&slot.event.type!=='sleep').sort((a,b)=>a.start-b.start)[0];
  if(first)return 'Nothing else today. Next: '+first.title+', '+nearDate(date,m.today,true)+' at '+time24(first.start)+'.';
 }
 return 'Nothing timetabled this week.';
}

function describe(m:DashboardModel,item:QueueItem){
 if(item.kind==='suggestion')return {title:item.suggestion.title,subjectId:item.suggestion.subjectId,subject:item.suggestion.subject,minutes:item.suggestion.minutes,when:'Suggested from your results'};
 const {task,due}=item;
 return {title:task.title,subjectId:task.subjectId,subject:task.subject||m.subjectName(task.subjectId),minutes:task.minutes,
  when:due==='overdue'?'Overdue since '+nearDate(task.due!,m.today,true):due==='today'?'Due today':'Due '+nearDate(task.due!,m.today,true)};
}

export function NextHome(props:DashboardProps){
 const m=useDashboardModel(props);
 const [aside,setAside]=useState<string[]>([]),[picked,setPicked]=useState<string|null>(null),[ticked,setTicked]=useState<string|null>(null);
 const queue=orderQueue(buildQueue(m.data,m.today),aside,picked);
 const [current,...rest]=queue;
 const shown=current?describe(m,current):null;
 const total=queue.reduce((sum,item)=>sum+(describe(m,item).minutes??0),0);
 const undo=m.data.tasks.find(item=>item.id===ticked&&item.done);
 // Once the last thing today has ended, show tomorrow's timetable instead.
 const over=m.agenda(m.today).every(slot=>slot.end<=m.now),stripDate=over?addDays(m.today,1):m.today;
 const stripSlots=m.agenda(stripDate).sort((a,b)=>a.start-b.start);
 const profile=current&&shown?m.data.subjectProfiles?.find(item=>item.id===shown.subjectId):undefined;
 function setLater(key:string){setPicked(null);setAside(list=>[...list.filter(item=>item!==key),key]);}
 return <div className="parity-landing parity-dashboard next-home">
  <header className="next-hello"><h1>{m.greeting}, {m.name}</h1><p>{whereNow(m)}</p></header>
  <div className="next-stage">
   <section key={current?.key??'clear'} className="next-hero" aria-label="Do this now" style={{'--subject':shown?m.subjectColor(shown.subjectId):'#1f7a53'} as CSSProperties}>
    {current&&shown?<>
     <p className="next-meta"><span>{shown.subject||'General'}</span><span>{current.kind==='task'?taskKinds[current.task.type]:'Revision'}</span>{shown.minutes!=null&&shown.minutes>0&&<span>{mins(shown.minutes)}</span>}</p>
     <h2>{shown.title}</h2>
     <p className="next-when">{shown.when}{current.kind==='task'&&current.task.important?' · marked important':''}</p>
     {current.kind==='suggestion'&&<p className="next-why">{current.suggestion.reasons.join(' · ')}</p>}
     <div className="next-do">
      {current.kind==='task'
       ?<button type="button" className="next-primary" disabled={!m.save||m.saving} onClick={async()=>{const id=current.task.id;if(await m.setDone(current.task,true)){setTicked(id);setPicked(null);}}}><Tick/> Mark done</button>
       :<a className="next-primary" href={current.suggestion.href}>Start</a>}
      {rest.length>0&&<button type="button" className="next-secondary" onClick={()=>setLater(current.key)}>Not now</button>}
      {current.kind==='task'&&<button type="button" className="next-secondary" disabled={!m.save} onClick={()=>m.setTask(current.task)}>Details</button>}
     </div>
     {shown.subjectId&&<p className="next-help">Revise it: <a href={'/flashcards?subject='+encodeURIComponent(shown.subjectId)}>Flashcards</a><a href={'/past-papers?section=questions&subject='+encodeURIComponent(profile?.taxonomyId||shown.subjectId)}>Past papers</a></p>}
    </>:<>
     <h2>You’re clear.</h2>
     <p className="next-when">Nothing due in the next week. Plan a session, or take the evening.</p>
     <div className="next-do"><button type="button" className="next-primary" onClick={m.openRecommended}>Plan a session</button></div>
    </>}
   </section>
   <section className="next-queue" aria-label="Up next">
    <div className="next-queue-head"><h2>Up next</h2>{total>0&&<span>{mins(total)} lined up</span>}</div>
    {rest.length?<ol>{rest.slice(0,6).map(item=>{const row=describe(m,item);return <li key={item.key} style={{'--subject':m.subjectColor(row.subjectId)} as CSSProperties}>
      <button type="button" onClick={()=>setPicked(item.key)} aria-label={'Do next: '+row.title}><i/><span><strong>{row.title}</strong><small>{row.subject}{row.subject?' · ':''}{row.when}</small></span>{row.minutes!=null&&row.minutes>0&&<em>{mins(row.minutes)}</em>}</button></li>;})}</ol>
     :<p className="next-empty">{current?'This is the only thing waiting.':'Your queue is empty.'}</p>}
    <div className="next-queue-foot"><a href="/tasks">{rest.length>6?'All '+queue.length+' in Tasks':'All tasks'}</a><button type="button" className="button" onClick={m.openRecommended}>Plan a session</button></div>
   </section>
  </div>
  {undo&&<p className="next-undo" role="status">Ticked off “{undo.title}”. <button type="button" disabled={m.saving} onClick={async()=>{if(await m.setDone(undo,false)){setTicked(null);setPicked('task:'+undo.id);}}}>Undo</button></p>}

  {stripSlots.length>0&&<section className="next-today" aria-label={over?'Tomorrow’s timetable':'Today’s timetable'}>
   <h2>{over?'Tomorrow':'Today'}</h2>
   <div>{stripSlots.map(slot=><button key={slot.eventId+':'+slot.slotIndex} type="button" data-past={!over&&slot.end<=m.now||undefined} data-now={!over&&slot.start<=m.now&&slot.end>m.now||undefined} style={{'--subject':slot.event.subjectId?m.subjectColor(slot.event.subjectId):'#5b6472'} as CSSProperties}
     onClick={()=>m.setSelected({day:m.dayView(stripDate),slot})}><span>{time24(slot.start)}</span><strong>{slot.title}</strong></button>)}</div>
  </section>}

  <CaoDeadlines m={m} title="CAO dates"/>
  <div className="next-week-head"><h2>Your week</h2><div><a className="button" href={linkFor('/study')}>Study plan</a><RefreshPlan m={m}/></div></div>
  <WeekFacts m={m}/>
  <WeekTimetable m={m} title="Timetable"/>
  <DashboardDialogs m={m}/>
 </div>;
}
