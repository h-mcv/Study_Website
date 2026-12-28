import {useState} from 'react';
import {NativeButton,NativeInput,NativeSelect,NativeTextArea} from '../../ui/native-controls';
import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {readDate,readTime} from '../planner/planner-model';
import {AssessmentDialog,WizardStep} from './AssessmentDialog';
import {AssessmentTopicPicker,assignableTopics,wizardSubjects} from './AssessmentTopicPicker';
import {assessmentDate,assessmentSubjectColor} from './legacy-assessment-display';
import {appendSupervisedDates,clashingSitting,examKinds,supervisedDateChoices,type ExamKind,type ExamSetupCommand,type ExamSittingDraft,type SupervisedDraft} from './exam-setup-model';

type Batch={key:number;dates:string[];start:string;end:string};
type Step='kind'|'dates'|'subject'|'confirm'|'custom'|'study';
const initialBatch:Batch={key:0,dates:[],start:'16:00',end:'17:00'};
const draftSitting=(subjectId:string,date:string):ExamSittingDraft=>({subjectId,customName:'',date,start:'09:30',end:'11:30',notes:'',topicIds:[],topicsUnknown:false});

export function LegacyExamWizard({snapshot,save,close,back,exam,imported,studyOnly}:{snapshot:LegacyStudySnapshot;save:(command:ExamSetupCommand)=>Promise<boolean>;close:()=>void;back:()=>void;exam?:ExamSetupCommand;imported:{start:string;end:string;sittings:ExamSittingDraft[]}|null;studyOnly:boolean}){
 const subjects=wizardSubjects(snapshot);
 const [step,setStep]=useState<Step>(studyOnly?'study':'kind');
 const [kind,setKind]=useState<ExamKind|''>(exam?.kind??''),[name,setName]=useState(exam?.name??'');
 const [start,setStart]=useState(exam?.start??imported?.start??''),[end,setEnd]=useState(exam?.end??imported?.end??'');
 const [sittings,setSittings]=useState(exam?.sittings??imported?.sittings??[]);
 const [entries,setEntries]=useState<ExamSittingDraft[]>([]);
 const [index,setIndex]=useState(0),[sitting,setSitting]=useState<ExamSittingDraft|null>(null);
 const [batches,setBatches]=useState<Batch[]>([initialBatch]);
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const dates=supervisedDateChoices(start,end);
 const year=isRecord(snapshot.settings)?snapshot.settings.yearGroup:null;
 const kinds=examKinds.filter(k=>k.id===exam?.kind||k.id==='jc'&&year==='3rd'||k.id==='lc'&&year==='6th'||k.id==='mock'&&(year==='3rd'||year==='6th')||!['jc','lc','mock'].includes(k.id));
 const existingBlocks=exam?.supervised??[];
 const title=step==='study'?'Supervised study':step==='custom'?'Add an exam subject':'Add an exam';
 function go(next:Step){setError('');setStep(next);}
 const backTo=(next:Step)=><NativeButton type="button" className="button ghost" onClick={()=>go(next)}>← Back</NativeButton>;
 function nextDates(){
  if(!readDate(start)||!readDate(end)||end<start){setError('Choose a valid exam period.');return;}
  const existing=new Set(sittings.map(s=>s.subjectId).filter(Boolean));
  const all=[...sittings,...subjects.filter(s=>!existing.has(s.id)).map(s=>draftSitting(s.id,start))];
  setEntries(all);setIndex(0);setSitting(all[0]??null);go(all.length?'subject':'confirm');
 }
 function update(patch:Partial<ExamSittingDraft>){setSitting(old=>old?{...old,...patch}:null);}
 function capture(skip=false){
  if(!sitting)return;
  if(!skip){
   const from=readTime(sitting.start),to=readTime(sitting.end);
   if(!readDate(sitting.date)||sitting.date<start||sitting.date>end||from===null||to===null||from>=to||(!sitting.subjectId&&!sitting.customName.trim())){
    setError('Choose a name, date within the period and times in order.');return;
   }
   // Subjects still waiting their turn are checked when they are reached.
   const clash=clashingSitting(sitting,step==='custom'?sittings:sittings.filter(row=>!entries.slice(index).includes(row)));
   if(clash){setError('That time overlaps '+(subjects.find(s=>s.id===clash.subjectId)?.label??(clash.customName||'another subject'))+' ('+clash.start+'–'+clash.end+'). Choose a different time.');return;}
   setError('');
   setSittings(previous=>{
    const rowIndex=entries[index]?previous.indexOf(entries[index]!):-1;
    return step==='custom'||rowIndex===-1?[...previous,sitting]:previous.map((row,i)=>i===rowIndex?sitting:row);
   });
  }
  if(step==='custom'){go('confirm');return;}
  const next=entries[index+1];setIndex(index+1);setSitting(next??null);go(next?'subject':'confirm');
 }
 function updateBatch(key:number,patch:Partial<Batch>){setBatches(previous=>previous.map(b=>b.key===key?{...b,...patch}:b));}
 async function submit(skip=false){
  if(busy||!kind)return;
  let blocks:SupervisedDraft[]=existingBlocks;
  for(const batch of skip?[]:batches){
   if(!batch.dates.length)continue;
   const appended=appendSupervisedDates({start,end},sittings,blocks,batch.dates,batch.start,batch.end);
   if('error' in appended){setError(appended.error);return;}
   blocks=appended.supervised;
  }
  setBusy(true);setError('');
  try{
   if(await save({...(exam?.existingId?{existingId:exam.existingId}:{}),kind,name,start,end,sittings:sittings.map(s=>s.topicsUnknown?{...s,newTopicLabels:[]}:s),supervised:blocks}))close();
   else setError('Schedule not confirmed. Check dates, overlaps and account status.');
  }catch{setError('Schedule could not be saved.');}finally{setBusy(false);}
 }
 let actions,content;
 if(step==='kind'){
  content=<WizardStep symbol="📝" title="What kind of exam is this?">
   <div className="type-picker">{kinds.map(k=><NativeButton type="button" key={k.id} className={'type-option'+(kind===k.id?' selected':'')} aria-pressed={kind===k.id} onClick={()=>setKind(k.id)}>{k.id==='jc'?'Junior Cert':k.label}</NativeButton>)}</div>
   {kind==='other'&&<div className="field assessment-topics"><label htmlFor="legacy-exam-name">Name this exam</label><NativeInput id="legacy-exam-name" value={name} placeholder="e.g. English oral practicals" maxLength={160} onChange={e=>setName(e.target.value)}/></div>}
  </WizardStep>;
  actions=<><NativeButton type="button" className="button ghost" onClick={exam?close:back}>← Back</NativeButton><NativeButton type="button" className="button primary" onClick={()=>go('dates')} disabled={!kind||kind==='other'&&!name.trim()}>Continue →</NativeButton></>;
 }else if(step==='dates'){
  content=<WizardStep symbol="🗓️" title="When does this exam period run?"><p>Subjects usually sit at different times across this period — you'll set each one's day and time next.</p>
   <div className="form-grid"><div className="field"><label htmlFor="legacy-exam-start">Starts</label><NativeInput id="legacy-exam-start" type="date" value={start} onChange={e=>setStart(e.target.value)}/></div>
    <div className="field"><label htmlFor="legacy-exam-end">Ends</label><NativeInput id="legacy-exam-end" type="date" value={end} min={start} onChange={e=>setEnd(e.target.value)}/></div></div>
  </WizardStep>;
  actions=<>{backTo('kind')}<NativeButton type="button" className="button primary" onClick={nextDates}>Continue →</NativeButton></>;
 }else if((step==='subject'||step==='custom')&&sitting){
  const person=subjects.find(s=>s.id===sitting.subjectId),custom=!sitting.subjectId;
  content=<WizardStep symbol="✎" title={step==='custom'?'Name this subject':person?.label??(sitting.customName||'Subject')} color={assessmentSubjectColor(snapshot,sitting.subjectId)}>
   {step==='subject'&&<p>Subject {index+1} of {entries.length} — what day and time is this exam?</p>}
   <div className="form-grid">
    {custom&&<div className="field span-2"><label htmlFor="legacy-exam-subject">Subject or paper name</label><NativeInput id="legacy-exam-subject" value={sitting.customName} maxLength={160} disabled={!!sitting.priorSubjectId} placeholder="e.g. English oral" onChange={e=>update({customName:e.target.value})}/></div>}
    <div className="field"><label htmlFor="legacy-exam-day">Day</label>{dates.length&&!custom?<NativeSelect id="legacy-exam-day" value={sitting.date} onChange={e=>update({date:e.target.value})}><option value="" disabled>Choose day</option>{dates.map(date=><option key={date} value={date}>{assessmentDate(date,{weekday:'short',day:'numeric',month:'short'})}</option>)}</NativeSelect>:<NativeInput id="legacy-exam-day" type="date" min={start} max={end} value={sitting.date} onChange={e=>update({date:e.target.value})}/>}</div>
    <div className="field"><label htmlFor="legacy-exam-sitting-start">Start time</label><NativeInput id="legacy-exam-sitting-start" type="time" value={sitting.start} onChange={e=>update({start:e.target.value})}/></div>
    <div className="field"><label htmlFor="legacy-exam-sitting-end">End time</label><NativeInput id="legacy-exam-sitting-end" type="time" value={sitting.end} onChange={e=>update({end:e.target.value})}/></div>
    <div className="field span-2"><label htmlFor="legacy-exam-notes">Notes</label><NativeTextArea id="legacy-exam-notes" value={sitting.notes} maxLength={3000} placeholder="Optional notes for this exam" onChange={e=>update({notes:e.target.value})}/></div>
   </div>
   {!custom&&!['jc','lc','mock'].includes(kind)&&<AssessmentTopicPicker key={sitting.subjectId} draft={sitting} topics={assignableTopics(snapshot,sitting.subjectId)} disabled={sitting.hasResults===true} change={update}/>}
  </WizardStep>;
  actions=<>{step==='custom'?backTo('confirm'):!entries[index]?.priorSubjectId&&!sittings.includes(entries[index]!)&&<NativeButton type="button" className="button ghost" onClick={()=>capture(true)}>Skip — no exam this period</NativeButton>}
   <NativeButton type="button" className="button primary" onClick={()=>capture()}>{step==='custom'?'Add subject':index+1>=entries.length?'Finish':'Next →'}</NativeButton></>;
 }else if(step==='confirm'){
  content=<WizardStep symbol="✓" title="Are those all the subjects?"><p>{sittings.length?sittings.length+' subject'+(sittings.length===1?'':'s')+' added so far.':'No subjects added yet.'}</p><p className="small">You can add a named subject for an oral, practical, or another paper that is not in your class list.</p></WizardStep>;
  actions=<><NativeButton type="button" className="button ghost" disabled={sittings.length>=60} onClick={()=>{setSitting(draftSitting('',start));go('custom');}}>Add another subject</NativeButton><NativeButton type="button" className="button primary" disabled={!sittings.length} onClick={()=>go('study')}>Yes, continue</NativeButton></>;
 }else{
  content=<WizardStep symbol="⏱" title="Add supervised study times"><p>Choose the dates and a start/end time for each supervised study session. You can add more than one time.</p>
   {existingBlocks.length>0&&<div className="list">{existingBlocks.map(s=><div key={s.existingEventId} className="topic-row"><span>{assessmentDate(s.date)} · {s.start}–{s.end}</span><span className="small">Existing linked study block</span></div>)}</div>}
   {batches.map((batch,i)=><div className="card assessment-supervised" key={batch.key}><div className="form-grid">
    <div className="field"><label htmlFor={'legacy-study-start'+batch.key}>Start time</label><NativeInput id={'legacy-study-start'+batch.key} type="time" value={batch.start} disabled={busy} onChange={e=>updateBatch(batch.key,{start:e.target.value})}/></div>
    <div className="field"><label htmlFor={'legacy-study-end'+batch.key}>End time</label><NativeInput id={'legacy-study-end'+batch.key} type="time" value={batch.end} disabled={busy} onChange={e=>updateBatch(batch.key,{end:e.target.value})}/></div>
    </div><div className="small">Dates</div><div className="row assessment-study-dates" role="group" aria-label={'Supervised study dates'+(i?' '+(i+1):'')}>{dates.map(date=><label className="switch-row" key={date}><NativeInput type="checkbox" checked={batch.dates.includes(date)} disabled={busy} onChange={e=>updateBatch(batch.key,{dates:e.target.checked?[...batch.dates,date]:batch.dates.filter(d=>d!==date)})}/> {assessmentDate(date,{weekday:'short',day:'numeric',month:'short'})}</label>)}</div>
    {i>0&&<NativeButton type="button" className="button ghost danger" disabled={busy} onClick={()=>setBatches(previous=>previous.filter(b=>b.key!==batch.key))}>Remove time</NativeButton>}
   </div>)}
   <NativeButton type="button" className="button ghost assessment-topics" disabled={busy||batches.length>=120} onClick={()=>setBatches(previous=>[...previous,{...initialBatch,key:(previous.at(-1)?.key??0)+1}])}>＋ Add another time</NativeButton>
  </WizardStep>;
  actions=<><NativeButton type="button" className="button ghost" disabled={busy} onClick={()=>studyOnly?close():void submit(true)}>{studyOnly?'Cancel':'Skip'}</NativeButton><NativeButton type="button" className="button primary" disabled={busy} onClick={()=>void submit()}>Save exam</NativeButton></>;
 }
 return <AssessmentDialog title={title} close={close} busy={busy} actions={actions}>{content}{error&&<p role="alert">{error}</p>}</AssessmentDialog>;
}
