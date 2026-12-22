import type {DetectedPaperField} from './paper-field-geometry.ts';
import type {RenderedPdf} from './pdf-renderer.ts';

type Rule={left:number;right:number;y:number};
// Image-only crops lose all PDF paths. Match aligned horizontal rules in a
// bounded thumbnail, rejecting interiors containing printed words or figures.
export function rasterFields(data:Uint8ClampedArray,w:number,h:number,n:number){
 const rules:Rule[]=[];
 for(let y=0;y<h;y++){
  let left=-1,last=-1,ink=0;
  for(let x=0;x<=w;x++){
   if(x<w&&data[(y*w+x)*4]!<239){
    if(left<0)left=x;
    last=x;ink++;
   }else if(left>=0&&(x-last>4||x===w)){
    if(last-left>w*.24&&ink>(last-left)*.58)rules.push({left,right:last,y});
    left=-1;ink=0;
   }
  }
 }
 const areas:Rule[]=[];
 const bottoms:number[]=[];
 const previous:Rule[]=[];
 for(const rule of rules){
  const {left,right,y}=rule;
  const aligned=(r:Rule)=>Math.abs(r.left-left)<8&&Math.abs(r.right-right)<8;
  const i=previous.findIndex(aligned);
  if(i<0){previous.push(rule);continue;}
  const top=previous[i]!.y;
  previous[i]=rule;
  if(y-top<12)continue;
  let clear=true;
  for(let row=top+4;row<y-3&&clear;row++){
   let dark=0;
   for(let x=left+5;x<right-4;x++)if(data[(row*w+x)*4]!<155)dark++;
   if(dark>5)clear=false;
  }
  if(!clear)continue;
  const adjacent=areas.findIndex((a,j)=>aligned(a)&&Math.abs(bottoms[j]!-top)<5);
  if(adjacent>=0)bottoms[adjacent]=y;
  else{areas.push({left,right,y:top});bottoms.push(y);}
 }
 const fields:DetectedPaperField[]=[];
 areas.forEach(({left,right,y},i)=>{
  const height=bottoms[i]!-y;
  if(height<20)return;
  fields.push({type:'text',page:'pdf-'+n,x:(left+2)*100/w,y:(y+2)*100/h,w:(right-left-4)*100/w,h:(height-4)*100/h});
 });
 return fields;
}

export async function scanImage(page:Awaited<ReturnType<RenderedPdf['getPage']>>,number:number,signal:AbortSignal){
 const size=page.getViewport({scale:1});
 const viewport=page.getViewport({scale:Math.min(1000/size.width,2000/size.height)});
 if(!(viewport.width>0&&viewport.width<=1001&&viewport.height>0&&viewport.height<=2001))throw Error('Invalid scan size');
 const canvas=document.createElement('canvas');
 canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 if(!ctx)throw Error('Canvas unavailable');
 signal.throwIfAborted();
 const render=page.render({canvas,viewport,annotationMode:0});
 const cancel=()=>render.cancel();
 signal.addEventListener('abort',cancel);
 try{
  await render.promise;
  const {width,height}=canvas;
  return rasterFields(ctx.getImageData(0,0,width,height).data,width,height,number);
 }finally{
  signal.removeEventListener('abort',cancel);
  canvas.width=canvas.height=0;
 }
}
