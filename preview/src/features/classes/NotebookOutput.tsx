import {NativeButton} from '../../ui/native-controls';
import {useEffect,useRef,useState,type PointerEvent,type RefObject} from 'react';
import {Button,TextInput} from '../../ui/controls';
import {boundedNoteCrop,noteCropFromPoints,type NoteCrop} from './notebook-output-model';
import './notebook-output.css';

export type NotebookMathsDraft={subjectId:string;noteId:string;question:string;image?:File};
export type NotebookMathsHandoff=(draft:NotebookMathsDraft)=>void|Promise<void>;
/** Print only the selected saved page, never the surrounding private workspace. */
export function useNotebookPrint(){
 const cleanup=useRef<(()=>void)|null>(null);
 useEffect(()=>()=>cleanup.current?.(),[]);
 return (source:HTMLElement,title:string)=>{
  cleanup.current?.();
  const copy=document.createElement('article');
  copy.className='sl-note-print-copy sl-ui';copy.setAttribute('aria-hidden','true');
  const heading=document.createElement('h2');heading.textContent=title;copy.append(heading);
  const content=source.cloneNode(true) as HTMLElement;
  // Canvas pixels are not copied by cloneNode. Copy only the already rendered
  // local drawing; fail closed if the source cannot be exported.
  const originals=Array.from(source.querySelectorAll('canvas'));
  const canvases=Array.from(content.querySelectorAll('canvas'));
  originals.forEach((canvas,index)=>{
   const target=canvases[index];if(!target)return;
   const raster=document.createElement('img');raster.alt=canvas.getAttribute('aria-label')??'Saved drawing';
   raster.src=canvas.toDataURL('image/png');target.replaceWith(raster);
  });
  content.querySelectorAll('button,input,textarea,select,script,details').forEach(element=>element.remove());
  // Avoid duplicate DOM identifiers from math rendering and saved content.
  content.querySelectorAll('[id]').forEach(element=>element.removeAttribute('id'));
  copy.append(content);
  const prior=document.body.classList.contains('sl-note-printing');
  document.body.append(copy);document.body.classList.add('sl-note-printing');
  const done=()=>{copy.remove();if(!prior)document.body.classList.remove('sl-note-printing');window.removeEventListener('afterprint',done);cleanup.current=null;};
  cleanup.current=done;window.addEventListener('afterprint',done,{once:true});
  try{window.print();}catch(error){done();throw error;}
 };
}
function asImage(source:HTMLCanvasElement){
 if(!source.width||!source.height||source.width*source.height>32000000)throw Error('The saved drawing cannot be captured.');
 return source.toDataURL('image/png');
}
async function captureScreen(onStream:(stream:MediaStream|null)=>void){
 if(!navigator.mediaDevices?.getDisplayMedia)throw Error('Screen capture is unavailable. Use the saved drawing or choose an image file instead.');
 const stream=await navigator.mediaDevices.getDisplayMedia({video:true,audio:false});
 onStream(stream);
 const video=document.createElement('video');video.muted=true;video.srcObject=stream;video.playsInline=true;
 try{
  if(!stream.active)throw Error('Screen capture was cancelled.');
  await video.play();
  if(!video.videoWidth||!video.videoHeight||video.videoWidth*video.videoHeight>32000000)throw Error('Choose a smaller screen or window.');
  const canvas=document.createElement('canvas'),scale=Math.min(1,2400/Math.max(video.videoWidth,video.videoHeight));
  canvas.width=Math.max(1,Math.round(video.videoWidth*scale));canvas.height=Math.max(1,Math.round(video.videoHeight*scale));
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('Screen capture is unavailable.');
  ctx.drawImage(video,0,0,canvas.width,canvas.height);return asImage(canvas);
 }finally{video.pause();video.srcObject=null;stream.getTracks().forEach(track=>track.stop());onStream(null);}
}
async function fileImage(file:File){
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>8000000)throw Error('Choose a PNG, JPEG or WebP image up to 8 MB.');
 const url=URL.createObjectURL(file),img=new Image();
 try{
  img.src=url;await img.decode();
  if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>32000000)throw Error('Choose a smaller image.');
  const canvas=document.createElement('canvas'),scale=Math.min(1,2400/Math.max(img.naturalWidth,img.naturalHeight));
  canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('Image preparation is unavailable.');
  ctx.drawImage(img,0,0,canvas.width,canvas.height);return asImage(canvas);
 }finally{URL.revokeObjectURL(url);}
}
export function NotebookQuestionCrop({source,hasDrawing,subjectId,noteId,handoff,close}:{source:RefObject<HTMLDivElement|null>;hasDrawing:boolean;subjectId:string;noteId:string;handoff?:NotebookMathsHandoff|undefined;close?:()=>void}){
 const [image,setImage]=useState(''),[crop,setCrop]=useState<NoteCrop|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const imageRef=useRef<HTMLImageElement>(null),drag=useRef<{pointer:number;x:number;y:number}|null>(null),generation=useRef(0),stream=useRef<MediaStream|null>(null);
 const [dimensions,setDimensions]=useState({width:0,height:0});
 useEffect(()=>()=>{generation.current++;stream.current?.getTracks().forEach(track=>track.stop());},[]);
 function reset(){generation.current++;stream.current?.getTracks().forEach(track=>track.stop());stream.current=null;setImage('');setCrop(null);setBusy(false);setMessage('');setDimensions({width:0,height:0});drag.current=null;}
 async function prepare(action:()=>Promise<string>|string){
  if(busy)return;
  reset();const id=generation.current;setBusy(true);
  try{const next=await action();if(id===generation.current)setImage(next);}
  catch(error){if(id===generation.current)setMessage(error instanceof Error?error.message:'Image capture failed.');}
  finally{if(id===generation.current)setBusy(false);}
 }
 function savedDrawing(){const canvas=source.current?.querySelector('canvas');if(!canvas)throw Error('Open a saved drawing first.');return asImage(canvas);}
 function pointer(event:PointerEvent<HTMLDivElement>,start=false){
  const img=imageRef.current;if(!img||!dimensions.width||!event.isPrimary)return;
  const rect=img.getBoundingClientRect(),point={x:event.clientX-rect.left,y:event.clientY-rect.top};
  if(start){if(event.button!==0||point.x<0||point.y<0||point.x>rect.width||point.y>rect.height)return;event.preventDefault();event.currentTarget.setPointerCapture(event.pointerId);drag.current={...point,pointer:event.pointerId};setCrop(null);}
  else if(drag.current?.pointer===event.pointerId)setCrop(noteCropFromPoints(rect,dimensions,drag.current,point));
 }
 async function exportCrop(send:boolean){
  if(!crop||!imageRef.current||busy)return;
  const size=boundedNoteCrop(dimensions,crop);if(!size)return;
  const id=generation.current;setBusy(true);setMessage('');
  try{
   const canvas=document.createElement('canvas');canvas.width=size.width;canvas.height=size.height;
   const ctx=canvas.getContext('2d');if(!ctx)throw Error('Crop preparation is unavailable.');
   ctx.fillStyle='#fff';ctx.fillRect(0,0,size.width,size.height);
   ctx.drawImage(imageRef.current,crop.x,crop.y,crop.width,crop.height,0,0,size.width,size.height);
   const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/jpeg',.84));
   if(id!==generation.current)return;if(!blob)throw Error('Could not export the selected area.');
   const file=new File([blob],'selected-maths-question.jpg',{type:'image/jpeg'});
   if(send&&handoff){await handoff({subjectId,noteId,question:'Please read the selected question and show the mathematical working. Mention anything unclear rather than guessing.',image:file});if(id===generation.current){reset();close?.();}}
   else{const url=URL.createObjectURL(file),link=document.createElement('a');link.href=url;link.download=file.name;link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);setMessage('Question image prepared. Attach it in Maths Helper.');}
  }catch(error){if(id===generation.current)setMessage(error instanceof Error?error.message:'Could not prepare the question.');}
  finally{if(id===generation.current)setBusy(false);}
 }
 const controls=<div className="sl-stack">
  <p className="sl-help">Choose a saved drawing, screenshot or image, then select only the question. Captures stay on this device until you explicitly send or download the selected crop.</p>
  <div className="sl-row"><Button size="sm" variant="outline" disabled={busy||!hasDrawing} onClick={()=>void prepare(savedDrawing)}>Use saved drawing</Button><Button size="sm" variant="outline" disabled={busy} onClick={()=>void prepare(()=>{const id=generation.current;return captureScreen(value=>{if(id!==generation.current){value?.getTracks().forEach(track=>track.stop());return;}stream.current=value;});})}>Capture screen or window</Button></div>
  <TextInput label="Choose question image" type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={event=>{const file=event.target.files?.[0];event.target.value='';if(file)void prepare(()=>fileImage(file));}}/>
  {image&&<><div className="sl-note-crop-stage" onPointerDown={event=>pointer(event,true)} onPointerMove={event=>pointer(event)} onPointerUp={event=>{pointer(event);drag.current=null;}} onPointerCancel={()=>{drag.current=null;setCrop(null);}}>
   <img ref={imageRef} src={image} alt="Question image to crop" draggable={false} onLoad={event=>{const img=event.currentTarget;setDimensions({width:img.naturalWidth,height:img.naturalHeight});}}/>
   {crop&&dimensions.width>0&&<div className="sl-note-crop-selection" style={{left:crop.x/dimensions.width*100+'%',top:crop.y/dimensions.height*100+'%',width:crop.width/dimensions.width*100+'%',height:crop.height/dimensions.height*100+'%'}}/>}
  </div><div className="sl-row"><Button size="sm" variant="outline" disabled={busy||!dimensions.width} onClick={()=>setCrop({x:0,y:0,...dimensions})}>Select entire image</Button>{handoff&&<Button disabled={busy||!crop} onClick={()=>void exportCrop(true)}>Open question in Maths Helper</Button>}<Button variant="outline" disabled={busy||!crop} onClick={()=>void exportCrop(false)}>Download selected question</Button></div><p role="status">{crop?crop.width+' × '+crop.height+' pixels selected':'Drag to select the question area, or select the entire image.'}</p></>}
  {(image||busy)&&<Button size="sm" variant="ghost" onClick={reset}>Cancel and clear capture</Button>}
  {message&&<p role="status">{message}</p>}
 </div>;
 if(close)return <div className="notes-crop-overlay" onKeyDown={event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close();}}}>
  <section className="notes-crop-dialog sl-ui" role="dialog" aria-modal="true" aria-label="Select question area" data-notebook-question-crop={noteId}>
   <div className="notes-crop-head"><strong>Select the question area</strong><NativeButton unstyled type="button" className="notes-workspace-close" onClick={close}>Cancel</NativeButton></div>{controls}
  </section>
 </div>;
 return <details className="sl-card" data-notebook-question-crop={noteId}><summary>Prepare a question for Maths Helper</summary>{controls}</details>;
}
