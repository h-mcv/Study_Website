import {useEffect,useRef,type ReactNode} from 'react';
import {NativeButton} from '../../ui/native-controls';
import './legacy-assessments.css';

export function AssessmentDialog({title,close,children,actions,wide=false,busy=false}:{title:string;close:()=>void;children:ReactNode;actions?:ReactNode;wide?:boolean;busy?:boolean}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{
  const dialog=ref.current;
  if(dialog&&!dialog.open)dialog.showModal();
  return ()=>{if(dialog?.open)dialog.close();};
 },[]);
 return <dialog ref={ref} aria-label={title} className={'assessment-dialog'+(wide?' large':'')}
  onCancel={event=>{event.preventDefault();if(!busy&&!event.currentTarget.closest('fieldset:disabled'))close();}}
  onClick={event=>{if(event.target===event.currentTarget&&!busy)close();}}>
  <div className="modal-head"><h2>{title}</h2><NativeButton type="button" className="button icon" aria-label="Close dialog" onClick={close} disabled={busy}>×</NativeButton></div>
  <div className="modal-body">{children}</div>
  {actions&&<div className="modal-foot">{actions}</div>}
 </dialog>;
}

export function WizardStep({symbol,title,children,color}:{symbol:string;title:string;children?:ReactNode;color?:string}){
 return <div className="onboarding"><div className="brand-mark" aria-hidden="true" style={color?{background:color+'22',color}:undefined}>{symbol}</div><h2>{title}</h2>{children}</div>;
}
