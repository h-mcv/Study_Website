import {isRecord} from '../../data/legacy-snapshot.ts';

export type LayoutText={type:'text';x:number;y:number;width:number;height:number;size:number;text:string;font:'sans'|'serif'|'mono';bold?:boolean;italic?:boolean;align?:'left'|'center'|'right'};
export type LayoutLine={type:'line';x:number;y:number;x2:number;y2:number;weight:number;gray?:number};
export type LayoutBox={type:'rect';x:number;y:number;width:number;height:number;weight:number;gray?:number;fill?:number};
export type LayoutEllipse={type:'ellipse';x:number;y:number;width:number;height:number;weight:number;gray?:number;fill?:number};
export type LayoutBlock=LayoutText|LayoutLine|LayoutBox|LayoutEllipse;
export type LayoutPage={width:number;height:number;blocks:LayoutBlock[]};
export type WholeExam={paper:LayoutPage[];scheme:LayoutPage[];minutes:number;total:number;questions:{id:string;marks:number;parts:{id:string;marks:number}[]}[];sections:{choose:number;ids:string[]}[]};
const num=(v:unknown,lo:number,hi:number):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=lo&&v<=hi;
const int=(v:unknown,lo:number,hi:number):v is number=>num(v,lo,hi)&&Number.isInteger(v);
const str=(v:unknown,n:number):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=n;
function pages(value:unknown):LayoutPage[]|undefined{
 if(!Array.isArray(value)||!value.length||value.length>60)return;
 const out:LayoutPage[]=[];let count=0;
 for(const p of value){
  if(!isRecord(p)||!num(p.width,400,900)||!num(p.height,500,1200)||!Array.isArray(p.blocks)||!p.blocks.length||p.blocks.length>600)return;
  count+=p.blocks.length;if(count>10000)return;
  const blocks:LayoutBlock[]=[];
  for(const b of p.blocks){
   if(!isRecord(b)||!num(b.x,0,p.width)||!num(b.y,0,p.height))return;
   if(b.type==='line'){
    if(!num(b.x2,0,p.width)||!num(b.y2,0,p.height)||!num(b.weight,0.2,5)||b.gray!==undefined&&!num(b.gray,0,1))return;
    blocks.push({type:'line',x:b.x,y:b.y,x2:b.x2,y2:b.y2,weight:b.weight,...(typeof b.gray==='number'?{gray:b.gray}:{})});continue;
   }
   if(!num(b.width,1,p.width-b.x)||!num(b.height,1,p.height-b.y))return;
   const box={x:b.x,y:b.y,width:b.width,height:b.height};
   if(b.type==='text'){
    if(!str(b.text,12000)||!num(b.size,7,48)||!(b.font==='sans'||b.font==='serif'||b.font==='mono')||b.bold!==undefined&&typeof b.bold!=='boolean'||b.italic!==undefined&&typeof b.italic!=='boolean'||b.align!==undefined&&b.align!=='left'&&b.align!=='center'&&b.align!=='right')return;
    blocks.push({type:'text',...box,text:b.text,size:b.size,font:b.font,...(typeof b.bold==='boolean'?{bold:b.bold}:{}),...(typeof b.italic==='boolean'?{italic:b.italic}:{}),...(b.align==='left'||b.align==='center'||b.align==='right'?{align:b.align}:{})});continue;
   }
   if((b.type==='rect'||b.type==='ellipse')&&num(b.weight,0.2,5)&&(b.gray===undefined||num(b.gray,0,1))&&(b.fill===undefined||num(b.fill,0,1))){
    blocks.push({type:b.type,...box,weight:b.weight,...(typeof b.gray==='number'?{gray:b.gray}:{}),...(typeof b.fill==='number'?{fill:b.fill}:{})});continue;
   }
   return;
  }
  out.push({width:p.width,height:p.height,blocks});
 }
 return out;
}
export function decodeWholeExam(v:unknown):WholeExam|undefined{
 if(!isRecord(v)||!int(v.minutes,15,360)||!int(v.total,1,1000)||!Array.isArray(v.questions)||!v.questions.length||v.questions.length>60||!Array.isArray(v.sections)||!v.sections.length||v.sections.length>12)return;
 const paper=pages(v.paper),scheme=pages(v.scheme);if(!paper||!scheme)return;
 const questions:WholeExam['questions']=[],ids=new Set<string>();
 for(const q of v.questions){
  if(!isRecord(q)||!str(q.id,50)||ids.has(q.id)||!int(q.marks,1,400)||!Array.isArray(q.parts)||!q.parts.length||q.parts.length>40)return;
  const parts:WholeExam['questions'][number]['parts']=[],partIds=new Set<string>();let sum=0;
  for(const p of q.parts){
   if(!isRecord(p)||!str(p.id,50)||partIds.has(p.id)||!int(p.marks,1,q.marks))return;
   partIds.add(p.id);sum+=p.marks;parts.push({id:p.id,marks:p.marks});
  }
  if(sum!==q.marks)return;ids.add(q.id);questions.push({id:q.id,marks:q.marks,parts});
 }
 const sections:WholeExam['sections']=[],assigned=new Set<string>();let total=0;
 for(const s of v.sections){
  if(!isRecord(s)||!Array.isArray(s.ids)||!s.ids.length||!int(s.choose,1,s.ids.length))return;
  const group:string[]=[];const marks:number[]=[];
  for(const id of s.ids){if(typeof id!=='string'||assigned.has(id)||!ids.has(id))return;assigned.add(id);group.push(id);marks.push(questions.find(q=>q.id===id)!.marks);}
  if(s.choose!==group.length&&marks.some(m=>m!==marks[0]))return;
  total+=s.choose===group.length?marks.reduce((a,b)=>a+b,0):s.choose*marks[0]!;
  sections.push({choose:s.choose,ids:group});
 }
 if(total!==v.total||assigned.size!==ids.size)return;
 return {paper,scheme,minutes:v.minutes,total:v.total,questions,sections};
}
export function layoutTextRows(text:string,width:number,measure:(t:string)=>number){
 const result:string[]=[];
 for(const p of text.split(/\r?\n/)){
  let line='';
  for(const word of p.split(/\s+/).filter(Boolean)){
   if(measure(word)>width){if(line){result.push(line);line='';}for(const c of word){if(line&&measure(line+c)>width){result.push(line);line='';}line+=c;}}
   else if(line&&measure(line+' '+word)>width){result.push(line);line=word;}else line+=(line?' ':'')+word;
  }
  result.push(line);
 }
 return result;
}

export function layoutFont(b:LayoutText){
 return (b.italic?'italic ':'')+(b.bold?'bold ':'')+b.size+'px '+(b.font==='serif'?'Times New Roman, serif':b.font==='mono'?'Courier New, monospace':'Arial, sans-serif');
}
type TextBounds={left:number;right:number;top:number;bottom:number;index:number};
/** Use exactly the renderer's wrapping and font measurement before spending
 * a review request. Text overlapping a table border is not inferred solely
 * from the table's outer rectangle: check actual text-to-text ink bounds. */
export function inspectWholeExamLayout(exam:WholeExam,measure:(block:LayoutText,text:string)=>number):string[]{
 const issues:string[]=[];
 for(const [kind,pages] of [['Paper',exam.paper],['Marking scheme',exam.scheme]] as const){
  for(const [pi,page] of pages.entries()){
   const bounds:TextBounds[]=[];
   for(const [bi,b] of page.blocks.entries()){
    if(issues.length>=20)return issues;
    const label=kind+' page '+(pi+1)+', block '+(bi+1);
    if(pi===0&&(b.y<22||b.type==='line'&&b.y2<22))issues.push(label+' crosses the reserved AI cover heading. Move it below 22 points.');
    if(b.type!=='text')continue;
    const rows=layoutTextRows(b.text,b.width,t=>measure(b,t)),leading=b.size*1.16;
    if(rows.length*leading>b.height+1||rows.some(row=>measure(b,row)>b.width+.1)){
     issues.push(label+' text does not fit: '+rows.length+' lines require '+Math.ceil(rows.length*leading)+'pt height (provided '+Math.floor(b.height)+'pt). Reposition or enlarge the block, keeping type readable.');
     continue;
    }
    for(const [ri,row] of rows.entries()){
     if(!row.trim())continue;
     const width=measure(b,row),left=b.x+(b.align==='center'?(b.width-width)/2:b.align==='right'?b.width-width:0),top=b.y+ri*leading;
     const rect={left,right:left+width,top,bottom:top+b.size,index:bi};
     if(bounds.some(prev=>prev.index!==bi&&Math.min(rect.right,prev.right)-Math.max(rect.left,prev.left)>2&&Math.min(rect.bottom,prev.bottom)-Math.max(rect.top,prev.top)>2)){
      issues.push(label+' overlaps other printed text. Separate the blocks without deleting content.');
      break;
     }
     bounds.push(rect);
    }
   }
  }
 }
 return issues.slice(0,20);
}
export function browserLayoutIssues(exam:WholeExam){
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 if(!ctx)throw Error('Exam font measurements are unavailable in this browser.');
 try{return inspectWholeExamLayout(exam,(b,t)=>{ctx.font=layoutFont(b);return ctx.measureText(t).width;});}
 finally{canvas.width=1;canvas.height=1;}
}

/** Draw only validated data. No model HTML, JS, SVG markup, or remote resources are executed. */
export function drawLayoutPage(ctx:CanvasRenderingContext2D,page:LayoutPage,coverLabel?:string){
 ctx.fillStyle='#fff';ctx.fillRect(0,0,page.width,page.height);
 for(const b of page.blocks){
  ctx.save();
  if(b.type==='text'){
   ctx.font=layoutFont(b);
   ctx.textBaseline='top';ctx.textAlign=b.align??'left';ctx.fillStyle='#000';
   const rows=layoutTextRows(b.text,b.width,t=>ctx.measureText(t).width),leading=b.size*1.16;
   if(rows.length*leading>b.height+1)throw Error('Generated text does not fit its page area. No clipped examination was saved.');
   const x=b.align==='center'?b.x+b.width/2:b.align==='right'?b.x+b.width:b.x;
   rows.forEach((t,i)=>ctx.fillText(t,x,b.y+i*leading));
  }else{
   ctx.lineWidth=b.weight;const gray=Math.round((b.gray??0)*255);ctx.strokeStyle='rgb('+gray+','+gray+','+gray+')';
   ctx.beginPath();
   if(b.type==='line'){ctx.moveTo(b.x,b.y);ctx.lineTo(b.x2,b.y2);}
   else{if(b.type==='rect')ctx.rect(b.x,b.y,b.width,b.height);else ctx.ellipse(b.x+b.width/2,b.y+b.height/2,b.width/2,b.height/2,0,0,Math.PI*2);if(b.fill!==undefined){const fill=Math.round(b.fill*255);ctx.fillStyle='rgb('+fill+','+fill+','+fill+')';ctx.fill();}}
   ctx.stroke();
  }
  ctx.restore();
 }
 if(coverLabel){ctx.save();ctx.fillStyle='#fff';ctx.fillRect(0,0,page.width,22);ctx.fillStyle='#000';ctx.font='bold 11px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(coverLabel,page.width/2,11);ctx.restore();}
}
