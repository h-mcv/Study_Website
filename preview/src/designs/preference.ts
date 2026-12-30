/**
 * Which whole-site design is showing. Like the animations switch this belongs to
 * the device: it is presentation only and never touches study data. "classic" is
 * the existing look and stays the default.
 */
import {useSyncExternalStore} from 'react';

export const designChoices=[
 {id:'classic',name:'Classic',summary:'The look you have now.'},
 {id:'next',name:'Up Next',summary:'One thing to do now, with the rest lined up behind it.'},
 {id:'day',name:'My Day',summary:'Classes, study and homework on one timeline.'},
 {id:'subjects',name:'Subjects',summary:'Sorted by subject, whichever needs you first on top.'}
] as const;
export type Design=typeof designChoices[number]['id'];
const key='study-design-v1';
const listeners=new Set<()=>void>();
let choice:Design|null=null;

export const isDesign=(value:unknown):value is Design=>designChoices.some(item=>item.id===value);
export function designChoice():Design{
 if(choice===null){
  try{const saved=window.localStorage.getItem(key);choice=isDesign(saved)?saved:'classic';}catch{choice='classic';}
 }
 return choice;
}
function publish(){
 document.documentElement.dataset.design=designChoice();
 listeners.forEach(listener=>listener());
}
export function setDesignChoice(next:Design){
 choice=next;
 try{window.localStorage.setItem(key,next);}catch{/* Storage may be unavailable; the choice still applies until reload. */}
 publish();
}
function subscribe(listener:()=>void){listeners.add(listener);return()=>{listeners.delete(listener);};}
export function useDesign():Design{return useSyncExternalStore(subscribe,designChoice,()=>'classic' as const);}

/** A ?design= link picks a design once, so each one can be shared or compared. */
export function startDesignPreference(){
 const asked=new URLSearchParams(window.location.search).get('design');
 if(isDesign(asked))setDesignChoice(asked);else publish();
 window.addEventListener('storage',event=>{if(event.key===key||event.key===null){choice=null;publish();}});
}
