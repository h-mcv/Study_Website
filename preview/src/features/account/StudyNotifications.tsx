import {useEffect,useMemo,useRef,useState} from 'react';
import {NativeButton} from '../../ui/native-controls';
import type {VerifiedStudyAccount,VerifiedStudySession} from '../../data/verified-study-read';
import {claimNoticeDay,localNoticeDate,studyNotices} from './study-notifications';
import {site,variant} from '../../site';

export function StudyNotifications({account,session,showPermission,blocked,onOpen}:{account:VerifiedStudyAccount;session:VerifiedStudySession;showPermission:boolean;blocked:boolean;onOpen:()=>void}){
 const cloud=account.cloud.status==='ready'&&account.cloud.ownerId===account.accountId?account.cloud:null;
 const [today,setToday]=useState(()=>localNoticeDate(new Date()));
 const [permission,setPermission]=useState(()=>typeof Notification==='undefined'?'unsupported':Notification.permission);
 const [dismissed,setDismissed]=useState('');
 const [status,setStatus]=useState('');
 const shown=useRef<Notification|null>(null);
 const openLatest=useRef(onOpen);openLatest.current=onOpen;
 const notices=useMemo(()=>cloud?studyNotices(cloud.snapshot,today,variant==='lc'):[],[cloud,today]);
 const opted=cloud?.snapshot.settings.notificationsEnabled===true;
 useEffect(()=>{
  const refresh=()=>{setToday(localNoticeDate(new Date()));setPermission(typeof Notification==='undefined'?'unsupported':Notification.permission);};
  const timer=window.setInterval(refresh,60000);
  window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',refresh);
  return()=>{window.clearInterval(timer);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh);shown.current?.close();};
 },[]);
 useEffect(()=>{
  if(!opted||!cloud||blocked||!notices.length||permission!=='granted'||document.hidden||session.getSnapshot()!==account)return;
  // Do not create a surprise revision while another editor is open. Keep the
  // daily dedup marker in owner/brand scoped device storage, not study state.
  const send=()=>{
   if(session.getSnapshot()!==account||document.hidden)return;
   try{if(!claimNoticeDay(localStorage,'study-react:notification-day:'+variant+':'+account.accountId,today,cloud.snapshot.lastNotificationCheck))return;
   shown.current?.close();const n=new Notification(site.brand,{body:'You have an upcoming assessment or application deadline. Open your study workspace to review.',tag:'study-deadline-'+variant});
    shown.current=n;n.onclick=()=>{if(session.getSnapshot()===account){window.focus();openLatest.current();}n.close();};
   }catch{/* Desktop notifications are optional. In-app notices remain available. */}
  };
  if(navigator.locks)void navigator.locks.request('study-notice:'+variant+':'+account.accountId,{ifAvailable:true},lock=>{if(lock)send();}).catch(()=>{});
  else send();
  return()=>{shown.current?.close();shown.current=null;};
 },[account,session,cloud,blocked,notices,today,permission,opted]);
 async function allow(){
  if(!opted||blocked||session.getSnapshot()!==account||typeof Notification==='undefined')return;
  try{const p=await Notification.requestPermission();if(session.getSnapshot()===account)setPermission(p);}
  catch{setStatus('Browser notification permission could not be opened.');}
 }
 if(!opted)return null;
 return <section className="sl-stack" aria-label="Study notifications">
  {!blocked&&notices.length>0&&dismissed!==today&&<div className="sl-card sl-stack"><h4>Upcoming deadlines</h4>
   <ul>{notices.map(n=><li key={JSON.stringify(n)}>{n.label} · {n.date}</li>)}</ul>
   <div className="study-actions"><NativeButton type="button" onClick={onOpen}>Review assessments</NativeButton><NativeButton type="button" onClick={()=>setDismissed(today)}>Dismiss for this visit</NativeButton></div></div>}
  {showPermission&&<div className="sl-card sl-stack"><h4>Desktop reminders</h4><p>Important exam and CAO reminders appear while this workspace is open. Desktop reminders are optional, at most once per day per device and account. They contain no exam names.</p>
   <p role="status">{permission==='granted'?'Browser permission granted.':permission==='denied'?'Browser permission is blocked. Change it in your browser settings.':permission==='unsupported'?'This browser does not support desktop notifications.':'Browser permission has not been granted.'}</p>
   {permission==='default'&&<NativeButton type="button" disabled={blocked} onClick={()=>void allow()}>Allow desktop reminders</NativeButton>}{status&&<p role="status">{status}</p>}</div>}
 </section>;
}
