import type {ReactNode} from 'react';
import {LegacyDialog} from '../../parity/LegacyDialog';
import {NativeButton} from '../../ui/native-controls';
import './settings-dialog.css';

export function SettingsDialog({children,close,busy,pending,form,formBlocked=false}:{children:ReactNode;close:()=>void;busy:boolean;pending:boolean;form?:string|undefined;formBlocked?:boolean}){
 const blocked=busy||pending;
 function dismiss(){if(!blocked)close();}
 return <LegacyDialog label="Settings" close={dismiss} wide>
  <div className="settings-dialog-head"><h2>Settings</h2><NativeButton unstyled type="button" className="button icon" aria-label="Close settings" disabled={blocked} onClick={dismiss}>×</NativeButton></div>
  <div className="settings-dialog-body parity-settings">{children}</div>
  <div className="settings-dialog-foot">
   {pending&&<span className="small" role="status">Save or cancel the open settings changes before closing.</span>}
   {form?<NativeButton unstyled type="submit" className="button primary" form={form} disabled={busy||formBlocked}>Save settings</NativeButton>:<NativeButton unstyled type="button" className="button" disabled={blocked} onClick={dismiss}>Done</NativeButton>}
  </div>
 </LegacyDialog>;
}
