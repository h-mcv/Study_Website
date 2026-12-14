import {useContext,useEffect,useRef,useState,type CSSProperties,type FormEvent} from 'react';
import {subjectNameKey} from '../../data/subject-profile';
import {ParityContext} from '../../parity/presentation';
import {variant} from '../../site';
import {NativeButton,NativeInput,NativeSelect} from '../../ui/native-controls';
import type {PlannerCommand} from './planner-commands';
import {readTime,type PlannerData} from './planner-model';
import type {SavePlanner} from './PlannerWorkspace';
import {schoolSyncFingerprint} from './school-schedule-sync';
import {TimetableDialog} from './TimetableDialog';
import {timetableClassColours,timetableSubjectChoices} from './TimetableEventEditor';
import {timetableClock} from './TimetablePickers';
import './legacy-school-periods.css';

const days=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const eraser='__erase__';
const clock=(value:string)=>timetableClock(readTime(value)??0);
const chipStyle=(color:string|undefined)=>({'--chip-color':color??'#335CFF'} as CSSProperties);

export function LegacySchoolPeriodBuilder({data,save,done,onPendingChange}:{
 data:PlannerData;save:SavePlanner|undefined;done:()=>void;onPendingChange?:((pending:boolean)=>void)|undefined;
}){
 const school=data.schoolPeriods;
 const [selected,setSelected]=useState<string|null>(null),[createdName,setCreatedName]=useState(''),[creating,setCreating]=useState(false);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const pending=useRef(false);
 useEffect(()=>{onPendingChange?.(busy||creating);return()=>onPendingChange?.(false);},[busy,creating,onPendingChange]);
 if(!school)return null;
 const subjects=data.subjectProfiles??[];
 const choices=subjects.filter(subject=>subject.active).sort((a,b)=>a.name.localeCompare(b.name));
 const selectedSubject=selected===null&&createdName?choices.find(subject=>subjectNameKey(subject.name)===createdName):choices.find(subject=>subject.id===selected);
 const dayKeys=Object.keys(school.periods).map(Number);
 const rows=dayKeys.map(day=>school.periods[day]!).reduce((best,day)=>day.length>best.length?day:best,[]);
 const sync=data.schoolSync;
 async function apply(command:PlannerCommand){
  if(!save||pending.current)return false;
  pending.current=true;setBusy(true);setMessage('');
  try{
   const saved=await save(command);
   if(!saved)setMessage('The change could not be saved. Review the timetable status and try again.');
   return saved;
  }finally{pending.current=false;setBusy(false);}
 }
 function select(id:string){setSelected((selectedSubject?.id??selected)===id?null:id);setCreatedName('');setMessage('');}
 function assign(day:number,periodId:string){
  if(!selectedSubject&&selected!==eraser){setMessage('Pick a class first.');return;}
  void apply({kind:'set-school-period',day,periodId,subjectId:selectedSubject?.id??null});
 }
 return <section className="parity-landing parity-dashboard parity-timetable legacy-school-periods">
  <header className="page-header"><div><h1>{school.name}</h1><p className="muted">Set up your classes: pick one on the right, then click its periods on the grid.</p></div>
   <NativeButton type="button" className="button primary" disabled={busy||creating} onClick={done}>Done</NativeButton></header>
  {school.assignments===null&&<p role="status">Saved period assignments need recovery before editing.</p>}
  {message&&<p role="status">{message}</p>}
  <section className="card timeline-card"><div className="period-grid-scroll"><table className="period-grid" aria-label="School periods">
   <thead><tr><th scope="col" aria-label="Period"/>{dayKeys.map(day=><th scope="col" key={day}>{days[day]}</th>)}</tr></thead>
   <tbody>{rows.map(row=><tr key={row.id} className={row.kind==='period'?undefined:'period-static-row'}>
    <th scope="row"><span className="period-row-label">{row.label}<span className="small">{clock(row.start)}–{clock(row.end)}</span></span></th>
    {dayKeys.map(day=>{
     if(!school.periods[day]?.some(period=>period.id===row.id))return <td key={day} className="period-missing-cell">—</td>;
     if(row.kind!=='period')return <td key={day} className="period-static-cell"/>;
     const subject=subjects.find(item=>item.id===school.assignments?.[String(day)]?.[row.id]);
     return <td key={day} className={'period-cell '+(subject?'filled':'empty')} style={subject?chipStyle(subject.color):undefined}>
      <NativeButton unstyled type="button" disabled={!save||busy||school.assignments===null} onClick={()=>assign(day,row.id)}
       aria-label={days[day]+' '+row.label+': '+(subject?.name??'Unassigned')}>{subject?.name}</NativeButton>
     </td>;
    })}
   </tr>)}</tbody>
  </table></div></section>
  <div className="timetable-info-grid">
   <section className="card side-note">
    <div className="section-title"><h2>Your classes</h2>{save&&<NativeButton type="button" className="button icon" aria-label="Create class" disabled={busy} onClick={()=>setCreating(true)}>＋</NativeButton>}</div>
    <p className="small">{(selectedSubject||selected===eraser)?'Click periods on the grid to fill them in — click adjoining periods with the same class to make a double or triple.':'Pick a class, then click periods on the grid to fill them in.'}</p>
    <div className="period-class-list">
     <NativeButton unstyled type="button" className={'period-class-chip eraser'+(selected===eraser?' selected':'')} aria-pressed={selected===eraser} onClick={()=>select(eraser)}>✕ Eraser</NativeButton>
     {choices.map(subject=><NativeButton unstyled type="button" className={'period-class-chip'+(selectedSubject?.id===subject.id?' selected':'')}
      key={subject.id} style={chipStyle(subject.color)} aria-pressed={selectedSubject?.id===subject.id} onClick={()=>select(subject.id)}><i/>{subject.name}</NativeButton>)}
     {!choices.length&&<p className="empty">No classes yet — create one below.</p>}
    </div>
   </section>
   {!!data.schoolPresets?.length&&<section className="card side-note"><h2>Preset events</h2>{data.schoolPresets.map(preset=>{
    const available=[...new Set(preset.slots.flatMap(slot=>slot.days))].sort((a,b)=>a-b);
    const enabled=preset.enabledDays;
    const setDays=(value:number[])=>apply({kind:'set-school-preset',presetId:preset.id,days:value});
    return <div className="preset-event-row" key={preset.id}>
     <label className="switch-row"><NativeInput type="checkbox" checked={!!enabled?.length} disabled={!save||busy||enabled===null}
      onChange={event=>void setDays(event.currentTarget.checked?available:[])}/> <strong>{preset.name}</strong></label>
     <span className="small">{preset.slots.map(slot=>slot.days.map(day=>days[day]).join('/')+' '+clock(slot.start)+'–'+clock(slot.end)).join(' · ')}</span>
     {enabled===null?<p role="status">This preset needs recovery.</p>:<div className="day-chips">{available.map(day=>{
      const on=enabled.includes(day);
      return <NativeButton unstyled type="button" key={day} className={'day-chip'+(on?' active':'')} disabled={!save||busy}
       aria-label={preset.name+' · '+days[day]} aria-pressed={on} onClick={()=>void setDays(on?enabled.filter(item=>item!==day):[...enabled,day])}>{days[day]}</NativeButton>;
     })}</div>}
    </div>;
   })}</section>}
   {sync&&(sync.pending||sync.matches.length>0)&&<section className="card side-note"><h2>Review existing timetable</h2>
    <p className="small">{sync.matches.length} existing events can be matched without changing their times or IDs.</p>
    {sync.matches.length>0&&<ul>{sync.matches.map(entry=><li key={entry.eventId}>{entry.name}</li>)}</ul>}
    {save&&<NativeButton type="button" className="button" disabled={busy} onClick={()=>{
     if(window.confirm('Match the listed events to the school timetable?'))void apply({kind:'sync-school-schedule',fingerprint:schoolSyncFingerprint(sync)});
    }}>{sync.matches.length?'Apply school matches':'Acknowledge school timetable review'}</NativeButton>}
   </section>}
  </div>
  {creating&&<CreatePeriodClass data={data} busy={busy} close={()=>{if(!pending.current)setCreating(false);}} save={async command=>{
   if(await apply(command)){setSelected(null);setCreatedName(subjectNameKey(command.title));setCreating(false);}
   else return false;
   return true;
  }}/>}
 </section>;
}

function CreatePeriodClass({data,busy,close,save}:{data:PlannerData;busy:boolean;close:()=>void;save:(command:Extract<PlannerCommand,{kind:'save-period-class'}>)=>Promise<boolean>}){
 const year=useContext(ParityContext)?.identity.yearGroup;
 const catalogue=timetableSubjectChoices(year?['1st','2nd','3rd'].includes(year):variant==='jc');
 const used=new Set([...data.events.map(event=>event.color),...(data.subjectProfiles??[]).map(subject=>subject.color)].map(color=>color?.toLowerCase()));
 const colours=timetableClassColours.filter(color=>!used.has(color.toLowerCase()));
 const [choice,setChoice]=useState(''),[name,setName]=useState(''),[exam,setExam]=useState(true);
 const [color,setColor]=useState(colours[0]??'#335CFF'),[error,setError]=useState('');
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const subject=catalogue.find(item=>item.id===choice);
  const title=subject?.name??(choice==='other'?name.trim():'');
  if(!title){setError('Choose or enter a subject.');return;}
  setError('');
  if(!await save({kind:'save-period-class',title,taxonomyId:subject?.id??'',color,examSubject:exam}))setError('The class could not be saved. Review the timetable and try again.');
 }
 return <TimetableDialog label="Create class" close={close} actions={<><NativeButton type="button" className="button" disabled={busy} onClick={close}>Cancel</NativeButton>
  <NativeButton type="submit" className="button primary" form="period-class-form" disabled={busy}>Create</NativeButton></>}>
  <form id="period-class-form" className="legacy-period-class-form" onSubmit={submit}>
   <label className="field">Subject<NativeSelect value={choice} onChange={event=>setChoice(event.currentTarget.value)}>
    <option value="">Choose a subject…</option>{catalogue.map(subject=><option key={subject.id} value={subject.id}>{subject.name}</option>)}<option value="other">Other / not listed</option>
   </NativeSelect></label>
   {choice==='other'&&<NativeInput type="text" aria-label="Subject name" placeholder="Subject name" maxLength={160} value={name} onChange={event=>setName(event.currentTarget.value)}/>}
   <label className="switch-row"><NativeInput type="checkbox" checked={exam} onChange={event=>setExam(event.currentTarget.checked)}/> This is an exam subject <span className="small">Uncheck for non-exam classes like SPHE or PE — homework for it still counts, but it won't be used to fill spare study time.</span></label>
   <div role="group" aria-label="Colour"><span>Colour</span><div className="color-picker">{colours.map(option=><NativeButton unstyled type="button" key={option}
    className={'color-choice'+(color===option?' selected':'')} aria-label={'Choose colour '+option} aria-pressed={color===option} style={{background:option}} onClick={()=>setColor(option)}/>)}</div></div>
   {error&&<p role="alert">{error}</p>}
  </form>
 </TimetableDialog>;
}
