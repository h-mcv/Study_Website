import {useEffect,useRef,useState} from 'react';
import {Button} from '../../ui/controls';
import {announcementSeen,type AnnouncementReader,type Announcement} from '../../data/announcements.ts';
import type {StudySessionState} from '../../data/study-session.ts';

function Popup({item,busy,notice,dismiss}:{item:Announcement;busy:boolean;notice:string;dismiss:()=>void}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const dialog=ref.current;if(dialog&&!dialog.open)dialog.showModal();return()=>{if(dialog?.open)dialog.close();};},[]);
 return <dialog ref={ref} className="sl-card sl-stack" aria-labelledby="study-announcement-title" onCancel={event=>event.preventDefault()} style={{maxWidth:'min(440px, 90vw)',background:'var(--sl-surface, white)',color:'var(--sl-text, currentColor)'}}>
  <h3 id="study-announcement-title">Announcement</h3><p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{item.message}</p>
  {notice&&<p role="status">{notice}</p>}
  <Button disabled={busy} onClick={dismiss}>{busy?'Saving…':'Got it'}</Button>
 </dialog>;
}
export function Announcements({session,reader,settings,blocked=false,canPopup=false,onDismiss}:{session:StudySessionState;reader:AnnouncementReader;settings:Record<string,unknown>;blocked?:boolean;canPopup?:boolean;onDismiss?:((id:number)=>Promise<boolean>)|undefined}){
 const [loaded,setLoaded]=useState<{session:StudySessionState;rows:Announcement[]}|null>(null);
 const [hidden,setHidden]=useState<number[]>([]),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 const current=useRef(session);current.current=session;
 const inFlight=useRef(false);
 useEffect(()=>{
  if(session.status!=='guest'&&session.status!=='account')return;
  const control=new AbortController();
  void reader(control.signal).then(result=>{if(!control.signal.aborted&&result.status==='ready')setLoaded({session,rows:result.announcements});});
  return()=>control.abort();
 },[session,reader]);
 const rows=loaded?.session===session?loaded.rows:[];
 const visible=rows.filter(item=>!hidden.includes(item.id)&&!announcementSeen(settings,item.id));
 const banner=visible.find(item=>item.kind==='banner'),popup=visible.find(item=>item.kind==='popup');
 async function dismiss(id:number){
  if(inFlight.current||blocked)return;
  const before=current.current;
  if(!onDismiss){setHidden(old=>[...old,id]);return;}
  inFlight.current=true;setBusy(true);setNotice('');
  try{
   const ok=await onDismiss(id);
   // A successful CAS changes the session object; the saved preference is
   // authoritative. Never transfer an unsaved dismissal to another account.
   if(!ok&&current.current===before){setHidden(old=>[...old,id]);setNotice('Dismissed for this visit only; the account save was not confirmed.');}
  }catch{if(current.current===before)setNotice('Dismissal was not confirmed. Try again.');}
  finally{inFlight.current=false;setBusy(false);}
 }
 return <>{banner&&<section aria-label="Study announcement" className="sl-card sl-stack"><h3>Announcement</h3><p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{banner.message}</p><Button variant="outline" disabled={busy||blocked} onClick={()=>void dismiss(banner.id)}>Dismiss announcement</Button></section>}{notice&&<p role="status">{notice}</p>}{popup&&canPopup&&!blocked&&!busy&&<Popup key={popup.id} item={popup} busy={busy} notice={notice} dismiss={()=>void dismiss(popup.id)}/>}</>;
}
