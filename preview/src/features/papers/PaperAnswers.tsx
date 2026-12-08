import { useEffect, useRef, useState } from 'react';
import { Button, Checkbox, SelectField, TextArea, TextInput } from '../../ui/controls';
import { NativeInput } from '../../ui/native-controls';
import { appendPaperAnswer, changePaperAnswer, createPaperDraft, readPaperDraft, type PaperDraft } from './paper-workspace';
import type { PaperDocument } from './paper-catalogue';

export function PaperAnswers({document,dirty,onDirty}:{document:PaperDocument;dirty:boolean;onDirty:(value:boolean)=>void}){
 const [draft,setDraft]=useState<PaperDraft|null>(null),[pages,setPages]=useState('1'),[page,setPage]=useState(''),[message,setMessage]=useState('');
 const request=useRef(0);
 useEffect(()=>()=>{request.current++;},[]);
 useEffect(()=>{
  if(!dirty)return;
  const guard=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};
  window.addEventListener('beforeunload',guard);return()=>window.removeEventListener('beforeunload',guard);
 },[dirty]);
 const currentPage=draft?.data.pageOrder.includes(page)?page:draft?.data.pageOrder[0]??'';
 const time=()=>Math.max(Date.now(),draft?.updatedAt??0);
 async function load(file:File){
  const version=++request.current;
  try{
   if(file.size>16*1024*1024)throw Error('Choose a JSON answer export under 16 MB.');
   const raw:unknown=JSON.parse(await file.text());
   if(request.current!==version)return;
   // Export includes the exact archive path, preventing accidental imports
   // onto a different paper. The legacy wrapper has no paper identity, so
   // require an explicit confirmation rather than guessing it.
   let candidate:unknown=raw;
   if(raw&&typeof raw==='object'&&'file' in raw){
    if(raw.file!==document.id||!('draft' in raw))throw Error('This export belongs to another paper.');
    candidate=raw.draft;
   }else if(!window.confirm('This legacy answer file does not identify its paper. Import it into the currently selected paper?'))return;
   const parsed=readPaperDraft(candidate);
   if(!parsed)throw Error('Unrecognised or ambiguous legacy answer data. The file has not been changed.');
   setDraft(parsed);setPage('');onDirty(true);setMessage('Imported into this tab. The original file is unchanged.');
  }catch(error){if(request.current===version)setMessage(error instanceof Error?error.message:'Unable to import the answer file.');}
 }
 function download(){
  if(!draft)return;
  try{
   const url=URL.createObjectURL(new Blob([JSON.stringify({file:document.id,draft},null,2)],{type:'application/json'}));
   const link=window.document.createElement('a');link.href=url;link.download=document.id.split('/').at(-1)?.replace(/\.pdf$/i,'-answers.json')??'paper-answers.json';link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
   onDirty(false);setMessage('Export requested. Check that the download completed before leaving.');
  }catch{setMessage('Export failed. Your answers remain in this tab.');}
 }
 function update(id:string,value:string|boolean){if(!draft)return;setDraft(changePaperAnswer(draft,id,value,time()));onDirty(true);}
 return <section className="sl-card sl-stack" aria-label="Paper answer workspace">
  <h3>Paper answers</h3>
  <p>Work with the existing answer-box format beside the PDF. This preview preserves imported coordinates and ink, but does not yet draw or reposition them on the PDF.</p>
  {!draft&&<>
   <label>Import answer JSON <NativeInput type="file" accept=".json,application/json" onChange={event=>{const file=event.currentTarget.files?.[0];event.currentTarget.value='';if(file)void load(file);}}/></label>
   <form className="sl-stack" onSubmit={event=>{event.preventDefault();request.current++;try{setDraft(createPaperDraft(Number(pages),Date.now()));setPage('');onDirty(true);setMessage('New answer draft created.');}catch(error){setMessage(error instanceof Error?error.message:'Check page count.');}}}>
    <TextInput label="PDF page count" type="number" min={1} max={1000} value={pages} onChange={e=>setPages(e.target.value)} required description="Check the page count shown in your PDF viewer."/>
    <Button type="submit">Start new answer draft</Button>
   </form>
  </>}
  {draft&&<>
   <SelectField label="Answer page" options={draft.data.pageOrder.map((id,i)=>({id,label:id.startsWith('pdf-')?'PDF page '+id.slice(4):'Inserted blank page '+(i+1)}))} value={currentPage} onChange={setPage}/>
   {draft.data.boxes.filter(box=>box.page===currentPage).map((box,i)=><div className="sl-stack" key={String(box.id)}>
    {box.type==='text'&&typeof box.value==='string'?<TextArea label={'Answer box '+(i+1)} value={box.value} maxLength={20000} rows={3} onChange={event=>update(String(box.id),event.target.value)}/>:box.type==='checkbox'&&typeof box.value==='boolean'?<Checkbox label={'Answer checkbox '+(i+1)} checked={box.value} onChange={value=>update(String(box.id),value)}/>:<p>Unsupported answer-box type retained without changes.</p>}
   </div>)}
   <div className="sl-row">{(['text','checkbox'] as const).map(kind=><Button key={kind} variant="outline" disabled={draft.data.boxes.length>=5000} onClick={()=>{setDraft(appendPaperAnswer(draft,currentPage,kind,time()));onDirty(true);}}>Add {kind==='text'?'answer box':'checkbox'}</Button>)}</div>
   <p className="sl-help">{draft.data.strokes.length} original ink records retained. New boxes use default positions; moving, drawing, blank-page insertion and automatic detection remain in the original editor.</p>
   <Button onClick={download}>Download answer JSON</Button>
  </>}
  {message&&<p role="status">{message}</p>}
  <p className="sl-help">Answers are held in this tab only. No account data, original local-storage records or grading history is modified.</p>
 </section>;
}
