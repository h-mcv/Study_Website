/**
 * Whether animations run. The choice belongs to the device, not the account: a
 * slow phone and a laptop can differ, and no study data is read or written.
 * The device's "reduce motion" setting always wins.
 */
const key='study-motion-v1';
const listeners=new Set<()=>void>();
let choice:boolean|null=null;

const reducedQuery=()=>typeof window==='undefined'||!window.matchMedia?null:window.matchMedia('(prefers-reduced-motion: reduce)');

export function motionChoice():boolean{
 if(choice===null){
  try{choice=window.localStorage.getItem(key)!=='off';}catch{choice=true;}
 }
 return choice;
}
export function deviceReducesMotion():boolean{return reducedQuery()?.matches===true;}
export function motionEnabled():boolean{return motionChoice()&&!deviceReducesMotion();}

function publish(){
 if(typeof document!=='undefined')document.documentElement.dataset.motion=motionEnabled()?'on':'off';
 listeners.forEach(listener=>listener());
}
export function setMotionChoice(on:boolean){
 choice=on;
 try{if(on)window.localStorage.removeItem(key);else window.localStorage.setItem(key,'off');}catch{/* Storage may be unavailable; the choice still applies until reload. */}
 publish();
}
export function subscribeMotion(listener:()=>void){listeners.add(listener);return()=>{listeners.delete(listener);};}

export function startMotionPreference(){
 publish();
 reducedQuery()?.addEventListener('change',publish);
 window.addEventListener('storage',event=>{if(event.key===key||event.key===null){choice=null;publish();}});
}
