import {readLocalArchivePdf} from './local-paper-archive.ts';
import { documentUrl, type PaperDocument } from './paper-catalogue.ts';

/** Explicitly loaded only when the student opens positioned paper editing.
 * Version-pinned PDF.js module and worker, separate from the legacy viewer.
 * No answer data is sent to the archive or PDF renderer.
 */
export const pdfModuleUrl='https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/legacy/build/pdf.min.mjs';
export const pdfWorkerUrl='https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/legacy/build/pdf.worker.min.mjs';
/** JavaScript image decoders (CCITT, JBIG2, JPEG 2000) live here. Without this
 * address PDF.js silently drops those images, so black-and-white scans render blank. */
export const pdfDecoderUrl='https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/wasm/';
const maximumBytes=32*1024*1024;
type Viewport={width:number;height:number};
type Rendering={promise:Promise<unknown>;cancel():void};
type PdfPage={getViewport(input:{scale:number}):Viewport;render(input:{canvas:HTMLCanvasElement;viewport:Viewport;annotationMode:number;intent?:'display'|'print'}):Rendering;cleanup():void;getTextContent():Promise<{items:unknown[]}>};
export type RenderedPdf={numPages:number;getPage(number:number):Promise<PdfPage>;destroy():Promise<void>};
type PdfProxy=Omit<RenderedPdf,'destroy'>;
export type LoadingTask={promise:Promise<PdfProxy>;destroy():Promise<void>};
/** PDF.js 6 owns destruction on its loading task, not the document proxy. */
export function bindPdfLifetime(task:LoadingTask,proxy:PdfProxy):RenderedPdf{
 let disposed:Promise<void>|undefined;
 return {numPages:proxy.numPages,getPage:number=>proxy.getPage(number),destroy:()=>disposed??=Promise.resolve().then(()=>task.destroy())};
}
type PdfLibrary={OPS?:Readonly<Record<string,number>>;GlobalWorkerOptions:{workerSrc:string};getDocument(input:{data:Uint8Array;enableXfa:boolean;isEvalSupported:boolean;useWasm:boolean;wasmUrl:string}):LoadingTask};
let loaded:Promise<PdfLibrary>|null=null;
function library(){
 if(!loaded){
  loaded=import(/* @vite-ignore */ pdfModuleUrl).then((value:unknown)=>{
   const module=value as PdfLibrary;
   if(typeof module.getDocument!=='function'||!module.GlobalWorkerOptions)throw Error('The PDF renderer is unavailable.');
   module.GlobalWorkerOptions.workerSrc=pdfWorkerUrl;
   return module;
  }).catch((error:unknown)=>{loaded=null;throw error;});
 }
 return loaded;
}
export async function getPdfOperatorCodes(){
 const ops=(await library()).OPS;
 if(!ops||typeof ops.constructPath!=='number'||typeof ops.stroke!=='number')throw Error('PDF answer-field detection is unavailable.');
 return ops;
}
export async function fetchArchivePdf(url:string,signal:AbortSignal){
 if(!url.startsWith('https://cdn.jsdelivr.net/gh/h-mcv/sec-exam-papers-public@main/'))throw Error('Unexpected archive source.');
 const archive='https://cdn.jsdelivr.net/gh/h-mcv/sec-exam-papers-public@main/';
 const relative=url.slice(archive.length);
 const raw='https://raw.githubusercontent.com/h-mcv/sec-exam-papers-public/main/'+relative;
 const options:RequestInit={signal,credentials:'omit',referrerPolicy:'no-referrer'};
 let response:Response|undefined;
 let firstStatus='network error';
 try{response=await fetch(url,options);firstStatus=String(response.status);}catch(error){if(signal.aborted)throw error;}
 if(!response?.ok){
  if(response?.body)void response.body.cancel().catch(()=>{});
  if(signal.aborted)throw Error('PDF loading cancelled.');
  try{response=await fetch(raw,options);}catch(error){if(signal.aborted)throw error;throw Error('Archive PDF unavailable (CDN '+firstStatus+', raw archive network error): '+relative);}
 }
 if(!response.ok)throw Error('Archive PDF unavailable (CDN '+firstStatus+', raw archive '+response.status+'): '+relative);
 return readPdfResponse(response);
}
export async function readPdfResponse(response:Response){
 if(Number(response.headers.get('content-length'))>maximumBytes)throw Error('The archive PDF exceeds 32 MB.');
 const reader=response.body?.getReader();
 if(!reader)throw Error('PDF streaming is unavailable.');
 const parts:Uint8Array[]=[];let length=0;
 try{
  while(true){const next=await reader.read();if(next.done)break;if(next.value){length+=next.value.length;if(length>maximumBytes)throw Error('The PDF exceeds 32 MB.');parts.push(next.value);}}
 }catch(error){void reader.cancel().catch(()=>{});throw error;}
 finally{reader.releaseLock();}
 const data=new Uint8Array(length);let offset=0;
 for(const part of parts){data.set(part,offset);offset+=part.length;}
 if(!new TextDecoder().decode(data.slice(0,1024)).includes('%PDF-'))throw Error('The archive did not return a PDF document.');
 return data;
}
export async function openRenderedPdf(document:PaperDocument,signal:AbortSignal,localFile?:File):Promise<RenderedPdf>{
 if(document.generated){if(!localFile)throw Error('This saved AI PDF is unavailable on this device.');return openPdfData(await readLocalArchivePdf(localFile,maximumBytes),signal);}
 if(document.bytes>maximumBytes&&(!localFile||localFile.size>maximumBytes))throw Error('This PDF is too large for the positioned editor. Open it separately.');
 let data:Uint8Array;
 try{data=await fetchArchivePdf(documentUrl(document),signal);}
 catch(error){
  if(!localFile||signal.aborted)throw error;
  data=await readLocalArchivePdf(localFile,maximumBytes);
 }
 return openPdfData(data,signal);
}
export async function openPdfData(data:Uint8Array,signal:AbortSignal):Promise<RenderedPdf>{
 if(!data.length||data.length>maximumBytes)throw Error('Invalid PDF size.');
 const pdf=await library();
 if(signal.aborted)throw Error('PDF loading cancelled.');
 const task=pdf.getDocument({data,enableXfa:false,isEvalSupported:false,useWasm:false,wasmUrl:pdfDecoderUrl});
 let disposal:Promise<void>|undefined;
 const destroy=()=>disposal??=Promise.resolve().then(()=>task.destroy());
 const cancel=()=>{void destroy().catch(()=>{});};
 signal.addEventListener('abort',cancel,{once:true});
 try{
  const result=await task.promise;
  if(signal.aborted||!Number.isInteger(result.numPages)||result.numPages<1||result.numPages>1000){await destroy().catch(()=>{});throw Error('The PDF has an unsupported page count.');}
  return bindPdfLifetime({promise:task.promise,destroy},result);
 }catch(error){cancel();throw error;}
 finally{signal.removeEventListener('abort',cancel);}
}
export function pageRenderSize(viewport:Viewport){
 const {width,height}=viewport;
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<1||height<1||width>20000||height>20000)throw Error('Unsupported PDF page dimensions.');
 const scale=Math.min(2,1500/width,1800/height,Math.sqrt(2_500_000/(width*height)));
 return {scale,width:Math.max(1,Math.floor(width*scale)),height:Math.max(1,Math.floor(height*scale))};
}
/** Draw a page into an off-screen canvas, including while the tab is hidden.
 * PDF.js paces "display" drawing with animation frames, which a hidden tab never
 * delivers. "print" drawing does not use them, so switch to it while hidden.
 */
export async function renderPageOffscreen(page:Pick<PdfPage,'render'>,canvas:HTMLCanvasElement,viewport:Viewport,signal:AbortSignal){
 while(true){
  if(signal.aborted)throw Error('Cancelled.');
  const intent=document.visibilityState==='hidden'?'print':'display';
  const task=page.render({canvas,viewport,annotationMode:1,intent});
  let hidden=false;
  const hide=()=>{if(intent==='display'&&document.visibilityState==='hidden'){hidden=true;task.cancel();}};
  const cancel=()=>task.cancel();
  document.addEventListener('visibilitychange',hide);signal.addEventListener('abort',cancel,{once:true});
  try{await task.promise;return;}
  catch(error){if(!hidden||signal.aborted)throw error;}
  finally{document.removeEventListener('visibilitychange',hide);signal.removeEventListener('abort',cancel);}
 }
}
