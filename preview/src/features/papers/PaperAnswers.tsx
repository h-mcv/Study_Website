import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Button, Checkbox, Segmented, SelectField, TextArea, TextInput } from '../../ui/controls';
import { NativeInput } from '../../ui/native-controls';
import { appendPaperAnswer, changePaperAnswer, createPaperDraft, readPaperDraft, movePaperAnswer, insertBlankPaperPage, removeBlankPaperPage, appendPaperInk, readablePaperInk, undoPaperInk, paperInkColors, type InkPoint, type PaperDraft } from './paper-workspace';
import type { PaperDocument } from './paper-catalogue';


function BoxPosition({box,index,onMove}:{box:Readonly<Record<string,unknown>>;index:number;onMove:(x:number,y:number)=>void}){
 const [x,setX]=useState(String(typeof box.x==='number'?box.x:10)),[y,setY]=useState(String(typeof box.y==='number'?box.y:10));
 const valid=x.trim()!==''&&y.trim()!==''&&[Number(x),Number(y)].every(n=>Number.isFinite(n)&&n>=0&&n<=97);
 return <div className="sl-stack">
  <div className="planner-fields">
   <TextInput label={'Box '+index+' left (%)'} type="number" min={0} max={97} step="any" value={x} onChange={e=>setX(e.target.value)}/>
   <TextInput label={'Box '+index+' top (%)'} type="number" min={0} max={97} step="any" value={y} onChange={e=>setY(e.target.value)}/>
  </div>
  <Button variant="outline" disabled={!valid} onClick={()=>onMove(Number(x),Number(y))}>Apply position for box {index}</Button>
 </div>;
}
function InkPad({draft,pageId,onAdd,onUndo}:{draft:PaperDraft;pageId:string;onAdd:(color:string,points:InkPoint[])=>void;onUndo:()=>void}){
 const [color,setColor]=useState<string>(paperInkColors[0]),[preview,setPreview]=useState<InkPoint[]>([]);
 const active=useRef<{pointer:number;points:InkPoint[]}|null>(null);
 const strokes=readablePaperInk(draft,pageId);
 function point(e:PointerEvent<SVGSVGElement>):InkPoint{
  const rect=e.currentTarget.getBoundingClientRect();
  const percent=(n:number,d:number)=>Math.round(Math.max(0,Math.min(100,n/Math.max(1,d)*100))*100)/100;
  return [percent(e.clientX-rect.left,rect.width),percent(e.clientY-rect.top,rect.height)];
 }
 const clear=()=>{active.current=null;setPreview([]);};
 function down(e:PointerEvent<SVGSVGElement>){
  if(e.button!==0||active.current||draft.data.strokes.length>=20000)return;
  e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);
  const points=[point(e)];active.current={pointer:e.pointerId,points};setPreview(points);
 }
 function move(e:PointerEvent<SVGSVGElement>){
  const current=active.current;
  if(!current||current.pointer!==e.pointerId||current.points.length>=9999)return;
  current.points.push(point(e));setPreview([...current.points]);
 }
 function up(e:PointerEvent<SVGSVGElement>){
  const current=active.current;if(!current||current.pointer!==e.pointerId)return;
  current.points.push(point(e));const points=[...current.points];clear();
  if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);
  if(points.length>=2)onAdd(color,points);
 }
 const line=(points:readonly InkPoint[])=>points.map(([x,y])=>x+','+(y*1.414)).join(' ');
 return <section className="sl-stack" aria-label="Page ink workspace">
  <h4>{pageId.startsWith('blank-')?'Blank writing page':'Ink coordinate preview'}</h4>
  <p className="sl-help">{pageId.startsWith('blank-')?'Draw on this inserted blank page.':'This is a coordinate-only ink preview, not the underlying rendered PDF. Use the original editor for exact alignment to printed questions.'}</p>
  <Segmented label="Pen colour" options={[{id:paperInkColors[0],label:'Black'},{id:paperInkColors[1],label:'Red'},{id:paperInkColors[2],label:'Blue'}]} value={color} onChange={setColor}/>
  <svg role="img" aria-label="Ink drawing area" viewBox="0 0 100 141.4" style={{width:'100%',maxWidth:400,display:'block',border:'1px solid #bbb',background:'#fff',touchAction:'none',cursor:'crosshair'}}
   onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={clear} onLostPointerCapture={clear}>
   {strokes.map((stroke,i)=><polyline key={stroke.id+':'+i} points={line(stroke.points)} stroke={stroke.color} strokeWidth={stroke.width/5} fill="none" strokeLinecap="round" strokeLinejoin="round"/>)}
   {preview.length>0&&<polyline points={line(preview)} stroke={color} strokeWidth=".4" fill="none" strokeLinecap="round" strokeLinejoin="round"/>}
  </svg>
  <Button variant="outline" disabled={!strokes.length} onClick={onUndo}>Undo last visible stroke on this page</Button>
  <p className="sl-help">{strokes.length} readable strokes on this page. Unrecognised imported ink is retained.</p>
 </section>;
}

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
  <p>Work with the existing answer-box format beside the PDF. This preview supports editing legacy answer coordinates, inserted blank pages and ink. The separate PDF viewer does not yet have positioned overlays.</p>
  {!draft&&<>
   <label>Import answer JSON <NativeInput type="file" accept=".json,application/json" onChange={event=>{const file=event.currentTarget.files?.[0];event.currentTarget.value='';if(file)void load(file);}}/></label>
   <form className="sl-stack" onSubmit={event=>{event.preventDefault();request.current++;try{setDraft(createPaperDraft(Number(pages),Date.now()));setPage('');onDirty(true);setMessage('New answer draft created.');}catch(error){setMessage(error instanceof Error?error.message:'Check page count.');}}}>
    <TextInput label="PDF page count" type="number" min={1} max={1000} value={pages} onChange={e=>setPages(e.target.value)} required description="Check the page count shown in your PDF viewer."/>
    <Button type="submit">Start new answer draft</Button>
   </form>
  </>}
  {draft&&<>
   <SelectField label="Answer page" options={draft.data.pageOrder.map((id,i)=>({id,label:id.startsWith('pdf-')?'PDF page '+id.slice(4):'Inserted blank page '+(i+1)}))} value={currentPage} onChange={setPage}/>
   <div className="sl-row">
    <Button variant="outline" disabled={draft.data.pageOrder.length>=1000} onClick={()=>{const result=insertBlankPaperPage(draft,currentPage,time());setDraft(result.draft);setPage(result.pageId);onDirty(true);}}>Insert blank page after this page</Button>
    {currentPage.startsWith('blank-')&&<Button variant="outline" disabled={draft.data.pageOrder.length<=1} onClick={()=>{if(window.confirm('Remove this blank page and its answer boxes and ink from this draft?')){setDraft(removeBlankPaperPage(draft,currentPage,time()));setPage('');onDirty(true);}}}>Remove this blank page</Button>}
   </div>
   {draft.data.boxes.filter(box=>box.page===currentPage).map((box,i)=><div className="sl-stack" key={String(box.id)}>
    {box.type==='text'&&typeof box.value==='string'?<TextArea label={'Answer box '+(i+1)} value={box.value} maxLength={20000} rows={3} onChange={event=>update(String(box.id),event.target.value)}/>:box.type==='checkbox'&&typeof box.value==='boolean'?<Checkbox label={'Answer checkbox '+(i+1)} checked={box.value} onChange={value=>update(String(box.id),value)}/>:<p>Unsupported answer-box type retained without changes.</p>}
    {(box.type==='text'||box.type==='checkbox')&&<BoxPosition box={box} index={i+1} onMove={(x,y)=>{setDraft(movePaperAnswer(draft,String(box.id),x,y,time()));onDirty(true);}}/>}
   </div>)}
   <div className="sl-row">{(['text','checkbox'] as const).map(kind=><Button key={kind} variant="outline" disabled={draft.data.boxes.length>=5000} onClick={()=>{setDraft(appendPaperAnswer(draft,currentPage,kind,time()));onDirty(true);}}>Add {kind==='text'?'answer box':'checkbox'}</Button>)}</div>
   <InkPad key={currentPage} draft={draft} pageId={currentPage} onAdd={(color,points)=>{try{setDraft(appendPaperInk(draft,currentPage,color,2,points,time()));onDirty(true);}catch(error){setMessage(error instanceof Error?error.message:'Cannot add stroke.');}}} onUndo={()=>{setDraft(undoPaperInk(draft,currentPage,time()));onDirty(true);}}/>
   <p className="sl-help">{draft.data.strokes.length} ink records retained in the draft. New boxes use default positions; exact PDF overlays and automatic detection remain in the original editor.</p>
   <Button onClick={download}>Download answer JSON</Button>
  </>}
  {message&&<p role="status">{message}</p>}
  <p className="sl-help">Answers are held in this tab only. No account data, original local-storage records or grading history is modified.</p>
 </section>;
}
