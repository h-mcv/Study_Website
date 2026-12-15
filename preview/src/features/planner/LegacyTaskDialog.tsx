import {useId,useRef,useState,type FormEvent} from 'react';
import {NativeButton,NativeInput,NativeSelect,NativeTextArea} from '../../ui/native-controls';
import {dateKey} from '../exam-prep/prep-model';
import {TimetableDialog} from './TimetableDialog';
import {TimetableDateField} from './TimetablePickers';
import {readDate,type PlannerData,type PlannerTask} from './planner-model';
import type {SavePlanner} from './PlannerWorkspace';
import './legacy-timetable.css';

export function LegacyTaskDialog({task,data,save,close,onSaved}:{task:PlannerTask|null;data:PlannerData;save:SavePlanner;close:()=>void;onSaved?:(message:string)=>void}){
 const formId=useId(),saving=useRef(false);
 const [type,setType]=useState(task?.type??'homework'),[due,setDue]=useState(task?.due??dateKey());
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const subjects=(data.subjectProfiles??data.subjects.map(subject=>({...subject,active:true}))).filter(subject=>subject.active);
 const olderTest=task?.type==='test';
 const dismiss=()=>{if(!saving.current)close();};
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(saving.current||olderTest)return;
  const form=new FormData(event.currentTarget);
  if(!readDate(due)||!String(form.get('title')??'').trim()){setError('A task needs a title and due date.');return;}
  saving.current=true;setBusy(true);setError('');
  try{
   const saved=await save({kind:'save-task',...(task?{id:task.id}:{}),title:String(form.get('title')),category:type==='project'?'project':'homework',
    subjectId:String(form.get('subject')??''),due,minutes:Number(form.get('minutes')??0),notes:String(form.get('notes')??''),
    online:form.has('online'),important:type==='project'?form.has('important'):task?.important??false});
   if(saved){onSaved?.(task?'Task updated.':'Task added.');close();}
   else setError('The task was not confirmed saved. Your changes are still open.');
  }catch{setError('The task was not confirmed saved. Your changes are still open.');}
  finally{saving.current=false;setBusy(false);}
 }
 async function remove(){
  if(!task||olderTest||saving.current||!window.confirm('Delete '+task.title+'? Logged study history will be retained.'))return;
  saving.current=true;setBusy(true);setError('');
  try{if(await save({kind:'delete-task',id:task.id})){onSaved?.('Task deleted.');close();}else setError('Deletion not confirmed.');}
  catch{setError('The task could not be deleted.');}finally{saving.current=false;setBusy(false);}
 }
 return <TimetableDialog label={task?'Edit task':'Add task'} close={dismiss} actions={<>
  <NativeButton unstyled type="button" className="button" disabled={busy} onClick={dismiss}>{olderTest?'Close':'Cancel'}</NativeButton>
  {task&&!olderTest&&<NativeButton unstyled type="button" className="button danger" disabled={busy} onClick={()=>void remove()}>Delete task</NativeButton>}
  {!olderTest&&<NativeButton unstyled type="submit" className="button primary" form={formId} disabled={busy}>{task?'Save changes':'Add task'}</NativeButton>}
 </>}>
  <form id={formId} className="legacy-task-form" onSubmit={submit}>
   <fieldset className="tt-form-grid" disabled={busy||olderTest}>
    <label className="tt-field tt-form-full">Task<NativeInput name="title" defaultValue={task?.title} placeholder="e.g. Finish algebra worksheet" required maxLength={160}/></label>
    <div className="tt-field"><label htmlFor={formId+'-type'}>Type</label><NativeSelect id={formId+'-type'} name="category" value={type} onChange={event=>{const value=event.currentTarget.value;if(value==='homework'||value==='project')setType(value);}}>
     <option value="homework">Homework</option>{olderTest&&<option value="test">Test (legacy — recreate this under Tests &amp; Exams)</option>}<option value="project">Project</option>
    </NativeSelect></div>
    <div className="tt-field"><label htmlFor={formId+'-subject'}>Subject</label><NativeSelect id={formId+'-subject'} name="subject" defaultValue={task?.subjectId??''}>
     <option value="">No subject</option>{subjects.map(subject=><option key={subject.id} value={subject.id}>{subject.name}</option>)}
     {task?.subjectId&&!subjects.some(subject=>subject.id===task.subjectId)&&<option value={task.subjectId}>{task.subject||'Original subject'}</option>}
    </NativeSelect></div>
    <TimetableDateField label="Due date" value={due} onChange={setDue}/>
    {!olderTest&&<>
     <label className="tt-field">Time needed (minutes)<NativeInput name="minutes" type="number" min={0} max={10000} step={1} defaultValue={task?.minutes??60}/></label>
     <label className="tt-check tt-form-full"><NativeInput type="checkbox" name="online" defaultChecked={task?.online}/> Can submit online <span className="small">Otherwise it is due at the subject's first class that day.</span></label>
     <label className="tt-check tt-form-full" hidden={type!=='project'}><NativeInput type="checkbox" name="important" defaultChecked={task?.important}/> Important / graded</label>
    </>}
    <label className="tt-field tt-form-full">Notes<NativeTextArea name="notes" rows={2} maxLength={3000} defaultValue={task?.notes} placeholder="Optional next step or requirements"/></label>
   </fieldset>
   {error&&<p role="status">{error}</p>}
  </form>
 </TimetableDialog>;
}
