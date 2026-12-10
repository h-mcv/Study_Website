import {useEffect,useRef,useState} from 'react';
import {Button} from '../../ui/controls';
import {type createStudyAiJson} from '../../data/study-ai-json';
import {suggestMaterialScope,type ScopeOption,type MappingSuggestion} from './material-classification';
export function QuestionScopeAssistant({prompt,reference,maxMarks,options,request,onUse}:{prompt:string;reference:string;maxMarks:number|null;options:ScopeOption[];request:ReturnType<typeof createStudyAiJson>;onUse:(suggestion:MappingSuggestion)=>void}){
 const [result,setResult]=useState<MappingSuggestion|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const pending=useRef<AbortController|null>(null);
 useEffect(()=>()=>{pending.current?.abort();pending.current=null;},[]);
 async function suggest(){
  if(!prompt.trim()||!options.length||pending.current)return;
  const controller=new AbortController();pending.current=controller;setBusy(true);setResult(null);setMessage('');
  try{
   const response=await suggestMaterialScope([{prompt,reference,maxMarks,teacherMarks:null,workings:'',solution:'',uncertain:false,notes:''}],options,request,controller.signal);
   if(pending.current!==controller||controller.signal.aborted)return;
   if(response.status==='ready'&&response.value[0])setResult(response.value[0]);
   else setMessage('No valid scope suggestion. Choose sections manually.');
  }catch{if(pending.current===controller&&!controller.signal.aborted)setMessage('Scope suggestion unavailable.');}
  finally{if(pending.current===controller){pending.current=null;setBusy(false);}}
 }
 return <div className="sl-card sl-stack">
  <p className="sl-help">Suggest required sections from your existing chapter outlines, including material you have not covered. The question and section headings are sent to the AI when requested. A suggestion is not proof of complete coverage.</p>
  <div className="sl-row"><Button type="button" variant="outline" disabled={busy||!prompt.trim()||!options.length} onClick={()=>void suggest()}>Suggest question scope</Button>{busy&&<Button type="button" variant="outline" onClick={()=>{pending.current?.abort();pending.current=null;setBusy(false);}}>Cancel</Button>}</div>
  {message&&<p role="status">{message}</p>}
  {result&&<><p>{result.complete?'Proposed scope':'Incomplete proposal — check missing concepts or source material'}</p><p>{result.reason}</p><ul>{result.sectionIds.map(id=><li key={id}>{options.find(o=>o.id===id)?.title??'Unavailable section'}</li>)}</ul><p>Estimated duration: {result.minutes} minutes</p><Button type="button" variant="outline" disabled={result.sectionIds.some(id=>!options.some(o=>o.id===id))} onClick={()=>onUse(result)}>Use suggestion for review</Button></>}
 </div>;
}
