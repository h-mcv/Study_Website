import {isRecord} from '../../data/legacy-snapshot.ts';
import {layoutFont,layoutTextRows,type LayoutPage,type LayoutText,type WholeExam} from './whole-exam-layout.ts';

type Criterion={marks:number;description:string;bands?:{marks:number;description:string}[]};
export type SemanticPart={id:string;marks:number;prompt:string;answer:string;criteria:Criterion[];notes:string;space:number;choice?:string;figure?:SemanticFigure;solutionFigure?:SemanticFigure};
export type SemanticFigure={kind:'table';rows:string[][]}|{kind:'graph';xLabel:string;yLabel:string;xTicks?:{at:number;label:string}[];yTicks?:{at:number;label:string}[];series:{label:string;points:{x:number;y:number}[]}[]};
export type SemanticQuestion={id:string;heading:string;stimulus:string;parts:SemanticPart[];figure?:SemanticFigure};
export type SemanticSection={heading:string;instructions:string;choose:number;questions:SemanticQuestion[];adjustment?:{maximum:number;rule:string;evidence:string}};
export type SemanticExam={minutes:number;total:number;title:string;instructions:string;markingInstructions:string;style:{font:'sans'|'serif';size:number;margin:number;answerStyle:'lines'|'blank';sectionBreak:boolean;questionBreak:boolean;paperMarks:'parts'|'questions'|'section-only';instructionsPage:boolean};sections:SemanticSection[]};
const str=(v:unknown,max:number):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
const number=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const integer=(v:unknown,min:number,max:number):v is number=>number(v,min,max)&&Number.isInteger(v);
const equal=(a:number,b:number)=>Math.abs(a-b)<.000001;
export function assessedMaximum(parts:readonly {marks:number;choice?:string}[]):number|undefined{
 let sum=0;const groups=new Map<string,number[]>();
 for(const p of parts){if(!p.choice){sum+=p.marks;continue;}const g=groups.get(p.choice)??[];g.push(p.marks);groups.set(p.choice,g);}
 for(const g of groups.values()){if(g.length<2||g.some(v=>!equal(v,g[0]!)))return;sum+=g[0]!;}
 return sum;
}
function readFigure(v:unknown):SemanticFigure|undefined{
 if(!isRecord(v))return;
 if(v.kind==='table'&&Array.isArray(v.rows)&&v.rows.length>=2&&v.rows.length<=20){
  const rows:string[][]=[];let columns=0;
  for(const row of v.rows){if(!Array.isArray(row)||row.length<2||row.length>6||!row.every(cell=>typeof cell==='string'&&cell.length<=240)||columns&&row.length!==columns)return;columns=row.length;rows.push(row as string[]);}
  return {kind:'table',rows};
 }
 if(v.kind==='graph'&&str(v.xLabel,60)&&str(v.yLabel,60)&&Array.isArray(v.series)&&v.series.length>=1&&v.series.length<=4){
  const series:Extract<SemanticFigure,{kind:'graph'}>['series']=[];
  function ticks(raw:unknown){if(raw==null)return [];if(!Array.isArray(raw)||raw.length>8)return null;const out:{at:number;label:string}[]=[];let last=-1;for(const tick of raw){if(!isRecord(tick)||!number(tick.at,0,100)||tick.at<=last||!str(tick.label,16))return null;out.push({at:tick.at,label:tick.label});last=tick.at;}return out;}
  const xTicks=ticks(v.xTicks),yTicks=ticks(v.yTicks);if(!xTicks||!yTicks)return;
  for(const s of v.series){
   if(!isRecord(s)||!str(s.label,60)||!Array.isArray(s.points)||s.points.length<2||s.points.length>30)return;
   const points:{x:number;y:number}[]=[];
   for(const p of s.points){if(!isRecord(p)||!number(p.x,0,100)||!number(p.y,0,100))return;points.push({x:p.x,y:p.y});}
   series.push({label:s.label,points});
  }
  return {kind:'graph',xLabel:v.xLabel,yLabel:v.yLabel,series,...(xTicks.length?{xTicks}:{}),...(yTicks.length?{yTicks}:{})};
 }
}
export function readSemanticExam(raw:unknown):{value?:SemanticExam;issues:string[]}{
 const issues:string[]=[];
 const fail=(path:string,why:string)=>{if(issues.length<40)issues.push(path+': '+why);};
 if(!isRecord(raw))return {issues:['document: expected complete semantic examination']};
 // Accept lossless numeric strings, but never invent exam duration or marks.
 const numeric=(value:unknown)=>typeof value==='string'&&/^\d+(?:\.\d+)?$/.test(value.trim())?Number(value.trim()):value;
 const minutes=numeric(raw.minutes),total=numeric(raw.total),title=raw.title,instructions=raw.instructions,markingInstructions=raw.markingInstructions;
 const describe=(v:unknown)=>v===undefined?'missing':v===null?'null':typeof v==='string'?'string ('+v.length+' characters)':typeof v==='number'&&Number.isFinite(v)?'number '+v:Array.isArray(v)?'array':typeof v;
 if(!integer(minutes,15,360))fail('minutes','expected integer exam duration in minutes (15–360); received '+describe(raw.minutes));
 if(!number(total,1,1000))fail('total','expected numeric maximum marks (1–1000); received '+describe(raw.total));
 if(!str(title,300))fail('title','expected nonempty title (up to 300 characters); received '+describe(title));
 if(!str(instructions,12000))fail('instructions','expected complete nonempty candidate instructions (up to 12000 characters); received '+describe(instructions));
 if(typeof markingInstructions!=='string'||markingInstructions.length>16000)fail('markingInstructions','expected a string of general marking guidance, empty only if none is needed; received '+describe(markingInstructions));
 const style=raw.style;
 if(!isRecord(style))fail('style','expected a complete style object; received '+describe(style));
 else{
  if(style.font!=='sans'&&style.font!=='serif')fail('style.font','expected sans or serif');
  if(!number(style.size,10,14))fail('style.size','expected 10–14 points');
  if(!number(style.margin,35,65))fail('style.margin','expected 35–65 points');
  if(style.answerStyle!=='lines'&&style.answerStyle!=='blank')fail('style.answerStyle','expected lines or blank');
  for(const key of ['sectionBreak','questionBreak','instructionsPage'])if(typeof style[key]!=='boolean')fail('style.'+key,'expected boolean');
  if(!['parts','questions','section-only'].includes(String(style.paperMarks)))fail('style.paperMarks','expected parts, questions or section-only');
 }
 if(!Array.isArray(raw.sections)||!raw.sections.length||raw.sections.length>12)fail('sections','expected 1–12 sections; received '+describe(raw.sections));
 // Continue checking nested content when the section array is usable, even if metadata is wrong.
 if(!Array.isArray(raw.sections)||!raw.sections.length||raw.sections.length>12)return {issues};
 const sections:SemanticSection[]=[],seen=new Set<string>();let computed=0,count=0;
 for(const [si,s] of raw.sections.entries()){
  const at='sections.'+si;
  if(!isRecord(s)||!str(s.heading,200)||!str(s.instructions,2000)||!Array.isArray(s.questions)||!s.questions.length||s.questions.length>60||!integer(s.choose,1,s.questions.length)){fail(at,'invalid section or choice count');continue;}
  const questions:SemanticQuestion[]=[],marks:number[]=[];
  let adjustment:SemanticSection['adjustment'];
  if(s.adjustment!==undefined&&s.adjustment!==null){const a=s.adjustment;if(!isRecord(a)||!number(a.maximum,1,1000)||!str(a.rule,800)||!str(a.evidence,600)){fail(at+'.adjustment','invalid sourced adjustment rule');}else adjustment={maximum:a.maximum,rule:a.rule,evidence:a.evidence};}
  for(const [qi,q] of s.questions.entries()){
   const path=at+'.questions.'+qi;
   if(++count>60){fail(path,'too many questions');break;}
   if(!isRecord(q)||!str(q.id,50)||seen.has(q.id)||!str(q.heading,200)||typeof q.stimulus!=='string'||q.stimulus.length>16000||!Array.isArray(q.parts)||!q.parts.length||q.parts.length>40){fail(path,'missing or duplicate question, heading, stimulus or parts');continue;}
   seen.add(q.id);const parts:SemanticPart[]=[],partIds=new Set<string>();
   const figure=readFigure(q.figure);if(q.figure!=null&&!figure)fail(path+'.figure','invalid table or graph');
   for(const [pi,p] of q.parts.entries()){
    const pp=path+'.parts.'+pi;
    if(!isRecord(p)||!str(p.id,50)||partIds.has(p.id)||!number(p.marks,.25,400)||!str(p.prompt,12000)||!str(p.answer,12000)||typeof p.notes!=='string'||p.notes.length>4000||!integer(p.space,0,35)||!Array.isArray(p.criteria)||!p.criteria.length||p.criteria.length>24){fail(pp,'invalid prompt, answer, marks, answer space or criteria');continue;}
    partIds.add(p.id);const criteria:Criterion[]=[];let criterionMarks=0;
    if(p.choice!=null&&!str(p.choice,50))fail(pp+'.choice','invalid alternative group ID');
    const partFigure=readFigure(p.figure),solutionFigure=readFigure(p.solutionFigure);if(p.figure!=null&&!partFigure)fail(pp+'.figure','invalid table or graph');if(p.solutionFigure!=null&&!solutionFigure)fail(pp+'.solutionFigure','invalid worked diagram or table');
    for(const [ci,c] of p.criteria.entries()){
     const cp=pp+'.criteria.'+ci;
     if(!isRecord(c)||!number(c.marks,.25,p.marks)||!str(c.description,3000)){fail(cp,'invalid marking criterion');continue;}
     let bands:Criterion['bands'];
     if(c.bands!==undefined&&c.bands!==null){
      if(!Array.isArray(c.bands)||c.bands.length<2||c.bands.length>25){fail(cp,'invalid mutually exclusive bands');continue;}
      bands=[];const used=new Set<number>();
      for(const b of c.bands){
       if(!isRecord(b)||!number(b.marks,0,c.marks)||used.has(b.marks)||!str(b.description,3000)){fail(cp,'invalid band value or description');continue;}
       used.add(b.marks);bands.push({marks:b.marks,description:b.description});
      }
      if(!used.has(0)||!used.has(c.marks))fail(cp,'bands must include zero and maximum');
      bands.sort((a,b)=>b.marks-a.marks);
     }
     criteria.push({marks:c.marks,description:c.description,...(bands?{bands}:{})});criterionMarks+=c.marks;
    }
    if(!equal(criterionMarks,p.marks))fail(pp,'criterion maxima '+criterionMarks+' do not match part marks '+p.marks);
    parts.push({id:p.id,marks:p.marks,prompt:p.prompt,answer:p.answer,criteria,notes:p.notes,space:p.space,...(typeof p.choice==='string'?{choice:p.choice}:{}),...(partFigure?{figure:partFigure}:{}),...(solutionFigure?{solutionFigure}:{})});
   }
   const questionMarks=assessedMaximum(parts);if(questionMarks===undefined||questionMarks>400||questionMarks<=0)fail(path,'invalid internal choice group maxima');
   questions.push({id:q.id,heading:q.heading,stimulus:q.stimulus,parts,...(figure?{figure}:{})});marks.push(questionMarks??0);
  }
  if(s.choose!==questions.length&&marks.some(m=>!equal(m,marks[0]!)))fail(at,'optional questions have unequal maxima');
  const rawMaximum=s.choose===questions.length?marks.reduce((a,b)=>a+b,0):s.choose*(marks[0]??0);
  if(adjustment&&Math.abs(adjustment.maximum-rawMaximum)>Math.max(10,rawMaximum*.25))fail(at+'.adjustment','adjusted maximum is inconsistent with the raw maximum');
  computed+=adjustment?.maximum??rawMaximum;
  sections.push({heading:s.heading,instructions:s.instructions,choose:s.choose,questions,...(adjustment?{adjustment}:{})});
 }
 if(typeof total==='number'&&!equal(total,computed))fail('total','declared '+total+' but required choices total '+computed);
 if(issues.length)return {issues};
 if(!integer(minutes,15,360)||!number(total,1,1000)||!str(title,300)||typeof instructions!=='string'||typeof markingInstructions!=='string'||!isRecord(style)||(style.font!=='sans'&&style.font!=='serif')||typeof style.size!=='number'||typeof style.margin!=='number'||(style.answerStyle!=='lines'&&style.answerStyle!=='blank')||typeof style.sectionBreak!=='boolean'||typeof style.questionBreak!=='boolean'||typeof style.instructionsPage!=='boolean'||!Array.isArray(raw.sections))return {issues:['document: invalid root types']};
 return {value:{minutes,total,title,instructions,markingInstructions,style:{font:style.font,size:style.size,margin:style.margin,answerStyle:style.answerStyle,sectionBreak:style.sectionBreak,questionBreak:style.questionBreak,instructionsPage:style.instructionsPage,paperMarks:style.paperMarks as SemanticExam['style']['paperMarks']},sections},issues};
}
/** Both documents are rendered from the same ledger. No AI positioning or
 * duplicated handwritten mark strings. Page breaks and working lines are local. */
/** Persist only the verified structure, never previously generated prompts or answers.
 * New drafts must keep every section, question, part, choice and mark. */
export function semanticTemplate(exam:SemanticExam){
 return {minutes:exam.minutes,total:exam.total,title:exam.title,style:exam.style,instructions:exam.instructions,markingInstructions:exam.markingInstructions,sections:exam.sections.map(s=>({heading:s.heading,instructions:s.instructions,choose:s.choose,...(s.adjustment?{adjustment:s.adjustment}:{}),questions:s.questions.map(q=>({id:q.id,heading:q.heading,figureKind:q.figure?.kind??null,parts:q.parts.map(p=>({id:p.id,marks:p.marks,choice:p.choice??null,space:p.space,figureKind:p.figure?.kind??null,solutionFigureKind:p.solutionFigure?.kind??null}))}))}))};
}
export function templateMatches(exam:SemanticExam,template:unknown){return JSON.stringify(semanticTemplate(exam))===JSON.stringify(template);}
export function composeSemanticExam(exam:SemanticExam,measure:(block:LayoutText,text:string)=>number):WholeExam{
 const width=595.28,height=841.89,m=exam.style.margin,bottom=height-m-25,bodyWidth=width-2*m;
 function compose(scheme:boolean):LayoutPage[]{
  const pages:LayoutPage[]=[];let page:LayoutPage={width,height,blocks:[]},y=m;
  const addPage=()=>{if(page.blocks.length)pages.push(page);page={width,height,blocks:[]};y=m;};
  function ensure(h:number){if(y+h>bottom&&page.blocks.length)addPage();}
  function paragraph(text:string,opts:{bold?:boolean;size?:number;align?:'left'|'center'|'right';indent?:number}={}){
   if(!text.trim())return;
   const size=opts.size??exam.style.size,indent=opts.indent??0;
   const b:LayoutText={type:'text',x:m+indent,y:0,width:bodyWidth-indent,height:0,size,font:exam.style.font,text:'',...(opts.bold?{bold:true}:{}),...(opts.align?{align:opts.align}:{})};
   const leading=size*1.16,rows=layoutTextRows(text,b.width,t=>measure(b,t));
   while(rows.length){
    ensure(leading+5);
    const capacity=Math.max(1,Math.floor((bottom-y-3)/leading));
    const chunk=rows.splice(0,capacity),h=chunk.length*leading+2;
    if(!chunk.some(line=>line.trim())){y+=h;continue;}
    page.blocks.push({...b,y,height:h,text:chunk.join('\n')});y+=h+5;
   }
  }
  function drawFigure(fig:SemanticFigure){
   if(fig.kind==='table'){
    const colWidth=bodyWidth/fig.rows[0]!.length;
    for(const [ri,row] of fig.rows.entries()){
     const cells=row.map(text=>{const b:LayoutText={type:'text',x:0,y:0,width:colWidth-10,height:0,size:10,font:exam.style.font,text,...(ri===0?{bold:true}:{})};const rows=layoutTextRows(text,b.width,t=>measure(b,t));return {...b,text:rows.join('\n'),height:rows.length*11.6+2};});
     const h=Math.max(24,...cells.map(b=>b.height+10));ensure(h+3);
     cells.forEach((b,ci)=>{page.blocks.push({type:'rect',x:m+ci*colWidth,y,width:colWidth,height:h,weight:.5,...(ri===0?{fill:.92}:{})});if(b.text.trim())page.blocks.push({...b,x:m+ci*colWidth+5,y:y+5});});
     y+=h;
    }
    y+=12;return;
   }
   const graphHeight=190;ensure(graphHeight+95+fig.series.length*21);
   const left=m+48,right=width-m-16,top=y+18,base=top+graphHeight;
   page.blocks.push({type:'line',x:left,y:top,x2:left,y2:base,weight:.8},{type:'line',x:left,y:base,x2:right,y2:base,weight:.8});
   const label=(text:string,x:number,py:number,w:number,align:'left'|'center'|'right'='left'):LayoutText=>({type:'text',x,y:py,width:w,height:22,size:9,font:'sans',text,align});
   page.blocks.push(label(fig.yLabel,m,y,bodyWidth),label(fig.xLabel,left,base+30,right-left,'center'));
   for(const tick of fig.xTicks??[]){const tx=left+(right-left)*tick.at/100;page.blocks.push({type:'line',x:tx,y:base,x2:tx,y2:base+4,weight:.5},label(tick.label,Math.min(right-40,Math.max(left-18,tx-24)),base+6,48,'center'));}
   for(const tick of fig.yTicks??[]){const ty=base-graphHeight*tick.at/100;page.blocks.push({type:'line',x:left-4,y:ty,x2:left,y2:ty,weight:.5},label(tick.label,m,ty-5,left-m-7,'right'));}
   for(const [si,s] of fig.series.entries()){
    const points=s.points.map(p=>({x:left+(right-left)*p.x/100,y:base-graphHeight*p.y/100}));
    for(let i=1;i<points.length;i++){const a=points[i-1]!,b=points[i]!;page.blocks.push({type:'line',x:a.x,y:a.y,x2:b.x,y2:b.y,weight:1.2,gray:si*.17});}
    // Label each curve in the legend, rather than letting an arbitrary label
    // collide with another curve or escape the chart.
    const py=base+55+si*21;
    page.blocks.push({type:'line',x:left,y:py+6,x2:left+22,y2:py+6,weight:1.2,gray:si*.17},label(s.label,left+29,py,right-left-29));
   }
   y=base+65+fig.series.length*21;
  }
  paragraph(exam.title,{bold:true,size:21,align:'center'});
  paragraph(scheme?'Marking scheme':exam.minutes+' minutes • '+exam.total+' marks',{bold:true,align:'center'});
  y+=15;if(!scheme&&exam.style.instructionsPage)addPage();paragraph(scheme?exam.markingInstructions:exam.instructions);
  addPage();
  for(const [si,s] of exam.sections.entries()){
   if(si&&exam.style.sectionBreak)addPage();
   ensure(80);const sectionMax=s.adjustment?.maximum??(s.choose===s.questions.length?s.questions.reduce((n,q)=>n+assessedMaximum(q.parts)!,0):s.choose*assessedMaximum(s.questions[0]!.parts)!);paragraph(s.heading+' — '+sectionMax+' marks',{bold:true,size:16});paragraph('Answer '+s.choose+' of '+s.questions.length+' questions in this section.',{bold:true});paragraph(s.instructions);if(scheme&&s.adjustment)paragraph('Section adjustment: '+s.adjustment.rule,{indent:8});
   for(const [qi,q] of s.questions.entries()){
    if(qi>0&&exam.style.questionBreak&&!scheme)addPage();
    const max=assessedMaximum(q.parts)!;
    ensure(65);paragraph(q.heading+(scheme||exam.style.paperMarks!=='section-only'?' ['+max+' marks]':''),{bold:true,size:13});
    if(!scheme){paragraph(q.stimulus);if(q.figure)drawFigure(q.figure);}
    const shown=new Set<string>();
    for(const p of q.parts){
     if(p.choice){if(!shown.has(p.choice)){shown.add(p.choice);paragraph('Answer either '+q.parts.filter(part=>part.choice===p.choice).map(part=>part.id).join(' or ')+'.',{bold:true,indent:8});}else paragraph('OR',{bold:true,indent:8});}
     ensure(45);
     paragraph(p.id+'  '+(scheme?p.answer:p.prompt)+(scheme||exam.style.paperMarks==='parts'?' ['+p.marks+' marks]':''),{indent:8});if(!scheme&&p.figure)drawFigure(p.figure);if(scheme&&p.solutionFigure)drawFigure(p.solutionFigure);
     if(scheme){
      for(const c of p.criteria){paragraph(c.description+' ['+c.marks+' marks]',{indent:20});for(const band of c.bands??[])paragraph(band.marks+' — '+band.description,{indent:30});}
      paragraph(p.notes,{indent:20});
     }else{
      for(let row=0;row<p.space;row++){
       ensure(19);y+=17;
       if(exam.style.answerStyle==='lines')page.blocks.push({type:'line',x:m+8,y,x2:width-m,y2:y,weight:.35,gray:.45});
      }
      y+=10;
     }
    }
    y+=12;
   }
  }
  if(page.blocks.length)pages.push(page);
  if(pages.length>60)throw Error('The composed exam exceeds 60 pages.');
  pages.forEach((p,i)=>p.blocks.push({type:'text',x:m,y:height-m-10,width:bodyWidth,height:16,size:9,font:'sans',align:'center',text:String(i+1)}));
  return pages;
 }
 const questions=exam.sections.flatMap(s=>s.questions.map(q=>({id:q.id,marks:assessedMaximum(q.parts)!,parts:q.parts.map(p=>({id:p.id,marks:p.marks,...(p.choice?{choice:p.choice}:{})}))})));
 return {minutes:exam.minutes,total:exam.total,questions,sections:exam.sections.map(s=>({choose:s.choose,ids:s.questions.map(q=>q.id),...(s.adjustment?{adjustment:s.adjustment}:{})})),paper:compose(false),scheme:compose(true)};
}
export function composeInBrowser(exam:SemanticExam){
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');if(!ctx)throw Error('Browser font measurements unavailable.');
 try{return composeSemanticExam(exam,(b,t)=>{ctx.font=layoutFont(b);return ctx.measureText(t).width;});}
 finally{canvas.width=1;canvas.height=1;}
}
