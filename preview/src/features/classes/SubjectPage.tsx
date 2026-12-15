import {ClassroomGradeSummary} from '../insights/ClassroomGradeSummary';
import {NativeButton,NativeInput} from '../../ui/native-controls';
import {useEffect,useId,useRef,useState,type ReactNode} from 'react';
import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {gradeLabel,readAssessments,todayInIreland} from '../assessments/assessment-model';
import {GradeResultEditor} from '../assessments/GradeResultEditor';
import {readPaperResults,type PaperResultSave} from '../papers/paper-results';
import type {ClassRecord} from './class-records';
import type {TopicCommand} from './class-topic-commands';
import {subjectReference} from './subject-reference';
import './subject-page.css';

type Topic=ClassRecord['topics'][number];
export type TopicSave=(command:TopicCommand)=>Promise<boolean>;
const lights=[['good','🟢'],['ok','🟡'],['bad','🔴']] as const;
const difficulty=[['easy','Easy'],['normal','Normal'],['challenging','Challenging']] as const;
const dateLabel=(date:string)=>new Intl.DateTimeFormat('en-IE',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(date+'T00:00:00Z'));

function SubjectDialog({title,children,actions,close,large=true,locked=false}:{title:string;children:ReactNode;actions?:ReactNode;close:()=>void;large?:boolean;locked?:boolean}){
 const ref=useRef<HTMLDialogElement>(null),id=useId();
 useEffect(()=>{const dialog=ref.current;dialog?.showModal();return()=>dialog?.close();},[]);
 return <dialog ref={ref} className={'subject-dialog'+(large?' large':'')} aria-labelledby={id}
   onCancel={event=>{event.preventDefault();if(!locked)close();}} onClick={event=>{if(event.target===event.currentTarget&&!locked)close();}}>
   <div className="subject-dialog-head"><h2 id={id}>{title}</h2><NativeButton unstyled type="button" className="button icon" aria-label="Close dialog" disabled={locked} onClick={close}>×</NativeButton></div>
   <div className="subject-dialog-body">{children}</div>
   <div className="subject-dialog-foot">{actions??<NativeButton unstyled type="button" className="button" disabled={locked} onClick={close}>Close</NativeButton>}</div>
 </dialog>;
}

function weakResult(result:Readonly<Record<string,unknown>>,snapshot:LegacyStudySnapshot){
 const preferences=snapshot.settings.studyPreferences;
 const goal=isRecord(preferences)&&typeof preferences.pointsTarget==='string'?preferences.pointsTarget:'';
 const range=goal.match(/(\d+)\D+(\d+)/);
 const midpoint=/^under/i.test(goal)?250:goal.startsWith('600')?620:range?(Number(range[1])+Number(range[2]))/2:null;
 const threshold=midpoint===null?60:midpoint>=580?80:midpoint>=480?70:midpoint>=380?60:50;
 if(typeof result.percent==='number')return result.percent<threshold;
 if(result.markingType==='lc')return typeof result.band==='number'&&result.band>=6;
 if(result.markingType==='jc')return ['achieved','partiallyAchieved','notGraded'].some(value=>value===result.jcGrade);
 return result.markingType==='letter'&&['D','E','F'].some(value=>value===result.letter);
}

function topicDue(topic:Topic,today:string){
 if(!topic.lastStudied)return true;
 let hash=0;
 for(let index=0;index<topic.id.length;index++)hash=(hash*31+topic.id.charCodeAt(index))>>>0;
 const base=topic.rating==='good'?9:5;
 const interval=Math.max(1,Math.round(base*(1+((hash%21)-10)/100)));
 return (Date.parse(today)-Date.parse(topic.lastStudied))/86400000>=interval;
}

export function SubjectOverview({subject,snapshot}:{subject:ClassRecord;snapshot:LegacyStudySnapshot}){
 const [details,setDetails]=useState(false);
 const papers=readPaperResults(snapshot,subject.id).map(p=>({label:p.year+' past paper',date:typeof p.result.recordedDate==='string'?p.result.recordedDate:p.year+'-06-30',sortDate:typeof p.result.recordedDate==='string'?p.result.recordedDate:p.year+'-06-30',result:p.result}));
 const exams=readAssessments(snapshot).assessments.flatMap(exam=>{
  const result=exam.sittings.find(sitting=>sitting.subjectId===subject.id&&sitting.result)?.result;
  return result?[{label:exam.name,date:typeof result.recordedDate==='string'?result.recordedDate:exam.end??'',sortDate:exam.end??'',result}]:[];
 });
 const results=[...exams,...papers];
 const latest=[...results].sort((a,b)=>b.sortDate.localeCompare(a.sortDate))[0];
 const rated=subject.topics.filter(topic=>topic.status==='done'&&topic.rating);
 const bad=rated.filter(topic=>topic.rating==='bad');
 const good=rated.filter(topic=>topic.rating==='good');
 let level:'unknown'|'good'|'mixed'|'attention'='unknown';
 const reasons:string[]=[];
 if(latest){
  const weak=weakResult(latest.result,snapshot);
  level=weak?'attention':'good';
  reasons.push(weak?'Most recent result was on the weaker side.':'Most recent result looked solid.');
 }
 if(rated.length&&bad.length/rated.length>.4){
  level=level==='good'?'mixed':'attention';
  reasons.push(bad.length+' of '+rated.length+' rated topics still need work.');
 }else if(rated.length&&good.length/rated.length>.6){
  if(level==='unknown')level='good';
  reasons.push(good.length+' of '+rated.length+' rated topics are solid.');
 }else if(rated.length)reasons.push(rated.length+' topic'+(rated.length===1?'':'s')+' rated so far — a mix of good and needs-work.');
 if(level==='unknown')reasons.push('Not enough data yet — log some study or add a result to see this fill in.');
 const label={good:'Doing well',mixed:'Mixed',attention:'Needs attention',unknown:'Not enough data yet'}[level];
 const today=todayInIreland();
 const parts:string[]=[];
 const names=(topics:Topic[])=>topics.slice(0,3).map(topic=>topic.label).join(', ')+(topics.length>3?', and more':'');
 const learning=subject.topics.filter(topic=>topic.status==='learning');
 const due=subject.topics.filter(topic=>topic.status==='done'&&topic.rating!=='bad'&&topicDue(topic,today));
 if(learning.length)parts.push("reinforcing "+names(learning)+" while it's freshly taught");
 if(bad.length)parts.push('prioritising review of '+names(bad)+' since these need more work');
 if(due.length)parts.push('due for a spaced-repetition review: '+names(due));
 const focus=parts.length?'Currently '+parts.join('; ')+'.':subject.topics.length?"Nothing urgent right now — everything's within its usual review interval.":'No topics added yet, so study time here uses general review of the subject.';
 const notes=subjectReference[subject.taxonomyId]?.notes;
 return <>
  <NativeButton unstyled type="button" className={'performance-summary-card '+level} onClick={()=>setDetails(true)}><span><strong>{label}</strong><span className="small subject-performance-reason">{reasons[0]}</span></span><span aria-hidden="true">›</span></NativeButton>
  {notes&&<p className="subject-guidance">{notes}</p>}
  <div className="subject-study-focus"><h3>What study is currently focused on</h3><p className="small">{focus}</p></div>
  <ClassroomGradeSummary snapshot={snapshot} subjectId={subject.id}/>
  {details&&<SubjectDialog title={subject.name+' performance'} close={()=>setDetails(false)}>
   <div className="subject-event-detail"><div className={'performance-summary-card '+level}><strong>{label}</strong></div>
    <p className="small">{reasons.join(' ')}</p>
    {results.length>0&&<div><h3>Recent results</h3><div className="subject-list">{[...results].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,8).map((row,index)=><div className="topic-row" key={row.label+index}><span>{row.label}</span><span className="small">{gradeLabel(row.result)}{row.result.percentUnknown===true?' · % unknown':''}{weakResult(row.result,snapshot)?' · weak':''}</span></div>)}</div></div>}
    {rated.length>0&&<div><h3>Topic ratings ({rated.length})</h3><div className="subject-list">{rated.map(topic=><div className="topic-row" key={topic.id}><span>{topic.label}</span><span aria-label={topic.rating}>{lights.find(([rating])=>rating===topic.rating)?.[1]}</span></div>)}</div></div>}
   </div>
  </SubjectDialog>}
 </>;
}

export function SubjectTopics({subject,save,detailOnly,onDetailClose}:{subject:ClassRecord;save?:TopicSave;detailOnly?:string;onDetailClose?:()=>void}){
 const [label,setLabel]=useState(''),[edit,setEdit]=useState<Topic|null>(null),[draft,setDraft]=useState('');
 const [detail,setDetail]=useState(detailOnly??''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const active=subject.topics.find(topic=>topic.id===detail);
 async function commit(command:TopicCommand){
  if(!save||busy)return false;
  setBusy(true);setError('');
  try{if(await save(command))return true;setError('The change was not confirmed. Review the account status before retrying.');return false;}
  catch{setError('The change could not be saved.');return false;}
  finally{setBusy(false);}
 }
 function row(topic:Topic){
  const key={subjectId:subject.id,id:topic.id};
  if(edit?.id===topic.id)return <form className="topic-row" key={topic.id} onSubmit={async event=>{event.preventDefault();if(await commit({kind:'rename',...key,label:draft}))setEdit(null);}}>
   <NativeInput unstyled aria-label="Topic name" autoFocus maxLength={160} required value={draft} onChange={event=>setDraft(event.target.value)}/>
   <NativeButton unstyled className="button ghost" disabled={busy||!draft.trim()}>Save</NativeButton><NativeButton unstyled type="button" className="button ghost" onClick={()=>setEdit(null)}>Cancel</NativeButton>
  </form>;
  const status=(next:'learning'|'paused'|'done')=>void commit({kind:'status',...key,status:next});
  return <div className="topic-row" key={topic.id}>
   <NativeButton unstyled type="button" className="subject-topic-label" title="Tap for history" onClick={()=>setDetail(topic.id)}>{topic.label}</NativeButton>
   {save&&<div className="subject-row">
    {topic.status==='learning'&&<><TopicAction label="Mark complete" onClick={()=>status('done')} disabled={busy}>✓</TopicAction><TopicAction label="Pause" onClick={()=>status('paused')} disabled={busy}>⏸</TopicAction></>}
    {topic.status==='paused'&&<TopicAction label="Unpause" onClick={()=>status('learning')} disabled={busy}>▶ Unpause</TopicAction>}
    {topic.status==='done'&&<>{lights.map(([rating,emoji])=><NativeButton unstyled type="button" key={rating} className="topic-rating-btn" aria-label={rating} aria-pressed={topic.rating===rating} disabled={busy} onClick={()=>void commit({kind:'rating',...key,rating})}>{emoji}</NativeButton>)}<TopicAction label="Being reviewed in class again" onClick={()=>status('learning')} disabled={busy}>↩</TopicAction></>}
    {topic.status!=='done'&&<TopicAction label="Edit" onClick={()=>{setEdit(topic);setDraft(topic.label);}} disabled={busy}>✎</TopicAction>}
    <TopicAction label="Delete" danger disabled={busy} onClick={()=>{if(window.confirm('Delete '+topic.label+'?'))void commit({kind:'delete',...key});}}>🗑</TopicAction>
   </div>}
  </div>;
 }
 const learning=subject.topics.filter(topic=>topic.status==='learning'),paused=subject.topics.filter(topic=>topic.status==='paused');
 const done=subject.topics.filter(topic=>topic.status==='done').sort((a,b)=>b.completedDate.localeCompare(a.completedDate));
 const history=active?.difficultyRatings?[...active.difficultyRatings].reverse():undefined;
 const detailDialog=active&&<SubjectDialog title={active.label} close={()=>{setDetail('');setError('');onDetailClose?.();}} locked={busy}>
   <div className="subject-event-detail"><div className="subject-detail-grid">
    {[['Subject',subject.name],['Status',active.status==='learning'?'Currently learning':active.status==='paused'?'Paused':'Completed'],['First noted',Number.isFinite(Date.parse(active.createdDate))?dateLabel(active.createdDate):'—'],['Last studied',Number.isFinite(Date.parse(active.lastStudied))?dateLabel(active.lastStudied):'Not yet']].map(([key,value])=><div key={key}><span>{key}</span><strong>{value}</strong></div>)}
   </div>
   {active.difficultyRatings===null?<p role="status">Saved difficulty history is unreadable. Recover it before editing.</p>:<div><h3>How challenging was it?</h3><p className="small">Optional — only fill this in if you want, it helps future study lean the right way.</p>
    {save&&<div className="subject-row">{difficulty.map(([rating,name])=><NativeButton unstyled type="button" className={'button '+(history?.[0]?.rating===rating?'primary':'ghost')} key={rating} disabled={busy} onClick={()=>void commit({kind:'difficulty',subjectId:subject.id,id:active.id,rating})}>{name}</NativeButton>)}</div>}
   </div>}
   {history&&history.length>0&&<div><h3>Past check-ins</h3><div className="subject-list">{history.slice(0,5).map((item,index)=><div className="topic-row" key={item.date+index}><span>{dateLabel(item.date)}</span><span className="small">{item.rating}</span></div>)}</div></div>}
   {error&&<p role="status">{error}</p>}</div>
  </SubjectDialog>;
 if(detailOnly)return detailDialog;
 return <>
  <h3>Currently learning in class</h3><div className="subject-list">{learning.length?learning.map(row):<p className="empty">Nothing added yet.</p>}</div>
  {save&&<form className="subject-topic-form" onSubmit={async event=>{event.preventDefault();if(await commit({kind:'add',subjectId:subject.id,label}))setLabel('');}}>
   <NativeInput unstyled aria-label="New topic" placeholder="e.g. Algebra 2" required maxLength={160} value={label} onChange={event=>setLabel(event.target.value)}/>
   <NativeButton unstyled className="button primary" disabled={busy}>+ Add topic</NativeButton>
  </form>}
  {error&&!active&&<p role="status">{error}</p>}
  {paused.length>0&&<section className="subject-topic-group"><h3>Paused</h3><div className="subject-list">{paused.map(row)}</div></section>}
  <section className="subject-topic-group"><h3>Already learnt</h3><div className="subject-list">{done.length?done.map(row):<p className="empty">Nothing completed yet.</p>}</div></section>
  {detailDialog}
 </>;
}

function TopicAction({label,onClick,children,disabled,danger=false}:{label:string;onClick:()=>void;children:ReactNode;disabled:boolean;danger?:boolean}){
 return <NativeButton unstyled type="button" className={'button ghost'+(danger?' danger':'')} aria-label={label} title={label} disabled={disabled} onClick={onClick}>{children}</NativeButton>;
}

export function SubjectPastPapers({subject,snapshot,save,onPendingChange}:{subject:ClassRecord;snapshot:LegacyStudySnapshot;save?:PaperResultSave;onPendingChange:(pending:boolean)=>void}){
 const firstYear=subjectReference[subject.taxonomyId]?.firstExamYear;
 const today=todayInIreland();
 const lastYear=Number(today.slice(0,4))-(today.slice(5)<'07-01'?1:0);
 const [selection,setSelection]=useState<{year:number;edit:boolean}|null>(null);
 const records=readPaperResults(snapshot,subject.id);
 const record=records.find(row=>row.year===selection?.year);
 const editing=selection?.edit===true;
 useEffect(()=>{onPendingChange(editing);return()=>onPendingChange(false);},[editing,onPendingChange]);
 if(!firstYear)return <p className="empty">There's no conventional written past paper for this subject (it's assessed by portfolio, project, or coursework instead).</p>;
 const markScheme=(year:number)=>{
  const query=new URLSearchParams({q:'site:examinations.ie '+subject.name+' '+year+' marking scheme'});
  return 'https://www.google.com/search?'+query.toString();
 };
 return <>
  <p className="small subject-paper-intro">Tick off past papers as you do them, and log a result the same way you would for a real exam — it feeds into the same study planning as everything else.</p>
  {Array.from({length:Math.max(0,lastYear-firstYear+1)},(_,index)=>{
   const year=lastYear-index,result=records.find(row=>row.year===year);
   return <NativeButton unstyled type="button" className={'past-paper-row'+(result?' done':'')} key={year} onClick={()=>setSelection({year,edit:false})}><span>{result?'✓ ':''}{year}</span><span className="small">{result?gradeLabel(result.result):'Not done'}</span></NativeButton>;
  })}
  {selection&&(selection.edit&&save?<SubjectDialog key="edit" title={subject.name+' '+selection.year+' paper'} large={false} close={()=>setSelection(null)} locked actions={false}>
   <GradeResultEditor title="Result" result={record?.result??null} save={result=>save({subjectId:subject.id,year:selection.year,result})} close={()=>setSelection(null)}/>
  </SubjectDialog>:<SubjectDialog key="choose" title={subject.name+' '+selection.year} large={false} close={()=>setSelection(null)} actions={<>
   <a className="button" href={markScheme(selection.year)} target="_blank" rel="noopener noreferrer">📄 Look at marking scheme</a>
   {save&&<NativeButton unstyled type="button" className="button primary" disabled={record?.editable===false} onClick={()=>setSelection({...selection,edit:true})}>✓ Mark my results</NativeButton>}</>}>
   <p className="small">Have a look at the marking scheme first, or go straight to logging your result.</p>{record?.editable===false&&<p role="status">More than one result exists for this year. Review the saved data before editing.</p>}
  </SubjectDialog>)}
 </>;
}
