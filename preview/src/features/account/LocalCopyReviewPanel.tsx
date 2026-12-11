import { useRef, useState } from 'react';
import { NativeButton, NativeInput } from '../../ui/native-controls';
import { type AccountStudyWriter, type LocalCopyReview } from '../../data/account-study-writer.ts';
import { type StudySessionState } from '../../data/study-session.ts';
import { downloadStudyBackup } from './download-study-backup.ts';

type Account = Extract<StudySessionState,{status:'account'}>;

export function LocalCopyReviewPanel({account,writer,disabled=false}:{
  account: Account; writer: AccountStudyWriter; disabled?: boolean;
}) {
  const [last,setLast] = useState<{account:Account;review:LocalCopyReview}|null>(null);
  const [message,setMessage] = useState('');
  const [selected,setSelected] = useState<string[]>([]);
  const [busy,setBusy] = useState(false);
  const pending=useRef(false);
  if(account.local.status!=='ready'&&account.local.status!=='guest-import-required')return null;
  if(account.cloud.status!=='ready'&&account.cloud.status!=='absent')return null;
  const review=last?.account===account?last.review:null;
  function inspect(){
    setSelected([]);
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
  async function recoverDecks(){
    if(!review||!selected.length||pending.current||disabled)return;
    if(!window.confirm('Recover the selected decks as private copies? Existing account records will remain unchanged. Other differences will remain in the original browser copy, which will be retained. Only continue if the browser data belongs to you.'))return;
    pending.current=true;setBusy(true);setMessage('');
    try{
      const result=await writer.recoverLocalDecks(review,selected);
      setMessage(result.status==='saved'?'Selected private decks recovered. Other differences remain in the unchanged browser copy.':
        'message' in result?result.message:'Recovery could not be confirmed. Refresh the account and review both copies again.');
      setLast(null);setSelected([]);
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
      {review.destination==='existing'&&<fieldset disabled={disabled||busy}>
        <legend>Recover missing independent flashcard decks</legend>
        {review.independentDecks.length?<><p>Only decks without conflicting identities, linked sessions or unsupported card types are eligible. Selected decks will be private. No existing records will be replaced.</p>
          <ul>{review.independentDecks.map(deck=><li key={deck.id}><label>
            <NativeInput type="checkbox" checked={selected.includes(deck.id)} onChange={event=>{
              const checked=event.currentTarget.checked;
              setSelected(previous=>checked?[...previous,deck.id]:previous.filter(id=>id!==deck.id));
            }}/>{deck.topic}</label></li>)}</ul>
          <NativeButton type="button" disabled={!selected.length} onClick={()=>void recoverDecks()}>Recover selected browser decks</NativeButton></>:
          <p>No independent decks can safely be recovered from this copy. Download the original to preserve other differences.</p>}
      </fieldset>}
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
