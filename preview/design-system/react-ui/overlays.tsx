import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Button, IconButton } from '../../src/ui/controls';
import { Row, Stack } from './layout';

// Inline informational disclosure, intentionally not a general floating menu.
export function InfoDisclosure({label,children}:{label:string;children:ReactNode}) {
  return <details className="sl-info-disclosure"><summary>{label}</summary><div className="sl-card">{children}</div></details>;
}

// Native modal: browser focus management, explicit cancellation, no backdrop dismissal.
// Integration must persist drafts through the real application's existing draft owner.
export function Dialog({open,title,description,children,footer,dirty=false,onRequestClose,variant='dialog'}:{
  open:boolean;title:string;description?:string;children:ReactNode;footer?:ReactNode;dirty?:boolean;onRequestClose:()=>void;variant?:'dialog'|'drawer'|'sheet'
}) {
  const ref=useRef<HTMLDialogElement>(null);const id=useId();
  const [confirmDiscard,setConfirmDiscard]=useState(false);
  useEffect(()=>{
    const node=ref.current;if(!node)return;
    if(open&&!node.open){node.showModal();}
    if(!open&&node.open){node.close();}
    if(!open)setConfirmDiscard(false);
  },[open]);
  useEffect(()=>()=>{const node=ref.current;if(node?.open)node.close();},[]);
  const request=()=>{if(dirty)setConfirmDiscard(true);else onRequestClose();};
  return <dialog ref={ref} className="sl-dialog" data-variant={variant} aria-labelledby={id+'-title'} aria-describedby={description?id+'-description':undefined} onCancel={event=>{event.preventDefault();request();}}>
    <Stack gap={16}>
      <div className="sl-card-header"><div className="sl-grow"><h2 id={id+'-title'} className="sl-card-heading">{title}</h2>{description&&<p id={id+'-description'} className="sl-help">{description}</p>}</div><IconButton label="Close dialog" variant="ghost" onClick={request}>×</IconButton></div>
      {children}
      {confirmDiscard&&<div className="sl-notice" data-tone="warning"><Stack><strong>Discard unsaved changes?</strong><p>Your edits will not be saved.</p><Row><Button variant="outline" onClick={()=>setConfirmDiscard(false)}>Keep editing</Button><Button variant="danger" onClick={()=>{setConfirmDiscard(false);onRequestClose();}}>Discard changes</Button></Row></Stack></div>}
      {footer&&<div className="sl-card-footer">{footer}</div>}
    </Stack>
  </dialog>;
}
