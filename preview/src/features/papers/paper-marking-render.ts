/** Browser side of paper marking: read PDF text and draw the pages of one
 * question, with the student's writing, within the AI image budget. */
import type {RenderedPdf} from './pdf-renderer';
import {linesFromItems,regionSlices,type Region,type TextLine} from './paper-segments';
import {readablePaperInk,type PaperDraft} from './paper-workspace';
import {MAX_STUDY_AI_IMAGE_BASE64,type StudyAiImage} from '../../data/study-ai-json';
import type {ImageMaker,MarkUnit} from './paper-marking';

const maxTextPages=160;
export async function readPdfLines(pdf:RenderedPdf,signal:AbortSignal):Promise<TextLine[]>{
 if(pdf.numPages>maxTextPages)throw Error('This document is too long to split into questions. Choose pages instead.');
 const lines:TextLine[]=[];
 for(let number=1;number<=pdf.numPages;number++){
  signal.throwIfAborted();
  const page=await pdf.getPage(number);
  const content=await page.getTextContent();
  lines.push(...linesFromItems(number,content.items,page.getViewport({scale:1})));
  page.cleanup();
 }
 return lines;
}

/** Greyscale JPEG no longer than `limit`, or null when it would be unreadable.
 * A smaller sharp page reads better than a full-size blurred one. */
export function encodeWithin(canvas:HTMLCanvasElement,limit:number,minimumWidth=440):string|null{
 for(const scale of [1,.8,.65,.52,.42]){
  const width=Math.round(canvas.width*scale);
  if(width<minimumWidth&&scale!==1)break;
  const small=document.createElement('canvas');
  small.width=width;small.height=Math.max(1,Math.round(canvas.height*width/canvas.width));
  const draw=small.getContext('2d')!;
  draw.drawImage(canvas,0,0,small.width,small.height);
  // Colour carries no marking information here and costs space.
  const pixels=draw.getImageData(0,0,small.width,small.height),rgba=pixels.data;
  for(let i=0;i<rgba.length;i+=4)rgba[i]=rgba[i+1]=rgba[i+2]=(rgba[i]!*3+rgba[i+1]!*6+rgba[i+2]!)/10;
  draw.putImageData(pixels,0,0);
  for(const quality of [.75,.55,.38,.25]){
   const encoded=small.toDataURL('image/jpeg',quality).split(',')[1];
   if(encoded&&encoded.length<=limit)return encoded;
  }
 }
 return null;
}

type Slice={page:string;pdfPage:number|null;top:number;bottom:number};
/** Writing placed over a page, clipped to the slice being drawn. */
function drawWriting(ctx:CanvasRenderingContext2D,draft:PaperDraft,slice:Slice,y:number,width:number,pageHeight:number){
 ctx.save();ctx.beginPath();ctx.rect(0,y,width,pageHeight*(slice.bottom-slice.top));ctx.clip();
 const originY=y-pageHeight*slice.top;
 for(const stroke of readablePaperInk(draft,slice.page)){
  ctx.beginPath();ctx.strokeStyle=stroke.color;ctx.lineWidth=stroke.width*width/500;
  stroke.points.forEach(([px,py])=>ctx.lineTo(px*width/100,originY+py*pageHeight/100));ctx.stroke();
 }
 const size=Math.max(11,Math.round(width*.019));
 ctx.font=size+'px sans-serif';ctx.fillStyle='#1b3fb5';ctx.textBaseline='top';
 for(const box of draft.data.boxes){
  if(box.page!==slice.page||typeof box.x!=='number'||typeof box.y!=='number')continue;
  const left=box.x*width/100;let top=originY+box.y*pageHeight/100;
  if(box.value===true){ctx.fillText('\u2713',left,top);continue;}
  if(typeof box.value!=='string'||!box.value.trim())continue;
  const room=Math.max(width*.15,(typeof box.w==='number'?box.w:40)*width/100);
  for(const paragraph of box.value.split('\n')){
   let line='';
   for(const word of paragraph.split(' ')){
    const next=line?line+' '+word:word;
    if(line&&ctx.measureText(next).width>room){ctx.fillText(line,left,top);top+=size*1.2;line=word;}else line=next;
   }
   ctx.fillText(line,left,top);top+=size*1.2;
  }
 }
 ctx.restore();
}

async function drawSlices(pdf:RenderedPdf,slices:readonly Slice[],draft:PaperDraft|null,signal:AbortSignal){
 const pages=new Map<number,Awaited<ReturnType<RenderedPdf['getPage']>>>();
 const ratios:number[]=[];
 for(const slice of slices){
  if(slice.pdfPage===null){ratios.push(1.414);continue;}
  const page=pages.get(slice.pdfPage)??await pdf.getPage(slice.pdfPage);pages.set(slice.pdfPage,page);
  const view=page.getViewport({scale:1});ratios.push(view.height/view.width);
 }
 const tall=slices.reduce((sum,s,i)=>sum+ratios[i]!*(s.bottom-s.top),0);
 const width=Math.min(1000,Math.floor(4600/tall));
 if(width<460)return null;
 const canvas=document.createElement('canvas');
 canvas.width=width;canvas.height=Math.ceil(tall*width)+slices.length*4;
 const ctx=canvas.getContext('2d')!;ctx.fillStyle='white';ctx.fillRect(0,0,width,canvas.height);
 let y=0;
 for(const [i,slice] of slices.entries()){
  signal.throwIfAborted();
  const full=Math.ceil(ratios[i]!*width),height=Math.ceil(full*(slice.bottom-slice.top));
  if(slice.pdfPage!==null){
   const page=pages.get(slice.pdfPage)!;
   const part=document.createElement('canvas');part.width=width;part.height=full;
   await page.render({canvas:part,viewport:page.getViewport({scale:width/page.getViewport({scale:1}).width}),annotationMode:0}).promise;
   ctx.drawImage(part,0,Math.floor(full*slice.top),width,height,0,y,width,height);
  }
  if(draft)drawWriting(ctx,draft,slice,y,width,full);
  y+=height;
  ctx.fillStyle='#777';ctx.fillRect(0,y,width,2);y+=4;
 }
 return canvas;
}

const regionPages=(region:Region|null,pageCount:number):Slice[]=>region?regionSlices(region,pageCount).map(s=>({page:'pdf-'+s.page,pdfPage:s.page,top:s.top,bottom:s.bottom})):[];

export function createUnitImages(paper:RenderedPdf,scheme:RenderedPdf,draft:()=>PaperDraft|null):ImageMaker{
 return async(unit:MarkUnit,signal:AbortSignal)=>{
  const list:StudyAiImage[]=[],order:string[]=[];
  const current=draft();
  const written=regionPages(unit.paperRegion,paper.numPages);
  // Writing on added pages belongs to this question too.
  const added=[...new Set([...unit.answers.boxes,...unit.answers.strokes].map(a=>a.page))].filter(page=>page.startsWith('blank-'));
  const slices=[...written,...added.map(page=>({page,pdfPage:null,top:0,bottom:1}))];
  const handwritten=unit.answers.strokes.length>0||unit.answers.boxes.some(b=>b.value===true);
  if(slices.length&&(handwritten||slices.length<=4)){
   const canvas=await drawSlices(paper,slices,current,signal);
   const data=canvas&&encodeWithin(canvas,MAX_STUDY_AI_IMAGE_BASE64*.6);
   if(data){list.push({mimeType:'image/jpeg',data});order.push('paper with the student\'s writing');}
   else if(handwritten)throw Error('This question covers too many pages to send the handwriting. Mark fewer pages at a time.');
  }
  const marking=regionPages(unit.schemeRegion,scheme.numPages);
  if(marking.length&&marking.length<=4){
   const canvas=await drawSlices(scheme,marking,null,signal);
   const data=canvas&&encodeWithin(canvas,MAX_STUDY_AI_IMAGE_BASE64-(list[0]?.data.length??0));
   if(data){list.push({mimeType:'image/jpeg',data});order.push('marking scheme');}
  }
  return {list,order};
 };
}
