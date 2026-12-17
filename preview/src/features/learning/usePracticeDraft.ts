import {useRef,useState} from 'react';
import {initialPracticeDraft,readPracticeDraft,writePracticeDraft,clearPracticeDraft,type DraftIdentity,type PracticeDraft} from './practice-draft';

export type PracticeDraftBinding={key:string;identity:DraftIdentity};
/** Writes synchronously on user edits, not on unmount or a delayed effect.
 * The parent keys the player by review identity and owns terminal cleanup. */
export function usePracticeDraft(binding:PracticeDraftBinding|undefined,defaultMethod='',uncertainMaterialRecovery=false,defaultMode:'paper'|'online'='paper'){
 const [restored]=useState(()=>{try{return binding?readPracticeDraft(window.sessionStorage,binding.key,binding.identity):null;}catch{return null;}});
 const [draft,setDraft]=useState(()=>restored??{...initialPracticeDraft(defaultMethod),mode:defaultMode,...(uncertainMaterialRecovery?{assistance:'unknown' as const}:{})});
 const current=useRef(draft);
 const [failed,setFailed]=useState(false);
 function update(patch:Partial<PracticeDraft>){
  const next={...current.current,...patch};
  current.current=next;setDraft(next);
  if(binding){try{const ok=writePracticeDraft(window.sessionStorage,binding.key,binding.identity,next);if(!ok)clearPracticeDraft(window.sessionStorage,binding.key);setFailed(!ok);}catch{setFailed(true);}}
 }
 return {draft,update,restored:!!restored,failed,enabled:!!binding};
}
