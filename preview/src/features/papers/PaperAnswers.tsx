import { useCallback,useContext,useEffect, useRef, useState, type PointerEvent } from 'react';
import {ParityContext} from '../../parity/presentation';
import { Button, Checkbox, Segmented, SelectField, TextArea, TextInput } from '../../ui/controls';
import { NativeButton, NativeInput, NativeTextArea } from '../../ui/native-controls';
import { appendPaperAnswer, changePaperAnswer, createPaperDraft, readPaperDraft, movePaperAnswer, resizePaperAnswer, resizePaperAnswerHeight, paperAnswerLayout, removePaperAnswer, requestedAnswerPage, insertBlankPaperPage, removeBlankPaperPage, appendPaperInk, readablePaperInk, undoPaperInk, erasePaperInk, paperInkColors, type InkPoint, type PaperDraft } from './paper-workspace';
import type { PaperDocument } from './paper-catalogue';
import {NearbyPaperPage} from './NearbyPaperPage';
import { openRenderedPdf, type RenderedPdf } from './pdf-renderer';
import type {LegacyPaperReadPort} from '../../data/legacy-paper-device';
import type { PaperAnswerService, PaperAnswerBaseline } from '../../data/paper-answer-service';
import { PositionedPdfPage, type PageRenderState } from './PositionedPdfPage';
import { PaperFieldDetection } from './PaperFieldDetection';
import {refreshPaperFields,clearUntouchedDetectedFields,isUntouchedDetectedField,scanPaperAnswerFields} from './paper-field-detection';


function BoxPosition({box,index,onMove,onResize,onHeight}:{box:Readonly<Record<string,unknown>>;index:number;onMove:(x:number,y:number)=>void;onResize:(width:number)=>void;onHeight:(height:number|null)=>void}){
 const [x,setX]=useState(String(typeof box.x==='number'?box.x:10)),[y,setY]=useState(String(typeof box.y==='number'?box.y:10));
 useEffect(()=>{setX(String(typeof box.x==='number'?box.x:10));setY(String(typeof box.y==='number'?box.y:10));},[box.x,box.y]);
 const [width,setWidth]=useState(String(typeof box.w==='number'?box.w:26));
 useEffect(()=>{setWidth(String(typeof box.w==='number'?box.w:26));},[box.w]);
 const [height,setHeight]=useState(String(typeof box.h==='number'?box.h:''));
 useEffect(()=>{setHeight(String(typeof box.h==='number'?box.h:''));},[box.h]);
 const maxHeight=100-paperAnswerLayout(box).y;
 const validHeight=height.trim()!==''&&Number.isFinite(Number(height))&&Number(height)>=1&&Number(height)<=maxHeight;
 const left=typeof box.x==='number'&&Number.isFinite(box.x)?Math.min(97,Math.max(0,box.x)):10;
 const validWidth=width.trim()!==''&&Number.isFinite(Number(width))&&Number(width)>=3&&Number(width)<=100-left;
 const valid=x.trim()!==''&&y.trim()!==''&&[Number(x),Number(y)].every(n=>Number.isFinite(n)&&n>=0&&n<=97);
 return <div className="sl-stack">
  <div className="planner-fields">
   <TextInput label={'Box '+index+' left (%)'} type="number" min={0} max={97} step="any" value={x} onChange={e=>setX(e.target.value)}/>
   <TextInput label={'Box '+index+' top (%)'} type="number" min={0} max={97} step="any" value={y} onChange={e=>setY(e.target.value)}/>
  </div>
  <Button variant="outline" disabled={!valid} onClick={()=>onMove(Number(x),Number(y))}>Apply position for box {index}</Button>
  {box.type==='text'&&<><TextInput label={'Box '+index+' width (%)'} type="number" min={3} max={100-left} step="any" value={width} onChange={e=>setWidth(e.target.value)}/><Button variant="outline" disabled={!validWidth} onClick={()=>onResize(Number(width))}>Apply width for box {index}</Button><TextInput label={'Box '+index+' height (%)'} type="number" min={1} max={maxHeight} step="any" value={height} onChange={e=>setHeight(e.target.value)}/><div className="sl-row"><Button variant="outline" disabled={!validHeight} onClick={()=>onHeight(Number(height))}>Apply height for box {index}</Button><Button variant="outline" disabled={box.h===undefined} onClick={()=>onHeight(null)}>Reset fitted height for box {index}</Button></div></>}
 </div>;
}
type PaperTool='select'|'text'|'checkbox'|'ink'|'erase';
type PaperPageControls={tool:PaperTool;color:string;onPlace:(kind:'text'|'checkbox',point:InkPoint)=>void;onErase:(point:InkPoint)=>void;onResize:(id:string,width:number,height:number)=>void;onRemove:(id:string)=>void};
function InkPad({draft,pageId,pdf,onAdd,onUndo,onMove,onUpdate,controls}:{draft:PaperDraft;pageId:string;pdf:RenderedPdf|null;onAdd:(color:string,points:InkPoint[])=>void;onUndo:()=>void;onMove:(id:string,x:number,y:number)=>void;onUpdate:(id:string,value:string|boolean)=>void;controls?:PaperPageControls}){
 const [color,setColor]=useState<string>(paperInkColors[0]),[preview,setPreview]=useState<InkPoint[]>([]);
 const active=useRef<{pointer:number;points:InkPoint[]}|null>(null);
 const resize=useRef<{pointer:number;id:string;startX:number;startY:number;width:number;height:number;pageWidth:number;pageHeight:number;x:number;y:number}|null>(null);
 const [resizePreview,setResizePreview]=useState<{id:string;width:number;height:number}|null>(null);
 const strokes=readablePaperInk(draft,pageId);
 const [mode,setMode]=useState('ink'),[selected,setSelected]=useState('');
 const [render,setRender]=useState<PageRenderState>({status:'loading'});
 const isPdf=!!pdf&&pageId.startsWith('pdf-');
 const ratio=isPdf&&render.status==='ready'?render.ratio:1.414;
 const positioned=!isPdf||render.status==='ready';
 const boxes=draft.data.boxes.filter(box=>box.page===pageId&&['text','checkbox'].includes(String(box.type)));
 const boxId=boxes.some(box=>box.id===selected)?selected:String(boxes[0]?.id??'');
 const activeTool=controls?.tool??(mode==='answers'?'select':'ink');
 const inkColor=controls?.color??color;
 function point(e:PointerEvent<SVGSVGElement>):InkPoint{
  const rect=e.currentTarget.getBoundingClientRect();
  const percent=(n:number,d:number)=>Math.round(Math.max(0,Math.min(100,n/Math.max(1,d)*100))*100)/100;
  return [percent(e.clientX-rect.left,rect.width),percent(e.clientY-rect.top,rect.height)];
 }
 const clear=()=>{active.current=null;setPreview([]);};
 function down(e:PointerEvent<SVGSVGElement>){
  if(e.button!==0||active.current||!positioned)return;
  if(activeTool==='text'||activeTool==='checkbox'){controls?.onPlace(activeTool,point(e));return;}
  if(activeTool==='erase'){e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);const p=point(e);active.current={pointer:e.pointerId,points:[p]};controls?.onErase(p);return;}
  if(activeTool==='select'){if(!controls&&boxId){const [x,y]=point(e);onMove(boxId,Math.min(97,x),Math.min(97,y));}return;}
  if(draft.data.strokes.length>=20000)return;
  e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);
  const points=[point(e)];active.current={pointer:e.pointerId,points};setPreview(points);
 }
 function move(e:PointerEvent<SVGSVGElement>){
  const current=active.current;
  if(!current||current.pointer!==e.pointerId||current.points.length>=9999)return;
  const p=point(e);
  if(activeTool==='erase'){const last=current.points.at(-1)!;if(Math.hypot(p[0]-last[0],p[1]-last[1])>=1){current.points=[p];controls?.onErase(p);}return;}
  current.points.push(p);setPreview([...current.points]);
 }
 function up(e:PointerEvent<SVGSVGElement>){
  const current=active.current;if(!current||current.pointer!==e.pointerId)return;
  current.points.push(point(e));const points=[...current.points];clear();
  if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);
  if(activeTool==='ink'&&points.length>=2)onAdd(inkColor,points);
 }
 const line=(points:readonly InkPoint[])=>points.map(([x,y])=>x+','+(y*ratio)).join(' ');
 return <section className="sl-stack" aria-label="Page ink workspace">
  {!controls&&<h4>{pageId.startsWith('blank-')?'Blank writing page':isPdf?'Positioned PDF annotation':'Ink coordinate preview'}</h4>}
  {!controls&&<p className="sl-help">{pageId.startsWith('blank-')?'Draw or position answer boxes on this inserted blank page.':isPdf?'Ink and answer-box positions use percentages of the actual rendered PDF page.':'Coordinate-only preview. Enable the positioned PDF editor to align to the actual question.'}</p>}
  {isPdf&&render.status==='loading'&&<p role="status">Rendering PDF page…</p>}
  {isPdf&&render.status==='error'&&<p role="alert">{render.message} Turn off the positioned editor to continue using coordinate controls.</p>}
  {!controls&&<><Segmented label="Page tool" options={[{id:'ink',label:'Draw ink'},{id:'answers',label:'Position answers'}]} value={mode} onChange={v=>{clear();setMode(v);}}/>
  {mode==='answers'&&boxes.length>0&&<><SelectField label="Box to position" options={boxes.map((box,i)=>({id:String(box.id),label:'Answer box '+(i+1)}))} value={boxId} onChange={setSelected}/><p className="sl-help">Click an empty area of the page to position the selected box, or edit the answer directly on the page.</p></>}
  {mode==='answers'&&!boxes.length&&<p>Add an answer box before positioning it.</p>}
  {mode==='ink'&&<Segmented label="Pen colour" options={[{id:paperInkColors[0],label:'Black'},{id:paperInkColors[1],label:'Red'},{id:paperInkColors[2],label:'Blue'}]} value={color} onChange={setColor}/>}</>}
  <div data-paper-page-surface="" style={{position:'relative',width:'100%',maxWidth:controls?834:isPdf?720:400,aspectRatio:'1 / '+ratio,border:controls?0:'1px solid #bbb',background:'#fff',overflow:'hidden'}}>
   {isPdf&&<div style={{position:'absolute',inset:0}}><PositionedPdfPage pdf={pdf!} number={Number(pageId.slice(4))} onState={setRender}/></div>}
   <svg role="img" aria-label="Ink drawing area" viewBox={'0 0 100 '+(100*ratio)} style={{position:'absolute',inset:0,width:'100%',height:'100%',display:'block',touchAction:'none',cursor:positioned?(activeTool==='select'?'default':'crosshair'):'wait'}}
   onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={clear} onLostPointerCapture={clear}>
   <rect width="100" height={100*ratio} fill="transparent" pointerEvents="all"/>
   {strokes.map((stroke,i)=><polyline key={stroke.id+':'+i} points={line(stroke.points)} stroke={stroke.color} strokeWidth={stroke.width/5} fill="none" strokeLinecap="round" strokeLinejoin="round"/>)}
   {preview.length>0&&<polyline points={line(preview)} stroke={inkColor} strokeWidth=".4" fill="none" strokeLinecap="round" strokeLinejoin="round"/>}
  </svg>
   {positioned&&boxes.map((box,i)=>{
    const layout=paperAnswerLayout(box),{x,y,fitted,lineHeight,indent}=layout,edit=activeTool!=='ink'&&activeTool!=='erase';
    const resizing=resizePreview?.id===box.id?resizePreview:null,width=resizing?.width??layout.width,height=resizing?.height??layout.height;
    const sized=height!==null&&width!==null;
    return <div key={String(box.id)} data-paper-field={box.type} data-paper-fitted={fitted?'true':'false'} style={{position:'absolute',left:x+'%',top:y+'%',width:width===null?'auto':width+'%',height:height===null?'auto':height+'%',maxWidth:(100-x)+'%',maxHeight:(100-y)+'%',containerType:sized?'size':undefined,pointerEvents:edit?'auto':'none',opacity:edit?1:.8}}>
     {controls&&edit&&<Button size="sm" variant="outline" aria-label={'Move answer box '+(i+1)} className="parity-paper-drag" onPointerDown={event=>{event.preventDefault();event.currentTarget.setPointerCapture(event.pointerId);event.currentTarget.dataset.startX=String(event.clientX);event.currentTarget.dataset.startY=String(event.clientY);}} onPointerUp={event=>{const target=event.currentTarget,rect=target.closest('[data-paper-page-surface]')?.getBoundingClientRect();const startX=Number(target.dataset.startX),startY=Number(target.dataset.startY);delete target.dataset.startX;delete target.dataset.startY;if(rect&&rect.width&&rect.height&&Number.isFinite(startX)&&Number.isFinite(startY))onMove(String(box.id),Math.max(0,Math.min(97,x+(event.clientX-startX)/rect.width*100)),Math.max(0,Math.min(97,y+(event.clientY-startY)/rect.height*100)));}} onPointerCancel={event=>{delete event.currentTarget.dataset.startX;delete event.currentTarget.dataset.startY;}}>⠿</Button>}
     {controls&&edit&&<Button size="sm" variant="outline" aria-label={'Remove positioned answer box '+(i+1)} className="parity-paper-remove" onClick={()=>{if(window.confirm('Remove this answer box and its contents from the draft?'))controls.onRemove(String(box.id));}}>×</Button>}
     {controls&&edit&&box.type==='text'&&<Button size="sm" variant="outline" aria-label={'Resize positioned answer box '+(i+1)} className="parity-paper-resize"
      onPointerDown={event=>{if(event.button!==0||resize.current)return;const field=event.currentTarget.closest('[data-paper-field]'),page=event.currentTarget.closest('[data-paper-page-surface]')?.getBoundingClientRect();if(!field||!page?.width||!page.height)return;event.preventDefault();event.currentTarget.setPointerCapture(event.pointerId);resize.current={pointer:event.pointerId,id:String(box.id),startX:event.clientX,startY:event.clientY,width:width??26,height:height??field.getBoundingClientRect().height/page.height*100,pageWidth:page.width,pageHeight:page.height,x,y};}}
      onPointerMove={event=>{const drag=resize.current;if(!drag||drag.pointer!==event.pointerId)return;setResizePreview({id:drag.id,width:Math.max(3,Math.min(100-drag.x,drag.width+(event.clientX-drag.startX)/drag.pageWidth*100)),height:Math.max(1,Math.min(100-drag.y,drag.height+(event.clientY-drag.startY)/drag.pageHeight*100))});}}
      onPointerUp={event=>{const drag=resize.current;if(!drag||drag.pointer!==event.pointerId)return;resize.current=null;setResizePreview(null);if(Math.abs(event.clientX-drag.startX)+Math.abs(event.clientY-drag.startY)<2)return;controls.onResize(drag.id,Math.max(3,Math.min(100-drag.x,drag.width+(event.clientX-drag.startX)/drag.pageWidth*100)),Math.max(1,Math.min(100-drag.y,drag.height+(event.clientY-drag.startY)/drag.pageHeight*100)));}}
      onPointerCancel={()=>{resize.current=null;setResizePreview(null);}} onLostPointerCapture={()=>{resize.current=null;setResizePreview(null);}}>↘</Button>}
     {box.type==='text'&&typeof box.value==='string'?<NativeTextArea aria-label={'Positioned answer box '+(i+1)} value={box.value} maxLength={20000} rows={2} readOnly={!edit} tabIndex={edit?0:-1} onChange={e=>onUpdate(String(box.id),e.target.value)} style={{display:'block',boxSizing:'border-box',width:'100%',height:height===null?undefined:'100%',minHeight:height===null?undefined:0,minWidth:0,padding:lineHeight!==null?'0 2px':2,resize:'none',overflow:'auto',border:'1px '+(box.auto?'dashed':'solid')+' #2e63f6',background:fitted?'rgba(255,255,255,.22)':'#ffffffd9',color:'#20202b',fontSize:lineHeight!==null?'clamp(9px, '+(lineHeight*.56)+'cqh, 17px)':'clamp(10px, 2.2vw, 15px)',lineHeight:lineHeight!==null?lineHeight+'cqh':'1.3',textIndent:indent?indent+'cqw':undefined}}/>:box.type==='checkbox'&&typeof box.value==='boolean'?<NativeInput type="checkbox" aria-label={'Positioned answer checkbox '+(i+1)} checked={box.value} disabled={!edit} onChange={e=>onUpdate(String(box.id),e.target.checked)} style={sized?{display:'block',margin:0,width:'100%',height:'100%',accentColor:'#2e63f6'}:undefined}/>:null}
    </div>;
   })}
  </div>
  {!controls&&<Button variant="outline" disabled={!strokes.length} onClick={onUndo}>Undo last visible stroke on this page</Button>}
  {!controls&&<p className="sl-help">{strokes.length} readable strokes on this page. Unrecognised imported ink is retained.</p>}
 </section>;
}

export function PaperAnswers({onDraft,document,dirty,onDirty,account,deviceOnly=false,requestedPage,legacyDeviceRead,localFile,onPdfFailed}:{onDraft?:(draft:PaperDraft|null)=>void;document:PaperDocument;legacyDeviceRead?:LegacyPaperReadPort;dirty:boolean;onDirty:(value:boolean)=>void;account?:PaperAnswerService;deviceOnly?:boolean;requestedPage?:number;localFile?:File|undefined;onPdfFailed?:(value:boolean)=>void}){
 const parity=!!useContext(ParityContext)||!!document.generated;
 const savedLocation=deviceOnly?'this browser':'your account';
 const savedType=deviceOnly?'browser':'account';
 const [draft,setDraft]=useState<PaperDraft|null>(null),[pages,setPages]=useState('1'),[page,setPage]=useState(''),[message,setMessage]=useState('');
 const request=useRef(0);
 const [baseline,setBaseline]=useState<PaperAnswerBaseline|null>(null),[accountBusy,setAccountBusy]=useState(false),[accountMessage,setAccountMessage]=useState('');
 const accountPending=useRef(false);
 const [initialReadDone,setInitialReadDone]=useState(false);
 const [autoSaveAllowed,setAutoSaveAllowed]=useState(false);
 useEffect(()=>{onDraft?.(draft);},[draft,onDraft]);
 const latest=useRef(draft);latest.current=draft;
 const openedPdf=useRef<RenderedPdf|null>(null);
 const autoScan=useRef<AbortController|null>(null),[autoScanMessage,setAutoScanMessage]=useState('');
 const stopAutoScan=useCallback(()=>{if(autoScan.current){autoScan.current.abort();autoScan.current=null;setAutoScanMessage('Automatic detection stopped. Your answers are unchanged; you can detect fields manually.');}},[]);
 // Answering while the paper is still being read is normal: detected fields are merged into the
 // current draft. Only swapping or clearing the draft stops detection.
 const replaceDraft=useCallback((value:PaperDraft)=>{latest.current=value;setDraft(value);},[]);
 const pageList=useRef<HTMLDivElement>(null);
 useEffect(()=>()=>{autoScan.current?.abort();autoScan.current=null;},[]);
 const [paperTool,setPaperTool]=useState<PaperTool>('select'),[penColor,setPenColor]=useState<string>(paperInkColors[0]);
 const [positioned,setPositioned]=useState(parity),[pdf,setPdf]=useState<RenderedPdf|null>(null),[pdfMessage,setPdfMessage]=useState('');
 useEffect(()=>{
  if(!positioned){setPdf(null);setPdfMessage('');return;}
  let active=true;let opened:RenderedPdf|null=null;const controller=new AbortController();setPdf(null);setPdfMessage('Loading PDF renderer…');
  void openRenderedPdf(document,controller.signal,localFile).then(result=>{if(!active){void result.destroy().catch(()=>{});return;}opened=result;onPdfFailed?.(false);setPdf(result);setPages(String(result.numPages));setPdfMessage('PDF loaded · '+result.numPages+' pages');}).catch((e:unknown)=>{if(active){onPdfFailed?.(true);setPdfMessage(e instanceof Error?e.message:'PDF renderer unavailable.');}});
  return()=>{active=false;controller.abort();if(opened)void opened.destroy().catch(()=>{});};
 },[document,positioned,localFile,onPdfFailed]);
 useEffect(()=>()=>{request.current++;},[]);
 // Opening a paper in the original UI displayed its positioned pages and saved
 // answers. Automatically read the verified per-paper row, but never overwrite
 // a local draft or send an automatic write during initialization.
 useEffect(()=>{
  if(!parity||!account||latest.current||accountPending.current)return;
  setInitialReadDone(false);
  let active=true;const version=++request.current;
  accountPending.current=true;setAccountBusy(true);setAccountMessage('Checking saved '+savedType+' answers…');
  void account.read(document).then(result=>{
   if(!active||request.current!==version||latest.current)return;
   if(result.status!=='ready'){setBaseline(null);setAutoSaveAllowed(false);setAccountMessage('Saved '+savedType+' answers could not be verified. Your draft is unchanged.');return;}
   setBaseline(result.baseline);setAutoSaveAllowed(true);
   if(result.baseline.status==='ready'){replaceDraft(result.baseline.draft);setPage('');setAccountMessage('Saved '+savedType+' answers opened.');}
   else setAccountMessage('No saved '+savedType+' answers for this paper. You can start a new draft.');
  }).catch(()=>{if(active&&request.current===version)setAccountMessage('Saved '+savedType+' answers could not be verified.');}).finally(()=>{
   if(active&&request.current===version){accountPending.current=false;setAccountBusy(false);setInitialReadDone(true);}
  });
  return()=>{active=false;accountPending.current=false;};
 },[parity,account,document,replaceDraft]);

 useEffect(()=>{
  if(!dirty)return;
  const guard=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};
  window.addEventListener('beforeunload',guard);return()=>window.removeEventListener('beforeunload',guard);
 },[dirty]);
 async function readAccount(){
  if(!account||accountPending.current)return;
  if(dirty&&!window.confirm('Review saved '+savedType+' answers? Your current draft stays open unless you explicitly choose to replace it.'))return;
  accountPending.current=true;setAccountBusy(true);setAccountMessage('');
  const version=request.current;
  try{
   const result=await account.read(document);
   if(request.current!==version)return;
   if(result.status!=='ready'){setBaseline(null);setAccountMessage('Saved '+savedType+' answers could not be verified. Your draft is unchanged.');return;}
   if(result.baseline.status==='ready'){
    if(latest.current&&!window.confirm('Replace the open draft with the saved '+savedType+' version? Export the open draft first if you need it.'))return;
    stopAutoScan();replaceDraft(result.baseline.draft);setPage('');onDirty(false);setAutoSaveAllowed(true);
    setAccountMessage('Saved '+savedType+' answers opened.');
   }else setAccountMessage('No saved '+savedType+' answers for this paper. You can save a new draft.');
   setBaseline(result.baseline);
  }finally{accountPending.current=false;setAccountBusy(false);}
 }
 const saveAccount=useCallback(async()=>{
  if(!account||!baseline||!draft||accountPending.current)return;
  const submitted=draft,version=request.current;
  accountPending.current=true;setAccountBusy(true);setAccountMessage('');
  try{
   const result=await account.save(document,baseline,submitted);
   if(request.current!==version)return;
   if(result.status==='saved'){
    setBaseline(result.baseline);setAutoSaveAllowed(true);
    // Fields still arriving from the scanner are not the student's changes.
    const own=(value:PaperDraft)=>JSON.stringify([value.data.pageOrder,value.data.boxes.filter(box=>!isUntouchedDetectedField(box)),value.data.strokes]);
    const current=!!latest.current&&(latest.current===submitted||own(latest.current)===own(submitted));
    if(current)onDirty(false);
    setAccountMessage(current?'Answers saved to '+savedLocation+'.':'Earlier draft saved. Your latest changes are still unsaved.');
   }else{
    setBaseline(null);setAutoSaveAllowed(false);
    setAccountMessage(result.status==='conflict'?(deviceOnly?'Another tab changed these answers.':'Another device changed these answers.')+' Export your draft and review the saved copy before saving again.':'The save could not be confirmed. Export your draft and review the saved copy before trying again.');
   }
  }finally{accountPending.current=false;setAccountBusy(false);}
 },[account,baseline,document,draft,onDirty,savedLocation,deviceOnly]);
 // Debounce actual edits only. Every write still consumes an owner/file/revision
 // scoped baseline and requires an exact receipt. A conflict disarms autosave
 // until the student reviews the account copy; imports never arm it themselves.
 useEffect(()=>{
  if(!parity||!account||!autoSaveAllowed||!baseline||!draft||!dirty||accountBusy)return;
  const timer=window.setTimeout(()=>void saveAccount(),1200);
  return()=>window.clearTimeout(timer);
 },[parity,account,autoSaveAllowed,baseline,draft,dirty,accountBusy,saveAccount]);
 useEffect(()=>{setPage('');},[requestedPage]);
 const currentPage=draft?(draft.data.pageOrder.includes(page)?page:requestedAnswerPage(draft,requestedPage)):'';
 const continuous=parity&&positioned&&!!pdf;
 useEffect(()=>{
  // A failed account check must disable writes, not the local scanner.
  if(!parity||!pdf||accountBusy||account&&!initialReadDone||autoScan.current)return;
  const saved=baseline?.status==='ready'?baseline.draft:null;
  if(openedPdf.current===pdf)return;
  openedPdf.current=pdf;
  const empty=latest.current??saved??createPaperDraft(pdf.numPages,Date.now());latest.current=empty;setDraft(empty);setPage('');
  // Recheck saved papers too. Suggestions alone never arm a write.
  const controller=new AbortController();autoScan.current=controller;
  const pages=Array.from({length:Math.min(pdf.numPages,60)},(_,i)=>i+1);
  setAutoScanMessage('Finding printed answer fields…');
  const merge=(number:number,fields:Parameters<typeof refreshPaperFields>[1]['fields'])=>{
   const current=latest.current;
   if(autoScan.current!==controller||controller.signal.aborted||!current)return;
   const next=refreshPaperFields(current,{fields,scanned:[number],failed:[],requested:[number]},Math.max(Date.now(),current.updatedAt)).draft;
   if(next!==current)replaceDraft(next);
  };
  // Read the page on screen first, then the pages after it.
  const next=(pending:readonly number[])=>{
   const slots=[...pageList.current?.querySelectorAll('[id^="paper-slot-pdf-"]')??[]];
   const seen=Number(slots.find(slot=>slot.getBoundingClientRect().bottom>80)?.id.slice('paper-slot-pdf-'.length))||1;
   return pending.find(number=>number>=seen)??pending[0];
  };
  void scanPaperAnswerFields(document,pages,controller.signal,(done,total)=>{if(autoScan.current===controller)setAutoScanMessage('Finding printed answer fields · '+done+'/'+total+' pages');},localFile,{next,onPage:merge}).then(result=>{
   if(autoScan.current!==controller||controller.signal.aborted||!latest.current)return;
   // Saved answer exports and mapped snippets arrive in one go; page-by-page results are already in.
   const added=refreshPaperFields(latest.current,result,Math.max(Date.now(),latest.current.updatedAt));
   if(!result.fields.length&&!result.failed.length&&document.generated&&added.draft.data.pageOrder.length<1000&&
      !added.draft.data.pageOrder.some(id=>id.startsWith('blank-'))&&
      !added.draft.data.boxes.length&&!added.draft.data.strokes.length){
    const extra=insertBlankPaperPage(added.draft,'pdf-'+pdf.numPages,added.draft.updatedAt);
    const writing=appendPaperAnswer(extra.draft,extra.pageId,'text',added.draft.updatedAt,[6,5]);
    const boxes=writing.data.boxes.map(box=>({...box,w:88,h:88,fit:true,auto:true}));
    latest.current={...writing,data:{...writing.data,boxes}};
    setDraft(latest.current);
    setAutoScanMessage('No printed answer area found. A writing page is ready below the question.');
    return;
   }
   replaceDraft(added.draft);
   const shown=added.draft.data.boxes.filter(isUntouchedDetectedField).length;
   setAutoScanMessage((shown?'Automatically detected '+shown+' answer field'+(shown===1?'':'s')+'. Review or edit them before answering.':result.fields.length?'Saved answers already cover the detected fields.':'No automatic answer fields were found. Add your own boxes or detect manually.')+(result.failed.length?' '+result.failed.length+' pages could not be scanned.':'')+(pdf.numPages>60?' Only the first 60 pages were scanned.':''));
  }).catch(()=>{if(autoScan.current===controller)setAutoScanMessage('Automatic field detection is unavailable. You can still add answer boxes manually.');}).finally(()=>{if(autoScan.current===controller)autoScan.current=null;});
 },[parity,pdf,account,accountBusy,initialReadDone,baseline,document,localFile,replaceDraft]);
 const time=()=>Math.max(Date.now(),draft?.updatedAt??0);
 async function load(file:File){
  if(accountPending.current)return;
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
   if(latest.current&&!window.confirm('Replace the open draft with this imported copy? Export the open draft first if you need it.'))return;
   stopAutoScan();setAutoSaveAllowed(false);replaceDraft(parsed);setPage('');onDirty(true);setMessage('Imported into this tab. The original file is unchanged.');
  }catch(error){if(request.current===version)setMessage(error instanceof Error?error.message:'Unable to import the answer file.');}
 }
 function openLegacyDevice(){
  if(!legacyDeviceRead||accountPending.current)return;
  if(!window.confirm('Legacy paper drafts on this browser are not individually account-labelled. Open this one only if you know it is your own work. Continue?'))return;
  const result=legacyDeviceRead(document);
  if(result.status!=='ready'){setMessage(result.status==='absent'?'No original device answers were found for this exact paper.':result.status==='foreign-cache'?'This browser has a different account marker. The paper draft was not read.':'The original device answers could not be verified. No data was changed.');return;}
  if(latest.current&&!window.confirm('Replace the open tab draft with the original device copy? Export the open draft first if you need it.'))return;
  request.current++;stopAutoScan();setAutoSaveAllowed(false);replaceDraft(result.draft);setPage('');onDirty(true);setMessage('Original device answers opened as an unsaved draft. The original browser copy is unchanged. Review account answers before saving.');
 }
 function download(){
  if(!draft)return;
  try{
   const url=URL.createObjectURL(new Blob([JSON.stringify({file:document.id,draft},null,2)],{type:'application/json'}));
   const link=window.document.createElement('a');link.href=url;link.download=document.id.split('/').at(-1)?.replace(/\.pdf$/i,'-answers.json')??'paper-answers.json';link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
   if(!parity||!account)onDirty(false);setMessage('Export requested. Check that the download completed before leaving.');
  }catch{setMessage('Export failed. Your answers remain in this tab.');}
 }
 function mutate(change:(value:PaperDraft,now:number)=>PaperDraft){const previous=latest.current;if(!previous)return;try{const next=change(previous,Math.max(Date.now(),previous.updatedAt));if(next!==previous){replaceDraft(next);onDirty(true);}}catch(error){setMessage(error instanceof Error?error.message:'Unable to edit this page.');}}
 function update(id:string,value:string|boolean){mutate((valueDraft,now)=>changePaperAnswer(valueDraft,id,value,now));}
 function selectPage(id:string){setPage(id);if(continuous)window.requestAnimationFrame(()=>window.document.getElementById('paper-slot-'+id)?.scrollIntoView({block:'start'}));}
 function insertAfter(id:string){mutate((value,now)=>{const result=insertBlankPaperPage(value,id,now);setPage(result.pageId);return result.draft;});}
 const paperOptions=<>
  <Button variant="outline" onClick={()=>{stopAutoScan();setPositioned(v=>!v);}}>{positioned?'Turn off positioned PDF editor':'Enable positioned PDF editor'}</Button>
  {account&&<section className="sl-stack" aria-label={deviceOnly?"Saved browser answers":"Saved account answers"}><h4>{deviceOnly?"Browser answers":"Account answers"}</h4>{parity&&<p role="status">{accountBusy?'Checking or saving answers…':dirty?(autoSaveAllowed&&baseline?'Unsaved changes — autosave pending.':'Unsaved changes — review and save manually.'):'No unsaved changes.'}</p>}<Button variant="outline" disabled={accountBusy} onClick={()=>void readAccount()}>{deviceOnly?'Open or check saved browser answers':'Open or check saved account answers'}</Button><Button disabled={accountBusy||!baseline||!draft} onClick={()=>void saveAccount()}>{deviceOnly?'Save answers to browser':'Save answers to account'}</Button>{accountMessage&&<p role="status">{accountMessage}</p>}</section>}
  {legacyDeviceRead&&<section className="sl-card sl-stack" aria-label="Original browser answers"><p>Recover a draft saved by the original paper viewer on this device. These old keys do not identify their author. Nothing is imported or synced automatically.</p><Button variant="outline" disabled={accountBusy} onClick={openLegacyDevice}>Open my original device answers</Button></section>}
  {(!draft||parity)&&<details open={!draft}><summary>Import a saved copy</summary><label>Import answer JSON <NativeInput type="file" disabled={accountBusy} accept=".json,application/json" onChange={event=>{const file=event.currentTarget.files?.[0];event.currentTarget.value='';if(file)void load(file);}}/></label></details>}
 </>;
 const detected=draft?.data.boxes.filter(isUntouchedDetectedField).length??0;
 const penLabels=['Black','Red','Blue'];
 const tools=[['select','Select'],['text','+ Answer box'],['checkbox','+ Checkbox'],['ink','✎ Draw'],['erase','Erase']] as const;
 return <section className={parity?'archive-answer-workspace':'sl-card sl-stack'} aria-label="Paper answer workspace">
  {!parity&&<><h3>Paper answers</h3><p>Work with the existing answer-box format, inserted blank pages and ink. Enable positioned editing to render the selected PDF page beneath the annotations.</p>{paperOptions}</>}
  {positioned&&<p role="status" className={parity&&pdf?'archive-sr-only':undefined}>{pdfMessage}</p>}
  {autoScanMessage&&<p role="status" className="bank-scan">{autoScanMessage}</p>}
  {parity&&<details className="archive-answer-options" open={!positioned||undefined}>
   <summary>Answer options</summary><div className="sl-stack">{paperOptions}{autoScan.current&&<Button variant="outline" onClick={stopAutoScan}>Stop automatic detection</Button>}</div>
  </details>}
  {parity&&(dirty||initialReadDone)&&!autoSaveAllowed&&accountMessage&&<p role="status">{accountMessage}</p>}
  {!draft&&(!parity||!positioned||(!pdf&&!pdfMessage.startsWith('Loading')&&!!pdfMessage))&&<>
   <form className="sl-stack" onSubmit={event=>{event.preventDefault();if(accountPending.current)return;request.current++;try{replaceDraft(createPaperDraft(Number(pages),Date.now()));setPage('');onDirty(true);setMessage('New answer draft created.');}catch(error){setMessage(error instanceof Error?error.message:'Check page count.');}}}>
    <TextInput label="PDF page count" type="number" min={1} max={1000} value={pages} onChange={e=>setPages(e.target.value)} readOnly={!!pdf} required description={pdf?'Page count verified by the renderer.':'Check the page count shown in your PDF viewer.'}/>
    <Button type="submit" disabled={accountBusy}>Start new answer draft</Button>
   </form>
  </>}
  {draft&&<>
   {!continuous&&<SelectField label="Answer page" options={draft.data.pageOrder.map((id,i)=>({id,label:id.startsWith('pdf-')?'PDF page '+id.slice(4):'Inserted blank page '+(i+1)}))} value={currentPage} onChange={selectPage}/>}
   {!continuous&&<div className="sl-row">
    <Button variant="outline" disabled={draft.data.pageOrder.length>=1000} onClick={()=>{const result=insertBlankPaperPage(draft,currentPage,time());replaceDraft(result.draft);setPage(result.pageId);onDirty(true);}}>Insert blank page after this page</Button>
    {currentPage.startsWith('blank-')&&<Button variant="outline" disabled={draft.data.pageOrder.length<=1} onClick={()=>{if(window.confirm('Remove this blank page and its answer boxes and ink from this draft?')){replaceDraft(removeBlankPaperPage(draft,currentPage,time()));setPage('');onDirty(true);}}}>Remove this blank page</Button>}
   </div>}
   {continuous&&<><div className="parity-paper-toolbar">
    <div className="archive-tool-group" role="group" aria-label="Paper tool">{tools.map(([id,label])=><NativeButton unstyled key={id} type="button" aria-pressed={paperTool===id} onClick={()=>setPaperTool(id)}>{label}</NativeButton>)}</div>
    <div className="archive-tool-group" role="group" aria-label="Pen colour">{paperInkColors.map((color,index)=><NativeButton unstyled key={color} type="button" className="archive-pen-swatch" aria-label={penLabels[index]} aria-pressed={penColor===color} style={{backgroundColor:color}} onClick={()=>setPenColor(color)}/>)}</div>
    <div className="row">
     <NativeButton unstyled type="button" className="button ghost" disabled={!readablePaperInk(draft,currentPage).length} onClick={()=>mutate((value,now)=>undoPaperInk(value,currentPage,now))}>Undo stroke</NativeButton>
     {detected>0&&<NativeButton unstyled type="button" className="button ghost" onClick={()=>{stopAutoScan();mutate(clearUntouchedDetectedFields);}}>Clear auto-detected ({detected})</NativeButton>}
     {account&&<span className="archive-save-status" role="status">{accountBusy?'Saving…':dirty?'Unsaved changes':accountMessage.startsWith('Answers saved')?'Saved':''}</span>}
    </div>
   </div><div className="parity-paper-pages" ref={pageList}>{draft.data.pageOrder.map(id=><NearbyPaperPage key={id} id={id} active={id===currentPage} onActivate={()=>setPage(id)}>{id.startsWith("blank-")&&<div className="sl-row"><strong>Blank writing page</strong><Button size="sm" variant="outline" disabled={draft.data.pageOrder.length<=1} onClick={()=>{if(window.confirm("Remove this blank page and its answers?"))mutate((value,now)=>removeBlankPaperPage(value,id,now));}}>Remove blank page</Button></div>}<InkPad draft={draft} pageId={id} pdf={pdf} onUpdate={update} onMove={(box,x,y)=>mutate((value,now)=>movePaperAnswer(value,box,x,y,now))} onAdd={(color,points)=>mutate((value,now)=>appendPaperInk(value,id,color,2,points,now))} onUndo={()=>mutate((value,now)=>undoPaperInk(value,id,now))} controls={{tool:paperTool,color:penColor,onPlace:(kind,point)=>mutate((value,now)=>appendPaperAnswer(value,id,kind,now,point)),onErase:point=>mutate((value,now)=>erasePaperInk(value,id,point,now)),onResize:(box,width,height)=>mutate((value,now)=>resizePaperAnswerHeight(resizePaperAnswer(value,box,width,now),box,height,now)),onRemove:box=>mutate((value,now)=>removePaperAnswer(value,box,now))}}/><Button variant="ghost" disabled={draft.data.pageOrder.length>=1000} onClick={()=>insertAfter(id)}>+ Insert blank writing page here</Button></NearbyPaperPage>)}</div></>}
   {continuous&&<details><summary>Detect or clear printed answer fields</summary><PaperFieldDetection document={document} localFile={localFile} draft={draft} page={currentPage} onChange={next=>{stopAutoScan();replaceDraft(next);onDirty(true);}}/></details>}
   <details open={!continuous}><summary>Answer boxes and position controls for selected page</summary>
   {draft.data.boxes.filter(box=>box.page===currentPage).map((box,i)=><div className="sl-stack" key={String(box.id)}>
    {box.type==='text'&&typeof box.value==='string'?<TextArea label={'Answer box '+(i+1)} value={box.value} maxLength={20000} rows={3} onChange={event=>update(String(box.id),event.target.value)}/>:box.type==='checkbox'&&typeof box.value==='boolean'?<Checkbox label={'Answer checkbox '+(i+1)} checked={box.value} onChange={value=>update(String(box.id),value)}/>:<p>Unsupported answer-box type retained without changes.</p>}
    {(box.type==='text'||box.type==='checkbox')&&<BoxPosition box={box} index={i+1} onMove={(x,y)=>{replaceDraft(movePaperAnswer(draft,String(box.id),x,y,time()));onDirty(true);}} onResize={width=>{try{replaceDraft(resizePaperAnswer(draft,String(box.id),width,time()));onDirty(true);}catch(error){setMessage(error instanceof Error?error.message:'Cannot resize box.');}}} onHeight={height=>{try{replaceDraft(resizePaperAnswerHeight(draft,String(box.id),height,time()));onDirty(true);}catch(error){setMessage(error instanceof Error?error.message:'Cannot resize box.');}}}/>}
    {(box.type==='text'||box.type==='checkbox')&&<Button variant="outline" onClick={()=>{if(window.confirm('Remove this answer box and its contents from the draft?')){replaceDraft(removePaperAnswer(draft,String(box.id),time()));onDirty(true);}}}>Remove answer box {i+1}</Button>}
   </div>)}
   <div className="sl-row">{(['text','checkbox'] as const).map(kind=><Button key={kind} variant="outline" disabled={draft.data.boxes.length>=5000} onClick={()=>{replaceDraft(appendPaperAnswer(draft,currentPage,kind,time()));onDirty(true);}}>Add {kind==='text'?'answer box':'checkbox'}</Button>)}</div>
   </details>
   {!continuous&&<InkPad key={currentPage+':'+(pdf?'pdf':'coordinates')} draft={draft} pageId={currentPage} pdf={pdf} onUpdate={update} onMove={(id,x,y)=>{replaceDraft(movePaperAnswer(draft,id,x,y,time()));onDirty(true);}} onAdd={(color,points)=>{try{replaceDraft(appendPaperInk(draft,currentPage,color,2,points,time()));onDirty(true);}catch(error){setMessage(error instanceof Error?error.message:'Cannot add stroke.');}}} onUndo={()=>{replaceDraft(undoPaperInk(draft,currentPage,time()));onDirty(true);}}/>}
   {!continuous&&<PaperFieldDetection document={document} localFile={localFile} draft={draft} page={currentPage} onChange={next=>{stopAutoScan();replaceDraft(next);onDirty(true);}}/>}
   <p className="sl-help">{draft.data.strokes.length} ink records retained in the draft. Manual boxes use default positions; detected fields use the PDF geometry.</p>
   <Button onClick={download}>Download answer JSON</Button>
  </>}
  {message&&<p role="status">{message}</p>}
  <p className="sl-help">{account?deviceOnly?'Guest answers stay on this browser, separate from account data. Conflicts pause autosave.':'Account saves use the verified saved version. Conflicts pause saving; export and review your draft before retrying.':'Answers are held in this tab only. No account data, original local-storage records or grading history is modified.'}</p>
 </section>;
}
