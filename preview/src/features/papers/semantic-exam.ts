import {isRecord} from '../../data/legacy-snapshot.ts';
import {layoutFont,layoutTextRows,type LayoutPage,type LayoutText,type WholeExam} from './whole-exam-layout.ts';

type Criterion={marks:number;description:string;bands?:{marks:number;description:string}[]};
export type SemanticPart={id:string;marks:number;prompt:string;answer:string;criteria:Criterion[];notes:string;space:number};
export type SemanticQuestion={id:string;heading:string;stimulus:string;parts:SemanticPart[]};
export type SemanticSection={heading:string;instructions:string;choose:number;questions:SemanticQuestion[]};
export type SemanticExam={minutes:number;total:number;title:string;instructions:string;markingInstructions:string;style:{font:'sans'|'serif';size:number;margin:number;answerStyle:'lines'|'blank';sectionBreak:boolean};sections:SemanticSection[]};
const str=(v:unknown,max:number):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
const number=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const integer=(v:unknown,min:number,max:number):v is number=>number(v,min,max)&&Number.isInteger(v);
const equal=(a:number,b:number)=>Math.abs(a-b)<.000001;
export function readSemanticExam(raw:unknown):{value?:SemanticExam;issues:string[]}{
 const issues:string[]=[];
 const fail=(path:string,why:string)=>{if(issues.length<40)issues.push(path+': '+why);};
 if(!isRecord(raw))return {issues:['document: expected complete semantic examination']};
 const {minutes,total,title,instructions,markingInstructions}=raw;
 if(!integer(minutes,15,360)||!number(total,1,1000)||!str(title,200)||!str(instructions,4000)||!str(markingInstructions,6000))return {issues:['document: invalid duration, total, title or instructions']};
 const style=raw.style;
 if(!isRecord(style)||(style.font!=='sans'&&style.font!=='serif')||!number(style.size,10,14)||!number(style.margin,35,65)||(style.answerStyle!=='lines'&&style.answerStyle!=='blank')||typeof style.sectionBreak!=='boolean')return {issues:['style: invalid font, size, margins, answer style or section break']};
 if(!Array.isArray(raw.sections)||!raw.sections.length||raw.sections.length>12)return {issues:['sections: expected 1–12 sections']};
 const sections:SemanticSection[]=[],seen=new Set<string>();let computed=0,count=0;
 for(const [si,s] of raw.sections.entries()){
  const at='sections.'+si;
  if(!isRecord(s)||!str(s.heading,200)||!str(s.instructions,2000)||!Array.isArray(s.questions)||!s.questions.length||s.questions.length>60||!integer(s.choose,1,s.questions.length)){fail(at,'invalid section or choice count');continue;}
  const questions:SemanticQuestion[]=[],marks:number[]=[];
  for(const [qi,q] of s.questions.entries()){
   const path=at+'.questions.'+qi;
   if(++count>60){fail(path,'too many questions');break;}
   if(!isRecord(q)||!str(q.id,50)||seen.has(q.id)||!str(q.heading,200)||typeof q.stimulus!=='string'||q.stimulus.length>16000||!Array.isArray(q.parts)||!q.parts.length||q.parts.length>40){fail(path,'missing or duplicate question, heading, stimulus or parts');continue;}
   seen.add(q.id);const parts:SemanticPart[]=[],partIds=new Set<string>();let questionMarks=0;
   for(const [pi,p] of q.parts.entries()){
    const pp=path+'.parts.'+pi;
    if(!isRecord(p)||!str(p.id,50)||partIds.has(p.id)||!number(p.marks,.25,400)||!str(p.prompt,12000)||!str(p.answer,12000)||typeof p.notes!=='string'||p.notes.length>4000||!integer(p.space,0,35)||!Array.isArray(p.criteria)||!p.criteria.length||p.criteria.length>24){fail(pp,'invalid prompt, answer, marks, answer space or criteria');continue;}
    partIds.add(p.id);const criteria:Criterion[]=[];let criterionMarks=0;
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
    parts.push({id:p.id,marks:p.marks,prompt:p.prompt,answer:p.answer,criteria,notes:p.notes,space:p.space});questionMarks+=p.marks;
   }
   questions.push({id:q.id,heading:q.heading,stimulus:q.stimulus,parts});marks.push(questionMarks);
  }
  if(s.choose!==questions.length&&marks.some(m=>!equal(m,marks[0]!)))fail(at,'optional questions have unequal maxima');
  computed+=s.choose===questions.length?marks.reduce((a,b)=>a+b,0):s.choose*(marks[0]??0);
  sections.push({heading:s.heading,instructions:s.instructions,choose:s.choose,questions});
 }
 if(!equal(total,computed))fail('total','declared '+total+' but required choices total '+computed);
 if(issues.length)return {issues};
 return {value:{minutes,total,title,instructions,markingInstructions,style:{font:style.font,size:style.size,margin:style.margin,answerStyle:style.answerStyle,sectionBreak:style.sectionBreak},sections},issues};
}
/** Both documents are rendered from the same ledger. No AI positioning or
 * duplicated handwritten mark strings. Page breaks and working lines are local. */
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
    page.blocks.push({...b,y,height:h,text:chunk.join('\n')});y+=h+5;
   }
  }
  paragraph(exam.title,{bold:true,size:21,align:'center'});
  paragraph(scheme?'Marking scheme':exam.minutes+' minutes • '+exam.total+' marks',{bold:true,align:'center'});
  y+=15;paragraph(scheme?exam.markingInstructions:exam.instructions);
  addPage();
  for(const [si,s] of exam.sections.entries()){
   if(si&&exam.style.sectionBreak)addPage();
   ensure(80);paragraph(s.heading,{bold:true,size:16});paragraph(s.instructions);
   for(const q of s.questions){
    const max=q.parts.reduce((n,p)=>n+p.marks,0);
    ensure(65);paragraph(q.heading+' ['+max+' marks]',{bold:true,size:13});
    if(!scheme)paragraph(q.stimulus);
    for(const p of q.parts){
     ensure(45);
     paragraph(p.id+'  '+(scheme?p.answer:p.prompt)+' ['+p.marks+' marks]',{indent:8});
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
 const questions=exam.sections.flatMap(s=>s.questions.map(q=>({id:q.id,marks:q.parts.reduce((n,p)=>n+p.marks,0),parts:q.parts.map(p=>({id:p.id,marks:p.marks}))})));
 return {minutes:exam.minutes,total:exam.total,questions,sections:exam.sections.map(s=>({choose:s.choose,ids:s.questions.map(q=>q.id)})),paper:compose(false),scheme:compose(true)};
}
export function composeInBrowser(exam:SemanticExam){
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');if(!ctx)throw Error('Browser font measurements unavailable.');
 try{return composeSemanticExam(exam,(b,t)=>{ctx.font=layoutFont(b);return ctx.measureText(t).width;});}
 finally{canvas.width=1;canvas.height=1;}
}
