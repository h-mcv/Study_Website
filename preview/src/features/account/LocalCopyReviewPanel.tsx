import { useRef, useState } from 'react';
import { NativeButton } from '../../ui/native-controls';
import { type AccountStudyWriter, type LocalCopyReview } from '../../data/account-study-writer.ts';
import { type StudySessionState } from '../../data/study-session.ts';
import { downloadStudyBackup } from './download-study-backup.ts';

type Account = Extract<StudySessionState,{status:'account'}>;

export function LocalCopyReviewPanel({account,writer,disabled=false}:{
  account: Account; writer: AccountStudyWriter; disabled?: boolean;
}) {
  const [last,setLast] = useState<{account:Account;review:LocalCopyReview}|null>(null);
  const [message,setMessage] = useState('');
  const [busy,setBusy] = useState(false);
  const pending=useRef(false);
  if(account.local.status!=='ready'&&account.local.status!=='guest-import-required')return null;
  if(account.cloud.status!=='ready'&&account.cloud.status!=='absent')return null;
  const review=last?.account===account?last.review:null;
  function inspect(){
    const next=writer.reviewLocalCopy();
    setLast(next?{account,review:next}:null);
    setMessage(next?'':'This browser copy could not be read safely. Refresh account data and try again.');
  }
  function download(){
    if(!review)return;
    const data=writer.exportLocalCopy(review);
    if(data===null){setLast(null);setMessage('The reviewed browser copy changed. Review it again.');}
    else downloadStudyBackup(data,'studylc-reviewed-browser-copy.json');
  }
  async function apply(){
    if(!review||pending.current||disabled)return;
    const importing=review.destination==='empty';
    const consent=importing
      ? 'Copy the reviewed browser data into this empty signed-in account? Only continue if this is your own study work. The original browser copy will be retained.'
      : 'Use the saved account data for future edits and keep the reviewed browser copy unchanged? This will not merge the two copies. Download the browser copy first if needed.';
    if(!window.confirm(consent))return;
    pending.current=true;setBusy(true);setMessage('');
    try {
      if(importing){
        const result=await writer.importLocalCopy(review);
        setMessage(result.status==='saved'?'Browser copy saved to the empty account. The original remains on this device.':
          'message' in result?result.message:'The import could not be confirmed. Refresh and review your account before trying again.');
      }else{
        const result=await writer.retainLocalCopy(review);
        setMessage(result.status==='retained'?'Using the account copy for future edits. The reviewed browser copy remains unchanged.':
          'The review could not be confirmed. Refresh and review the current copies again.');
      }
      setLast(null);
    }finally{pending.current=false;setBusy(false);}
  }
  return <section className="planner-form" aria-label="Review browser and account copies">
    <h3>Review browser and account copies</h3>
    <p>{account.local.status==='guest-import-required'?'This device has unsigned guest study work. It will never be imported automatically.':
      'A previous browser copy is available for this account. Review it before choosing which copy to use.'}</p>
    <NativeButton type="button" disabled={disabled||busy} onClick={inspect}>Review browser copy</NativeButton>
    {review&&<>
      <p>{review.kind==='guest'?'Unsigned guest copy':'Your account’s browser copy'} · {review.destination==='empty'?'No saved account data':'An account copy already exists'}</p>
      {review.deckCount!==null&&<p>Flashcard decks: {review.deckCount}</p>}
      {review.subjectCount!==null&&<p>Subjects: {review.subjectCount}</p>}
      {review.differentDomains.length>0&&<><p>{review.destination==='empty'?'Data groups in the browser copy:':'Data groups that differ:'}</p>
        <ul>{review.differentDomains.map(domain=><li key={domain}>{domain.replace(/([a-z])([A-Z])/g,'$1 $2')}</li>)}</ul></>}
      <div className="study-actions">
        <NativeButton type="button" disabled={busy} onClick={download}>Download reviewed browser copy</NativeButton>
        <NativeButton type="button" disabled={disabled||busy} onClick={()=>void apply()}>{review.destination==='empty'?'Import into empty account':'Use account copy and retain browser copy'}</NativeButton>
        <NativeButton type="button" disabled={busy} onClick={()=>{setLast(null);setMessage('');}}>Close review</NativeButton>
      </div>
    </>}
    {last&&!review&&<p role="status">Account data changed. Open the review again.</p>}
    {message&&<p role="status">{message}</p>}
  </section>;
}
