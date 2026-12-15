import {useEffect,useRef,useState} from 'react';
import {NativeButton,NativeInput} from '../../ui/native-controls';
import type {LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {authoriseGoogle,googleClientId,loadGoogle} from './google-integrations';
import {compareGoogleTasks,publishGoogleTaskCompletion,type TaskDifference} from './google-tasks-sync';

export function GoogleTasksSync({snapshot,disabled,isCurrent,onPull}:{snapshot:LegacyStudySnapshot;disabled:boolean;isCurrent:()=>boolean;onPull:(rows:TaskDifference[])=>Promise<string>}){
 const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const [rows,setRows]=useState<TaskDifference[]>([]),[selected,setSelected]=useState<string[]>([]);
 const token=useRef<string|null>(null),live=useRef(true),pending=useRef(false);
 useEffect(()=>{live.current=true;return()=>{live.current=false;token.current=null;};},[]);
 function clear(){token.current=null;setRows([]);setSelected([]);}
 async function compare(){
  if(disabled||pending.current)return;
  pending.current=true;setBusy(true);setMessage('');clear();
  try{
   if(!ready){await loadGoogle();if(live.current)setReady(true);return;}
   const access=await authoriseGoogle('tasks-sync');
   const result=await compareGoogleTasks(access,snapshot,()=>live.current&&isCurrent());
   if(live.current){token.current=result.differences.length?access:null;setRows(result.differences);setMessage('Checked '+result.checked+' linked tasks. '+result.differences.length+' completion differences found.'+(result.missing?' '+result.missing+' unavailable Google tasks were left untouched.':'')+(result.limited?' Only the first 100 linked tasks were checked.':''));}
  }catch(e){if(live.current)setMessage(e instanceof Error?e.message:'Could not compare linked tasks.');}
  finally{pending.current=false;if(live.current)setBusy(false);}
 }
 async function apply(direction:'pull'|'push'){
  const access=token.current,review=rows.filter(row=>selected.includes(row.localId));
  if(disabled||pending.current||!access||!review.length||!isCurrent())return;
  pending.current=true;setBusy(true);setMessage('');token.current=null;
  try{
   if(direction==='pull'){
    const fresh=await compareGoogleTasks(access,snapshot,()=>live.current&&isCurrent());
    if(review.some(row=>!fresh.differences.some(next=>next.localId===row.localId&&next.etag===row.etag&&next.localDone===row.localDone&&next.remoteDone===row.remoteDone)))throw Error('Google task status changed. Compare again.');
    if(!live.current||!isCurrent())throw Error('Account changed. Compare again.');
    const error=await onPull(review);if(live.current)setMessage(error||'Selected completion statuses copied into StudyLC.');
   }else{
    const result=await publishGoogleTaskCompletion(access,review,()=>live.current&&isCurrent());
    if(live.current)setMessage('Updated '+result.saved+' of '+result.total+' Google tasks. '+(result.saved!==result.total?'Some changes were not confirmed. Compare again.':''));
   }
  }catch(e){if(live.current)setMessage(e instanceof Error?e.message:'Sync could not be confirmed. Compare again.');}
  finally{pending.current=false;if(live.current){clear();setBusy(false);}}
 }
 if(!googleClientId)return null;
 return <section className="settings-stack" aria-label="Google Tasks completion sync">
  <strong>Google Tasks completion sync</strong>
  <p className="small">Compare tasks previously imported from the selected Google account. Review each difference, then copy completion statuses in either direction. No tasks are deleted or created in Google.</p>
  <NativeButton type="button" disabled={disabled||busy} onClick={()=>void compare()}>{busy?'Working…':ready?'Compare linked tasks':'Enable task synchronisation'}</NativeButton>
  {rows.length>0&&<div className="card section">
   <div style={{maxHeight:280,overflowY:'auto',display:'grid',gap:10}}>{rows.map(row=><label key={row.localId}><NativeInput type="checkbox" checked={selected.includes(row.localId)} disabled={disabled||busy} onChange={event=>setSelected(old=>event.target.checked?[...old,row.localId]:old.filter(id=>id!==row.localId))}/> <strong>{row.title}</strong><br/><span className="small">StudyLC: {row.localDone?'complete':'open'} · Google: {row.remoteDone?'complete':'open'}{row.remoteTitle!==row.title?' · Google title: '+row.remoteTitle:''}</span></label>)}</div>
   <div className="study-actions"><NativeButton type="button" disabled={disabled||busy||!selected.length} onClick={()=>void apply('pull')}>Copy Google status into StudyLC</NativeButton><NativeButton type="button" disabled={disabled||busy||!selected.length} onClick={()=>void apply('push')}>Copy StudyLC status into Google</NativeButton><NativeButton type="button" disabled={busy} onClick={clear}>Cancel</NativeButton></div>
  </div>}
  {message&&<p role="status">{message}</p>}
 </section>;
}
