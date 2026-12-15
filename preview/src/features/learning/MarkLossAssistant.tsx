import {useEffect,useRef,useState} from 'react';
import {Button} from '../../ui/controls';
import {type createStudyAiJson} from '../../data/study-ai-json';
import {suggestMarkLosses} from './material-classification';
import type {MarkLoss} from './study-materials';
export function MarkLossAssistant({prompt,workings,solution,maxMarks,teacherMarks,request,onUse}:{prompt:string;workings:string;solution:string;maxMarks:number;teacherMarks:number;request:ReturnType<typeof createStudyAiJson>;onUse:(losses:MarkLoss[])=>void}){
 const [rows,setRows]=useState<MarkLoss[]|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const pending=useRef<AbortController|null>(null);
 useEffect(()=>()=>{pending.current?.abort();pending.current=null;},[]);
 async function analyse(){
  if(pending.current)return;
  const controller=new AbortController();pending.current=controller;setBusy(true);setRows(null);setMessage('');
  try{
   const result=await suggestMarkLosses({prompt,workings,solution,maxMarks,teacherMarks},request,controller.signal);
   if(pending.current!==controller||controller.signal.aborted)return;
   if(result.status==='ready')setRows(result.value);
   else setMessage('No valid suggestions. Classify the marking points manually.');
  }catch{if(pending.current===controller&&!controller.signal.aborted)setMessage('Mistake suggestions unavailable.');}
  finally{if(pending.current===controller){pending.current=null;setBusy(false);}}
 }
 return <div className="sl-card sl-stack">
  <p className="sl-help">AI suggestions use the supplied corrected workings, question and marking guidance. They do not change teacher-awarded marks. Review each category against the original.</p>
  <div className="sl-row"><Button variant="outline" type="button" disabled={busy||!prompt.trim()||!workings.trim()||!Number.isInteger(maxMarks)||!Number.isInteger(teacherMarks)||teacherMarks<0||maxMarks<=teacherMarks} onClick={()=>void analyse()}>Suggest mistake categories</Button>{busy&&<Button variant="outline" type="button" onClick={()=>{pending.current?.abort();pending.current=null;setBusy(false);}}>Cancel</Button>}</div>
  {message&&<p role="status">{message}</p>}
  {rows&&<><p>{rows.length?'Tentative classification':'No supported classifications found.'} · {rows.reduce((n,r)=>n+r.marks,0)}/{maxMarks-teacherMarks} lost marks classified</p><ul>{rows.map((r,i)=><li key={i}>{r.category} · {r.marks} marks · {r.description}</li>)}</ul>{rows.length>0&&<Button variant="outline" type="button" onClick={()=>onUse(rows)}>Use suggestions for review</Button>}</>}
 </div>;
}
