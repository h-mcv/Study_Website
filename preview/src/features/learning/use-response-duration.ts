import {useEffect,useRef} from 'react';
import {validResponseMs} from './evidence-contract.ts';

/** Approximate focused foreground duration for this opening of a question.
 * No keystroke or activity surveillance. Pauses when hidden/unfocused and
 * freezes before submitting, so AI latency is never included. */
export function useResponseDuration(enabled:boolean){
 const clock=useRef<{start:number|null;elapsed:number;frozen:boolean;value:number|null}>({start:null,elapsed:0,frozen:false,value:null});
 useEffect(()=>{
  if(!enabled)return;
  const c=clock.current;c.start=null;c.elapsed=0;c.frozen=false;c.value=null;
  const update=()=>{
   const at=performance.now();
   if(c.start!==null){c.elapsed+=Math.max(0,at-c.start);c.start=null;}
   if(!c.frozen&&document.visibilityState==='visible'&&document.hasFocus())c.start=at;
  };
  update();
  document.addEventListener('visibilitychange',update);
  window.addEventListener('focus',update);window.addEventListener('blur',update);
  return ()=>{document.removeEventListener('visibilitychange',update);window.removeEventListener('focus',update);window.removeEventListener('blur',update);c.start=null;};
 },[enabled]);
 return ()=>{
  if(!enabled)return {};
  const c=clock.current;
  if(c.frozen)return {};
  {
   c.frozen=true;
   const duration=Math.round(c.elapsed+(c.start===null?0:Math.max(0,performance.now()-c.start)));
   c.value=validResponseMs(duration)?duration:null;c.start=null;
  }
  return c.value===null?{}:{responseMs:c.value};
 };
}
