import {useEffect,useRef,useState,type ChangeEvent} from 'react';
import {Button,Checkbox,SelectField,TextArea,TextInput} from '../../ui/controls';
import {NativeButton,NativeInput} from '../../ui/native-controls';
import type {LegacyStudySnapshot} from '../../data/legacy-snapshot';
import type {createStudyAiJson,StudyAiImage} from '../../data/study-ai-json';
import type {PlannerCommand} from '../planner/planner-commands';
import type {PlannerWrite} from '../planner/planner-repository';
import {readPlannerData} from '../planner/backup-planner';
import {eventKinds,weekdays} from '../planner/planner-model';
import {plannerClock} from '../planner/self-study-automation';
import {compressMathsPhoto} from './maths-photo';
import {downloadStudyBackup} from '../account/download-study-backup';
import {importKinds,prepareTimetableImport,requestTimetableImport,type TimetableRow} from './timetable-import.ts';
type Source={snapshot:LegacyStudySnapshot;revision:string;commit:(revision:string,command:PlannerCommand)=>Promise<PlannerWrite>};
type Draft=TimetableRow&{include:boolean};
export function TimetableImport({source,request,onPendingChange,disabled=false,compact=false}:{compact?:boolean;source?:Source;request?:ReturnType<typeof createStudyAiJson>;onPendingChange:(pending:boolean)=>void;disabled?:boolean}){
 const [text,setText]=useState(''),[image,setImage]=useState<StudyAiImage|null>(null),[rows,setRows]=useState<Draft[]>([]),[note,setNote]=useState(''),[baseline,setBaseline]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[preparing,setPreparing]=useState(false),[saving,setSaving]=useState(false);
 const picker=useRef<HTMLInputElement>(null);
 const pending=useRef<AbortController|null>(null),epoch=useRef(0),savePending=useRef(false);
 useEffect(()=>()=>{pending.current?.abort();epoch.current++;},[]);
 const dirty=!!(text||image||rows.length||busy||saving||preparing);
 useEffect(()=>{onPendingChange(dirty);return()=>onPendingChange(false);},[dirty,onPendingChange]);
 const locked=disabled||busy||preparing||saving||rows.length>0;
 const chosen=rows.filter(row=>row.include);
 const clock=plannerClock();
 const preview=source&&chosen.length?prepareTimetableImport(source.snapshot,chosen,clock.date,clock.minute):null;
 const subjects=source?readPlannerData(source.snapshot).subjects:[];
 function patch(index:number,value:Partial<Draft>){setRows(old=>old.map((row,i)=>i===index?{...row,...value}:row));}
 async function pick(file:File){const id=++epoch.current;setImage(null);setPreparing(true);setMessage('');try{const photo=await compressMathsPhoto(file);if(id===epoch.current)setImage(photo);}catch(error){if(id===epoch.current)setMessage(error instanceof Error?error.message:'Could not prepare the photo.');}finally{if(id===epoch.current)setPreparing(false);}}
 async function extract(){
  if(!request||!source||pending.current||locked||!text.trim()&&!image)return;
  const controller=new AbortController();pending.current=controller;setBusy(true);setMessage('');
  try{const result=await requestTimetableImport(text,image??undefined,request,controller.signal);
   if(pending.current!==controller||controller.signal.aborted)return;
   if(result.status==='ready'){setRows(result.value.rows.map(row=>({...row,include:true})));setNote(result.value.note);setBaseline(source.revision);}
   else setMessage('No valid timetable rows were returned. Include explicit clock times or a clearer photo.');
  }catch{if(!controller.signal.aborted)setMessage('Timetable extraction could not be completed.');}finally{if(pending.current===controller){pending.current=null;setBusy(false);}}
 }
 function clear(){if(savePending.current)return;pending.current?.abort();pending.current=null;epoch.current++;setText('');setImage(null);setRows([]);setNote('');setBaseline('');setBusy(false);setPreparing(false);setMessage('');}
 async function confirm(){
  if(!source||source.revision!==baseline||!preview||'error' in preview||savePending.current||disabled)return;
  savePending.current=true;setSaving(true);setMessage('');
  try{const result=await source.commit(baseline,preview.command);if(result.status==='saved'){setText('');setImage(null);setRows([]);setNote('');setBaseline('');setMessage('Timetable import saved. Open Timetable to review the new events.');}
   else setMessage(result.status==='rejected'?result.message:'Save not confirmed. Review your account before retrying.');}
  catch{setMessage('The import could not be confirmed.');}finally{savePending.current=false;setSaving(false);}
 }
 const handlePhoto=(event:ChangeEvent<HTMLInputElement>)=>{const file=event.target.files?.[0];event.target.value='';if(file)void pick(file);};
 return <>
 {compact&&<><NativeButton unstyled type="button" disabled={locked||!source||!request} className="legacy-sparky-attach" aria-label="Attach a photo of a timetable or exam schedule" onClick={()=>picker.current?.click()}>📷</NativeButton><NativeInput unstyled ref={picker} type="file" accept="image/jpeg,image/png,image/webp" disabled={locked||!source||!request} hidden onChange={handlePhoto}/></>}
 {(!compact||dirty||message)&&<details className={'sl-card sl-stack'+(compact?' legacy-sparky-import':'')} open={dirty||!!message||undefined}><summary>Import a timetable from text or photo</summary>
 <p>Extract only explicitly supplied clock times and review each row. This adds new events; it does not replace your existing timetable. Exam sittings and overnight events must be managed separately.</p>
 {!compact&&<TextArea label="Timetable source text" value={text} maxLength={10000} rows={5} disabled={locked} onChange={event=>setText(event.target.value)}/>}
 {!compact&&<label className="sl-field"><span className="sl-label">Timetable photo</span><NativeInput type="file" accept="image/jpeg,image/png,image/webp" disabled={locked} onChange={handlePhoto}/></label>}
 {image&&<><img src={'data:image/jpeg;base64,'+image.data} alt="Prepared timetable photo" style={{maxWidth:'100%',maxHeight:260,objectFit:'contain'}}/><Button variant="outline" disabled={locked} onClick={()=>setImage(null)}>Remove timetable photo</Button></>}
 <p className="sl-help">The selected text and compressed photo are sent only when you choose Extract. Crop names and personal details out. Your saved planner is checked locally for conflicts.</p>
 <div className="sl-row"><Button disabled={!request||!source||locked||!text.trim()&&!image} onClick={()=>void extract()}>Extract timetable events</Button>{busy&&<Button variant="outline" onClick={()=>{pending.current?.abort();pending.current=null;setBusy(false);setMessage('Extraction cancelled.');}}>Cancel extraction</Button>}<Button variant="outline" disabled={!dirty||busy||saving||preparing} onClick={()=>{if(window.confirm('Discard this timetable import?'))clear();}}>Discard timetable import</Button></div>
 {preparing&&<p role="status">Preparing timetable photo…</p>}{busy&&<p role="status">Extracting timetable rows…</p>}
 {rows.length>0&&<section className="sl-card sl-stack" aria-label="Review timetable import"><h4>Review timetable import · {chosen.length} selected</h4>{note&&<p role="status">{note}</p>}
 {rows.map((row,index)=><article key={index} className="sl-card sl-stack"><Checkbox label={'Include event '+(index+1)} checked={row.include} onChange={value=>patch(index,{include:value})} disabled={saving}/><TextInput label={'Event title '+(index+1)} value={row.title} maxLength={160} onChange={event=>patch(index,{title:event.target.value})} disabled={saving}/>
 <SelectField label={'Event type '+(index+1)} options={importKinds.map(id=>({id,label:eventKinds[id]}))} value={row.kind} onChange={value=>patch(index,{kind:value as TimetableRow['kind'],supervised:value==='study'&&row.supervised})} disabled={saving}/>
 <SelectField label={'Event subject '+(index+1)} options={[{id:'',label:'No subject'},...subjects.map(subject=>({id:subject.name,label:subject.name})),...(row.subject&&!subjects.some(subject=>subject.name===row.subject)?[{id:row.subject,label:row.subject+' (unmatched)'}]:[])]} value={row.subject} onChange={value=>patch(index,{subject:value})} disabled={saving}/>
 <SelectField label={'Event recurrence '+(index+1)} options={[{id:'weekly',label:'Weekly'},{id:'dated',label:'One date'}]} value={row.date?'dated':'weekly'} onChange={value=>patch(index,value==='dated'?{date:clock.date,days:[]}:{date:'',days:[0]})} disabled={saving}/>
 {row.date?<TextInput label={'Event date '+(index+1)} type="date" value={row.date} onChange={event=>patch(index,{date:event.target.value})} disabled={saving}/>:<div className="sl-row">{weekdays.map((day,i)=><Checkbox key={day} label={day+' event '+(index+1)} checked={row.days.includes(i)} onChange={checked=>patch(index,{days:checked?[...row.days,i]:row.days.filter(d=>d!==i)})} disabled={saving}/>)}</div>}
 <div className="planner-fields"><TextInput label={'Start time '+(index+1)} type="time" value={row.start} onChange={event=>patch(index,{start:event.target.value})} disabled={saving}/><TextInput label={'End time '+(index+1)} type="time" value={row.end} onChange={event=>patch(index,{end:event.target.value})} disabled={saving}/></div>
 <TextInput label={'Location '+(index+1)} value={row.location} maxLength={160} onChange={event=>patch(index,{location:event.target.value})} disabled={saving}/><Checkbox label={'In school event '+(index+1)} checked={row.inSchool} onChange={value=>patch(index,{inSchool:value})} disabled={saving}/>{row.kind==='study'&&<Checkbox label={'Supervised study event '+(index+1)} checked={row.supervised} onChange={value=>patch(index,{supervised:value})} disabled={saving}/>}</article>)}
 {!source||source.revision!==baseline?<p role="alert">Account revision changed. Review or export these rows before discarding and preparing a fresh import.</p>:preview&&'error' in preview?<p role="alert">{preview.error}</p>:<p>Selected rows pass the current local conflict checks. The account writer will validate again before saving.</p>}
 <Button variant="outline" disabled={saving} onClick={()=>downloadStudyBackup(JSON.stringify({note,rows},null,2),'reviewed-timetable.json')}>Export reviewed timetable rows</Button>
 <Button disabled={!source||source.revision!==baseline||!preview||'error' in preview||saving||disabled} onClick={()=>void confirm()}>Confirm timetable import</Button></section>}
 {message&&<p role="status">{message}</p>}</details>}</>;
}
