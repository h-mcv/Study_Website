import {useEffect,useRef} from 'react';

export type PlanStep={key:string;label:string;state:'done'|'skipped'|'current'|'next'};
/** Where the student is in the session: done, now, and what follows. */
export function PlanStrip({steps}:{steps:PlanStep[]}){
 const list=useRef<HTMLOListElement>(null);
 const current=steps.findIndex(s=>s.state==='current');
 // Scroll the strip itself; scrollIntoView would move the whole session.
 useEffect(()=>{const el=list.current,item=el?.children[current] as HTMLElement|undefined;if(el&&item)el.scrollLeft=Math.max(0,item.offsetLeft-el.offsetLeft-el.clientWidth/3);},[current,steps.length]);
 if(steps.length<2)return null;
 return <ol className="study-plan-strip" ref={list} aria-label="Session plan">{steps.map((step,i)=><li key={step.key} className={step.state} aria-current={step.state==='current'?'step':undefined}>
  <span className="study-plan-mark" aria-hidden="true">{step.state==='done'?'✓':step.state==='skipped'?'–':i+1}</span>
  <span>{step.label}</span>
 </li>)}</ol>;
}
