/** One day at a time on a single timeline: classes, study blocks and what is due. */
import {useState,type CSSProperties} from 'react';
import {addDays,weekday,type Segment} from '../../features/planner/planner-model';
import {holidayOn} from '../../features/planner/planner-calendar';
import {StudyTodayList} from '../../features/exam-prep/StudyTodayList';
import {nearDate} from '../home-model';
import {CaoDeadlines,DashboardDialogs,dayNames,daysBetween,longDate,mins,RefreshPlan,time24,useDashboardModel,WeekFacts,WeekTimetable,type DashboardProps} from '../dashboard-shared';

export function DayHome(props:DashboardProps){
 const m=useDashboardModel(props);
 const [date,setDate]=useState(m.today),[earlier,setEarlier]=useState(false);
 const isToday=date===m.today,monday=addDays(date,-weekday(date));
 const slots=m.agenda(date).sort((a,b)=>a.start-b.start||a.end-b.end);
 const finished=isToday?slots.filter(slot=>slot.end<=m.now):[];
 // Once most of the day is behind them, a student wants what is left.
 const hidden=finished.length>1&&!earlier?finished.length:0;
 const visible=slots.slice(hidden);
 const holiday=holidayOn(m.data,date);
 const tasksFor=(day:string)=>m.data.tasks.filter(task=>task.due===day);
 const due=m.data.tasks.filter(task=>task.due===date||isToday&&task.due!==null&&task.due<date&&!task.done)
  .sort((a,b)=>Number(a.done)-Number(b.done)||String(a.due).localeCompare(String(b.due))||a.title.localeCompare(b.title));
 const openCount=due.filter(task=>!task.done).length;
 const later=m.data.tasks.filter(task=>!task.done&&task.due&&task.due>date&&task.due<=addDays(date,7)).sort((a,b)=>String(a.due).localeCompare(String(b.due))).slice(0,4);
 const examOn=(day:string)=>m.data.exams.some(exam=>exam.sittings.some(sitting=>sitting.date===day));
 function choose(day:string){setDate(day);setEarlier(false);}
 const color=(slot:Segment)=>slot.event.subjectId?m.subjectColor(slot.event.subjectId):slot.event.type==='study'?'#1f7a53':'#5b6472';
 let nowDrawn=false;
 // At night the useful day is the next one.
 const nextDay=isToday&&slots.length>0&&finished.length===slots.length?addDays(date,1):null;
 const tomorrow=nextDay?m.agenda(nextDay).sort((a,b)=>a.start-b.start||a.end-b.end):[];
 function rows(day:string,list:Segment[],today:boolean){
  return <ol>{list.map((slot,index)=>{
     const before=index?list[index-1]!:null,gap=before?slot.start-before.end:0;
     const on=today&&slot.start<=m.now&&slot.end>m.now;
     const marker=today&&!nowDrawn&&slot.start>m.now;
     if(marker||on)nowDrawn=true;
     const items=slot.event.type==='study'?m.blockItems(day,slot):[];
     const homework=slot.event.type==='class'&&slot.event.subjectId?tasksFor(day).filter(task=>task.subjectId===slot.event.subjectId&&!task.done):[];
     return <li key={slot.eventId+':'+slot.slotIndex} style={{'--subject':color(slot)} as CSSProperties}>
      {marker&&<div className="day-now"><span>{time24(m.now)}</span>Now</div>}
      {gap>=15&&<div className="day-gap">{mins(gap)} free</div>}
      <div className="day-row" data-now={on||undefined} data-past={today&&slot.end<=m.now||undefined}>
       <div className="day-time"><strong>{time24(slot.start)}</strong><span>{time24(slot.end)}</span></div>
       <div className="day-block" data-type={slot.event.type} style={{minHeight:Math.min(132,Math.max(56,(slot.end-slot.start)*1.1))}}>
        <button type="button" onClick={()=>m.setSelected({day:m.dayView(day),slot})}>
         <strong>{slot.title}</strong>
         <span>{[slot.location,slot.skipped?'Skipped':'',on?mins(slot.end-m.now)+' left':''].filter(Boolean).join(' · ')||mins(slot.end-slot.start)}</span>
         {homework.map(task=><em key={task.id}>Due: {task.title}</em>)}
        </button>
        {items.length>0&&<ul>{items.map(item=><li key={item.id} data-logged={item.logged||undefined}><i style={{background:m.subjectColor(item.subjectId)}}/><span>{item.logged?item.loggedLabel:item.label}</span><small>{item.logged?'Logged':mins(item.minutes)}</small></li>)}<li className="day-plan"><a href="/study">Log it in the study plan</a></li></ul>}
        {on&&<i className="day-progress" style={{width:Math.round((m.now-slot.start)/(slot.end-slot.start)*100)+'%'}}/>}
       </div>
      </div>
     </li>;})}</ol>;
 }
 return <div className="parity-landing parity-dashboard day-home">
  <header className="day-head-row">
   <div><h1>{isToday?'Today':nearDate(date,m.today)==='Tomorrow'?'Tomorrow':longDate(date)}</h1>
    <p>{isToday?longDate(date)+'. '+m.greeting+', '+m.name+'.':date===addDays(m.today,1)?longDate(date)+'.':date>m.today?'In '+daysBetween(m.today,date)+' days.':'Looking back.'}</p></div>
   <RefreshPlan m={m}/>
  </header>
  <div className="day-strip" role="group" aria-label="Choose a day">
   <button type="button" className="day-step" aria-label="Week before" onClick={()=>choose(addDays(date,-7))}>‹</button>
   {dayNames.map((name,index)=>{const day=addDays(monday,index),count=tasksFor(day).filter(task=>!task.done).length,exam=examOn(day);
    return <button key={day} type="button" className="day-pick" aria-pressed={day===date} data-today={day===m.today||undefined} aria-label={longDate(day)+(count?', '+count+' due':'')+(exam?', exam':'')} onClick={()=>choose(day)}>
     <span>{name}</span><strong>{Number(day.slice(-2))}</strong><small>{exam?'Exam':count?count+' due':''}</small></button>;})}
   <button type="button" className="day-step" aria-label="Week after" onClick={()=>choose(addDays(date,7))}>›</button>
  </div>
  {!isToday&&<button type="button" className="button day-back" onClick={()=>choose(m.today)}>Back to today</button>}

  <div className="day-columns">
   <section className="day-line" aria-label="Timeline">
    {holiday&&<p className="day-holiday">{holiday.name}</p>}
    {finished.length>1&&<button type="button" className="day-earlier" aria-expanded={earlier} onClick={()=>setEarlier(value=>!value)}>{earlier?'Hide earlier':'Show '+finished.length+' earlier'}</button>}
    {!slots.length&&<div className="day-empty"><strong>Nothing timetabled.</strong><p>Add classes and study blocks on your timetable and they show up here.</p><a className="button" href="/timetable">Open timetable</a></div>}
    {rows(date,visible,isToday)}
    {isToday&&slots.length>0&&!nowDrawn&&<div className="day-now"><span>{time24(m.now)}</span>Done for today</div>}
    {nextDay&&<><h2 className="day-next-title">Tomorrow</h2>{rows(nextDay,tomorrow,false)}</>}
   </section>

   <aside className="day-aside">
    <section aria-label="To do"><div className="day-aside-head"><h2>To do</h2><span>{openCount?openCount+' open':'All done'}</span></div>
     {due.length?<ul className="day-todo">{due.map(task=><li key={task.id} data-done={task.done||undefined} style={{'--subject':m.subjectColor(task.subjectId)} as CSSProperties}>
       <input type="checkbox" checked={task.done} aria-label={(task.done?'Mark not done: ':'Mark done: ')+task.title} disabled={!m.save||m.saving} onChange={()=>void m.setDone(task,!task.done)}/>
       <button type="button" disabled={!m.save} onClick={()=>m.setTask(task)}><strong>{task.title}</strong><small>{[task.subject,task.due!<m.today?'late':'',task.minutes?mins(task.minutes):''].filter(Boolean).join(' · ')}</small></button></li>)}</ul>
      :<p className="day-note">Nothing due {isToday?'today':'this day'}.</p>}
     <a href="/tasks">All tasks</a></section>
    {later.length>0&&<section aria-label="Coming up"><h2>Coming up</h2><ul className="day-later">{later.map(task=><li key={task.id}><button type="button" disabled={!m.save} onClick={()=>m.setTask(task)}><b>{nearDate(task.due!,m.today)}</b><span>{task.title}</span></button></li>)}</ul></section>}
    {m.nextExam&&<section aria-label="Next exam" className="day-exam"><h2>Next exam</h2><p><strong>{daysBetween(m.today,m.nextExam.sitting.date)}</strong> day{daysBetween(m.today,m.nextExam.sitting.date)===1?'':'s'} to {m.nextExam.sitting.subject}</p><small>{m.nextExam.exam.name}, {longDate(m.nextExam.sitting.date)}</small><a href="/tests-and-exams">Tests and exams</a></section>}
    {m.data.subjects.length>0&&<section aria-label="What should I study today?"><h2>Worth revising</h2><StudyTodayList data={m.data} date={m.today} limit={3}/><button type="button" className="button" onClick={m.openRecommended}>Plan a session</button></section>}
    <CaoDeadlines m={m} title="CAO dates"/>
   </aside>
  </div>
  <h2 className="day-week-title">The whole week</h2>
  <WeekFacts m={m}/>
  <WeekTimetable m={m} title="Timetable"/>
  <DashboardDialogs m={m}/>
 </div>;
}
