import {useEffect,useRef,useState} from 'react';
import {Button,TextArea} from '../../ui/controls';
import {type createStudyAiJson} from '../../data/study-ai-json';
import {suggestChapterOutline,type OutlineSection} from './chapter-outline';
export function ChapterOutlineAssistant({book,edition,chapter,request,onUse}:{book:string;edition:string;chapter:string;request:ReturnType<typeof createStudyAiJson>;onUse:(headings:string[])=>void}){
 const [source,setSource]=useState(''),[rows,setRows]=useState<OutlineSection[]|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const pending=useRef<AbortController|null>(null);
 useEffect(()=>()=>pending.current?.abort(),[]);
 function cancel(){pending.current?.abort();pending.current=null;setBusy(false);}
 async function analyse(){
  if(!chapter.trim()||!source.trim()||pending.current)return;
  const controller=new AbortController();pending.current=controller;setBusy(true);setRows(null);setMessage('');
  try{
   const result=await suggestChapterOutline({book,edition,chapter,source},request,controller.signal);
   if(pending.current!==controller||controller.signal.aborted)return;
   if(result.status==='ready')setRows(result.value);
   else setMessage('No source-supported outline could be verified. Enter headings manually or supply a more detailed excerpt.');
  }catch{if(pending.current===controller&&!controller.signal.aborted)setMessage('Outline extraction unavailable.');}
  finally{if(pending.current===controller){pending.current=null;setBusy(false);}}
 }
 return <div className="sl-card sl-stack" aria-label="Suggest smaller chapter sections">
  <h5>Suggest a chapter outline</h5><p className="sl-help">Paste permitted contents headings or notes for this edition. Only this excerpt is sent to the AI when requested. Suggestions do not establish class coverage or official curriculum mapping.</p>
  <TextArea label="Chapter headings or class notes" value={source} maxLength={12000} rows={4} disabled={busy} onChange={e=>{setSource(e.target.value);setRows(null);}}/>
  <div className="sl-row"><Button disabled={busy||!chapter.trim()||!source.trim()} onClick={()=>void analyse()}>Suggest smaller sections</Button>{busy&&<Button variant="outline" onClick={cancel}>Cancel</Button>}</div>
  {message&&<p role="status">{message}</p>}
  {rows&&<><h5>Review suggested sections</h5><ul>{rows.map(row=><li key={row.title}>{row.title}<p className="sl-help">Source: {row.sourcePhrase}</p></li>)}</ul><Button variant="outline" onClick={()=>onUse(rows.map(row=>row.title))}>Use suggestions in editable outline</Button></>}
 </div>;
}
