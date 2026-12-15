import { useEffect, useRef, useState, type FormEvent } from 'react';
import { NativeButton, NativeInput, NativeSelect } from '../../ui/native-controls';
import { type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { type AccountStudyWriter } from '../../data/account-study-writer.ts';
import { advanceSchoolYear, reviewSchoolYear } from './account-profile.ts';
import { downloadStudyBackup } from './download-study-backup.ts';

function localToday(){
 const date=new Date();
 return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
}

export function SchoolYearPanel({snapshot,revision,writer,disabled=false,onSaved,onPendingChange}:{
 snapshot:LegacyStudySnapshot;revision:string;writer:AccountStudyWriter;disabled?:boolean;onSaved:()=>void;onPendingChange?:((pending:boolean)=>void)|undefined;
}){
 const today=localToday();
 const review=reviewSchoolYear(snapshot,today);
 const [edit,setEdit]=useState<{revision:string;yearGroup:string;termStart:string;termEnd:string;carry:boolean}|null>(null);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const pending=useRef(false);
 const hasDraft=!!review&&(!!edit||busy);
 useEffect(()=>{onPendingChange?.(hasDraft);return()=>onPendingChange?.(false);},[hasDraft,onPendingChange]);
 if(!review)return null;
 function open(){
  if(!review)return;
  setEdit({revision,yearGroup:review.choices.length===1?(review.choices[0]??''):'',termStart:'',termEnd:'',carry:false});
  setMessage('');
 }
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(!edit||!edit.carry||edit.revision!==revision||disabled||pending.current)return;
  const draft={yearGroup:edit.yearGroup,termStart:edit.termStart,termEnd:edit.termEnd};
  pending.current=true;setBusy(true);setMessage('');
  try{
   const result=await writer.commit(edit.revision,current=>advanceSchoolYear(current,draft,localToday()));
   if(result.status==='saved'){setEdit(null);onSaved();}
   else setMessage('message' in result?result.message:'The year change could not be confirmed. Refresh and review the account before retrying.');
  }finally{pending.current=false;setBusy(false);}
 }
 return <section className="planner-form" aria-label="New school year">
  <h3>New school year</h3>
  <p>Your saved term and exams ended on {review.effectiveEnd}. Review the next school year and term dates.</p>
  {!edit?<NativeButton type="button" disabled={disabled} onClick={open}>Review next school year</NativeButton>:<form onSubmit={submit}>
   <fieldset disabled={disabled||busy||edit.revision!==revision}>
    <label>Next year<NativeSelect required value={edit.yearGroup} onChange={event=>setEdit({...edit,yearGroup:event.currentTarget.value})}>
     <option value="">Select year</option>
     {review.choices.map(year=><option key={year} value={year}>{year} Year</option>)}
    </NativeSelect></label>
    <label>New term starts<NativeInput type="date" required value={edit.termStart} onChange={event=>setEdit({...edit,termStart:event.currentTarget.value})}/></label>
    <label>New term ends<NativeInput type="date" required min={today} value={edit.termEnd} onChange={event=>setEdit({...edit,termEnd:event.currentTarget.value})}/></label>
    <p>This keeps your existing subjects, exams, topics, timetable entries and study records. Weekly timetable entries may reappear in the new term; older term views may change. Review the timetable after saving.</p>
    <NativeButton type="button" onClick={()=>downloadStudyBackup(JSON.stringify(snapshot,null,2),'studylc-before-school-year.json')}>Export backup before changing year</NativeButton>
    <label><NativeInput type="checkbox" required checked={edit.carry} onChange={event=>setEdit({...edit,carry:event.currentTarget.checked})}/>Carry forward my existing records and review the timetable</label>
    <NativeButton type="submit" disabled={!edit.carry}>Save next school year</NativeButton>
   </fieldset>
   {edit.revision!==revision&&<p role="status">Account data changed. Reopen this review before saving.</p>}
   <NativeButton type="button" disabled={busy} onClick={()=>setEdit(null)}>Cancel</NativeButton>
  </form>}
  {message&&<p role="status">{message}</p>}
 </section>;
}
