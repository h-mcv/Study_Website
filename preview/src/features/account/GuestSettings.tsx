import {SettingsHelp} from './SettingsHelp';
import {MotionSetting} from '../../motion/MotionSetting';
import {DesignSetting} from '../../designs/DesignSetting';
import {useEffect,useMemo,useRef,useState} from 'react';
import {NativeButton} from '../../ui/native-controls';
import {SettingsSection} from './SettingsSection';
import {type LocalPlannerRepository,type LocalWorkspaceRead} from '../planner/planner-repository';
import {type AccountStudyWriter} from '../../data/account-study-writer';
import {AccountProfile} from './AccountProfile';
import {AccountPreferencesPanel,AccountPlanningModePanel} from './AccountPreferencesPanel';
import {WorkspaceMaintenancePanel} from './WorkspaceMaintenancePanel';
import {LegacyPrivacy} from '../../parity/LegacyLanding';
import {downloadStudyBackup} from './download-study-backup';
import {liveRelease} from '../../site';
import {readLegacyGuestReview,restoreLegacyGuestSnapshot,type GuestLegacyReview} from '../../data/legacy-guest-recovery';

export function GuestSettings({repository,onSaved,onPendingChange,onSignIn}:{repository:LocalPlannerRepository;onSaved:()=>void;onPendingChange:(pending:boolean)=>void;onSignIn:()=>void}){
 const [loaded,setLoaded]=useState<LocalWorkspaceRead|null>(null),[refresh,setRefresh]=useState(0),[profilePending,setProfilePending]=useState(false),[appearancePending,setAppearancePending]=useState(false),[planningPending,setPlanningPending]=useState(false),[maintenancePending,setMaintenancePending]=useState(false),[privacy,setPrivacy]=useState(false);
 const [legacyReview,setLegacyReview]=useState<GuestLegacyReview|null>(null),[legacyMessage,setLegacyMessage]=useState(''),[legacyBusy,setLegacyBusy]=useState(false);
 const legacyPending=useRef(false);
 const pending=profilePending||appearancePending||planningPending||maintenancePending||legacyBusy;
 const mounted=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 useEffect(()=>{let active=true;void repository.readWorkspace().then(value=>{if(active)setLoaded(value);});return()=>{active=false;};},[repository,refresh]);
 useEffect(()=>{onPendingChange(pending);return()=>onPendingChange(false);},[pending,onPendingChange]);
 const writer=useMemo<Pick<AccountStudyWriter,'commit'>>(()=>({async commit(expected,change){
  if(!mounted.current)return {status:'unavailable'};
  const result=await repository.commitWorkspace(expected===''?null:expected,change);
  if(result.status==='saved'&&mounted.current){setLoaded({status:'ready',snapshot:result.snapshot,revision:result.revision});onSaved();}
  return result;
 }}),[repository,onSaved]);
 function inspectOriginal(){
  if(!liveRelease||pending||legacyPending.current)return;
  const source=readLegacyGuestReview({getItem:key=>window.localStorage.getItem(key)});
  setLegacyReview(source.status==='ready'?source.review:null);
  setLegacyMessage(source.status==='ready'?'Original unsigned browser copy is available.':source.status==='foreign-cache'?'An account owns this browser copy. Sign in to the correct account to review it.':source.status==='absent'?'No original browser copy was found.':'The original browser copy could not be verified. Nothing has changed.');
 }
 async function restoreOriginal(){
  if(!liveRelease||!legacyReview||loaded?.status!=='ready'||loaded.revision!==null||pending||legacyPending.current||!mounted.current)return;
  if(!window.confirm('Copy the original unsigned study data into the empty browser planner? Only continue if this is your own work. The original copy will not be modified.'))return;
  legacyPending.current=true;setLegacyBusy(true);setLegacyMessage('');
  try{
   const result=await repository.commitWorkspace(null,current=>mounted.current?restoreLegacyGuestSnapshot({getItem:key=>window.localStorage.getItem(key)},legacyReview,current):{error:'Guest settings closed.'});
   if(!mounted.current)return;
   if(result.status==='saved'){setLoaded({status:'ready',snapshot:result.snapshot,revision:result.revision});setLegacyReview(null);onSaved();setLegacyMessage('Original browser copy restored. All original data remains unchanged in its old location.');}
   else{setLegacyReview(null);setLegacyMessage('message' in result?result.message:'The restore could not be confirmed. Reload and review both copies again.');}
  }finally{legacyPending.current=false;if(mounted.current)setLegacyBusy(false);}
 }
 function exportOriginal(){
  if(!legacyReview||!liveRelease||pending)return;
  const source=readLegacyGuestReview({getItem:key=>window.localStorage.getItem(key)});
  if(source.status!=='ready'||source.review.fingerprint!==legacyReview.fingerprint){setLegacyReview(null);setLegacyMessage('The original copy changed. Review it again.');return;}
  downloadStudyBackup(JSON.stringify(source.review.snapshot,null,2),'study-original-browser-copy.json');
 }
 return <section className="parity-settings parity-landing sl-stack" aria-label="Browser settings"><div className="card section sl-stack"><div className="settings-title"><h2>Settings on this device</h2><SettingsHelp label="Settings on this device">Guest settings apply only to the browser planner. Sign in to sync settings across devices.</SettingsHelp></div><NativeButton type="button" className="button primary" disabled={pending} onClick={onSignIn}>Sign in to sync across devices</NativeButton></div>
 <DesignSetting/>
 <MotionSetting/>

 {!loaded?<p role="status">Loading browser settings…</p>:loaded.status!=='ready'?<div className="card section"><p role="status">The browser planner is unavailable or needs recovery. Nothing has been changed.</p><NativeButton type="button" onClick={()=>setRefresh(value=>value+1)}>Retry</NativeButton></div>:<>
 <SettingsSection title="Account and profile"><AccountProfile snapshot={loaded.snapshot} revision={loaded.revision??''} writer={writer} onPendingChange={setProfilePending}/></SettingsSection>
 <AccountPreferencesPanel snapshot={loaded.snapshot} revision={loaded.revision??''} writer={writer} onPendingChange={setAppearancePending}/>
 <SettingsSection title="Study planning"><AccountPlanningModePanel snapshot={loaded.snapshot} revision={loaded.revision??''} writer={writer} onPendingChange={setPlanningPending}/></SettingsSection>
 <SettingsSection title="Data and backups"><WorkspaceMaintenancePanel snapshot={loaded.snapshot} revision={loaded.revision??''} writer={writer} onPendingChange={setMaintenancePending}/>
 <details className="card section settings-disclosure"><summary>Backups</summary><div className="settings-disclosure-body"><div className="settings-title"><h3>Backup your browser planner</h3><SettingsHelp label="Browser backup">Exports the local planner and settings, not separately stored answers, flashcards or account records.</SettingsHelp></div><NativeButton type="button" disabled={pending} onClick={()=>downloadStudyBackup(JSON.stringify(loaded.snapshot,null,2),'study-browser-planner.json')}>Export browser planner</NativeButton></div></details><NativeButton type="button" disabled={pending} onClick={()=>setRefresh(value=>value+1)}>Reload browser settings</NativeButton>
 </SettingsSection></>}
 <SettingsSection title="Privacy and recovery">
  {liveRelease&&<section className="card section sl-stack" aria-label="Original browser recovery"><div className="settings-title"><h3>Recover original browser data</h3><SettingsHelp label="Original browser recovery">Review or export an old unsigned browser copy. Restore is available only into an empty planner. The old copy is retained; nothing is uploaded.</SettingsHelp></div><NativeButton type="button" disabled={pending} onClick={inspectOriginal}>Review original browser copy</NativeButton>{legacyReview&&<><p>{['subjects','events','tasks','holidays','exams'].map(key=>key+': '+(Array.isArray(legacyReview.snapshot[key])?legacyReview.snapshot[key].length:0)).join(' · ')}</p><NativeButton type="button" disabled={pending} onClick={exportOriginal}>Export original browser copy</NativeButton><NativeButton type="button" disabled={pending||loaded?.status!=='ready'||loaded.revision!==null} onClick={()=>void restoreOriginal()}>Restore into empty browser planner</NativeButton>{loaded?.status==='ready'&&loaded.revision!==null&&<p className="small">A new browser planner already exists. Export the original copy for review instead of replacing existing work.</p>}<NativeButton type="button" disabled={pending} onClick={()=>setLegacyReview(null)}>Close original copy review</NativeButton></>}{legacyMessage&&<p role="status">{legacyMessage}</p>}</section>}
 <section className="card section parity-settings-section"><div className="settings-row"><div className="settings-title"><strong>Privacy</strong></div><NativeButton type="button" aria-expanded={privacy} onClick={()=>setPrivacy(value=>!value)}>{privacy?'Close privacy notice':'View privacy notice'}</NativeButton></div>{privacy&&<LegacyPrivacy embedded onBack={()=>setPrivacy(false)}/>}</section>
 </SettingsSection></section>;
}
