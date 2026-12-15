import {SettingsHelp} from './SettingsHelp';
import {useContext,useEffect,useRef,useState} from 'react';
import {NativeButton,NativeInput} from '../../ui/native-controls';
import {type LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {type AccountStudyWriter} from '../../data/account-study-writer';
import {plannerClock} from '../planner/self-study-automation';
import {addSampleWeek,plannerResetReview,resetPlannerSchedule} from './workspace-maintenance';
import {downloadStudyBackup} from './download-study-backup';
import {variant} from '../../site';
import {ParityContext} from '../../parity/presentation';

export function WorkspaceMaintenancePanel({snapshot,revision,writer,disabled=false,onPendingChange}:{snapshot:LegacyStudySnapshot;revision:string;writer:Pick<AccountStudyWriter,'commit'>;disabled?:boolean;onPendingChange:(pending:boolean)=>void}){
 const deviceOnly=useContext(ParityContext)?.identity.status==='guest';
 const [edit,setEdit]=useState<{revision:string;kind:'sample'|'reset'}|null>(null),[backup,setBackup]=useState(false),[confirmation,setConfirmation]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const pending=useRef(false);
 const review=plannerResetReview(snapshot);
 useEffect(()=>{onPendingChange(busy||!!edit);return()=>onPendingChange(false);},[busy,edit,onPendingChange]);
 const open=(kind:'sample'|'reset')=>{setEdit({kind,revision});setBackup(false);setConfirmation('');setMessage('');};
 const cancel=()=>{setEdit(null);setBackup(false);setConfirmation('');setMessage('');};
 async function apply(){
  if(!edit||pending.current||disabled||edit.revision!==revision||variant==='hub')return;
  if(edit.kind==='reset'&&(!backup||confirmation!=='RESET PLANNER'||review.status!=='ready'))return;
  pending.current=true;setBusy(true);setMessage('');
  try{
   const kind=edit.kind,cycle=variant;
   const result=await writer.commit(edit.revision,current=>kind==='sample'?addSampleWeek(current,cycle,plannerClock().date):resetPlannerSchedule(current));
   if(result.status==='saved'){setEdit(null);setConfirmation('');setBackup(false);setMessage(kind==='sample'?'Sample timetable, tasks and topics added.':'Planner schedule reset. Other study data was retained.');}
   else setMessage('message' in result?result.message:'The change could not be confirmed. Refresh and review your saved planner before trying again.');
  }finally{pending.current=false;setBusy(false);}
 }
 return <section className="card section parity-settings-section sl-stack" aria-label="Sample data and planner reset">
 <div className="settings-row"><div className="settings-title"><strong>Sample data</strong><SettingsHelp label="Sample data">Adds fictional classes, tasks, activities and topics to an empty planner. Existing subjects and other records are retained.</SettingsHelp></div><NativeButton type="button" disabled={disabled||busy||!!edit} onClick={()=>open('sample')}>Add sample week</NativeButton></div>
 <div className="settings-row"><div className="settings-title"><strong>Start over</strong><SettingsHelp label="Start over">Reset removes timetable events, tasks, holidays and reminders, but retains flashcards, grades, notes and subjects. You must review and confirm the reset first.</SettingsHelp></div><NativeButton type="button" className="button danger" disabled={disabled||busy||!!edit||review.status!=='ready'} onClick={()=>open('reset')}>Reset planner</NativeButton></div>
 {review.status==='blocked'&&<p className="small">{review.reason}</p>}
 {edit&&<div className="card section sl-stack" role="region" aria-label={edit.kind==='sample'?'Review sample week':'Review planner reset'}>
 <h4>{edit.kind==='sample'?'Add example study data?':'Review the planner reset'}</h4>
 {edit.kind==='sample'?<p>These are fictional tasks and classes. Only continue if you want them in your saved planner. No fictional personal details, rewards or exam results will be added.</p>:<><p>This removes only the following saved records from your planner:</p><ul>{Object.entries(review.counts).map(([key,count])=><li key={key}>{key}: {count}</li>)}</ul><p>Export and keep a backup first. The backup does not include separately stored service records such as chat messages or PDF answers.</p><NativeButton type="button" disabled={busy||disabled||edit.revision!==revision} onClick={()=>{downloadStudyBackup(JSON.stringify(snapshot,null,2),'study-before-planner-reset.json');setBackup(true);}}>{deviceOnly?'Export browser planner before reset':'Export account backup before reset'}</NativeButton><label>Type RESET PLANNER to confirm<NativeInput value={confirmation} autoComplete="off" disabled={busy} onChange={event=>setConfirmation(event.currentTarget.value)}/></label></>}
 <div className="sl-row"><NativeButton type="button" className={'button '+(edit.kind==='reset'?'danger':'primary')} disabled={busy||disabled||edit.revision!==revision||edit.kind==='reset'&&(!backup||confirmation!=='RESET PLANNER'||review.status!=='ready')} onClick={()=>void apply()}>{edit.kind==='sample'?'Confirm sample week':'Confirm planner reset'}</NativeButton><NativeButton type="button" disabled={busy} onClick={cancel}>Cancel</NativeButton></div>
 {edit.revision!==revision&&<p role="status">Saved data changed. Cancel and review the current account again.</p>}</div>}
 {message&&<p role="status">{message}</p>}</section>;
}
