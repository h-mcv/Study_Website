import { useEffect,useState,useSyncExternalStore } from 'react';
import { NativeButton } from '../../ui/native-controls';
import { type createLegacyCacheBaseline,type LegacyCacheReview } from '../../data/legacy-cache-baseline';
import { type createStudySession } from '../../data/study-session';
import { downloadStudyBackup } from './download-study-backup';

export function LegacyCacheReviewPanel({policy,session}:{policy:ReturnType<typeof createLegacyCacheBaseline>;session:ReturnType<typeof createStudySession>}){
 const state=useSyncExternalStore(session.subscribe,session.getSnapshot);
 const cloud=state.status==='account'&&state.cloud.status==='ready'?state.cloud:null;
 const [check,setCheck]=useState<{cloud:object;allowed:boolean}|null>(null);
 const [entry,setEntry]=useState<{cloud:object;review:LegacyCacheReview;downloaded:boolean}|null>(null);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 useEffect(()=>{
  if(!cloud)return;
  let active=true;
  void policy.verify(cloud).then(allowed=>{if(active)setCheck({cloud,allowed});});
  return()=>{active=false;};
 },[cloud,policy]);
 if(!cloud||check?.cloud!==cloud||check.allowed)return null;
 const current=entry?.cloud===cloud?entry:null;
 function review(){
  if(!cloud)return;
  const next=policy.review(cloud);
  setEntry(next?{cloud,review:next,downloaded:false}:null);
  setMessage(next?'':'This browser copy cannot be safely reviewed. No data has been changed.');
 }
 function download(){
  if(!cloud||!current)return;
  const data=policy.export(current.review,cloud);
  if(data===null){setEntry(null);setMessage('The device copy changed. Review it again.');return;}
  try{downloadStudyBackup(data,'studylc-retained-device-copy.json');setEntry({...current,downloaded:true});}
  catch{setMessage('The download failed. Your browser copy remains unchanged.');}
 }
 async function retain(){
  if(!cloud||!current||busy)return;
  if(!window.confirm(current.review.kind==='foreign'?'Continue with this account while keeping the other account’s browser copy untouched?':'Confirm that you saved the backup. Keep the existing browser copy unchanged and use the account version for future saves?'))return;
  setBusy(true);
  try{
   const accepted=await policy.retain(current.review,cloud,()=>session.getSnapshot()===state);
   if(accepted){setCheck({cloud,allowed:true});setEntry(null);}
   else{setMessage('The account or device copy changed. Review it again before continuing.');setEntry(null);}
  }finally{setBusy(false);}
 }
 return <section className="sl-card sl-stack" aria-label="Review browser copy">
  <h3>Review browser copy before saving</h3>
  <p>The existing browser cache does not match your account. Review it before using the account version. Nothing will be deleted or overwritten.</p>
  {!current&&<NativeButton type="button" onClick={review}>Review browser copy</NativeButton>}
  {current&&<>
   <p>{current.review.kind==='foreign'?'This device cache belongs to another account. Its contents are not read or shown here.':current.review.kind==='guest'?'This is unsigned guest work. You can copy eligible decks using the guest import panel.':'This is a retained copy belonging to your verified account.'}</p>
   {current.review.deckCount!==null&&<p>{current.review.deckCount} flashcard deck records in the device copy.</p>}
   {current.review.kind!=='foreign'&&<NativeButton type="button" disabled={busy} onClick={download}>Download browser copy</NativeButton>}
   <NativeButton type="button" disabled={busy||current.review.kind!=='foreign'&&!current.downloaded} onClick={()=>void retain()}>Keep browser copy and use account version</NativeButton>
  </>}
  {message&&<p role="status">{message}</p>}
 </section>;
}
