import {useContext,useId,useState,type FormEvent} from 'react';
import {subjectNameKey,subjectTaxonomy} from '../../data/subject-profile';
import {NativeButton,NativeInput,NativeSelect,NativeTextArea} from '../../ui/native-controls';
import {ParityContext} from '../../parity/presentation';
import {variant} from '../../site';
import {eventKinds,timeLabel,type EventKind,type PlannerData,type Segment} from './planner-model';
import type {EventSlotDraft} from './planner-commands';
import type {SavePlanner} from './PlannerWorkspace';
import {TimetableDialog} from './TimetableDialog';
import {TimetableDateField,TimetableTimeField} from './TimetablePickers';

export type TimetableEditor = {segment?:Segment;date:string;timeOnly?:boolean;type?:EventKind;examPeriodId?:string};
export const timetableTypes={
 class:{label:'Class',icon:'◫',description:'A school subject or lesson',color:'#335CFF'},
 activity:{label:'Activity',icon:'◌',description:'Gym, club, commute, or personal time',color:'#E38A27'},
 sleep:{label:'Sleep',icon:'☾',description:'Planned overnight rest',color:'#746B91'},
 meal:{label:'Meal',icon:'◒',description:'A meal or regular break',color:'#FFC53D'},
 study:{label:'Planned study',icon:'✦',description:'A focused study block',color:'#2D9B6C'},
 travel:{label:'Travel',icon:'✈',description:'Commuting or getting somewhere — kept free of self study',color:'#8B8D98'},
} as const satisfies Record<EventKind,{label:string;icon:string;description:string;color:string}>;
export const timetableClassColours=['#E5484D','#F76B15','#F5A623','#FFC53D','#94C93D','#30A46C','#12A594','#00A2C7','#335CFF','#5B5BD6','#8E4EC6','#A855F7','#E93D82','#EC4899','#E54666','#D9552C','#2DA44E','#0D9488','#5E45CE','#D447A9','#DC2626','#059669','#2563EB','#C026D3'];
const jcSubjects=new Set(['maths', 'science', 'dcg', 'technology', 'english', 'irish', 'french', 'german', 'spanish', 'italian', 'latin', 'history', 'geography', 'business', 'religious-education', 'cspe', 'art', 'music', 'home-economics', 'materials-tech-wood', 'metalwork', 'sphe', 'ess']);
const leavingSubjects=new Set(['maths', 'applied-maths', 'physics', 'chemistry', 'physics-chemistry', 'biology', 'agricultural-science', 'engineering', 'construction-studies', 'dcg', 'computer-science', 'english', 'irish', 'french', 'german', 'spanish', 'italian', 'japanese', 'mandarin', 'latin', 'ancient-greek', 'lote', 'history', 'geography', 'business', 'accounting', 'economics', 'politics-society', 'classical-studies', 'religious-education', 'philosophy', 'art', 'music', 'home-economics', 'drama', 'lcvp', 'pe']);
export function timetableSubjectChoices(junior:boolean){
 return subjectTaxonomy.filter(item=>junior?jcSubjects.has(item.id):leavingSubjects.has(item.id)).sort((a,b)=>a.name.localeCompare(b.name));
}
const days=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const newTime=():EventSlotDraft=>({start:'09:00',end:'10:00',days:[]});
const valueOf=(form:FormData,key:string)=>String(form.get(key)??'');
type EditingSlot={key:string;slot:EventSlotDraft};
function initialSlots(editor:TimetableEditor):EditingSlot[]{
 const originals=editor.segment?.event.slots.filter(slot=>!editor.timeOnly||slot.index===editor.segment?.slotIndex)??[];
 if(!originals.length)return [{key:'new-first',slot:newTime()}];
 return originals.map(slot=>({key:slot.id??'original-'+slot.index,slot:{...(slot.id?{id:slot.id}:{}),start:timeLabel(slot.start),end:timeLabel(slot.end%1440),days:[...slot.days]}}));
}

export function TimetableEventEditor({editor,data,save,close}:{editor:TimetableEditor;data:PlannerData;save:SavePlanner;close:()=>void}){
 const formId=useId(),event=editor.segment?.event,timeOnly=editor.timeOnly===true&&!!event;
 const profile=data.subjectProfiles?.find(item=>item.id===event?.subjectId);
 const year=useContext(ParityContext)?.identity.yearGroup;
 const junior=year?['1st','2nd','3rd'].includes(year):variant==='jc';
 const taxonomy=timetableSubjectChoices(junior);
 const initialSubject=taxonomy.find(item=>subjectNameKey(item.name)===subjectNameKey(event?.title??''))?.id??(event?.title?'__other__':'');
 const type=event?.type??editor.type??'class';
 const [kind,setKind]=useState<EventKind>(()=>Object.hasOwn(timetableTypes,type)?type as EventKind:'class');
 const [title,setTitle]=useState(event?.title??'');
 const [recurring,setRecurring]=useState(!event?.date&&!editor.examPeriodId);
 const [date,setDate]=useState(event?.date??editor.date);
 const [exam,setExam]=useState(profile?.examSubject??true);
 const [subjectChoice,setSubjectChoice]=useState(initialSubject);
 const [supervised,setSupervised]=useState(!!event?.supervised);
 const [color,setColor]=useState(event?.color??timetableTypes.class.color);
 const [slots,setSlots]=useState(()=>initialSlots(editor));
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const colour=kind==='study'?(supervised?'#1F8A7A':timetableTypes.study.color):kind==='meal'||kind==='travel'?timetableTypes[kind].color:kind==='sleep'?event?.color??timetableTypes.sleep.color:color;
 const used=new Set(data.events.filter(other=>other.id!==event?.id&&other.type!=='study').map(other=>other.color?.toLowerCase()));
 const palette=timetableClassColours.filter(value=>value.toLowerCase()===color.toLowerCase()||!used.has(value.toLowerCase()));
 if(!palette.some(value=>value.toLowerCase()===color.toLowerCase()))palette.push(color);
 const heading=timeOnly?'Edit this time':event?'Edit timetable event':'Add to timetable';
 const onClose=()=>{if(!busy)close();};
 function update(key:string,change:Partial<EventSlotDraft>){
  setSlots(current=>current.map(row=>row.key===key?{...row,slot:{...row.slot,...change}}:row));
 }
 async function submit(submitEvent:FormEvent<HTMLFormElement>){
  submitEvent.preventDefault();
  if(busy)return;
  const form=new FormData(submitEvent.currentTarget);
  const items=slots.map(item=>item.slot);
  if(!items.length||items.some(slot=>!slot.start||!slot.end||slot.start===slot.end||recurring&&!slot.days.length)){
   setError('Give every time a different start and end'+(recurring?' and at least one day.':'.'));return;
  }
  if(!recurring&&!date){setError('Choose a date.');return;}
  const chosen=taxonomy.find(item=>item.id===subjectChoice);
  const name=kind==='class'&&exam&&subjectChoice!=='__other__'?chosen?.name??'':title.trim()||(kind==='sleep'?'Sleep':'');
  if(!timeOnly&&!name){setError(kind==='class'&&exam?'Choose a subject.':'Enter a name.');return;}
  const subjectId=kind==='class'?(event?.type==='class'&&subjectNameKey(event.title)===subjectNameKey(name)?event.subjectId:''):kind==='study'?valueOf(form,'subject'):'';
  setBusy(true);setError('');
  try{
   const first=items[0];
   const accepted=timeOnly&&event&&first?.id
    ?await save({kind:'save-event-slot',eventId:event.id,slot:{...first,id:first.id},yieldAutomatic:true})
    :!timeOnly&&await save({kind:'save-event-series',yieldAutomatic:true,...(editor.examPeriodId?{examPeriodId:editor.examPeriodId}:{}),event:{
     ...(event?{id:event.id}:{}),title:name,type:kind,date:recurring?'':date,slots:items,subjectId,
     notes:valueOf(form,'notes'),location:valueOf(form,'room'),inSchool:form.has('school'),
     supervised:kind==='study'&&supervised,color:colour,...(kind==='class'?{examSubject:exam}:{})
    }});
   if(accepted)close();else setError('The event could not be saved. Check the planner message and try again.');
  }finally{setBusy(false);}
 }
 return <TimetableDialog label={heading} close={onClose} wide actions={<><NativeButton type="button" className="button" onClick={onClose}>Cancel</NativeButton><NativeButton className="button primary" form={formId} type="submit" disabled={busy}>{event?'Save changes':'Add event'}</NativeButton></>}>
  <fieldset className="tt-event-settings" disabled={timeOnly}><div className="tt-type-picker">{Object.entries(timetableTypes).map(([id,item])=><NativeButton type="button" unstyled key={id} className="tt-type-option" aria-pressed={kind===id} onClick={()=>setKind(id as EventKind)}><span className="tt-type-symbol" aria-hidden="true">{item.icon}</span><strong>{item.label}</strong><span>{item.description}</span></NativeButton>)}</div></fieldset>
  <form id={formId} className="tt-event-form" onSubmit={submit}>
   <fieldset className="tt-event-settings" disabled={timeOnly}><div className="tt-form-grid">
    {kind==='study'&&<div className="tt-field tt-form-full"><span>Type of study</span><div className="tt-type-picker tt-study-types">
     <NativeButton type="button" unstyled className="tt-type-option" aria-pressed={!supervised} onClick={()=>setSupervised(false)}><strong>Self study</strong><span>Can be skipped or moved</span></NativeButton>
     <NativeButton type="button" unstyled className="tt-type-option" aria-pressed={supervised} onClick={()=>setSupervised(true)}><strong>Supervised study</strong><span>Always happens — e.g. compulsory study hall</span></NativeButton>
    </div></div>}
    {kind==='class'&&exam?<div className="tt-field"><label htmlFor={formId+'-taxonomy'}>Subject</label><NativeSelect id={formId+'-taxonomy'} value={subjectChoice} onChange={event=>setSubjectChoice(event.currentTarget.value)}>
     <option value="">Choose a subject…</option>{taxonomy.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}<option value="__other__">Other / not listed</option>
    </NativeSelect>{subjectChoice==='__other__'&&<NativeInput aria-label="Subject name" value={title} onChange={event=>setTitle(event.currentTarget.value)} placeholder="Subject name" maxLength={160} required/>}</div>:kind!=='sleep'&&<label className="tt-field">{kind==='study'?'Study block name':'Name'}<NativeInput placeholder={kind==='study'?'e.g. Maths past paper':kind==='class'?'e.g. SPHE':'e.g. Spanish class'} required value={title} onChange={event=>setTitle(event.currentTarget.value)} maxLength={160}/></label>}
    {kind==='class'&&<label className="tt-check"><NativeInput type="checkbox" checked={exam} onChange={event=>setExam(event.currentTarget.checked)}/>This is an exam subject <span>Uncheck for non-exam classes like SPHE or PE — homework for it still counts, but it won't be used to fill spare study time.</span></label>}
    {kind==='study'&&<label className="tt-field">Subject<NativeSelect name="subject" defaultValue={event?.subjectId??''}><option value="">No subject</option>{data.subjects.filter(subject=>data.subjectProfiles?.find(item=>item.id===subject.id)?.active!==false||subject.id===event?.subjectId).map(subject=><option value={subject.id} key={subject.id}>{subject.name}</option>)}</NativeSelect></label>}
    {kind==='class'&&<label className="tt-field">Teacher / room<NativeInput name="room" placeholder="Optional" defaultValue={event?.location??''} maxLength={160}/></label>}
    {(kind==='study'||kind==='activity')&&<label className="tt-check"><NativeInput type="checkbox" name="school" defaultChecked={event?.inSchool}/>This happens in school</label>}
    {kind!=='sleep'&&<div className="tt-field"><span>Colour</span><div className="tt-colors">
     {(kind==='study'||kind==='meal'||kind==='travel'?[colour]:palette).map(value=><NativeButton key={value} type="button" unstyled className="tt-color" style={{background:value}} aria-label={(kind==='study'||kind==='meal'||kind==='travel'?eventKinds[kind]+' colour':'Choose colour '+value)} aria-pressed={value.toLowerCase()===colour.toLowerCase()} onClick={()=>{if(kind==='class'||kind==='activity')setColor(value);}}/>)}
    </div></div>}
    <label className="tt-field tt-form-full">Details<NativeTextArea name="notes" placeholder="Optional notes, location, or study method" defaultValue={event?.notes??''} rows={2} maxLength={3000}/></label>
    <label className="tt-check tt-form-full"><NativeInput type="checkbox" checked={recurring} disabled={!!editor.examPeriodId||!!event&&event.slots.length>1} onChange={event=>setRecurring(event.currentTarget.checked)}/>Repeat weekly <span>Turn off for a single dated session.</span></label>
    {!recurring&&<div className="tt-form-full"><TimetableDateField label="Date" value={date} onChange={setDate}/></div>}
   </div></fieldset>
   {slots.map(({key,slot},index)=><div className="tt-slot" key={key}>
    <div className="tt-slot-top">
     <TimetableTimeField label={index?'Start time '+(index+1):'Start'} value={slot.start} onChange={value=>update(key,{start:value})}/>
     <TimetableTimeField label={index?'End time '+(index+1):'End'} value={slot.end} onChange={value=>update(key,{end:value})}/>
     {!timeOnly&&<NativeButton type="button" className="button icon danger" aria-label="Remove time" disabled={slots.length===1||!!slot.id} onClick={()=>setSlots(current=>current.filter(item=>item.key!==key))}>×</NativeButton>}
    </div>
    {recurring&&<div className="tt-days">{days.map((day,index)=><NativeButton type="button" key={day} unstyled aria-pressed={slot.days.includes(index)} onClick={()=>update(key,{days:slot.days.includes(index)?slot.days.filter(value=>value!==index):[...slot.days,index]})}>{day}</NativeButton>)}</div>}
   </div>)}
   {!timeOnly&&<NativeButton type="button" className="button tt-another-time" disabled={slots.length>=100} onClick={()=>setSlots(current=>[...current,{key:crypto.randomUUID(),slot:newTime()}])}>+ Another time</NativeButton>}
   {error&&<p role="status">{error}</p>}
  </form>
 </TimetableDialog>;
}
