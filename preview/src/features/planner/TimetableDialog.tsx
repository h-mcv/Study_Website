import type {ReactNode} from 'react';
import {NativeButton} from '../../ui/native-controls';
import {LegacyDialog} from '../../parity/LegacyDialog';

export function TimetableDialog({label,close,children,actions,wide=false}:{label:string;close:()=>void;children:ReactNode;actions?:ReactNode;wide?:boolean}){
 return <LegacyDialog label={label} close={close} wide={wide}>
  <header className="tt-dialog-head"><h2>{label}</h2><NativeButton type="button" className="button icon" aria-label="Close" onClick={close}>×</NativeButton></header>
  <div className="tt-dialog-body">{children}</div>
  {actions&&<footer className="tt-dialog-foot">{actions}</footer>}
 </LegacyDialog>;
}
