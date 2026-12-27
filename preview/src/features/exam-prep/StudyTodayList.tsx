import {studyToday,topSuggestions} from './study-signals.ts';
import type {PlannerData} from '../planner/planner-model.ts';

/** Today's suggestions with the reason for each, from saved results. */
export function StudyTodayList({data,date,limit=4}:{data:PlannerData;date:string;limit?:number}){
 const active=new Set(data.subjects.map(s=>s.id));
 const items=data.studySignals?topSuggestions(studyToday(data.studySignals,date,active),limit):[];
 if(!items.length)return <p className="muted small">Nothing from your results yet. Mark a past paper answer, or add your exam dates, and suggestions appear here.</p>;
 return <ol className="study-today-list">{items.map(item=><li key={item.id}>
  <div><strong>{item.title}</strong><span className="small"> {item.subject} · about {item.minutes} min</span>
  <p className="small muted">{item.reasons.join(' · ')}</p></div>
  <a className="button" href={item.href} aria-label={'Start '+item.title}>Start</a>
 </li>)}</ol>;
}
