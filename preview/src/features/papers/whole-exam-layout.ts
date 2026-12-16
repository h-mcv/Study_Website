import {isRecord} from '../../data/legacy-snapshot.ts';
import {decodeExamPlan,type ExamPlan} from './exam-generator.ts';

export const PAGE_W=595.28,PAGE_H=841.89;
type Font='sans'|'serif'|'mono';
type Block=
 | {kind:'text';x:number;y:number;w:number;h:number;size:number;text:string;font:Font;bold:boolean;italic:boolean;align:'left'|'center'|'right'}
 | {kind:'line';x:number;y:number;x2:number;y2:number;weight:number}
 | {kind:'rect'|'ellipse';x:number;y:number;w:number;h:number;weight:number;fill:boolean}
 | {kind:'rules';x:number;y:number;w:number;count:number;step:number;weight:number}
 | {kind:'path';points:number[][];weight:number;closed:boolean;fill:boolean};
export type LayoutPage={questions:string[];blocks:Block[]};
export type WholeExam={plan:ExamPlan;paper:LayoutPage[];scheme:LayoutPage[]};
const num=(n:unknown,min:number,max:number):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
const box=(x:unknown,y:unknown,w:unknown,h:unknown)=>num(x,12,PAGE_W-12)&&num(y,28,PAGE_H-25)&&num(w,1,PAGE_W-12-x)&&num(h,1,PAGE_H-25-y);
function block(v:unknown):Block|undefined{
 if(!isRecord(v))return;
 const weight=num(v.weight,.2,3)?v.weight:.6;
 if(v.kind==='text'){
  if(!box(v.x,v.y,v.w,v.h)||!num(v.size,7,32)||typeof v.text!=='string'||!v.text.trim()||v.text.length>6000||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v.text))return;
  return {kind:'text',x:v.x as number,y:v.y as number,w:v.w as number,h:v.h as number,size:v.size,text:v.text,font:v.font==='serif'||v.font==='mono'?v.font:'sans',bold:v.bold===true,italic:v.italic===true,align:v.align==='center'||v.align==='right'?v.align:'left'};
 }
 if(v.kind==='line'&&num(v.x,12,PAGE_W-12)&&num(v.x2,12,PAGE_W-12)&&num(v.y,28,PAGE_H-25)&&num(v.y2,28,PAGE_H-25))return {kind:'line',x:v.x,y:v.y,x2:v.x2,y2:v.y2,weight};
 if((v.kind==='rect'||v.kind==='ellipse')&&box(v.x,v.y,v.w,v.h))return {kind:v.kind,x:v.x as number,y:v.y as number,w:v.w as number,h:v.h as number,weight,fill:v.fill===true};
 if(v.kind==='rules'&&num(v.x,12,PAGE_W-12)&&num(v.y,28,PAGE_H-25)&&num(v.w,1,PAGE_W-12-v.x)&&num(v.count,1,50)&&Number.isInteger(v.count)&&num(v.step,6,40)&&v.y+(v.count-1)*v.step<=PAGE_H-25)return {kind:'rules',x:v.x,y:v.y,w:v.w,count:v.count,step:v.step,weight};
 if(v.kind==='path'&&Array.isArray(v.points)&&v.points.length>=2&&v.points.length<=200){
  const points:number[][]=[];
  for(const p of v.points){if(!Array.isArray(p)||p.length!==2||!num(p[0],12,PAGE_W-12)||!num(p[1],28,PAGE_H-25))return;points.push([p[0],p[1]]);}
  return {kind:'path',points,weight,closed:v.closed===true,fill:v.fill===true};
 }
}
export function decodeWholeExam(v:unknown):WholeExam|undefined{
 if(!isRecord(v))return;
 const plan=decodeExamPlan(v.plan);if(!plan)return;
 const ids=new Set(plan.sections.flatMap(s=>s.questions.map(q=>q.id)));
 function pages(raw:unknown):LayoutPage[]|undefined{
  if(!Array.isArray(raw)||raw.length<2||raw.length>80)return;
  const seen=new Set<string>(),out:LayoutPage[]=[];let total=0;
  for(const [index,p] of raw.entries()){
   if(!isRecord(p)||!Array.isArray(p.questions)||!p.questions.every(id=>typeof id==='string'&&ids.has(id))||!Array.isArray(p.blocks)||!p.blocks.length||p.blocks.length>250)return;
   if(index===0&&p.questions.length)return;
   const blocks:Block[]=[];
   for(const b of p.blocks){const decoded=block(b);if(!decoded)return;blocks.push(decoded);}
   if(!blocks.some(b=>b.kind==='text'))return;
   if((total+=blocks.length)>5000)return;
   for(const id of p.questions as string[])seen.add(id);
   out.push({questions:p.questions as string[],blocks});
  }
  if(seen.size!==ids.size)return;
  return out;
 }
 const paper=pages(v.paper),scheme=pages(v.scheme);
 if(!paper||!scheme)return;
 return {plan,paper,scheme};
}
const n=(x:number)=>x.toFixed(2);
const y=(v:number)=>PAGE_H-v;
const hex=(s:string)=>Array.from(s,c=>c.charCodeAt(0).toString(16).padStart(2,'0')).join('');
const ascii=(s:string)=>Array.from(s).every(c=>{const code=c.charCodeAt(0);return code>=32&&code<=126||code>=160&&code<=255;});
const families:Record<Font,string>={sans:'Arial',serif:'Times New Roman',mono:'Courier New'};
const fonts=['Helvetica','Helvetica-Bold','Helvetica-Oblique','Helvetica-BoldOblique','Times-Roman','Times-Bold','Times-Italic','Times-BoldItalic','Courier','Courier-Bold','Courier-Oblique','Courier-BoldOblique'];
type Image={name:string;data:string;width:number;height:number};
export function renderWholeExamPdf(pages:readonly LayoutPage[],scheme:boolean):Blob{
 const canvas=document.createElement('canvas'),context=canvas.getContext('2d');
 if(!context)throw Error('Document rendering is unavailable.');
 const ctx=context;
 const objects:string[]=['',''];const add=(value:string)=>{objects.push(value);return objects.length;};
 const fontRefs=fonts.map((font,i)=>'/F'+(i+1)+' '+add('<< /Type /Font /Subtype /Type1 /BaseFont /'+font+' /Encoding /WinAnsiEncoding >>')+' 0 R').join(' ');
 const pageIds:number[]=[];
 for(const [pageIndex,page] of pages.entries()){
  const commands:string[]=[],images:Image[]=[];
  function fontIndex(b:Extract<Block,{kind:'text'}>){return (b.font==='serif'?4:b.font==='mono'?8:0)+(b.bold?1:0)+(b.italic?2:0)+1;}
  function setFont(b:Extract<Block,{kind:'text'}>){ctx.font=(b.italic?'italic ':'')+(b.bold?'bold ':'')+b.size+'px '+families[b.font];}
  function width(s:string,b:Extract<Block,{kind:'text'}>){setFont(b);return ctx.measureText(s).width;}
  function draw(s:string,x:number,baseline:number,b:Extract<Block,{kind:'text'}>){
   if(!s)return;
   if(ascii(s)){commands.push('BT /F'+fontIndex(b)+' '+n(b.size)+' Tf 1 0 0 1 '+n(x)+' '+n(y(baseline))+' Tm <'+hex(s)+'> Tj ET');return;}
   const scale=3,w=Math.ceil(width(s,b)+4),h=Math.ceil(b.size*1.6);
   canvas.width=w*scale;canvas.height=h*scale;ctx.scale(scale,scale);ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.fillStyle='#000';setFont(b);ctx.textBaseline='alphabetic';ctx.fillText(s,1,b.size);
   const name='Im'+(images.length+1),data=hex(atob(canvas.toDataURL('image/jpeg',.97).split(',')[1]!))+'>';
   images.push({name,data,width:canvas.width,height:canvas.height});
   commands.push('q '+n(w)+' 0 0 '+n(h)+' '+n(x-1)+' '+n(y(baseline)-h+b.size)+' cm /'+name+' Do Q');
  }
  function text(b:Extract<Block,{kind:'text'}>){
   const lines:string[]=[];
   for(const para of b.text.split(/\r?\n/)){
    let current='';
    for(const word of para.split(/\s+/).filter(Boolean)){
     if(width(word,b)>b.w+1)throw Error('A generated text block is too narrow for its content.');
     if(current&&width(current+' '+word,b)>b.w){lines.push(current);current=word;}else current+=(current?' ':'')+word;
    }
    lines.push(current);
   }
   const leading=b.size*1.2;
   if(lines.length*leading>b.h+1)throw Error('A generated text block overflows its allocated height.');
   for(const [i,s] of lines.entries()){
    const offset=b.align==='center'?(b.w-width(s,b))/2:b.align==='right'?b.w-width(s,b):0;
    draw(s,b.x+Math.max(0,offset),b.y+b.size+i*leading,b);
   }
  }
  // Mandatory provenance, outside the model-controlled layout area.
  if(pageIndex===0)commands.push('BT /F2 10 Tf 1 0 0 1 18 '+n(y(19))+' Tm <'+hex(scheme?'AI MARKING SCHEME - PRACTICE ONLY':'AI PAPER - PRACTICE ONLY')+'> Tj ET');
  for(const b of page.blocks){
   if(b.kind==='text'){text(b);continue;}
   commands.push(n(b.weight)+' w 0 G 0 g');
   if(b.kind==='line')commands.push(n(b.x)+' '+n(y(b.y))+' m '+n(b.x2)+' '+n(y(b.y2))+' l S');
   else if(b.kind==='rect')commands.push(n(b.x)+' '+n(y(b.y+b.h))+' '+n(b.w)+' '+n(b.h)+' re '+(b.fill?'B':'S'));
   else if(b.kind==='ellipse'){
    const cx=b.x+b.w/2,cy=y(b.y+b.h/2),rx=b.w/2,ry=b.h/2,k=.55228475;
    commands.push(n(cx+rx)+' '+n(cy)+' m '+[[cx+rx,cy+k*ry,cx+k*rx,cy+ry,cx,cy+ry],[cx-k*rx,cy+ry,cx-rx,cy+k*ry,cx-rx,cy],[cx-rx,cy-k*ry,cx-k*rx,cy-ry,cx,cy-ry],[cx+k*rx,cy-ry,cx+rx,cy-k*ry,cx+rx,cy]].map(a=>a.map(n).join(' ')+' c').join(' ')+' '+(b.fill?'B':'S'));
   }else if(b.kind==='rules'){for(let i=0;i<b.count;i++){const yy=n(y(b.y+i*b.step));commands.push(n(b.x)+' '+yy+' m '+n(b.x+b.w)+' '+yy+' l S');}}
   else if(b.kind==='path')commands.push(b.points.map((p,i)=>n(p[0]!)+' '+n(y(p[1]!))+(i?' l':' m')).join(' ')+(b.closed?' h':'')+(b.fill?' B':' S'));
  }
  commands.push('BT /F1 8 Tf 1 0 0 1 284 15 Tm <'+hex(String(pageIndex+1))+'> Tj ET');
  const xobjects=images.map(im=>'/'+im.name+' '+add('<< /Type /XObject /Subtype /Image /Width '+im.width+' /Height '+im.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length '+im.data.length+' >>\nstream\n'+im.data+'\nendstream')+' 0 R').join(' ');
  const stream=commands.join('\n'),ref=add('<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream');
  pageIds.push(add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+PAGE_W+' '+PAGE_H+'] /Resources << /Font << '+fontRefs+' >> /XObject << '+xobjects+' >> >> /Contents '+ref+' 0 R >>'));
 }
 objects[0]='<< /Type /Catalog /Pages 2 0 R >>';objects[1]='<< /Type /Pages /Count '+pageIds.length+' /Kids ['+pageIds.map(id=>id+' 0 R').join(' ')+'] >>';
 let pdf='%PDF-1.4\n';const offsets:number[]=[];
 for(const [i,obj] of objects.entries()){offsets.push(pdf.length);pdf+=(i+1)+' 0 obj\n'+obj+'\nendobj\n';}
 const xref=pdf.length;pdf+='xref\n0 '+(offsets.length+1)+'\n0000000000 65535 f \n'+offsets.map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+(offsets.length+1)+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
 return new Blob([pdf],{type:'application/pdf'});
}
