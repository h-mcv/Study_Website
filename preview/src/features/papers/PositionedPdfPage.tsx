import { useEffect, useRef, useState } from 'react';
import { pageRenderSize, type RenderedPdf } from './pdf-renderer';

export type PageRenderState={status:'loading'}|{status:'error';message:string}|{status:'ready';ratio:number};
export function PositionedPdfPage({pdf,number,onState,onRendered}:{pdf:RenderedPdf;number:number;onState:(state:PageRenderState)=>void;onRendered?:(canvas:HTMLCanvasElement)=>void}){
 const ref=useRef<HTMLCanvasElement>(null);
 const [status,setStatus]=useState<PageRenderState>({status:'loading'});
 useEffect(()=>{
  let active=true;let cancel=()=>{};let cleanup=()=>{};
  const publish=(state:PageRenderState)=>{if(active){setStatus(state);onState(state);}};
  publish({status:'loading'});
  void (async()=>{
   try{
    if(number<1||number>pdf.numPages)throw Error('This answer page is outside the actual PDF.');
    const page=await pdf.getPage(number);cleanup=()=>{page.cleanup();};
    if(!active){cleanup();return;}
    const canvas=ref.current;if(!canvas)throw Error('Canvas unavailable.');
    const size=pageRenderSize(page.getViewport({scale:1})),viewport=page.getViewport({scale:size.scale});
    canvas.width=size.width;canvas.height=size.height;
    const task=page.render({canvas,viewport,annotationMode:0});cancel=()=>task.cancel();
    await task.promise;
    if(active){onRendered?.(canvas);publish({status:'ready',ratio:size.height/size.width});}
   }catch(error){if(active)publish({status:'error',message:error instanceof Error?error.message:'This PDF page could not be rendered.'});}
  })();
  return()=>{active=false;cancel();cleanup();};
 },[pdf,number,onState,onRendered]);
 return <canvas ref={ref} role="img" aria-label={'Rendered PDF page '+number} style={{display:'block',width:'100%',height:'100%',visibility:status.status==='ready'?'visible':'hidden'}}/>;
}
