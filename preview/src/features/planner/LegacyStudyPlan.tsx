import {useMemo,useState,type FormEvent} from 'react';
import {NativeButton,NativeInput} from '../../ui/native-controls';
import {LegacyDialog} from '../../parity/LegacyDialog';
import {dateKey} from '../exam-prep/prep-model';
import {addDays,type PlannerData} from './planner-model';
import {calendarSegments} from './planner-calendar';
import {validTimetableColor} from './timetable-layout';
import {CustomStudyTemplate} from './CustomStudyTemplate';
import type {SavePlanner} from './PlannerWorkspace';
import type {SavedStudyBlock,SavedStudyDay,SavedStudyItem} from './saved-study-plans';
import './legacy-study-plan.css';

const dateLabel=(date:string,options:Intl.DateTimeFormatOptions)=>new Intl.DateTimeFormat('en-IE',{...options,timeZone:'UTC'}).format(new Date(date+'T00:00:00Z'));
function clock(value:number){
 const hour=Math.floor(value/60)%24;
 return (hour%12||12)+':'+String(value%60).padStart(2,'0')+' '+(hour<12?'AM':'PM');
}
function duration(value:number){
 const hours=Math.floor(value/60),minutes=value%60;
 return hours&&minutes?hours+'h '+minutes+'m':hours?hours+'h':minutes+'m';
}
function StudyBlock({block,stored,data,date,index,save,onDraftChange,openTopic}:{block:SavedStudyBlock;stored?:SavedStudyBlock|undefined;data:PlannerData;date:string;index:number;save?:SavePlanner|undefined;onDraftChange:(pending:boolean)=>void;openTopic?:((subjectId:string,id:string)=>void)|undefined}){
 const [active,setActive]=useState(''),[actual,setActual]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const current=block.items.find(item=>item.id===active&&!item.logged);
 function start(item:SavedStudyItem){
  setActive(item.id);setActual(item.label.replace(/^(Prep: |Review: |Quick review: )/,''));setError('');onDraftChange(true);
 }
 function cancel(){setActive('');setError('');onDraftChange(false);}
 async function log(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(!save||busy||!current)return;
  setBusy(true);setError('');
  try{
   const ok=await save({kind:'log-study-item',date,eventId:block.eventId,slotId:block.slotId,itemId:current.id,actualLabel:actual,...(stored?.items.some(item=>item.id===current.id)?{}:{projected:true})});
   if(ok)cancel();
   else setError('The log was not confirmed. Your entry is still available.');
  }finally{setBusy(false);}
 }
 return <section className="card study-block" aria-label={'Study block '+clock(block.start)+'–'+clock(block.end)}>
  <div className="study-block-head"><h3>Study Block {index}</h3><span className="pill neutral">{clock(block.start)} – {clock(block.end)} · {duration(block.end-block.start)}</span></div>
  <div className="study-items">
   {!block.items.length&&<p className="empty">Nothing planned for this block yet.</p>}
   {block.items.map(item=>{
    const profile=data.subjectProfiles?.find(subject=>subject.id===item.subjectId);
    const subject=data.subjects.find(subject=>subject.id===item.subjectId);
    const topicId=item.classTopicId;
    const link=topicId&&openTopic?()=>openTopic(item.subjectId,topicId):undefined;
    const topicContent=<><span className="subject-dot" style={{background:validTimetableColor(profile?.color)?profile.color:'#999'}}/>
       <div className="study-item-text"><strong>{item.logged?item.loggedLabel:item.label}</strong><span className="small">{subject?subject.name+' · ':''}{duration(item.minutes)}{item.examName?' · ahead of '+item.examName:''}{link?' · tap for history':''}</span></div></>;

    return <div key={item.id}>
     <div className={'study-item'+(item.logged?' logged':'')}>
      {link?<NativeButton unstyled type="button" className="study-item-main study-topic-link" disabled={!!active} onClick={link}>{topicContent}</NativeButton>:<div className="study-item-main">{topicContent}</div>}
      {item.logged?<span className="pill good">Logged ✓</span>:save&&date<=dateKey()&&<NativeButton unstyled type="button" className="button ghost" disabled={busy||!!active} onClick={()=>start(item)}>Log this</NativeButton>}
     </div>
     {current?.id===item.id&&<form className="study-log-form" onSubmit={log}>
      <NativeInput unstyled aria-label="What did you actually study?" placeholder="What did you actually study?" autoFocus maxLength={500} value={actual} disabled={busy} onChange={event=>setActual(event.target.value)}/>
      <NativeButton unstyled className="button primary" disabled={busy}>Save</NativeButton><NativeButton unstyled type="button" className="button ghost" disabled={busy} onClick={cancel}>Cancel</NativeButton>
      {error&&<p role="status">{error}</p>}
     </form>}
    </div>;
   })}
  </div>
 </section>;
}

export function LegacyStudyPlan({data,save,openGuided,openTimetable,onPendingChange,projectStudyDay,openTopic}:{projectStudyDay?:((date:string)=>SavedStudyDay|null)|undefined;data:PlannerData;save:SavePlanner|undefined;openGuided:()=>void;openTimetable:()=>void;openTopic?:((subjectId:string,id:string)=>void)|undefined;onPendingChange:(pending:boolean)=>void}){
 const [date,setDate]=useState(()=>dateKey()),[templateOpen,setTemplateOpen]=useState(false),[infoOpen,setInfoOpen]=useState(false);
 const [draftBlock,setDraftBlock]=useState('');
 const today=date===dateKey(),mode=data.planningMode??'topics';
 const saved=data.studyDays?.find(day=>day.date===date);
 const projected=useMemo(()=>data.studyDays!==null&&saved?.readable!==false?projectStudyDay?.(date):null,[data,date,saved,projectStudyDay]);
 const displayed=projected??saved;
 const scheduled=calendarSegments(data,date).flatMap(segment=>{
  const slot=segment.event.slots.find(item=>item.index===segment.slotIndex);
  return segment.sourceDate===date&&segment.event.type==='study'&&slot?.id?[{eventId:segment.eventId,slotId:slot.id,start:segment.start,end:segment.end,items:[]} satisfies SavedStudyBlock]:[];
 });
 const blocks=[...(displayed?.blocks??[]),...scheduled.filter(block=>!displayed?.blocks.some(item=>item.eventId===block.eventId&&item.slotId===block.slotId))].sort((a,b)=>a.start-b.start);
 const hasStudyBlocks=data.events.some(event=>event.type==='study');
 const hasTemplate=!!data.customTemplate?.some(slot=>Boolean(slot.entries?.length));
 const templateLabel=hasTemplate?'Edit my timetable':'Build my timetable';
 return <section className="parity-landing parity-dashboard parity-study" aria-label="Dated study plan">
  <div className="page-header"><div><h1>Study plan</h1><p className="muted">{mode==='custom'?'The study timetable you built — change it any time.':'What to study in each block, planned for you.'} <NativeButton unstyled type="button" className="button dashboard-info" aria-label="How this works" onClick={()=>setInfoOpen(true)}>i</NativeButton></p></div><div className="toolbar">
   {save&&mode==='custom'&&<NativeButton unstyled type="button" className="button" onClick={()=>setTemplateOpen(true)}>🗓 {templateLabel}</NativeButton>}
   {today&&<NativeButton unstyled type="button" className="button primary" disabled={!!draftBlock} onClick={openGuided}>▶ Start Study Mode</NativeButton>}
  </div></div>
  <div className="row study-prep-links"><a className="button" href="/study?section=today" onClick={event=>{if(draftBlock)event.preventDefault();}}>What should I study today?</a><a className="button" href="/study?section=mistakes" onClick={event=>{if(draftBlock)event.preventDefault();}}>Mistake notebook</a></div>
  <div className="weekbar"><h2>{today?'Today':dateLabel(date,{weekday:'long',month:'long',day:'numeric'})}</h2><div className="toolbar">
   <NativeButton unstyled type="button" className="button" disabled={!!draftBlock} aria-label="Previous day" onClick={()=>setDate(addDays(date,-1))}>← {dateLabel(addDays(date,-1),{weekday:'short'})}</NativeButton>
   <NativeButton unstyled type="button" className="button" disabled={!!draftBlock} onClick={()=>setDate(dateKey())}>Today</NativeButton>
   <NativeButton unstyled type="button" className="button" disabled={!!draftBlock} aria-label="Next day" onClick={()=>setDate(addDays(date,1))}>{dateLabel(addDays(date,1),{weekday:'short'})} →</NativeButton>
  </div></div>
  {mode==='custom'&&!hasTemplate&&hasStudyBlocks&&save&&<p className="study-template-banner"><strong>You haven't built your study timetable yet.</strong> Choose which subjects go in each study session — it takes a minute and repeats every week. <NativeButton unstyled type="button" className="button primary" onClick={()=>setTemplateOpen(true)}>Build my timetable</NativeButton></p>}
  {templateOpen&&save&&<LegacyDialog label="My study timetable" close={()=>setTemplateOpen(false)} wide><CustomStudyTemplate data={data} save={save}/><NativeButton unstyled type="button" className="button" onClick={()=>setTemplateOpen(false)}>Close</NativeButton></LegacyDialog>}
  {infoOpen&&<LegacyDialog label="How the Study page works" close={()=>setInfoOpen(false)}><h2>How the Study page works</h2><p>Each study block on your timetable is filled automatically using tasks due soon, topics due for review and how each subject is tracking. Subjects with an upcoming exam receive more weight. Log what you actually studied afterwards to schedule it for review.</p><NativeButton unstyled type="button" className="button primary" onClick={()=>setInfoOpen(false)}>Got it</NativeButton></LegacyDialog>}
  {data.studyDays===null||saved?.readable===false?<p role="status">Saved study data needs recovery before editing.</p>:<div className="study-blocks">
   {blocks.length?blocks.map((block,index)=>{
    const key=JSON.stringify([date,block.eventId,block.slotId]);
    return <StudyBlock key={key} index={index+1} block={block} stored={saved?.blocks.find(item=>item.eventId===block.eventId&&item.slotId===block.slotId)} data={data} date={date} openTopic={!draftBlock?openTopic:undefined} save={!draftBlock||draftBlock===key?save:undefined} onDraftChange={pending=>{setDraftBlock(pending?key:'');onPendingChange(pending);}}/>;
   }):<section className="card section"><p className="empty">{hasStudyBlocks?'No supervised study block is scheduled for this day.':'Add a study block to your timetable — e.g. after-school supervised study — and this page will automatically plan what to do in it.'}</p>{!hasStudyBlocks&&save&&<NativeButton unstyled type="button" className="button primary" onClick={openTimetable}>+ Add a study block</NativeButton>}</section>}
  </div>}
 </section>;
}
