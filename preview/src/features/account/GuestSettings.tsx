import {useEffect,useMemo,useRef,useState} from 'react';
import {NativeButton} from '../../ui/native-controls';
import {type LocalPlannerRepository,type LocalWorkspaceRead} from '../planner/planner-repository';
import {type AccountStudyWriter} from '../../data/account-study-writer';
import {AccountProfile} from './AccountProfile';
import {AccountPreferencesPanel,AccountPlanningModePanel} from './AccountPreferencesPanel';
import {WorkspaceMaintenancePanel} from './WorkspaceMaintenancePanel';
import {LegacyPrivacy} from '../../parity/LegacyLanding';
import {downloadStudyBackup} from './download-study-backup';

export function GuestSettings({repository,onSaved,onPendingChange,onSignIn}:{repository:LocalPlannerRepository;onSaved:()=>void;onPendingChange:(pending:boolean)=>void;onSignIn:()=>void}){
 const [loaded,setLoaded]=useState<LocalWorkspaceRead|null>(null),[refresh,setRefresh]=useState(0),[profilePending,setProfilePending]=useState(false),[appearancePending,setAppearancePending]=useState(false),[planningPending,setPlanningPending]=useState(false),[maintenancePending,setMaintenancePending]=useState(false),[privacy,setPrivacy]=useState(false);
 const pending=profilePending||appearancePending||planningPending||maintenancePending;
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
 return <section className="parity-settings parity-landing sl-stack" aria-label="Browser settings"><div className="card section sl-stack"><h2>Settings on this device</h2><p className="small">You're using the guest planner. Changes here apply to the planner stored in this browser, not to an online account. Older backups and separately stored flashcards or paper answers are not overwritten.</p><NativeButton type="button" className="button primary" disabled={pending} onClick={onSignIn}>Sign in to sync across devices</NativeButton></div>
 {!loaded?<p role="status">Loading browser settings…</p>:loaded.status!=='ready'?<div className="card section"><p role="status">The browser planner is unavailable or needs recovery. Nothing has been changed.</p><NativeButton type="button" onClick={()=>setRefresh(value=>value+1)}>Retry</NativeButton></div>:<>
 <AccountProfile snapshot={loaded.snapshot} revision={loaded.revision??''} writer={writer} onPendingChange={setProfilePending}/>
 <AccountPreferencesPanel snapshot={loaded.snapshot} revision={loaded.revision??''} writer={writer} onPendingChange={setAppearancePending}/>
 <AccountPlanningModePanel snapshot={loaded.snapshot} revision={loaded.revision??''} writer={writer} onPendingChange={setPlanningPending}/>
 <WorkspaceMaintenancePanel snapshot={loaded.snapshot} revision={loaded.revision??''} writer={writer} onPendingChange={setMaintenancePending}/>
 <section className="card section sl-stack"><h3>Backup your browser planner</h3><p className="small">This file includes the local planner and its settings, not separately stored answers, flashcards or account records.</p><NativeButton type="button" disabled={pending} onClick={()=>downloadStudyBackup(JSON.stringify(loaded.snapshot,null,2),'study-browser-planner.json')}>Export browser planner</NativeButton><NativeButton type="button" disabled={pending} onClick={()=>setRefresh(value=>value+1)}>Reload browser settings</NativeButton></section>
 </>}
 <section className="card section parity-settings-section"><div className="settings-row"><div><strong>Privacy</strong><p className="small">What we collect and how to control your data.</p></div><NativeButton type="button" aria-expanded={privacy} onClick={()=>setPrivacy(value=>!value)}>{privacy?'Close privacy notice':'View privacy notice'}</NativeButton></div>{privacy&&<LegacyPrivacy embedded onBack={()=>setPrivacy(false)}/>}</section>
 </section>;
}
