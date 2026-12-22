import type {DetectedPaperField} from './paper-field-geometry.ts';
import type {RenderedPdf} from './pdf-renderer.ts';

type Rule={left:number;right:number;y:number;dotted?:boolean};
// Image-only crops lose all PDF paths. Match aligned horizontal rules in a
// bounded thumbnail, rejecting interiors containing printed words or figures.
export function rasterFields(data:Uint8ClampedArray,w:number,h:number,n:number){
 const rules:Rule[]=[];
 for(let y=0;y<h;y++){
  let left=-1,last=-1,ink=0,gaps=0,minGap=10,maxGap=0;
  for(let x=0;x<=w;x++){
   if(x<w&&data[(y*w+x)*4]!<239){
    if(left<0)left=x;
    if(last>=0&&x-last>1){gaps++;minGap=Math.min(minGap,x-last);maxGap=Math.max(maxGap,x-last);}
    last=x;ink++;
   }else if(left>=0&&(x-last>9||x===w)){
    const dotted=gaps>=10&&maxGap-minGap<=2&&ink<(last-left)*.7;
    if(last-left>w*.16&&(dotted||ink>(last-left)*.8))rules.push({left,right:last,y,dotted});
    left=-1;last=-1;ink=0;gaps=0;minGap=10;maxGap=0;
   }
  }
 }
 // Thin diagonals can have just one dark pixel per row. Count their
 // vertical extent as well as dense rows of type. Pale squared paper is OK.
 function clearInterior(left:number,right:number,top:number,bottom:number){
  let marked=0;
  for(let row=top+4;row<bottom-3;row++){
   let dark=0;
   for(let x=left+5;x<right-4;x++)if(data[(row*w+x)*4]!<166)dark++;
   if(dark>5||(dark&&++marked>4))return false;
  }
  return true;
 }
 function hasSide(x:number,top:number,bottom:number){
  let count=0;
  for(let y=top+2;y<bottom-1;y++){
   for(let i=Math.max(x-2,0);i<=Math.min(x+2,w-1);i++){
    if(data[(y*w+i)*4]!<230){count++;break;}
   }
  }
  return count>(bottom-top)*.55;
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
  if(!clearInterior(left,right,top,y))continue;
  // Widely separated borders without side walls are usually dividers.
  if(y-top>w*.09&&!hasSide(left,top,y)&&!hasSide(right,top,y))continue;
  const adjacent=areas.findIndex((a,j)=>aligned(a)&&Math.abs(bottoms[j]!-top)<5);
  if(adjacent>=0)bottoms[adjacent]=y;
  else{areas.push({left,right,y:top});bottoms.push(y);}
 }
 const fields:DetectedPaperField[]=[];
 areas.forEach(({left,right,y},i)=>{
  const height=bottoms[i]!-y;
  if(height<16)return;
  fields.push({type:'text',page:'pdf-'+n,x:(left+2)*100/w,y:(y+2)*100/h,w:(right-left-4)*100/w,h:(height-4)*100/h});
 });
 // Isolated dotted blanks and solid underlines next to a label have no
 // second rule. Require whitespace above and avoid the edges of frames.
 for(const {left,right,y,dotted} of rules){
  const height=Math.round(w*.029),top=y-height;
  if(top<0||y>h*.97||areas.some((a,i)=>y>=a.y-4&&y<=bottoms[i]!+4&&left<a.right&&right>a.left))continue;
  if(!dotted){
   let label=0;
   for(let row=top;row<y;row++)for(let x=Math.max(0,left-36);x<left-4;x++)if(data[(row*w+x)*4]!<145)label++;
   if(label<20)continue;
  }
  if(!clearInterior(left,right,top,y)||hasSide(left,top,y)||hasSide(right,top,y))continue;
  if(fields.some(f=>Math.abs((f.y+f.h)*h/100-y)<5&&Math.abs(f.x*w/100-left)<6))continue;
  fields.push({type:'text',page:'pdf-'+n,x:left*100/w,y:top*100/h,w:(right-left)*100/w,h:height*100/h});
 }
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
