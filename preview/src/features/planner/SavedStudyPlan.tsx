import {ClassCoverageEditor} from '../learning/ClassCoverageEditor';
import type {ReviewSummary} from '../flashcards/review-summary';
import {useContext,useState,type FormEvent} from 'react';
import {Button,TextInput,SelectField} from '../../ui/controls';
import {dateKey} from '../exam-prep/prep-model.ts';
import {calendarSegments} from './planner-calendar';
import {addDays,dayLabel,readDate,timeLabel,type PlannerData} from './planner-model';
import {type SavedStudyBlock,type SavedStudyItem} from './saved-study-plans';
import { CustomStudyTemplate } from './CustomStudyTemplate';
import {SelfStudyAutomation} from './SelfStudyAutomation';
import {type PlanningMode} from './study-plan-generation';
import {type SavePlanner} from './PlannerWorkspace';
import {ParityContext} from '../../parity/presentation';
import {validTimetableColor} from './timetable-layout';

function StudyBlock({block,data,date,scheduled,save,index=1}:{block:SavedStudyBlock;data:PlannerData;date:string;scheduled:boolean;save:SavePlanner|undefined;index?:number}){
 const parity=!!useContext(ParityContext);
 const today=dateKey(),[editing,setEditing]=useState(false),[subject,setSubject]=useState(''),[label,setLabel]=useState(''),[minutes,setMinutes]=useState('25'),[logItem,setLogItem]=useState<SavedStudyItem|null>(null),[actual,setActual]=useState(''),[busy,setBusy]=useState(false);
 const [editItem,setEditItem]=useState<SavedStudyItem|null>(null),[editedLabel,setEditedLabel]=useState(''),[editedMinutes,setEditedMinutes]=useState('');
 const used=block.items.reduce((sum,item)=>sum+item.minutes,0),remaining=Math.max(0,block.end-block.start-used);
 const identity={date,eventId:block.eventId,slotId:block.slotId};
 const current=logItem&&block.items.find(item=>item.id===logItem.id&&!item.logged);
 const currentEdit=editItem&&block.items.find(item=>item.id===editItem.id&&!item.logged);
 async function update(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!save||busy||!currentEdit)return;setBusy(true);
  try{if(await save({kind:'edit-study-item',...identity,itemId:currentEdit.id,label:editedLabel,minutes:Number(editedMinutes)}))setEditItem(null);}finally{setBusy(false);}
 }
 async function add(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!save||busy)return;setBusy(true);
  try{if(await save({kind:'add-study-item',...identity,subjectId:subject,label,minutes:Number(minutes)})){setEditing(false);setLabel('');}}finally{setBusy(false);}
 }
 async function log(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!save||busy||!current)return;setBusy(true);
  try{if(await save({kind:'log-study-item',...identity,itemId:current.id,actualLabel:actual})){setLogItem(null);setActual('');}}finally{setBusy(false);}
 }
 return <section className={parity?"card study-block":"sl-card sl-stack"} aria-label={'Study block '+timeLabel(block.start)+'–'+timeLabel(block.end)}>
 {parity?<div className="study-block-head"><h3>Study Block {index}</h3><span className="pill neutral">{timeLabel(block.start)} – {timeLabel(block.end)} · {block.end-block.start}m</span></div>:<h4>{timeLabel(block.start)}–{timeLabel(block.end)} · {block.end-block.start} minutes</h4>}
 <p className="sl-help">{used} minutes planned · {remaining} minutes unallocated{!scheduled?' · Historical or changed timetable block':''}</p>
 <div className={parity?'study-items':'sl-stack'}>
 {!block.items.length&&<p className={parity?'empty':undefined}>{parity?'Nothing planned for this block yet.':'No saved work in this block.'}</p>}
 {block.items.map(item=>{const color=data.subjectProfiles?.find(s=>s.id===item.subjectId)?.color;return <div className={parity?'study-item'+(item.logged?' logged':''):'sl-card sl-stack'} key={item.id}>
 {parity?<><div className="study-item-main"><span className="subject-dot" style={{background:validTimetableColor(color)?color:'#999'}}/><div className="study-item-text"><strong>{item.logged?item.loggedLabel:item.label}</strong><span className="small">{data.subjects.find(s=>s.id===item.subjectId)?.name??'Previous subject'} · {item.minutes}m</span></div></div>{item.logged&&<span className="pill good">Logged ✓</span>}</>:<><strong>{item.logged?item.loggedLabel:item.label}</strong><span>{data.subjects.find(s=>s.id===item.subjectId)?.name??'Previous subject'} · {item.minutes} min{item.logged?' · Logged':''}</span></>}
 {save&&!item.logged&&<div className="sl-row">{date<=today&&<Button size="sm" disabled={busy} onClick={()=>{setEditing(false);setEditItem(null);setLogItem(item);setActual(item.label.replace(/^(Prep: |Homework: |Project: |Review: |Quick review: )/,''));}}>{parity?'Log this':'Log '+item.label}</Button>}{date>=today&&scheduled&&<Button size="sm" variant="outline" disabled={busy} onClick={()=>{setEditing(false);setLogItem(null);setEditItem(item);setEditedLabel(item.label);setEditedMinutes(String(item.minutes));}}>Edit {item.label}</Button>}{date>=today&&<Button size="sm" variant="outline" disabled={busy} onClick={()=>{if(window.confirm('Remove this unlogged study item?'))void save({kind:'remove-study-item',...identity,itemId:item.id});}}>Remove {item.label}</Button>}</div>}
 </div>;})}</div>
 {currentEdit&&<form className="sl-stack" onSubmit={update}><TextInput label="Edit study activity" value={editedLabel} maxLength={500} required disabled={busy||currentEdit.linked} onChange={event=>setEditedLabel(event.target.value)}/><TextInput label="Edit study minutes" type="number" min={1} max={remaining+currentEdit.minutes} step={1} required value={editedMinutes} onChange={event=>setEditedMinutes(event.target.value)}/>{currentEdit.linked&&<p className="sl-help">This activity is linked to a task or topic. Its original label and identity are retained.</p>}<div className="sl-row"><Button type="submit" disabled={busy||!editedLabel.trim()||!Number.isInteger(Number(editedMinutes))||Number(editedMinutes)<1||Number(editedMinutes)>remaining+currentEdit.minutes}>Save activity changes</Button><Button variant="outline" onClick={()=>setEditItem(null)} disabled={busy}>Cancel edit</Button></div></form>}
 {current&&<form className="sl-stack" onSubmit={log}><TextInput label="What did you actually study?" value={actual} maxLength={500} required disabled={busy} onChange={event=>setActual(event.target.value)}/><p className="sl-help">Logging updates review history and awards {Math.round(current.minutes/60*10)} coins. It does not mark a homework task complete or change a grade.</p><div className="sl-row"><Button type="submit" disabled={busy||!actual.trim()}>Confirm study log</Button><Button variant="outline" disabled={busy} onClick={()=>setLogItem(null)}>Cancel log</Button></div></form>}
 {save&&scheduled&&date>=today&&remaining>0&&!editing&&!current&&!currentEdit&&<Button variant="outline" onClick={()=>{setEditing(true);setMinutes(String(Math.min(25,remaining)));}}>Add study item</Button>}
 {save&&editing&&<form className="sl-stack" onSubmit={add}><SelectField label="Study subject" options={[{id:'',label:'Choose a subject'},...data.subjects.map(s=>({id:s.id,label:s.name}))]} value={subject} onChange={setSubject}/><TextInput label="Study activity" value={label} maxLength={500} required onChange={event=>setLabel(event.target.value)}/><TextInput label="Study minutes" type="number" min={1} max={remaining} step={1} required value={minutes} onChange={event=>setMinutes(event.target.value)}/><div className="sl-row"><Button type="submit" disabled={busy||!subject||!label.trim()||Number(minutes)<1||Number(minutes)>remaining}>Save study item</Button><Button variant="outline" disabled={busy} onClick={()=>setEditing(false)}>Cancel</Button></div></form>}
 </section>;
}
export function SavedStudyPlan({data,review,save,refreshProposal,openGuided,openTimetable}:{data:PlannerData;review?:ReviewSummary|undefined;save:SavePlanner|undefined;refreshProposal?:()=>Promise<boolean>;openGuided?:()=>void;openTimetable?:()=>void}){
 const parity=!!useContext(ParityContext),[optionsOpen,setOptionsOpen]=useState(false);
 const [date,setDate]=useState(()=>dateKey());
 const mode=data.planningMode??'topics';
 const saved=data.studyDays?.find(day=>day.date===date);
 const scheduled=calendarSegments(data,date).flatMap(segment=>{
  const slot=segment.event.slots.find(s=>s.index===segment.slotIndex);
  return segment.sourceDate===date&&segment.event.type==='study'&&slot?.id?[{eventId:segment.eventId,slotId:slot.id,start:segment.start,end:segment.end,items:[]} satisfies SavedStudyBlock]:[];
 });
 const blocks=[...(saved?.blocks??[]),...scheduled.filter(b=>!saved?.blocks.some(s=>s.eventId===b.eventId&&s.slotId===b.slotId))].sort((a,b)=>a.start-b.start);
 const options=<>

 {save&&data.planningMode!==null&&<div className="sl-card sl-stack"><SelectField label="Study planning mode" options={[{id:'topics',label:'Automatic — learning engine'},{id:'subject',label:'Automatic — by subject'},{id:'custom',label:'My own timetable'},{id:'none',label:'Manual only'}]} value={mode} onChange={value=>{if(['topics','subject','custom','none'].includes(value))void save({kind:'set-planning-mode',mode:value as PlanningMode});}}/>{mode!=='none'&&date>=dateKey()&&scheduled.length>0&&<Button onClick={()=>void save({kind:'generate-study-plan',date})}>Fill remaining study blocks</Button>}{mode!=='none'&&date>=dateKey()&&scheduled.length>0&&saved?.readable&&saved.blocks.some(b=>b.items.some(i=>!i.logged)||scheduled.some(s=>s.eventId===b.eventId&&s.slotId===b.slotId&&(s.start!==b.start||s.end!==b.end)))&&<Button variant="outline" onClick={()=>{if(window.confirm('Replace all unlogged items on this date? Logged work and other dates stay unchanged.'))void save({kind:'regenerate-study-plan',date});}}>Regenerate this day</Button>}<p className="sl-help">Fill adds to existing items; regeneration replaces unlogged items after confirmation. The learning engine leaves time for breaks when planning from reviewed resources. Custom mode uses your existing saved weekly template.</p></div>}
 {save&&mode==='custom'&&<CustomStudyTemplate data={data} save={save}/>}
 <ClassCoverageEditor data={data} review={review} save={save}/>
 <SelfStudyAutomation data={data} save={save} {...(refreshProposal?{refresh:refreshProposal}:{})}/>
 </>;
 const today=date===dateKey();
 return <section className={parity?"parity-landing parity-dashboard parity-study":"sl-ui sl-tool sl-stack"} aria-label="Dated study plan">
 {parity?<><div className="page-header"><p className="muted">{mode==='custom'?'The study timetable you built — change it any time.':'What to study in each block, planned for you.'}</p><div className="toolbar">{save&&<Button variant="outline" aria-expanded={optionsOpen} onClick={()=>setOptionsOpen(v=>!v)}>{mode==='custom'?'Edit my timetable':'Planning options'}</Button>}{today&&openGuided&&<Button onClick={openGuided}>▶ Start Study Mode</Button>}</div></div><div className="weekbar"><h2>{today?'Today':dayLabel(date,'full')}</h2><div className="toolbar"><Button variant="outline" aria-label="Previous day" onClick={()=>setDate(addDays(date,-1))}>← {new Intl.DateTimeFormat('en-IE',{weekday:'short',timeZone:'UTC'}).format(new Date(addDays(date,-1)+'T00:00:00Z'))}</Button><Button variant="outline" onClick={()=>setDate(dateKey())}>Today</Button><Button variant="outline" aria-label="Next day" onClick={()=>setDate(addDays(date,1))}>{new Intl.DateTimeFormat('en-IE',{weekday:'short',timeZone:'UTC'}).format(new Date(addDays(date,1)+'T00:00:00Z'))} →</Button></div></div></>:<><h3>Study plan</h3>{openGuided&&<Button onClick={openGuided}>Start Study Mode</Button>}<div className="sl-row"><Button variant="outline" onClick={()=>setDate(addDays(date,-1))}>Previous day</Button><Button variant="outline" onClick={()=>setDate(dateKey())}>Today</Button><Button variant="outline" onClick={()=>setDate(addDays(date,1))}>Next day</Button></div><TextInput label="Study date" type="date" value={date} onChange={event=>{if(readDate(event.target.value))setDate(event.target.value);}}/><p>{dayLabel(date,'full')}</p></>}
 {(!parity||optionsOpen)&&options}

 {data.studyDays===null||saved?.readable===false?<p role="status">Saved study data needs recovery before editing. Existing records have not been changed.</p>:<div className={parity?'study-blocks':'sl-stack'}>{blocks.length?blocks.map((block,index)=><StudyBlock index={index+1} key={JSON.stringify([date,block.eventId,block.slotId])} block={block} data={data} date={date} scheduled={scheduled.some(s=>s.eventId===block.eventId&&s.slotId===block.slotId&&s.start===block.start&&s.end===block.end)} save={save}/>):parity?<section className="card section"><p className="empty">{data.events.some(event=>event.type==='study')?'No study block is scheduled for this day.':'Add a study block to your timetable to plan what to do in it.'}</p>{!data.events.some(event=>event.type==='study')&&openTimetable&&<Button onClick={openTimetable}>+ Add a study block</Button>}</section>:<p>No study blocks scheduled or saved for this date.</p>}</div>}
 {!parity&&<p className="sl-help">Manually plan activities within your scheduled study blocks. Existing logs remain available even if the timetable changes. Additional free-window recommendations are available in the separate Recommended study view.</p>}</section>;
}
