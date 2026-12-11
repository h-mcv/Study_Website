import {useEffect,useRef,type ReactNode} from 'react';
export function LegacyDialog({label,close,children}:{label:string;close:()=>void;children:ReactNode}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const dialog=ref.current;if(dialog&&!dialog.open)dialog.showModal();return ()=>{if(dialog?.open)dialog.close();};},[]);
 return <dialog ref={ref} className="parity-dialog" aria-label={label} onCancel={event=>{event.preventDefault();if(!event.currentTarget.closest('fieldset:disabled'))close();}}>{children}</dialog>;
}
