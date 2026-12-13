import { useEffect,useRef,useState } from 'react';
import { Button } from '../../ui/controls';
import { appendDetectedPaperFields,clearUntouchedDetectedFields,isUntouchedDetectedField,scanPaperAnswerFields,type PaperFieldScan } from './paper-field-detection';
import type { PaperDocument } from './paper-catalogue';
import type { PaperDraft } from './paper-workspace';

export function PaperFieldDetection({document,draft,page,onChange,localFile}:{document:PaperDocument;localFile?:File|undefined;draft:PaperDraft;page:string;onChange:(draft:PaperDraft)=>void}){
 const active=useRef<AbortController|null>(null);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[result,setResult]=useState<PaperFieldScan|null>(null);
 useEffect(()=>{
  active.current?.abort();active.current=null;setBusy(false);setResult(null);
  return()=>{active.current?.abort();active.current=null;};
 },[document,draft,localFile]);
 const pages=draft.data.pageOrder.filter(p=>p.startsWith('pdf-')).map(p=>Number(p.slice(4))).sort((a,b)=>a-b);
 const untouched=draft.data.boxes.filter(isUntouchedDetectedField).length;
 function cancel(){active.current?.abort();active.current=null;setBusy(false);setResult(null);setMessage('Detection cancelled. Your draft is unchanged.');}
 async function scan(selected:number[]){
  if(active.current||!selected.length)return;
  const controller=new AbortController();active.current=controller;setBusy(true);setResult(null);setMessage('Preparing a separate PDF for detection…');
  try{
   const value=await scanPaperAnswerFields(document,selected,controller.signal,(done,total)=>{if(active.current===controller)setMessage('Scanned '+done+' of '+total+' pages…');},localFile);
   if(active.current!==controller)return;
   setResult(value);setMessage(value.fields.length+' possible fields found on '+value.scanned.length+' scanned pages.'+(value.failed.length?' '+value.failed.length+' pages could not be scanned.':''));
  }catch(error){if(active.current===controller)setMessage(error instanceof Error?error.message:'Answer-field detection is unavailable. Your draft is unchanged.');}
  finally{if(active.current===controller){active.current=null;setBusy(false);}}
 }
 function apply(){
  if(!result)return;
  const added=appendDetectedPaperFields(draft,result.fields,Math.max(Date.now(),draft.updatedAt));
  setResult(null);setMessage('Added '+added.added+' fields; '+added.skipped+' skipped because of existing boxes or unavailable pages.');
  if(added.added)onChange(added.draft);
 }
 return <section className="sl-stack" aria-label="Automatic answer-field detection">
  <h4>Find printed answer fields</h4>
  <p className="sl-help">Uses the original vector-geometry detector to suggest text boxes and tick boxes. It is a best-effort local scan, not AI marking. Existing answers are not replaced; review the suggested fields before adding them.</p>
  <div className="sl-row"><Button variant="outline" disabled={busy||!page.startsWith('pdf-')} onClick={()=>void scan([Number(page.slice(4))])}>Detect on this PDF page</Button><Button variant="outline" disabled={busy||!pages.length} onClick={()=>void scan(pages.slice(0,60))}>Detect in paper (up to 60 pages)</Button>{busy&&<Button variant="outline" onClick={cancel}>Cancel detection</Button>}</div>
  {message&&<p role="status">{message}</p>}
  {result&&<div className="sl-stack">
   {result.failed.length>0&&<p className="sl-help">Not scanned: pages {result.failed.join(', ')}.</p>}
   {result.fields.length>0&&<><p>Proposed fields: {result.fields.filter(f=>f.type==='text').length} text boxes and {result.fields.filter(f=>f.type==='checkbox').length} tick boxes.</p>
    <div className="sl-row"><Button onClick={apply}>Add detected fields</Button><Button variant="outline" onClick={()=>{setResult(null);setMessage('Suggestions discarded.');}}>Discard suggestions</Button></div></>}
  </div>}
  {untouched>0&&<Button variant="outline" disabled={busy} onClick={()=>{if(window.confirm('Remove '+untouched+' untouched automatic fields? Typed, ticked and manually edited answers will remain.')){onChange(clearUntouchedDetectedFields(draft,Math.max(Date.now(),draft.updatedAt)));setMessage('Untouched automatic fields removed.');}}}>Clear untouched automatic fields ({untouched})</Button>}
 </section>;
}
