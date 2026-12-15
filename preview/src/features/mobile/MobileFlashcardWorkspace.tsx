import { useContext, useId, useRef, useState, type ReactNode } from 'react';
import {ParityContext} from '../../parity/presentation';
import { NativeButton } from '../../ui/native-controls';
import type { MobileDraftState } from './draft-leave-guard';

type View='study'|'edit'|'recover';
type Props={
 study:ReactNode;editor?:ReactNode;recovery?:ReactNode;
 draftStatus?:MobileDraftState;
 onViewChange?:(view:View)=>void;
};

/** Account-owned workspace: mount under the verified owner key. Slots use
 * the existing shared player, editor and recovery tools, not copies of them.
 * Visited panels remain mounted so changing tools cannot discard an open
 * form or in-progress test. Parent must guard account changes separately.
 */
export function MobileFlashcardWorkspace({study,editor,recovery,draftStatus,onViewChange}:Props){
 const parity=!!useContext(ParityContext);
 const [requested,setRequested]=useState<View>('study');
 const [visited,setVisited]=useState<ReadonlySet<View>>(()=>new Set<View>(['study']));
 const panels=useRef<HTMLDivElement>(null);
 const id=useId();
 const entries:{view:View;name:string;content:ReactNode}[]=[
  {view:'study',name:parity?'My decks':'Study',content:study},
  ...(editor!=null?[{view:'edit' as const,name:'Edit decks',content:editor}]:[]),
  ...(recovery!=null?[{view:'recover' as const,name:'Recover drafts',content:recovery}]:[])
 ];
 const selected=entries.some(entry=>entry.view===requested)?requested:'study';
 function choose(view:View){
  if(view===selected||draftStatus?.saving)return;
  // Do not leave a recording playing in a hidden tool.
  panels.current?.querySelectorAll<HTMLMediaElement>('audio,video').forEach(media=>media.pause());
  setVisited(previous=>new Set([...previous,view]));
  setRequested(view);
  onViewChange?.(view);
 }
 return <div className="mobile-flashcard-workspace sl-stack">
  <div className={parity?'fc-chips mobile-workspace-switch':'mobile-workspace-switch'} data-no-card-swipe role="group" aria-label="Flashcard tools">
   {entries.map(entry=><NativeButton key={entry.view} type="button" className={parity?'fc-chip'+(selected===entry.view?' active':''):undefined} aria-pressed={selected===entry.view}
    aria-controls={id+'-'+entry.view} disabled={draftStatus?.saving&&selected!==entry.view}
    onClick={()=>choose(entry.view)}>{entry.name}</NativeButton>)}
  </div>
  {draftStatus?.saving?<p role="status">Saving changes. Keep this workspace open until the save finishes.</p>:
   draftStatus?.dirty&&<p role="status">You have unsaved edits. Switching flashcard tools keeps the form open, but closing the app may lose those edits.</p>}
  <div ref={panels} className="mobile-workspace-panels">
   {entries.map(entry=><section key={entry.view} id={id+'-'+entry.view} aria-label={entry.name}
    hidden={selected!==entry.view} {...(entry.view==='study'?{}:{'data-no-card-swipe':true})} data-mobile-workspace-panel={entry.view}>
    {(visited.has(entry.view)||selected===entry.view)&&entry.content}
   </section>)}
  </div>
 </div>;
}
