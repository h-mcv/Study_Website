import { useRef, useState } from 'react';
import { NativeButton } from '../../ui/native-controls';
import { type AccountStudyWriter, type ForeignCacheReview } from '../../data/account-study-writer.ts';
import { type StudySessionState } from '../../data/study-session.ts';

type Account=Extract<StudySessionState,{status:'account'}>;

export function ForeignCachePanel({account,writer,disabled=false}:{
 account:Account;writer:AccountStudyWriter;disabled?:boolean;
}){
 const [review,setReview]=useState<{account:Account;handle:ForeignCacheReview}|null>(null);
 const [message,setMessage]=useState('');
 const [busy,setBusy]=useState(false);
 const pending=useRef(false);
 if(account.local.status!=='other-account'||(account.cloud.status!=='ready'&&account.cloud.status!=='absent'))return null;
 const current=review?.account===account?review.handle:null;
 function inspect(){
  const handle=writer.reviewForeignCache();
  setReview(handle?{account,handle}:null);
  setMessage(handle?'':'Browser ownership changed. Refresh the account before continuing.');
 }
 async function continueAccount(){
  if(!current||pending.current||disabled)return;
  const creating=current.destination==='empty';
  if(!window.confirm(creating?'Create an empty workspace for your signed-in account? The other browser copy will remain untouched.':'Use your signed-in account’s saved workspace? The other browser copy will remain untouched.'))return;
  pending.current=true;setBusy(true);setMessage('');
  try{
   const result=await writer.retainForeignCache(current);
   setMessage(result.status==='saved'?'Your empty workspace was created. The other browser copy was retained.':result.status==='retained'?'You can continue using your account. The other browser copy remains untouched.':
     'message' in result?result.message:'The change could not be confirmed. Refresh account data before reviewing it again.');
   setReview(null);
  }finally{pending.current=false;setBusy(false);}
 }
 return <section className="planner-form" aria-label="Separate browser account">
  <h3>Separate browser account</h3>
  <p>This browser retains study data from a different account. Its contents cannot be viewed or imported here. You can leave that copy intact and continue with your verified account.</p>
  {!current?<NativeButton type="button" disabled={disabled||busy} onClick={inspect}>Review separate browser copy</NativeButton>:<>
   <p>{current.destination==='empty'?'Your current account has no saved workspace.':'Your current account already has a saved workspace.'}</p>
   <div className="study-actions">
    <NativeButton type="button" disabled={disabled||busy} onClick={()=>void continueAccount()}>{current.destination==='empty'?'Create my separate workspace':'Continue with my account'}</NativeButton>
    <NativeButton type="button" disabled={busy} onClick={()=>setReview(null)}>Cancel</NativeButton>
   </div>
  </>}
  {message&&<p role="status">{message}</p>}
 </section>;
}
