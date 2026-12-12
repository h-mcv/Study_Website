import {useEffect,useRef,type ReactNode} from 'react';
export function LegacyDialog({label,close,children,wide=false}:{label:string;close:()=>void;children:ReactNode;wide?:boolean}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const dialog=ref.current;if(dialog&&!dialog.open)dialog.showModal();return ()=>{if(dialog?.open)dialog.close();};},[]);
 return <dialog ref={ref} className={'parity-dialog'+(wide?' parity-dialog-wide':'')} aria-label={label} onCancel={event=>{event.preventDefault();if(!event.currentTarget.closest('fieldset:disabled'))close();}}>{children}</dialog>;
}
