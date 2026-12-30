/** The dashboard sorted the way students think: by subject, whichever needs them first on top. */
import {useState,type CSSProperties} from 'react';
import {nearDate,summariseSubjects,type SubjectSummary} from '../home-model';
import {CaoDeadlines,DashboardDialogs,mins,RefreshPlan,time24,useDashboardModel,WeekFacts,WeekTimetable,type DashboardModel,type DashboardProps} from '../dashboard-shared';

const examIn=(days:number)=>days===0?'Exam today':days===1?'Exam tomorrow':'Exam in '+days+' days';

/** The one line a tile leads with. */
function headline(subject:SubjectSummary,today:string){
 if(subject.late)return subject.late+' overdue';
 if(subject.dueToday)return subject.dueToday+' due today';
 const next=subject.open.find(task=>task.due&&task.due>today);
 if(next)return 'Due '+nearDate(next.due!,today,true);
 if(subject.open.length)return subject.open.length+' to do';
 return 'Nothing due';
}

function Panel({m,subject,close}:{m:DashboardModel;subject:SubjectSummary;close:()=>void}){
 const id=encodeURIComponent(subject.id);
 return <section className="subject-panel" aria-label={subject.name} style={{'--subject':subject.color} as CSSProperties}>
  <div className="subject-panel-head"><h2>{subject.name}</h2><button type="button" className="button" onClick={close}>Close</button></div>
  <div className="subject-panel-body">
   <div><h3>To do</h3>
    {subject.open.length?<ul>{subject.open.map(task=><li key={task.id}>
      <input type="checkbox" checked={false} aria-label={'Mark done: '+task.title} disabled={!m.save||m.saving} onChange={()=>void m.setDone(task,true)}/>
      <button type="button" disabled={!m.save} onClick={()=>m.setTask(task)}><strong>{task.title}</strong><small>{[task.due?(task.due<m.today?'Overdue, ':'Due ')+nearDate(task.due,m.today,true):'No date',task.minutes?mins(task.minutes):''].filter(Boolean).join(' · ')}</small></button></li>)}</ul>
     :<p>Nothing to do for {subject.name}.</p>}
   </div>
   <div><h3>Coming up</h3>
    <dl><dt>Next class</dt><dd>{subject.nextClass?nearDate(subject.nextClass.date,m.today)+' at '+time24(subject.nextClass.start)+(subject.nextClass.location?', '+subject.nextClass.location:''):'None in the next two weeks'}</dd>
     <dt>Next exam</dt><dd>{subject.nextExam?subject.nextExam.name+', '+nearDate(subject.nextExam.date,m.today,true):'None added'}</dd></dl>
    {subject.suggestion&&<p className="subject-suggestion"><strong>{subject.suggestion.title}</strong><span>{subject.suggestion.reasons.join(' · ')}</span><a href={subject.suggestion.href}>Start, about {mins(subject.suggestion.minutes)}</a></p>}
   </div>
   <nav aria-label={'Revise '+subject.name}><h3>Revise</h3>
    <a href={'/flashcards?subject='+id}>Flashcards</a>
    <a href={'/past-papers?section=questions&subject='+encodeURIComponent(subject.paperKey)}>Past papers</a>
    <a href={'/classes?section=syllabus&subject='+id}>Syllabus</a>
    <a href="/classes">Class notes</a>
   </nav>
  </div>
 </section>;
}

export function SubjectsHome(props:DashboardProps){
 const m=useDashboardModel(props);
 const [open,setOpen]=useState<string|null>(null);
 const subjects=summariseSubjects(m.data,m.today,m.now);
 const loose=m.data.tasks.filter(task=>!task.done&&!subjects.some(subject=>subject.id===task.subjectId));
 const dueNow=m.data.tasks.filter(task=>!task.done&&task.due&&task.due<=m.today).length;
 const slots=m.agenda(m.today).filter(slot=>slot.end>m.now&&!slot.skipped).sort((a,b)=>a.start-b.start);
 return <div className="parity-landing parity-dashboard subjects-home">
  <header className="subjects-hello">
   <div><h1>{m.greeting}, {m.name}</h1><p>{dueNow?dueNow+' thing'+(dueNow===1?'':'s')+' to hand in today.':'Nothing due today.'} {m.workload.kind==='overbooked'||m.workload.kind==='tight'?m.cushionLabel+': '+m.workloadDetail+'.':''}</p></div>
   <div><button type="button" className="button primary" onClick={m.openRecommended}>Plan a session</button><RefreshPlan m={m}/></div>
  </header>

  {slots.length>0&&<div className="subjects-today" aria-label="Rest of today">{slots.map((slot,index)=><button key={slot.eventId+':'+slot.slotIndex} type="button" style={{'--subject':slot.event.subjectId?m.subjectColor(slot.event.subjectId):'#1f7a53'} as CSSProperties} onClick={()=>m.setSelected({day:m.dayView(m.today),slot})}>
    <span>{slot.start<=m.now?'Now':index===0?'Next, '+time24(slot.start):time24(slot.start)}</span><strong>{slot.title}</strong></button>)}</div>}

  {!subjects.length&&<div className="subjects-empty"><h2>Add your subjects</h2><p>Add a class on your timetable and it gets its own tile here.</p><a className="button primary" href="/timetable">Open timetable</a></div>}
  <div className="subject-board">{subjects.map((subject,index)=>{
   const size=subject.urgency>0&&index===0?'big':subject.urgency>0&&index<3?'wide':undefined;
   const listed=size?subject.open.slice(0,size==='big'?3:1):[];
   return [<button key={subject.id} type="button" className="subject-tile" data-size={size} aria-expanded={open===subject.id} style={{'--subject':subject.color} as CSSProperties} onClick={()=>setOpen(value=>value===subject.id?null:subject.id)}>
     <span className="subject-name">{subject.name}</span>
     <strong>{headline(subject,m.today)}</strong>
     {listed.length>0&&<span className="subject-tasks">{listed.map(task=><span key={task.id}>{task.title}</span>)}</span>}
     <span className="subject-foot">{subject.nextExam&&subject.nextExam.days<=60?examIn(subject.nextExam.days):subject.nextClass?'Class '+nearDate(subject.nextClass.date,m.today,true)+' '+time24(subject.nextClass.start):''}</span>
    </button>,
    open===subject.id&&<Panel key={subject.id+':panel'} m={m} subject={subject} close={()=>setOpen(null)}/>];
  })}</div>

  {loose.length>0&&<section className="subjects-loose" aria-label="Other tasks"><h2>Everything else</h2><ul>{loose.map(task=><li key={task.id}>
    <input type="checkbox" checked={false} aria-label={'Mark done: '+task.title} disabled={!m.save||m.saving} onChange={()=>void m.setDone(task,true)}/>
    <button type="button" disabled={!m.save} onClick={()=>m.setTask(task)}>{task.title}{task.due?', '+nearDate(task.due,m.today,true):''}</button></li>)}</ul></section>}

  <CaoDeadlines m={m} title="CAO dates"/>
  <h2 className="subjects-week-title">Your week</h2>
  <WeekFacts m={m}/>
  <WeekTimetable m={m} title="Timetable"/>
  <DashboardDialogs m={m}/>
 </div>;
}
