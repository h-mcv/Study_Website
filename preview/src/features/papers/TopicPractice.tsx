import {createContext,lazy,Suspense,useContext,useState,type ReactNode} from 'react';
import {variant} from '../../site';
import type {Services} from './BankEditor';
const Bank=lazy(()=>import('./TopicBank').then(m=>({default:m.TopicBank})));
const Part=lazy(()=>import('./PartPractice').then(m=>({default:m.PartPractice})));
export const PracticeServices=createContext<Services>({});
const cycle=variant==='jc'?'jc':'lc';
function Panel({summary,children}:{summary:string;children:ReactNode}){
 const [opened,set]=useState(false);
 return <details className="sl-card parity-papers" onToggle={e=>{if(e.currentTarget.open)set(true);}}>
  <summary style={{cursor:'pointer',fontWeight:650}}>{summary}</summary>
  {opened&&<Suspense fallback={<p>Loading exam questions…</p>}>{children}</Suspense>}
 </details>;
}
/** Whole past questions, browsed by topic. */
export function TopicPractice({subject='',onDirty}:{subject?:string|undefined;onDirty?:(value:boolean)=>void}){
 const services=useContext(PracticeServices);
 return <Panel summary="Questions by topic"><Bank cycle={cycle} subject={subject} services={onDirty?{...services,onDirty}:services}/></Panel>;
}
/** One part of a past question on what is being studied, for study sessions. */
export function ExamPartPractice({subject,level,hints=[],onDirty,open=false}:{subject?:string|undefined;level?:string|undefined;hints?:readonly string[];onDirty?:(value:boolean)=>void;open?:boolean}){
 const services=useContext(PracticeServices);
 const part=<Part cycle={cycle} subject={subject} level={level} hints={hints} services={onDirty?{...services,onDirty}:services}/>;
 // A past paper activity is the question itself, so it is not tucked away.
 return open?<Suspense fallback={<p>Loading exam questions…</p>}>{part}</Suspense>:<Panel summary="Practise an exam question">{part}</Panel>;
}
