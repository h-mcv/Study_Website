import {createContext,lazy,Suspense,useContext,useState} from 'react';
import {variant} from '../../site';
import type {Services} from './BankEditor';
const Bank=lazy(()=>import('./TopicBank').then(m=>({default:m.TopicBank})));
export const PracticeServices=createContext<Services>({});
export function TopicPractice({subject='',onDirty}:{subject?:string|undefined;onDirty?:(value:boolean)=>void}){
 const services=useContext(PracticeServices);
 const [opened,set]=useState(false);
 return <details className="sl-card parity-papers" onToggle={e=>{if(e.currentTarget.open)set(true);}}>
  <summary style={{cursor:'pointer',fontWeight:650}}>Questions by topic</summary>
  {opened&&<Suspense fallback={<p>Loading exam questions…</p>}><Bank cycle={variant==='jc'?'jc':'lc'} subject={subject} services={onDirty?{...services,onDirty}:services}/></Suspense>}
 </details>;
}
