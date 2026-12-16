import {SettingsHelp} from './SettingsHelp';
import { useContext,useEffect,useRef, useState, type FormEvent } from 'react';
import {ParityContext} from '../../parity/presentation';
import { NativeButton, NativeInput } from '../../ui/native-controls';
import { type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { type AccountStudyWriter } from '../../data/account-study-writer.ts';
import { applyAccountSchool, onboardingSchools } from './account-setup.ts';

export function SchoolChoicePanel({snapshot,revision,writer,disabled=false,onSaved,onPendingChange}:{
 snapshot:LegacyStudySnapshot;revision:string;writer:AccountStudyWriter;disabled?:boolean;onSaved:(schoolId:string)=>void;onPendingChange?:(pending:boolean)=>void;
}){
 const parity=!!useContext(ParityContext);
 const [edit,setEdit]=useState<{revision:string;schoolId:string}|null>(null);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[search,setSearch]=useState('');
 const pending=useRef(false);
 const saved=typeof snapshot.settings.schoolId==='string'?snapshot.settings.schoolId:'';
 const school=onboardingSchools.find(s=>s.id===saved);
 const savedLabel=school?.name||(typeof snapshot.settings.schoolName==='string'&&snapshot.settings.schoolName)||'Not selected';
 const changed=!!edit&&edit.schoolId!==(school?.id??'');
 useEffect(()=>{onPendingChange?.(busy||changed);return()=>onPendingChange?.(false);},[busy,changed,onPendingChange]);
 function open(){setEdit({revision,schoolId:school?.id??''});setMessage('');setSearch('');}
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(!edit||pending.current||disabled||edit.revision!==revision)return;
  if(!onboardingSchools.some(school=>school.id===edit.schoolId)){setMessage('Choose a school.');return;}
  if(edit.schoolId===saved){setEdit(null);return;}
  if(!window.confirm('Save this school choice? Existing timetable records will not be changed. Review suggested school schedule matches separately in the planner.'))return;
  pending.current=true;setBusy(true);setMessage('');
  try{
   const result=await writer.commit(edit.revision,current=>applyAccountSchool(current,edit.schoolId));
   if(result.status==='saved'){setEdit(null);onSaved(edit.schoolId);}
   else setMessage('message' in result?result.message:'The school choice could not be confirmed. Refresh and review your account.');
  }finally{pending.current=false;setBusy(false);}
 }
 return <section className={parity?"planner-form card parity-settings-section":"planner-form"} aria-label="School choice">
  <div className="settings-row settings-school-row"><div className="settings-title"><strong>School</strong><SettingsHelp label="School">Choosing a school loads matching period times and study presets for review. Existing classes and study work are retained.</SettingsHelp></div>
   <NativeButton type="button" className="settings-school-trigger" aria-label={saved?'Change school: '+savedLabel:'Choose your school'} aria-expanded={!!edit} disabled={disabled||busy} onClick={()=>edit?setEdit(null):open()}>{savedLabel}<span aria-hidden="true">{edit?'▴':'▾'}</span></NativeButton>
  </div>
  {snapshot.settings.needsScheduleSync===true&&<p role="status">School schedule matching needs review in the timetable.</p>}
  {edit&&<form className="settings-school-dropdown" onSubmit={submit}>
   <fieldset disabled={disabled||busy||edit.revision!==revision}>
    <NativeInput type="search" aria-label="Search schools" placeholder="Search schools" value={search} onChange={event=>setSearch(event.currentTarget.value)} autoFocus/>
    <div className="settings-school-options" role="group" aria-label="School">
     {onboardingSchools.filter(item=>item.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())).map(item=><NativeButton type="button" key={item.id} aria-pressed={edit.schoolId===item.id} onClick={()=>setEdit({...edit,schoolId:item.id})}>{item.name}</NativeButton>)}
     {!onboardingSchools.some(item=>item.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()))&&<p role="status">No matching schools.</p>}
    </div>
    <NativeButton type="submit" disabled={!edit.schoolId}>Save school choice</NativeButton>
   </fieldset>
   {edit.revision!==revision&&<p role="status">Account data changed. Reopen this form before saving.</p>}
   <NativeButton type="button" disabled={busy} onClick={()=>setEdit(null)}>Cancel</NativeButton>
  </form>}
  {message&&<p role="status">{message}</p>}
 </section>;
}
