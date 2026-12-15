import {useEffect,useMemo,useRef,useState} from 'react';
import {LegacyDialog} from '../../parity/LegacyDialog';
import {NativeButton,NativeInput} from '../../ui/native-controls';
import type {LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {duplicateClassGroups,duplicateReviewSignature,type DuplicateCleanupSave} from './duplicate-classes';

const weekdays=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
export function DuplicateClassReview({snapshot,save,onPendingChange}:{snapshot:LegacyStudySnapshot;save:DuplicateCleanupSave;onPendingChange:(pending:boolean)=>void}){
 const groups=useMemo(()=>duplicateClassGroups(snapshot),[snapshot]);
 const signature=useMemo(()=>duplicateReviewSignature(groups),[groups]);
 const [review,setReview]=useState<{signature:string;remove:Set<string>}|null>(null);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const pending=useRef(false),reviewing=review!==null;
 useEffect(()=>{onPendingChange(reviewing);return()=>onPendingChange(false);},[reviewing,onPendingChange]);
 function dismiss(){if(!pending.current)setReview(null);}
 async function apply(){
  if(!review||review.signature!==signature||pending.current)return;
  const remove=[...review.remove];
  if(!remove.length){setMessage('Nothing was unticked, so nothing was removed.');dismiss();return;}
  pending.current=true;setBusy(true);setMessage('');
  try{
   if(await save({signature,remove})){setReview(null);setMessage('Removed '+remove.length+' duplicate class time'+(remove.length===1?'':'s')+'.');}
   else setMessage('The removal was not confirmed. Check your account status before retrying.');
  }catch{setMessage('The removal was not confirmed. Check your account status before retrying.');}
  finally{pending.current=false;setBusy(false);}
 }
 return <>
  {groups.length>0&&<div className="settings-row duplicate-class-banner"><div><strong>⚠ Possible duplicate classes</strong>
   <span className="small">{groups.length} subject{groups.length===1?'':'s'} show up more than once on the same day — this often happens when a timetable photo scan didn't come out right and classes were then added by hand too.</span></div>
   <NativeButton unstyled type="button" className="button primary" onClick={()=>{setMessage('');setReview({signature,remove:new Set(groups.flatMap(group=>group.instances.filter(row=>!row.keep).map(row=>row.key)))});}}>Review and clean up</NativeButton>
  </div>}
  {review&&<LegacyDialog label="Clean up duplicate classes" wide close={dismiss}>
   <div className="subject-dialog-header"><h2>Clean up duplicate classes</h2><NativeButton unstyled type="button" className="button icon" aria-label="Close" disabled={busy} onClick={dismiss}>×</NativeButton></div>
   <div className="duplicate-class-body">
    <p className="small">These subjects show up more than once on the same day — often left over from a timetable photo that didn't scan quite right, sitting alongside the correct one you added by hand. Untick anything that shouldn't be there, then remove it. Ticked times are kept.</p>
    {groups.map(group=><section className="card side-note duplicate-class-group" key={group.subjectId}><h3>{group.subjectName}</h3>
     {group.instances.map((row,index)=><label className="topic-row" key={row.key+':'+index}>
      <span><NativeInput type="checkbox" checked={!review.remove.has(row.key)} disabled={busy||row.protected||review.signature!==signature} onChange={event=>{
       const remove=new Set(review.remove);
       if(event.currentTarget.checked)remove.delete(row.key);else remove.add(row.key);
       setReview({...review,remove});
      }}/> {weekdays[row.day]} · {row.start}–{row.end}</span>
      {row.protected?<span className="pill">Linked or managed time</span>:row.exactDuplicate&&<span className="pill bad">Exact duplicate</span>}
     </label>)}
    </section>)}
    {review.signature!==signature&&<p role="status">Class times changed. Reopen this review before removing any times.</p>}
    {message&&<p role="status">{message}</p>}
   </div>
   <div className="duplicate-class-footer"><NativeButton unstyled className="button" type="button" disabled={busy} onClick={dismiss}>Cancel</NativeButton>
    <NativeButton unstyled className="button danger" type="button" disabled={busy||review.signature!==signature} onClick={()=>void apply()}>Remove unticked</NativeButton>
   </div>
  </LegacyDialog>}
  {!review&&message&&<p role="status">{message}</p>}
 </>;
}
