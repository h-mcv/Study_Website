import {SCRIPT,hasScripts,styledWidth} from './exam-notation.ts';
import {isRecord} from '../../data/legacy-snapshot.ts';

export type LayoutText={type:'text';x:number;y:number;width:number;height:number;size:number;text:string;font:'sans'|'serif'|'mono';bold?:boolean;italic?:boolean;align?:'left'|'center'|'right'};
export type LayoutLine={type:'line';x:number;y:number;x2:number;y2:number;weight:number;gray?:number};
export type LayoutBox={type:'rect';x:number;y:number;width:number;height:number;weight:number;gray?:number;fill?:number};
export type LayoutEllipse={type:'ellipse';x:number;y:number;width:number;height:number;weight:number;gray?:number;fill?:number};
export type LayoutBlock=LayoutText|LayoutLine|LayoutBox|LayoutEllipse;
export type LayoutPage={width:number;height:number;blocks:LayoutBlock[]};
export type WholeExam={paper:LayoutPage[];scheme:LayoutPage[];minutes:number;total:number;questions:{id:string;marks:number;parts:{id:string;marks:number;choice?:string}[]}[];sections:{choose:number;ids:string[];adjustment?:{maximum:number;rule:string;evidence:string}}[]};
const num=(v:unknown,lo:number,hi:number):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=lo&&v<=hi;
const int=(v:unknown,lo:number,hi:number):v is number=>num(v,lo,hi)&&Number.isInteger(v);
const str=(v:unknown,n:number):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=n;
type ExamRead={value?:WholeExam;issues:string[]};
const present=(v:unknown)=>v!==undefined&&v!==null;
const same=(a:number,b:number)=>Math.abs(a-b)<0.000001;
const idText=(v:unknown)=>str(v,50)?v:typeof v==='number'&&Number.isSafeInteger(v)&&v>=0?String(v):undefined;
/** One validator provides both the canonical data and the exact repair paths.
 * Missing optional styling is harmless. Never silently change marks or text. */
export function readWholeExam(v:unknown):ExamRead{
 const issues:string[]=[];
 const fail=(path:string,reason:string)=>{if(issues.length<40)issues.push(path+': '+reason);};
 function pages(value:unknown,kind:'paper'|'scheme'):LayoutPage[]{
  if(!Array.isArray(value)||!value.length||value.length>60){fail(kind,'expected 1–60 complete pages');return [];}
  const out:LayoutPage[]=[];let count=0;
  for(const [pi,p] of value.entries()){
   const path=kind+'.'+pi;
   if(!isRecord(p)||!num(p.width,400,900)||!num(p.height,500,1200)||!Array.isArray(p.blocks)||p.blocks.length>600){fail(path,'invalid page dimensions or block array');continue;}
   count+=p.blocks.length;if(count>10000){fail(kind,'too many drawing blocks');break;}
   const blocks:LayoutBlock[]=[];
   for(const [bi,b] of p.blocks.entries()){
    const at=path+'.blocks.'+bi;
    if(!isRecord(b)||!num(b.x,0,p.width)||!num(b.y,0,p.height)){fail(at,'invalid x/y position; page is '+p.width+' by '+p.height+' pt');continue;}
    const weight=b.weight??.5;
    if(b.type==='line'){
     if(!num(b.x2,0,p.width)||!num(b.y2,0,p.height)||!num(weight,.2,5)||present(b.gray)&&!num(b.gray,0,1)){fail(at,'line endpoint, stroke weight or grayscale is invalid');continue;}
     blocks.push({type:'line',x:b.x,y:b.y,x2:b.x2,y2:b.y2,weight,...(typeof b.gray==='number'?{gray:b.gray}:{})});continue;
    }
    if(!num(b.width,1,p.width-b.x+.05)||!num(b.height,1,p.height-b.y+.05)){fail(at,'width/height is missing or extends outside page ('+p.width+' by '+p.height+' pt)');continue;}
    const box={x:b.x,y:b.y,width:Math.min(b.width,p.width-b.x),height:Math.min(b.height,p.height-b.y)};
    if(b.type==='text'){
     const font=b.font??'sans',size=b.size??12;
     if(!str(b.text,12000)||!num(size,7,48)||!(font==='sans'||font==='serif'||font==='mono')||present(b.bold)&&typeof b.bold!=='boolean'||present(b.italic)&&typeof b.italic!=='boolean'||present(b.align)&&b.align!=='left'&&b.align!=='center'&&b.align!=='right'){fail(at,'invalid text, font, font size, or alignment');continue;}
     blocks.push({type:'text',...box,text:b.text,size,font,...(typeof b.bold==='boolean'?{bold:b.bold}:{}),...(typeof b.italic==='boolean'?{italic:b.italic}:{}),...(b.align==='left'||b.align==='center'||b.align==='right'?{align:b.align}:{})});continue;
    }
    if((b.type==='rect'||b.type==='ellipse')&&num(weight,.2,5)&&(!present(b.gray)||num(b.gray,0,1))&&(!present(b.fill)||num(b.fill,0,1))){
     blocks.push({type:b.type,...box,weight,...(typeof b.gray==='number'?{gray:b.gray}:{}),...(typeof b.fill==='number'?{fill:b.fill}:{})});continue;
    }
    fail(at,'unsupported block type or invalid shape styling');
   }
   out.push({width:p.width,height:p.height,blocks});
  }
  if(out.length&&!out.some(p=>p.blocks.some(b=>b.type==='text')))fail(kind,'document contains no printed text');
  return out;
 }
 if(!isRecord(v))return {issues:['document: expected an object']};
 const paper=pages(v.paper,'paper'),scheme=pages(v.scheme,'scheme');
 const minutes=v.minutes,total=v.total;
 if(!int(minutes,15,360))fail('minutes','expected exam duration between 15 and 360 minutes');
 if(!num(total,1,1000))fail('total','expected valid exam maximum marks');
 const questions:WholeExam['questions']=[],ids=new Set<string>();
 if(!Array.isArray(v.questions)||!v.questions.length||v.questions.length>60)fail('questions','expected 1–60 complete questions');
 else for(const [qi,q] of v.questions.entries()){
  const path='questions.'+qi;
  if(!isRecord(q)){fail(path,'expected question object');continue;}
  const id=idText(q.id);
  if(!id||ids.has(id)){fail(path+'.id','missing or duplicate question identifier (include section prefix if needed)');continue;}
  if(!num(q.marks,1,400)){fail(path+'.marks','invalid maximum marks');continue;}
  if(!Array.isArray(q.parts)||!q.parts.length||q.parts.length>40){fail(path+'.parts','expected explicit assessed parts (one whole part if undivided)');continue;}
  const parts:WholeExam['questions'][number]['parts']=[],partIds=new Set<string>(),alternatives=new Map<string,number[]>();let sum=0;
  for(const [pi,p] of q.parts.entries()){
   const at=path+'.parts.'+pi;
   if(!isRecord(p)){fail(at,'expected part object');continue;}
   const pid=idText(p.id);
   if(!pid||partIds.has(pid)||!num(p.marks,0,q.marks)){fail(at,'missing/duplicate part id or invalid part marks');continue;}
   if(p.choice!=null&&!str(p.choice,50)){fail(at+'.choice','invalid alternative group');continue;}
   const choice=typeof p.choice==='string'?p.choice:undefined;
   if(choice){const group=alternatives.get(choice)??[];group.push(p.marks);alternatives.set(choice,group);}else sum+=p.marks;
   partIds.add(pid);parts.push({id:pid,marks:p.marks,...(choice?{choice}:{})});
  }
  for(const [choice,group] of alternatives){if(group.length<2||group.some(m=>!same(m,group[0]!)))fail(path+'.parts','invalid internal choice group '+choice);else sum+=group[0]!;}
  if(!same(sum,q.marks))fail(path,'part maxima add to '+sum+' but question maximum is '+q.marks+'; check the printed paper and scheme');
  ids.add(id);questions.push({id,marks:q.marks,parts});
 }
 const sections:WholeExam['sections']=[],assigned=new Set<string>();let computed=0;
 if(!Array.isArray(v.sections)||!v.sections.length||v.sections.length>12)fail('sections','expected 1–12 question choice groups');
 else for(const [si,s] of v.sections.entries()){
  const path='sections.'+si;
  if(!isRecord(s)||!Array.isArray(s.ids)||!s.ids.length||!int(s.choose,1,s.ids.length)){fail(path,'invalid choice count or question ID list');continue;}
  const group:string[]=[];const marks:number[]=[];
  for(const [i,raw] of s.ids.entries()){
   const id=idText(raw);
   if(!id||assigned.has(id)||!ids.has(id)){fail(path+'.ids.'+i,'unknown or already assigned question ID '+String(raw).slice(0,40));continue;}
   assigned.add(id);group.push(id);marks.push(questions.find(q=>q.id===id)!.marks);
  }
  if(s.choose!==group.length&&marks.some(m=>!same(m,marks[0]!)))fail(path,'optional question maxima differ; check actual choice rules');
  const rawMaximum=s.choose===group.length?marks.reduce((a,b)=>a+b,0):s.choose*(marks[0]??0);
  let adjustment:WholeExam['sections'][number]['adjustment'];
  if(s.adjustment!=null){const a=s.adjustment;if(!isRecord(a)||!num(a.maximum,1,1000)||!str(a.rule,800)||!str(a.evidence,600)||Math.abs(a.maximum-rawMaximum)>Math.max(10,rawMaximum*.25))fail(path+'.adjustment','invalid sourced section adjustment');else adjustment={maximum:a.maximum,rule:a.rule,evidence:a.evidence};}
  computed+=adjustment?.maximum??rawMaximum;
  sections.push({choose:s.choose,ids:group,...(adjustment?{adjustment}:{})});
 }
 if(assigned.size!==ids.size)fail('sections','unassigned question IDs: '+[...ids].filter(id=>!assigned.has(id)).join(', '));
 if(typeof total==='number'&&!same(computed,total))fail('total','choice-group maxima add to '+computed+' but declared total is '+total+'; check printed exam rules');
 if(issues.length||typeof minutes!=='number'||typeof total!=='number')return {issues};
 return {value:{paper,scheme,minutes,total,questions,sections},issues};
}
export function decodeWholeExam(v:unknown):WholeExam|undefined{return readWholeExam(v).value;}
export function layoutTextRows(text:string,width:number,measure:(t:string)=>number,preserveSpaces=false){
 const result:string[]=[];
 const size=(t:string)=>styledWidth(t,measure);
 for(const p of text.split(/\r?\n/)){
  let line='';
  if(preserveSpaces){for(const char of p.replace(/\t/g,'    ')){if(line&&size(line+char)>width){result.push(line);line='';}line+=char;}result.push(line);continue;}
  for(const word of p.split(/\s+/).filter(Boolean)){
   // An over-long word (or a run of Japanese or Chinese) fills the current
   // line first, so a bullet is not left alone above its text.
   if(size(word)>width){if(line)line+=' ';for(const c of word){if(line&&size(line+c)>width){result.push(line.trimEnd());line='';}line+=c;}}
   else if(line&&size(line+' '+word)>width){result.push(line);line=word;}else line+=(line?' ':'')+word;
  }
  result.push(line);
 }
 if(!hasScripts(text))return result;
 // A raised or lowered run that wraps stays raised or lowered.
 let open='';
 return result.map(row=>{
  let out=open+row;
  for(const c of row)if(c===SCRIPT.end)open='';else if(c===SCRIPT.sup||c===SCRIPT.sub||c===SCRIPT.vec)open=c;
  if(open)out+=SCRIPT.end;
  return out;
 });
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
    const label=(kind==='Paper'?'paper':'scheme')+'.'+pi+'.blocks.'+bi+' ('+kind+' page '+(pi+1)+', block '+(bi+1)+')';
    if(pi===0&&(b.y<22||b.type==='line'&&b.y2<22))issues.push(label+' crosses the reserved AI cover heading. Move it below 22 points.');
    if(b.type!=='text')continue;
    const rows=layoutTextRows(b.text,b.width,t=>measure(b,t),b.font==='mono'),leading=b.size*1.16;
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
   const rows=layoutTextRows(b.text,b.width,t=>ctx.measureText(t).width,b.font==='mono'),leading=b.size*1.16;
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
