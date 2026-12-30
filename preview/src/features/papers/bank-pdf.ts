// Cuts questions out of the original SEC papers in the browser. The cut keeps
// the paper's own text and drawings, so it stays sharp on screen and in print.
import {degrees,PDFDocument,StandardFonts,rgb,type PDFEmbeddedPage,type PDFPage} from 'pdf-lib';
import {getPdfOperatorCodes,openPdfData,readPdfResponse} from './pdf-renderer.ts';
import {scanSourcePage} from './scan-source-page.ts';
import {HEIGHT,MARGIN,WIDTH,layout,span,type Size} from './bank-layout.ts';
import {validPath,validRegion,type Region} from './topic-data.ts';
import type {DetectedPaperField} from './paper-field-geometry.ts';

// Positions in the bank were measured on these exact files.
const revision='c9ed61432a5d7e3eb8fe5766929b6cdce3e64f64';
const sources=['https://cdn.jsdelivr.net/gh/h-mcv/sec-exam-papers-public@'+revision+'/',
 // The CDN sometimes refuses a file it has not cached yet.
 'https://raw.githubusercontent.com/h-mcv/sec-exam-papers-public/'+revision+'/'];
export const sourceUrl=(path:string,mirror=false)=>sources[mirror?1:0]+path;

const papers=new Map<string,Promise<Uint8Array>>();
async function download(path:string){
 for(const [index,base] of sources.entries()){
  try{
   const response=await fetch(base+path,{credentials:'omit',signal:AbortSignal.timeout(60000)});
   if(response.ok)return await readPdfResponse(response);
  }catch(error){if(index===sources.length-1)throw error;}
 }
 throw Error('The paper could not be downloaded.');
}
/** Whole papers are a few megabytes and many questions share one, so the last
 * few are kept. A cancelled caller does not cancel the download for others. */
export async function sourceBytes(path:string,signal:AbortSignal):Promise<Uint8Array>{
 if(!validPath(path))throw Error('Unknown paper');
 signal.throwIfAborted();
 let job=papers.get(path);
 papers.delete(path);
 if(!job){
  job=download(path);
  const own=job;
  own.catch(()=>{if(papers.get(path)===own)papers.delete(path);});
 }
 papers.set(path,job);
 if(papers.size>12)papers.delete(papers.keys().next().value!);
 let stop=()=>{};
 const cancelled=new Promise<never>((_,reject)=>{stop=()=>reject(signal.reason);signal.addEventListener('abort',stop,{once:true});});
 try{return await Promise.race([job,cancelled]);}
 finally{signal.removeEventListener('abort',stop);}
}
export const forgetSources=()=>papers.clear();

export type Block={path:string;regions:readonly Region[];label?:string;answer?:number};
export type Placed={block:number;path:string;region:Region;page:number;left:number;top:number;width:number;height:number};
// A page may be stored sideways. Regions are measured on the page as displayed.
function cropBox(page:PDFPage,[,x0,y0,x1,y1]:Region){
 const box=page.getCropBox(),angle=((page.getRotation().angle%360)+360)%360;
 const w=box.width,h=box.height,side=angle===90||angle===270;
 const dw=side?h:w,dh=side?w:h;
 const u0=x0!/100*dw,u1=x1!/100*dw,v0=y0!/100*dh,v1=y1!/100*dh;
 const [xa,xb,ya,yb]=angle===90?[v0,v1,u0,u1]:angle===180?[w-u1,w-u0,v0,v1]:angle===270?[w-v1,w-v0,h-u1,h-u0]:[u0,u1,h-v1,h-v0];
 return {angle,size:{width:u1-u0,height:v1-v0},box:{left:box.x+xa,right:box.x+xb,bottom:box.y+ya,top:box.y+yb}};
}

/** One PDF holding every block in order. `a4` keeps full pages for printing;
 * otherwise each page ends where its content does. */
export async function compose(blocks:readonly Block[],signal:AbortSignal,{a4=false,progress}:{a4?:boolean;progress?:(done:number,total:number)=>void}={}){
 if(!blocks.length||blocks.some(b=>!b.regions.length||!b.regions.every(validRegion)))throw Error('That question could not be read.');
 const output=await PDFDocument.create();
 const font=await output.embedFont(StandardFonts.HelveticaBold);
 const paths=[...new Set(blocks.map(b=>b.path))],bytes=new Map<string,Uint8Array>();
 const stop=new AbortController(),active=AbortSignal.any([signal,stop.signal]);
 let next=0,done=0;
 // Several papers at once, and one failed download stops the rest.
 await Promise.all(Array.from({length:Math.min(4,paths.length)},async()=>{
  for(let path=paths[next++];path&&!stop.signal.aborted;path=paths[next++]){
   try{
    bytes.set(path,await sourceBytes(path,active).catch(()=>{active.throwIfAborted();return sourceBytes(path!,active);}));
    if(!stop.signal.aborted)progress?.(++done,paths.length);
   }catch(error){
    stop.abort();signal.throwIfAborted();
    throw Error('Cannot load '+(blocks.find(b=>b.path===path)?.label??'this paper')+'. Check your connection and try again.',{cause:error});
   }
  }
 }));
 type Cut={embedded:PDFEmbeddedPage;angle:number;size:Size};
 const cuts:Cut[][]=blocks.map(()=>[]);
 for(const path of paths){
  signal.throwIfAborted();
  const source=await PDFDocument.load(bytes.get(path)!,{updateMetadata:false});
  const wanted=blocks.flatMap((b,block)=>b.path===path?b.regions.map((region,i)=>({block,i,region})):[]);
  const pages=wanted.map(w=>{
   if(w.region[0]!>source.getPageCount())throw Error('That question is outside its paper.');
   return source.getPage(w.region[0]!-1);
  });
  const boxes=wanted.map((w,i)=>cropBox(pages[i]!,w.region));
  // One call per paper, so its fonts and pictures are stored once.
  const embedded=await output.embedPages(pages,boxes.map(b=>b.box));
  wanted.forEach((w,i)=>{cuts[w.block]![w.i]={embedded:embedded[i]!,angle:boxes[i]!.angle,size:{...boxes[i]!.size,span:span(w.region)}};});
 }
 const plan=layout(blocks.map((b,i)=>({sizes:cuts[i]!.map(c=>c.size),label:!!b.label&&a4,answer:b.answer??0})));
 const pages=plan.heights.map(height=>output.addPage([WIDTH,a4?HEIGHT:Math.min(HEIGHT,height)]));
 const placed:Placed[]=[];
 for(const item of plan.items){
  const page=pages[item.page]!,cut=cuts[item.block]![item.region]!,scale=item.scale;
  const bottom=page.getHeight()-item.top-item.height,{left,width,height}=item;
  const at=cut.angle===90?{x:left,y:bottom+height}:cut.angle===180?{x:left+width,y:bottom+height}:cut.angle===270?{x:left+width,y:bottom}:{x:left,y:bottom};
  page.drawPage(cut.embedded,{...at,xScale:scale,yScale:scale,...(cut.angle?{rotate:degrees(-cut.angle)}:{})});
  placed.push({block:item.block,path:blocks[item.block]!.path,region:blocks[item.block]!.regions[item.region]!,page:item.page+1,left,top:item.top,width,height});
 }
 for(const label of plan.labels){
  const page=pages[label.page]!;
  // The standard PDF font covers Western European letters only.
  const text=blocks[label.block]!.label!.replace(/[^\x20-\x7e\xa0-\xff]/g,'-');
  page.drawText(text,{x:MARGIN,y:page.getHeight()-label.top-11,size:10,font,color:rgb(.05,.3,.34)});
 }
 const answers:DetectedPaperField[]=[];
 for(const box of plan.answers){
  const page=pages[box.page]!,total=page.getHeight();
  page.drawRectangle({x:MARGIN+10,y:total-box.top-box.height+8,width:WIDTH-2*MARGIN-20,height:box.height-12,borderWidth:0.8,borderColor:rgb(.55,.58,.64)});
  answers.push({type:'text',page:'pdf-'+(box.page+1),x:100*(MARGIN+12)/WIDTH,y:100*(box.top+6)/total,w:100*(WIDTH-2*MARGIN-24)/WIDTH,h:100*(box.height-16)/total});
 }
 await output.flush();
 return {document:output,placed,answers,pageHeights:pages.map(p=>p.getHeight())};
}

/** Move a paper's answer lines and boxes to where its cut now sits. */
export function placeFields(placed:readonly Placed[],pageHeights:readonly number[],fields:(path:string,page:number)=>readonly DetectedPaperField[]):DetectedPaperField[]{
 return placed.flatMap(at=>{
  const [page,x0,y0,x1,y1]=at.region as number[];
  const total=pageHeights[at.page-1]!;
  return fields(at.path,page!).flatMap(f=>{
   const left=Math.max(f.x,x0!),right=Math.min(f.x+f.w,x1!),top=Math.max(f.y,y0!),bottom=Math.min(f.y+f.h,y1!);
   // A field mostly outside the cut belongs to a neighbouring question.
   if(right<=left||bottom<=top||(right-left)*(bottom-top)<.6*f.w*f.h)return [];
   const height=bottom-top;
   return [{...f,page:'pdf-'+at.page,
    x:(at.left+(left-x0!)/(x1!-x0!)*at.width)/WIDTH*100,
    y:(at.top+(top-y0!)/(y1!-y0!)*at.height)/total*100,
    w:(right-left)/(x1!-x0!)*at.width/WIDTH*100,
    h:height/(y1!-y0!)*at.height/total*100,
    ...(f.lh===undefined?{}:{lh:Math.min(100,f.lh*f.h/height)})}];
  });
 });
}

/** Read the printed answer spaces from the original pages. A page that cannot
 * be read simply has none. */
export async function scanFields(blocks:readonly Block[],signal:AbortSignal){
 const found=new Map<string,DetectedPaperField[]>();
 const paths=[...new Set(blocks.map(b=>b.path))];
 for(const path of paths){
  signal.throwIfAborted();
  const pages=[...new Set(blocks.filter(b=>b.path===path).flatMap(b=>b.regions.map(r=>r[0]!)))];
  try{
   const operators=await getPdfOperatorCodes();
   // The reader takes ownership of the bytes it is given.
   const pdf=await openPdfData((await sourceBytes(path,signal)).slice(),signal);
   try{
    for(const number of pages){
     signal.throwIfAborted();
     try{
      const page=await pdf.getPage(number);
      found.set(path+'#'+number,await scanSourcePage(page,operators,number,signal,path));
      page.cleanup();
     }catch{signal.throwIfAborted();}
    }
   }finally{await pdf.destroy().catch(()=>{});}
  }catch{signal.throwIfAborted();}
 }
 return (path:string,page:number)=>found.get(path+'#'+page)??[];
}
