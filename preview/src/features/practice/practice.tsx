import {createContext,useCallback,useContext,useEffect,useRef,useState} from 'react';
import {Button} from '../../ui/controls';
import type {LegacyStudySnapshot} from '../../data/legacy-snapshot';
import type {PlannerRepository} from '../planner/planner-repository';
import type {createStudyAiJson} from '../../data/study-ai-json';
import {logPractice,readPractice,MIN_PRACTICE_MS,type PracticeKind,type PracticeRecord} from './practice-log';
import './practice.css';

/** Whoever is signed in (or the guest browser) supplies where practice is kept. */
export type PracticeStore={
 /** Scopes anything held on this device: 'guest' or the account id. */
 owner:string;
 repository:PlannerRepository;
 snapshot:()=>Promise<LegacyStudySnapshot|null>;
 ai?:ReturnType<typeof createStudyAiJson>;
 saved?:()=>void;
};
export const PracticeStoreContext=createContext<PracticeStore|null>(null);
export const usePracticeStore=()=>useContext(PracticeStoreContext);
/** The account workspace lends its own store to the rest of the app. */
export const PracticeStoreReportContext=createContext<(store:PracticeStore|null)=>void>(()=>{});

/** Time spent actually practising: while audio plays or records, and for a
 * minute after each touch or key press. An open, idle tab adds nothing. */
export function useActiveTime(running:boolean){
 const [ms,setMs]=useState(0);
 const total=useRef(0),touched=useRef(0),busy=useRef(running);
 busy.current=running;
 useEffect(()=>{
  let last=Date.now();
  const timer=window.setInterval(()=>{
   const now=Date.now(),step=Math.min(2000,now-last);last=now;
   if(busy.current||document.visibilityState==='visible'&&now-touched.current<60_000){total.current+=step;setMs(total.current);}
  },1000);
  return()=>window.clearInterval(timer);
 },[]);
 const touch=useCallback(()=>{touched.current=Date.now();},[]);
 const take=useCallback(()=>{const taken=total.current;total.current=0;setMs(0);return taken;},[]);
 const restore=useCallback((value:number)=>{total.current+=value;setMs(total.current);},[]);
 return {ms,total,touch,take,restore};
}

export function usePracticeHistory(kind:PracticeKind){
 const store=usePracticeStore();
 const [records,setRecords]=useState<PracticeRecord[]>([]),[request,setRequest]=useState(0);
 useEffect(()=>{
  let active=true;setRecords([]);
  void store?.snapshot().then(snapshot=>{if(active&&snapshot)setRecords(readPractice(snapshot,kind));}).catch(()=>{});
  return()=>{active=false;};
 },[store,kind,request]);
 const reload=useCallback(()=>setRequest(value=>value+1),[]);
 return {records,reload};
}

const day=(date:string)=>new Intl.DateTimeFormat('en-IE',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(date+'T00:00:00Z'));

/** Shows the time so far and writes it to study history. Closing the activity
 * inside the app saves it too, so nothing has to be pressed. */
export function PracticeLog({kind,entryKey,subjectId,time,label,describe}:{
 kind:PracticeKind;entryKey:string;subjectId?:string|undefined;time:ReturnType<typeof useActiveTime>;label:string;describe?:(key:string)=>string;
}){
 const store=usePracticeStore();
 const {records,reload}=usePracticeHistory(kind);
 const [state,setState]=useState<{status:'idle'|'saving'|'saved'|'failed';message?:string}>({status:'idle'});
 const latest=useRef({store,entryKey,subjectId});
 latest.current={store,entryKey,subjectId};
 const {take,restore,total,ms}=time;
 const save=useCallback(async()=>{
  if(!store)return false;
  const taken=take();
  setState({status:'saving'});
  const result=await logPractice(store.repository,{kind,key:entryKey,ms:taken,...(subjectId?{subjectId}:{})});
  if(result.ok){store.saved?.();setState({status:'saved'});reload();}
  else{restore(taken);setState({status:'failed',message:result.message});}
  return result.ok;
 },[store,take,restore,kind,entryKey,subjectId,reload]);
 useEffect(()=>()=>{
  const current=latest.current;
  if(!current.store||total.current<MIN_PRACTICE_MS)return;
  const taken=total.current;total.current=0;
  void logPractice(current.store.repository,{kind,key:current.entryKey,ms:taken,...(current.subjectId?{subjectId:current.subjectId}:{})})
   .then(result=>{if(result.ok)current.store?.saved?.();}).catch(()=>{});
 },[kind,total]);
 // A full page load cannot wait for a save. A link that would cause one saves
 // first; closing or refreshing the tab makes the browser ask.
 const unsaved=!!store&&ms>=MIN_PRACTICE_MS;
 useEffect(()=>{
  if(!store)return;
  const guard=(event:BeforeUnloadEvent)=>{if(total.current<MIN_PRACTICE_MS)return;event.preventDefault();event.returnValue='';};
  const follow=(event:MouseEvent)=>{
   // In-app navigation has already claimed the click by the time it gets here.
   if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||total.current<MIN_PRACTICE_MS)return;
   const link=event.target instanceof Element?event.target.closest('a[href]'):null;
   if(!(link instanceof HTMLAnchorElement)||link.target&&link.target!=='_self'||link.hasAttribute('download')||link.origin!==window.location.origin
     ||link.pathname===window.location.pathname&&link.search===window.location.search&&link.hash)return;
   event.preventDefault();
   void save().then(ok=>{if(ok)window.location.assign(link.href);});
  };
  window.addEventListener('beforeunload',guard);window.addEventListener('click',follow);
  return()=>{window.removeEventListener('beforeunload',guard);window.removeEventListener('click',follow);};
 },[store,total,save]);
 const minutes=Math.floor(ms/60_000);
 return <section className="practice-log" aria-label="Study history">
  <div className="sl-row">
   <span role="status">{!store?'Study history is unavailable here, so this session will not be counted.':state.status==='saving'?'Saving…':ms<MIN_PRACTICE_MS
    ?(state.status==='saved'?'Saved to your study history.':'Practice counts towards your study history after one minute.')
    :minutes+' min of '+label+' not saved yet.'}</span>
   <span className="sl-grow"/>
   <Button variant="outline" disabled={!unsaved||state.status==='saving'} onClick={()=>void save()}>Save to study history</Button>
  </div>
  {state.status==='failed'&&<p role="alert" className="sl-error">{state.message}</p>}
  {records.length>0&&<details><summary>Saved practice ({records.length})</summary><ul>{records.slice(0,8).map((record,index)=>
   <li key={index}>{day(record.date)} · {record.minutes} min · {describe?describe(record.key):record.key}</li>)}</ul></details>}
 </section>;
}
