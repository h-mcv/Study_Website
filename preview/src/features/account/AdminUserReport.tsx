import {useMemo,useState,type ReactNode} from 'react';
import {adminRecordedResults,buildAdminUserReport,filterAdminUsers} from '../../data/admin-user-report';
import {adminMetric} from '../../data/admin-report';
import {isRecord} from '../../data/legacy-snapshot';
import {NativeButton,NativeInput} from '../../ui/native-controls';
const text=(v:unknown)=>typeof v==='string'?v:'';
const stats=(items:readonly (readonly [string,ReactNode])[]) => <dl className="app-tool-grid">{items.map(([name,value])=><div key={name} className="study-panel"><dt>{name}</dt><dd>{value}</dd></div>)}</dl>;
const hour=(minutes:number)=>adminMetric(minutes/60)+' h';
function Bars({title,rows}:{title:string;rows:{label:string;count:number;detail?:string}[]}){
 const maximum=Math.max(1,...rows.map(row=>row.count));
 return <section className="sl-stack"><h5>{title}</h5>{rows.length?rows.map(row=><div key={row.label} className="sl-row" style={{flexWrap:'wrap'}}><span>{row.label}</span><progress aria-label={title+' '+row.label} max={maximum} value={row.count}/><span>{row.detail??row.count}</span></div>):<p>No recorded activity.</p>}</section>;
}
export function AdminUserDirectory({value,busy,open,create}:{value:unknown;busy:boolean;open:(id:string)=>void;create?:()=>void}){
 const [query,setQuery]=useState('');
 const {total,users}=useMemo(()=>filterAdminUsers(value,query),[value,query]);
 if(create){
  const format=(date:unknown)=>typeof date==='string'&&Number.isFinite(Date.parse(date))?new Date(date).toLocaleDateString('en-IE',{day:'numeric',month:'short',year:'numeric'}):'Unknown';
  return <section aria-label="User directory"><div className="row legacy-admin-search">
   <NativeInput type="search" aria-label="Search users by email" placeholder="Search by email…" value={query} onChange={event=>setQuery(event.currentTarget.value)} maxLength={254}/>
   <NativeButton type="button" className="button primary" disabled={busy} onClick={create}>+ New user</NativeButton>
  </div><div className="list">{users.map(user=>{
   const m=isRecord(user.metrics)?user.metrics:{};
   const last=[m.lastEventAt,m.lastSessionDate,m.stateUpdatedAt].filter((v):v is string=>typeof v==='string'&&Number.isFinite(Date.parse(v))).sort().at(-1);
   const count=typeof m.sessionCount==='number'?m.sessionCount:0;
   return <NativeButton unstyled type="button" className="topic-row admin-user-row" key={String(user.id)} disabled={busy} onClick={()=>open(String(user.id))}>
    <span><strong>{text(user.email)||String(user.id)}</strong>{user.bannedUntil?<span className="pill bad">Suspended</span>:null}<br/>
     <span className="small">Joined {format(user.createdAt)} · {text(user.provider)||'Unknown provider'}</span></span>
    <span className="small">{count} session{count===1?'':'s'} · {typeof m.totalMinutes==='number'?(m.totalMinutes/60).toFixed(1):'0.0'}h logged<br/>
     {typeof m.eventTotal==='number'?m.eventTotal:0} actions{last?' · active '+format(last):''}</span>
   </NativeButton>;
  })}{!users.length&&<p className="empty">No users match.</p>}</div>
  <p className="small">{users.length} of {total} user{total===1?'':'s'}.</p></section>;
 }
 return <section className="sl-stack" aria-label="User directory"><label>Search users by email<NativeInput type="search" value={query} onChange={event=>setQuery(event.currentTarget.value)} maxLength={254}/></label>
 <p>{users.length} of {total} accounts</p>
 {users.map(user=>{const m=isRecord(user.metrics)?user.metrics:{},last=[m.lastEventAt,m.lastSessionDate,m.stateUpdatedAt].filter((v):v is string=>typeof v==='string'&&Number.isFinite(Date.parse(v))).sort().at(-1);return <article key={String(user.id)} className="study-panel sl-stack"><div className="study-actions"><strong>{text(user.email)||String(user.id)}</strong>{typeof user.bannedUntil==='string'&&user.bannedUntil&&<span>Suspended</span>}<NativeButton type="button" disabled={busy} onClick={()=>open(String(user.id))}>View account report</NativeButton></div><p>Joined {text(user.createdAt)||'Unknown'} · {text(user.provider)||'Unknown provider'}</p><p>{adminMetric(m.sessionCount)} sessions · {typeof m.totalMinutes==='number'?hour(m.totalMinutes):'—'} logged · {adminMetric(m.eventTotal)} actions{last?' · Last activity '+last:''}</p></article>;})}
 {!users.length&&<p>No matching accounts.</p>}</section>;
}
export function AdminUserReport({state,events}:{state:unknown;events:unknown}){
 const report=useMemo(()=>buildAdminUserReport(state,events),[state,events]);
 const [showResults,setShowResults]=useState(false);
 const results=useMemo(()=>showResults?adminRecordedResults(state):[],[showResults,state]);
 if(!report)return <p>No readable saved study state. Account operations remain separate.</p>;
 const {subjects,tasks,sessions,flash,usage}=report;
 return <section aria-label="Detailed study report" className="sl-stack"><h4>Detailed study report</h4>
 {report.excluded>0&&<p role="status">{report.excluded} unreadable entries or fields were excluded. Totals reflect readable records only.</p>}
 {stats([['Subjects',subjects.length],['Tasks saved',tasks.total],['Study sessions',sessions.count],['Hours in sessions',hour(sessions.minutes)],['Visits per active day',adminMetric(usage.avgVisits)],['Flashcards',flash.cards]])}
 <h5>Subjects</h5><div style={{overflowX:'auto'}}><table><thead><tr>{['Subject','Logged study','Topics learning / done','Tasks','Decks / cards'].map(label=><th key={label} scope="col">{label}</th>)}</tr></thead><tbody>{subjects.map(s=><tr key={s.id}><th scope="row">{s.name}</th><td>{hour(s.minutes)} · {s.items} items</td><td>{s.learning} / {s.done}</td><td>{s.tasks}</td><td>{s.decks} / {s.cards}</td></tr>)}</tbody></table></div>
 <h5>Tasks</h5>{stats([['Completed',tasks.done],['Open',tasks.open],['Overdue',tasks.overdue],['Coursework records',tasks.examTasks]])}
 <Bars title="Tasks by type" rows={tasks.byType}/><Bars title="Recent task saves by week" rows={tasks.savesPerWeek}/>
 <h5>Study sessions</h5>{stats([['Last 30 days',sessions.last30Count],['Sessions per week',adminMetric(sessions.perWeek)],['Plan-item study',hour(report.loggedMinutes)]])}
 <Bars title="Sessions by weekday" rows={sessions.weekday.map((count,i)=>({label:['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][i]!,count}))}/>
 <Bars title="Sessions over the last 14 days" rows={sessions.last30.slice(-14).map(d=>({label:d.date,count:d.count,detail:d.count+' · '+d.minutes+' min'}))}/>
 <h5>Website usage</h5>{stats([['Returned activity events',usage.events],['Estimated visits',usage.visits],['Active days',usage.activeDays],['Busiest day',usage.busiestDay?usage.busiestDay.label+' · '+usage.busiestDay.count:'—']])}
 <p>Visits are activity bursts separated by more than 30 minutes. Calculated only from returned recent events; older activity may be missing. Plan-item minutes and timed sessions are separate, not added together.</p>
 <Bars title="Visits over the last 14 days" rows={usage.last14.map(d=>({label:d.date,count:d.visits,detail:d.visits+' visits · '+d.events+' actions'}))}/>
 <Bars title="Visit start hour" rows={usage.hours.flatMap((count,i)=>count?[{label:String(i).padStart(2,'0')+':00',count}]:[])}/>
 <h5>Flashcards</h5>{stats([['Decks',flash.decks],['Cards',flash.cards],['Non-term cards',flash.typed],['Sections',flash.sections]])}
 <NativeButton type="button" onClick={()=>{if(showResults||window.confirm('Reveal private recorded exam percentages for this account?'))setShowResults(!showResults);}}>{showResults?'Hide recorded results':'Reveal recorded results'}</NativeButton>
 {showResults&&<section aria-label="Private recorded results" className="sl-stack"><h5>Recorded results</h5>{results.length?<>{stats([['Results recorded',results.length],['Average',adminMetric(results.reduce((sum,r)=>sum+r.percent,0)/results.length)+'%'],['Best',Math.max(...results.map(r=>r.percent))+'%'],['Lowest',Math.min(...results.map(r=>r.percent))+'%']])}<table><thead><tr><th>Assessment</th><th>Subject</th><th>Date</th><th>Percentage</th></tr></thead><tbody>{results.map((r,i)=><tr key={i}><td>{r.label}</td><td>{r.subject}</td><td>{r.date||'—'}</td><td>{r.percent}%</td></tr>)}</tbody></table></>:<p>No explicit recorded percentages.</p>}</section>}
 </section>;
}
