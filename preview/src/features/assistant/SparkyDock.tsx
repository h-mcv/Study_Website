import {createContext,useEffect,useRef,useState,type ReactNode} from 'react';
import {closetArt} from '../rewards/closet-art';
import {Button} from '../../ui/controls';
import {NativeButton} from '../../ui/native-controls';
import sparkyIcon from './sparky-icon.png';
import './sparky-dock.css';
export const SparkyDockClose=createContext<(()=>void)|null>(null);
/** The conversation stays mounted for this verified owner, even when the dock is closed.
 * The owner-keyed caller must unmount this component on account loss or change.
 */
export function SparkyDock({inline,blocked,pending,children,legacyStyle=false}:{inline:boolean;blocked:boolean;pending:boolean;children:ReactNode;legacyStyle?:boolean}){
 const [open,setOpen]=useState(false),[visited,setVisited]=useState(inline);
 const opener=useRef<HTMLDivElement>(null),panel=useRef<HTMLElement>(null),restoreFocus=useRef(false);
 const visible=inline||open;
 useEffect(()=>{if(inline){setVisited(true);setOpen(false);}},[inline]);
 useEffect(()=>{if(open&&!inline)panel.current?.focus();else if(restoreFocus.current&&!inline){restoreFocus.current=false;opener.current?.querySelector('button')?.focus();}},[open,inline]);
 function close(){
  if(pending)return;
  restoreFocus.current=true;setOpen(false);
 }
 useEffect(()=>{
  if(!open||inline)return;
  const onKey=(event:KeyboardEvent)=>{if(event.key==='Escape'&&!pending){event.preventDefault();restoreFocus.current=true;setOpen(false);}};
  window.addEventListener('keydown',onKey);
  return()=>window.removeEventListener('keydown',onKey);
 },[open,inline,pending]);
 return <>
  {!inline&&(!open||legacyStyle)&&<div ref={opener} className="sparky-dock-launch"><NativeButton unstyled={legacyStyle} type="button" aria-label="Ask Sparky" aria-expanded={open} className={legacyStyle?'parity-sparky-launch':undefined} disabled={open?pending:blocked} onClick={()=>{if(open)close();else{setVisited(true);setOpen(true);}}}><img src={legacyStyle?sparkyIcon:closetArt.idle} alt="" width={legacyStyle?48:24} height={legacyStyle?48:24} style={{filter:'var(--mascot-filter, none)'}}/>{!legacyStyle&&'Ask Sparky'}</NativeButton></div>}
  {(visited||visible)&&<section ref={panel} tabIndex={-1} aria-label={inline?'Sparky workspace':'Floating study assistant'} className={inline?'sl-stack':legacyStyle?'sparky-dock-panel legacy-sparky-panel':'sparky-dock-panel sl-stack'} hidden={!visible}>
   {!inline&&!legacyStyle&&<div className="sl-row sparky-dock-bar"><img src={closetArt.idle} alt="" width={28} height={28} style={{filter:'var(--mascot-filter, none)'}}/><strong>Study assistant</strong><Button variant="outline" disabled={pending} onClick={close}>Close Sparky</Button></div>}
   <SparkyDockClose.Provider value={!inline&&legacyStyle?close:null}>{children}</SparkyDockClose.Provider>
  </section>}
 </>;
}
