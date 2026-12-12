import {useEffect,useState} from 'react';
import {Button,Checkbox,MultiSelectField,SelectField,TextArea,TextInput} from '../../ui/controls';
import {type LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {todayInIreland} from './assessment-model';
import {dayLabel} from '../planner/planner-model';
import {appendSupervisedDates,supervisedDateChoices,examKinds,examSubjects,readEditableExamSchedules,type ExamKind,type ExamSetupCommand,type ExamSittingDraft,type SupervisedDraft} from './exam-setup-model';
import {testTopics} from './test-model';
import {topicDraftLines} from './assessment-topics';
import {type createStudyAiJson} from '../../data/study-ai-json';
import {ExamPhotoImport} from './ExamPhotoImport';
import {examPhotoDraft} from './exam-photo-model';

export function ExamSetup({snapshot,save,photoRequest,onPendingChange,initialExamId,initialStep=0}:{snapshot:LegacyStudySnapshot;save:(command:ExamSetupCommand)=>Promise<boolean>;photoRequest?:ReturnType<typeof createStudyAiJson>;onPendingChange?:((pending:boolean)=>void)|undefined;initialExamId?:string|undefined;initialStep?:0|2|undefined}){
 const subjects=examSubjects(snapshot),today=todayInIreland(),existing=readEditableExamSchedules(snapshot);
 const initial=existing.find(item=>item.existingId===initialExamId);
 const [existingId,setExistingId]=useState<string|null>(initial?.existingId??null);
 const [open,setOpen]=useState(!!initial),[step,setStep]=useState<number>(initial?initialStep:0),[kind,setKind]=useState<ExamKind>(initial?.kind??'mock'),[name,setName]=useState(initial?.name??''),[start,setStart]=useState(initial?.start??today),[end,setEnd]=useState(initial?.end??today);
 const [newTopicText,setNewTopicText]=useState<Record<number,string>>({});
 const [sittings,setSittings]=useState<ExamSittingDraft[]>(initial?.sittings??[]),[supervised,setSupervised]=useState<SupervisedDraft[]>(initial?.supervised??[]),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const [photoPending,setPhotoPending]=useState(false);
 const [batchDates,setBatchDates]=useState<string[]>([]),[batchStart,setBatchStart]=useState('16:00'),[batchEnd,setBatchEnd]=useState('17:00'),[batchMessage,setBatchMessage]=useState('');
 const dateChoices=supervisedDateChoices(start,end);
 function appendBatch(){const next=appendSupervisedDates({start,end},sittings,supervised,batchDates,batchStart,batchEnd);if('error' in next){setBatchMessage(next.error);return;}setSupervised(next.supervised);setBatchMessage(batchDates.length+' supervised blocks added to this draft.');setBatchDates([]);}
 const pending=open||busy||photoPending;
 useEffect(()=>{onPendingChange?.(pending);return()=>onPendingChange?.(false);},[pending,onPendingChange]);
 function reset(){setBatchDates([]);setBatchStart('16:00');setBatchEnd('17:00');setBatchMessage('');setNewTopicText({});setExistingId(null);setOpen(false);setStep(0);setKind('mock');setName('');setStart(today);setEnd(today);setSittings([]);setSupervised([]);}
 function addSitting(){setSittings(rows=>[...rows,{subjectId:subjects[0]?.id??'',customName:'',date:start,start:'09:30',end:'11:30',notes:'',topicIds:[],topicsUnknown:true}]);}
 function updateSitting(i:number,patch:Partial<ExamSittingDraft>){setSittings(rows=>rows.map((r,j)=>i===j?{...r,...patch}:r));}
 function updateStudy(i:number,patch:Partial<SupervisedDraft>){setSupervised(rows=>rows.map((r,j)=>i===j?{...r,...patch}:r));}
 async function submit(){if(busy)return;setBusy(true);setMessage('');try{if(await save({...(existingId?{existingId}:{}),kind,name,start,end,sittings:sittings.map((s,i)=>({...s,newTopicLabels:s.topicsUnknown?[]:topicDraftLines(newTopicText[i]??'')})),supervised})){reset();setMessage('Exam schedule saved.');}else setMessage('Schedule not confirmed. Check dates, overlaps and account status.');}catch{setMessage('Schedule could not be saved.');}finally{setBusy(false);}}
 return <section className="sl-card sl-stack" aria-label="Set up examinations"><h2>Set up examinations</h2>{!open?<><Button disabled={photoPending} onClick={()=>{setOpen(true);setMessage('');}}>New exam schedule</Button>{photoRequest&&<ExamPhotoImport request={photoRequest} onPendingChange={setPhotoPending} onUse={rows=>{const draft=examPhotoDraft(rows,subjects,today);setStart(draft.start);setEnd(draft.end);setSittings(draft.sittings);setSupervised([]);setStep(0);setOpen(true);setMessage('Check the period dates and each extracted sitting before saving.');}}/>}{existing.map(e=><div className="sl-row" key={e.existingId}><span>{e.label} · {e.start}</span><Button variant="outline" disabled={photoPending} aria-label={'Edit exam schedule '+e.label} onClick={()=>{setExistingId(e.existingId);setKind(e.kind);setName(e.name);setStart(e.start);setEnd(e.end);setSittings(e.sittings);setSupervised(e.supervised);setStep(0);setOpen(true);setMessage('');}}>Edit schedule</Button></div>)}</>:<>
 {existingId&&<p className="sl-help">Existing subject identities, recorded topics and linked study blocks are protected. You can update dates and times of sittings, add new sittings or study blocks and edit notes.</p>}
 <p className="sl-help">Step {step+1} of 3 · {['Exam period','Subject sittings','Supervised study and review'][step]}</p>
 {step===0?<form className="sl-stack" onSubmit={e=>{e.preventDefault();if(!sittings.length)addSitting();setStep(1);}}>
  <SelectField label="Exam kind" options={examKinds} value={kind} onChange={v=>{const k=examKinds.find(x=>x.id===v);if(k)setKind(k.id);}}/>
  {kind==='other'&&<TextInput label="Custom exam name" value={name} onChange={e=>setName(e.target.value)} required maxLength={160}/>}
  <TextInput label="Exam period start" type="date" value={start} onChange={e=>{setStart(e.target.value);setBatchDates([]);setBatchMessage('');}} required/>
  <TextInput label="Exam period end" type="date" value={end} onChange={e=>{setEnd(e.target.value);setBatchDates([]);setBatchMessage('');}} min={start} required/>
  <Button type="submit" disabled={!start||!end||end<start||kind==='other'&&!name.trim()}>Continue to sittings</Button>
 </form>:step===1?<form className="sl-stack" onSubmit={e=>{e.preventDefault();setStep(2);}}>
  {sittings.map((s,i)=><fieldset className="sl-card sl-stack" key={i}><legend>Sitting {i+1}</legend>
   <SelectField label={'Subject '+(i+1)} options={[...subjects,{id:'',label:'Custom subject'}]} value={s.subjectId} disabled={!!s.priorSubjectId} onChange={v=>{setNewTopicText(text=>({...text,[i]:''}));updateSitting(i,{subjectId:v,topicIds:[]});}}/>
   {!s.subjectId&&<TextInput label={'Custom subject '+(i+1)} value={s.customName} disabled={!!s.priorSubjectId} onChange={e=>updateSitting(i,{customName:e.target.value})} required maxLength={160}/>}
   <TextInput label={'Sitting date '+(i+1)} type="date" min={start} max={end} value={s.date} onChange={e=>updateSitting(i,{date:e.target.value})} required/>
   <div className="sl-row"><TextInput label={'Start time '+(i+1)} type="time" value={s.start} onChange={e=>updateSitting(i,{start:e.target.value})} required/><TextInput label={'End time '+(i+1)} type="time" value={s.end} onChange={e=>updateSitting(i,{end:e.target.value})} required/></div>
   <TextArea label={'Sitting notes '+(i+1)} value={s.notes} onChange={e=>updateSitting(i,{notes:e.target.value})} maxLength={3000}/>
   <Checkbox label={'Topics unknown '+(i+1)} checked={s.topicsUnknown} disabled={s.hasResults===true} onChange={v=>updateSitting(i,{topicsUnknown:v})}/>
   {!s.topicsUnknown&&!!s.subjectId&&<MultiSelectField label={'Covered topics '+(i+1)} options={testTopics(snapshot,s.subjectId)} value={s.topicIds} disabled={s.hasResults===true} maxSelected={200} onChange={v=>updateSitting(i,{topicIds:v})}/>}
   {!s.topicsUnknown&&!!s.subjectId&&!s.hasResults&&<TextArea label={'New topics '+(i+1)+' (one per line)'} value={newTopicText[i]??''} onChange={e=>setNewTopicText(text=>({...text,[i]:e.target.value}))} maxLength={4800} description="Saved to Classes when the exam is saved."/>}
   {!s.priorSubjectId&&<Button variant="outline" onClick={()=>{setNewTopicText(text=>Object.fromEntries(Object.entries(text).filter(([j])=>Number(j)!==i).map(([j,value])=>[Number(j)>i?Number(j)-1:Number(j),value])));setSittings(rows=>rows.filter((_,j)=>i!==j));}}>Remove sitting {i+1}</Button>}
  </fieldset>)}
  <Button variant="outline" disabled={sittings.length>=60} onClick={addSitting}>Add another sitting</Button>
  <div className="sl-row"><Button variant="outline" onClick={()=>setStep(0)}>Back</Button><Button type="submit" disabled={!sittings.length||sittings.some(s=>!s.date||s.date<start||s.date>end||!s.start||!s.end||s.end<=s.start||!s.subjectId&&!s.customName.trim())}>Continue to supervised study</Button></div>
 </form>:<form className="sl-stack" onSubmit={e=>{e.preventDefault();void submit();}}>
  <p>{sittings.length} sitting(s) · {start} to {end}</p><p className="sl-help">Optional exam-linked blocks are non-skippable. Review the timetable after saving; the ordinary weekly timetable is preserved.</p>
  {sittings.map((s,i)=><p key={i}>{subjects.find(x=>x.id===s.subjectId)?.label??s.customName} · {s.date} · {s.start}–{s.end}</p>)}
  {supervised.map((s,i)=><fieldset className="sl-card sl-stack" key={i}><legend>Supervised block {i+1}</legend>
   <TextInput label={'Study date '+(i+1)} type="date" min={start} max={end} value={s.date} required disabled={busy||!!s.existingEventId} onChange={e=>updateStudy(i,{date:e.target.value})}/>
   <div className="sl-row"><TextInput label={'Study start '+(i+1)} type="time" value={s.start} required disabled={busy||!!s.existingEventId} onChange={e=>updateStudy(i,{start:e.target.value})}/><TextInput label={'Study end '+(i+1)} type="time" value={s.end} required disabled={busy||!!s.existingEventId} onChange={e=>updateStudy(i,{end:e.target.value})}/></div>
   {s.existingEventId?<p className="sl-help">Existing linked study block (retained unchanged).</p>:<Button variant="outline" disabled={busy} onClick={()=>setSupervised(rows=>rows.filter((_,j)=>i!==j))}>Remove supervised block {i+1}</Button>}
  </fieldset>)}
  <Button variant="outline" disabled={busy||supervised.length>=120} onClick={()=>setSupervised(rows=>[...rows,{date:start,start:'16:00',end:'17:00'}])}>Add supervised study</Button>
  {!!dateChoices.length&&<details className="sl-disclosure"><summary>Add the same study time on multiple dates</summary><div className="sl-card sl-stack">
   <div className="sl-row"><TextInput label="Repeated study start" type="time" value={batchStart} disabled={busy} onChange={e=>setBatchStart(e.target.value)}/><TextInput label="Repeated study end" type="time" value={batchEnd} disabled={busy} onChange={e=>setBatchEnd(e.target.value)}/></div>
   <MultiSelectField label="Supervised study dates" options={dateChoices.map(date=>({id:date,label:dayLabel(date,'full')}))} value={batchDates} disabled={busy} maxSelected={Math.max(0,120-supervised.length)} onChange={setBatchDates}/>
   <Button variant="outline" disabled={busy||!batchDates.length} onClick={appendBatch}>Add selected study dates</Button>{batchMessage&&<p role="status">{batchMessage}</p>}
  </div></details>}
  <div className="sl-row"><Button variant="outline" disabled={busy} onClick={()=>setStep(1)}>Back</Button><Button type="submit" disabled={busy}>Save exam schedule</Button></div>
 </form>}
 <Button variant="ghost" disabled={busy} onClick={()=>{reset();setMessage('');}}>Cancel exam setup</Button>
 </>}{message&&<p role="status">{message}</p>}</section>;
}
