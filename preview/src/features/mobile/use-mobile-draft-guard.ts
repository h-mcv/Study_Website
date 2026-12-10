import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { createMobileDraftGuard } from './draft-leave-guard.ts';

/** Mount inside the existing owner-keyed account/editor workspace. Do not
 * reuse across account identity changes. No event handler writes study data.
 */
export function useMobileDraftGuard(owner?:string){
 const guard=useMemo(()=>createMobileDraftGuard(owner),[owner]);
 const status=useSyncExternalStore(guard.subscribe,guard.getSnapshot,guard.getSnapshot);
 useEffect(()=>{
  if(!status.dirty&&!status.saving)return;
  const beforeUnload=(event:BeforeUnloadEvent)=>{
   // This is a best-effort browser warning, not iOS background autosave.
   event.preventDefault();
   event.returnValue='';
  };
  window.addEventListener('beforeunload',beforeUnload);
  return ()=>window.removeEventListener('beforeunload',beforeUnload);
 },[status.dirty,status.saving]);
 return {guard,status};
}
