/**
 * How much the site moves. The choice belongs to the device, not the account: a
 * slow phone and a laptop can differ, and no study data is read or written.
 * The device's "reduce motion" setting always wins.
 */
export type MotionLevel='none'|'normal'|'fancy';
export const motionLevels:ReadonlyArray<{id:MotionLevel;label:string}>=[{id:'none',label:'None'},{id:'normal',label:'Normal'},{id:'fancy',label:'Fancy'}];

const key='study-motion-v1';
const listeners=new Set<()=>void>();
let choice:MotionLevel|null=null;

const reducedQuery=()=>typeof window==='undefined'||!window.matchMedia?null:window.matchMedia('(prefers-reduced-motion: reduce)');

export function motionChoice():MotionLevel{
 if(choice===null){
  let stored:string|null=null;
  try{stored=window.localStorage.getItem(key);}catch{/* Unavailable storage means the default. */}
  // 'off' is what the earlier on/off switch saved.
  choice=stored==='off'||stored==='none'?'none':stored==='fancy'?'fancy':'normal';
 }
 return choice;
}
export function deviceReducesMotion():boolean{return reducedQuery()?.matches===true;}
export function motionLevel():MotionLevel{return deviceReducesMotion()?'none':motionChoice();}
export function motionEnabled():boolean{return motionLevel()!=='none';}
export function fancyEnabled():boolean{return motionLevel()==='fancy';}

function publish(){
 if(typeof document!=='undefined'){
  const level=motionLevel();
  document.documentElement.dataset.motion=level==='none'?'off':'on';
  document.documentElement.dataset.motionLevel=level;
 }
 listeners.forEach(listener=>listener());
}
export function setMotionChoice(level:MotionLevel){
 choice=level;
 try{if(level==='normal')window.localStorage.removeItem(key);else window.localStorage.setItem(key,level==='none'?'off':level);}catch{/* The choice still applies until reload. */}
 publish();
}
export function subscribeMotion(listener:()=>void){listeners.add(listener);return()=>{listeners.delete(listener);};}

export function startMotionPreference(){
 publish();
 reducedQuery()?.addEventListener('change',publish);
 window.addEventListener('storage',event=>{if(event.key===key||event.key===null){choice=null;publish();}});
}
