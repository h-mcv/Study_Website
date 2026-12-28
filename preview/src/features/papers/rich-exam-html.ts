import {examNotation,typesetScripts,plainText,SCRIPT} from './exam-notation.ts';
import {sanitizedExamSvg} from './exam-svg.ts';
import {missingReference,missingNotice,marksShortfall,officialBranding,type QuestionContent} from './exam-checks.ts';
import {lcBooklet,bookletTotal,checkBookletIds,repeatsSection} from './lc-booklet.ts';
import type {LayoutText} from './whole-exam-layout.ts';
import {layoutTextRows} from './whole-exam-layout.ts';
import {examGraph} from './exam-graph.ts';
import {economicsTemplate} from './exam-quality.ts';
import {economicsLayout,economicsCover,economicsSectionBar,economicsFooter,economicsQuestionIds,ownsEconomicsLayout} from './economics-exam-template.ts';
import type {PaperDocument} from './paper-catalogue.ts';
import type {PdfLayoutPage} from './whole-exam-pdf.ts';

// Parse into a detached, inert template. Never insert AI markup into the DOM.
// Only known formatting tags and a separately reconstructed SVG subset are used.
const blocked=new Set(['SCRIPT','STYLE','IFRAME','OBJECT','EMBED','IMG','LINK','META','BASE','FORM','INPUT','BUTTON','VIDEO','AUDIO','SOURCE','CANVAS','NOSCRIPT']);
const upper=(e:Element)=>e.localName.toUpperCase();
export {sanitizedExamSvg};
// Set by each composition: program code keeps its ^ and _ characters.
let typeset=true;
function inlineText(node:Node):string{
 if(node.nodeType===3){const text=examNotation(node.textContent??'');return typeset?typesetScripts(text):text;}
 if(node.nodeType!==1)return '';
 const el=node as Element,tag=upper(el);
 if(blocked.has(tag)||tag==='SVG'||el.classList.contains('exam-graph'))return '';
 if(tag==='BR')return '\n';
 if(tag==='CODE')return node.textContent??'';
 const inner=Array.from(el.childNodes).map(inlineText).join('');
 if(tag==='SUP'||tag==='SUB'){
  const from='0123456789+-=()n',to=tag==='SUP'?'⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿ':'₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₙ';
  if(Array.from(inner).every(c=>from.includes(c)))return Array.from(inner,c=>to[from.indexOf(c)]!).join('');
  return (tag==='SUP'?SCRIPT.sup:SCRIPT.sub)+plainText(inner)+SCRIPT.end;
 }
 return inner+(['P','DIV','LI','TR'].includes(tag)?'\n':'');
}
const cleanText=(node:Node)=>inlineText(node).replace(/[ \t\f]+/g,' ').replace(/ *\n */g,'\n').replace(/\n{3,}/g,'\n\n').trim();
const directChildren=(el:Element,tags:string[])=>Array.from(el.children).filter(c=>tags.includes(upper(c)));
// A graph the question already refers to is stimulus, even when the candidate
// is also asked to draw one: withholding it would make the question unanswerable.
const supplied=/\b(?:graph|diagram|figure|function|curve)(?:\s+of\s+[^.?!,]{1,20}?|\s+[a-z])?\s+(?:is\s+)?(?:shown|graphed)\b|\b(?:graph|diagram|figure)\s+(?:provided|given|below|above|opposite)\b|\b(?:provided|given|below|above)\s+(?:graph|diagram|figure)\b/i;
function drawingIsAssessed(task:string){
 const command=/\b(?:(?:construct|draw|sketch) (?:a |an |the )?(?:clearly )?(?:labelled )?(?:diagram|graph)|with the aid of a (?:clearly )?labelled diagram)\b/i.exec(task);
 if(!command||supplied.test(task))return false;
 // "The diagram shows f. Sketch ..." mentions one before asking for another.
 return !/\b(?:the|this|following)\s+(?:\w+\s+){0,2}?(?:graph|diagram|figure)\b/i.test(task.slice(0,command.index));
}
// Keep a named point on a candidate paper but not its solved coordinates.
// Grouped numbers such as 1,200 are values rather than coordinate pairs.
function withoutCoordinates(marker:unknown):unknown{
 if(!marker||typeof marker!=='object'||!('label' in marker)||typeof marker.label!=='string')return marker;
 const label=marker.label.replace(/([([]?)\s*[+-]?\d+(?:\.\d+)?\s*[,;]\s*[+-]?\d+(?:\.\d+)?\s*[)\]]?/g,
  (pair:string,open:string)=>!open&&/^\s*[+-]?\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(pair)?pair:'');
 if(label===marker.label)return marker;
 const name=label.replace(/[\s=:@,;-]+$/,'').trim();
 return name?{...marker,label:name}:null;
}
type Measure=(block:LayoutText,text:string)=>number;
type Format={bold?:boolean;italic?:boolean;size?:number;align?:'left'|'center'|'right';indent?:number;font?:'sans'|'serif'|'mono';gap?:number};
export function composeRichExamHtml(html:string,measure:Measure,scheme:boolean,source?:PaperDocument,warnings:string[]=[]):PdfLayoutPage[]{
 typeset=source?.subjectId!=='computer-science';
 const label=scheme?'Marking scheme':'Question paper';
 const warn=(message:string)=>{if(warnings.length<40&&!warnings.includes(message))warnings.push(message);};
 // Unmatched inline formatting is reconstructed by the HTML parser at
 // each paragraph boundary. Strip that style before parsing to avoid an
 // ever-deepening DOM while keeping the original words and block tags.
 for(const tag of ['strong','em','b','i','u']){
  const open=new RegExp('<'+tag+'(?=[\\s/>])[^>]*>','gi'),close=new RegExp('</'+tag+'>','gi');
  if((html.match(open)?.length??0)!==(html.match(close)?.length??0))html=html.replace(open,'').replace(close,'');
 }
 const template=document.createElement('template');template.innerHTML=html.replace(/^\s*\x60\x60\x60(?:html)?\s*|\s*\x60\x60\x60\s*$/gi,'');
 // Drop any official body or sitting date the model copied from its sources.
 for(const el of Array.from(template.content.querySelectorAll('h1,h2,h3,h4,p,th,td,div'))){
  // Cover lines are short; a passage that only mentions the Commission stays.
  const text=el.textContent??'';
  if(text.length<160&&!el.querySelector('h1,h2,h3,h4,p,table,div,svg')&&officialBranding.test(text))el.textContent='';
 }
 const visual=ownsEconomicsLayout(source);
 const notices=new Map<Element,string>();
 const booklet=source&&template.content.querySelector('article[data-lc-booklet]')?lcBooklet(source):undefined;
 const starts=new Map<Element, [string,number,number,string]>();
 const questionHeadings=new Set<Element>();
 let printedQuestions=0;
 if(booklet){
  const number=(h:Element)=>Number(/^(?:question|q|ceist)\.?\s*(\d+)\b/i.exec(cleanText(h))?.[1]);
  const numbered=Array.from(template.content.querySelectorAll('article[data-lc-booklet] :is(h2,h3,h4)')).filter(h=>number(h)>0);
  // "Question 1 (a)" subheadings repeat the number of their h3 question.
  const main=new Set(numbered.filter(h=>upper(h)==='H3').map(number));
  const headings=numbered.filter(h=>upper(h)==='H3'||!main.has(number(h)));
  const ids=headings.map(number);
  checkBookletIds(booklet,ids,scheme);
  for(const heading of headings)questionHeadings.add(heading);
  let offset=0;
  for(const group of booklet.groups){starts.set(headings[offset]!,group);offset+=group[1];}
  // The reply often writes its own "Section A" heading. Print that one with
  // the candidate rule, not a second heading straight after it.
  const outline=Array.from(template.content.querySelectorAll('article[data-lc-booklet] :is(h1,h2,h3,h4)'));
  for(const [heading,group] of Array.from(starts)){
   let own:Element|undefined;
   for(let i=outline.indexOf(heading)-1;i>=0&&!questionHeadings.has(outline[i]!);i--)
    if(upper(outline[i]!)!=='H4'&&repeatsSection(cleanText(outline[i]!),group[0]))own=outline[i];
   if(own){starts.delete(heading);starts.set(own,group);}
  }
  // Read each question's content, in document order. A figure printed under a
  // section heading is shared by the questions that follow it.
  const contents=new Map<Element,QuestionContent>();
  const shared={drawing:false,table:false};let current:QuestionContent|undefined;
  const read=(node:Node,depth:number)=>{
   if(node.nodeType===3){if(current)current.text+=node.textContent;return;}
   if(node.nodeType!==1||depth>30)return;
   const el=node as Element,tag=upper(el);
   if(questionHeadings.has(el)){current={text:'',...shared,marks:[]};contents.set(el,current);return;}
   if(tag==='H2'){current=undefined;shared.drawing=shared.table=false;}
   if(tag==='STYLE')return;
   if(tag==='SVG'||el.classList.contains('exam-graph')){(current??shared).drawing=true;return;}
   if(tag==='TABLE')(current??shared).table=true;
   if(current&&el.classList.contains('marks'))current.marks.push(el.textContent??'');
   for(const child of Array.from(el.childNodes))read(child,depth+1);
   if(current&&['P','DIV','LI','TR','TD','H4'].includes(tag))current.text+='. ';
  };
  for(const child of Array.from(template.content.childNodes))read(child,0);
  offset=0;
  for(const [,count,,rule] of booklet.groups){
   for(const heading of headings.slice(offset,offset+count)){
    const content=contents.get(heading)!,question=number(heading);
    if(!content.drawing&&!content.table&&content.text.replace(/[\s.]+/g,'').length<3)throw Error(label+' Question '+question+' is empty.');
    if(scheme)continue;
    const missing=missingReference(content);
    if(missing){notices.set(heading,missingNotice(missing));warn('Question '+question+' refers to something that is not in the paper ('+missing+').');}
    const short=marksShortfall(rule,count,content.marks);
    if(short)warn('Question '+question+': the printed part marks add to '+short.printed+', but the question is worth '+short.worth+'.');
   }
   offset+=count;
  }
 }
 const width=595.28,height=841.89,margin=visual?economicsLayout.margin:44,bodyWidth=width-2*margin,bottom=visual?economicsLayout.bottom:height-58;
 if(visual){
  const ids=Array.from(template.content.querySelectorAll('h3')).map(h=>/^\s*Question\s+(\d+)\s*$/i.exec(cleanText(h))).filter(m=>m!==null).map(m=>Number(m![1]));
  if(!economicsQuestionIds(ids))throw Error((scheme?'Marking scheme':'Question paper')+' must contain exactly Question 1 through Question 16 in order.');
  if(!scheme){const sequence=Array.from(template.content.querySelectorAll('h2.section-heading,h3')).map(h=>upper(h)==='H2'?/^Section\s+([AB])\b/i.exec(cleanText(h))?.[1]?.toUpperCase():/^Question\s+(\d+)$/i.exec(cleanText(h))?.[1]).filter(Boolean);const expected=['A',...Array.from({length:10},(_,i)=>String(i+1)),'B',...Array.from({length:6},(_,i)=>String(i+11))];if(sequence.join(',')!==expected.join(','))throw Error('The Economics paper must contain Section A (Questions 1–10) then Section B (Questions 11–16).');}
 }
 const pages:PdfLayoutPage[]=[];let page:PdfLayoutPage={width,height,blocks:[]},y=margin;
 const blueprint=source&&!booklet?economicsTemplate(source):null;
 let coverWritten=false;
 let blockCount=0,visited=0;
 const push=(b:PdfLayoutPage['blocks'][number])=>{if(++blockCount>30_000)throw Error('Examination layout is too large.');page.blocks.push(b);};
 function next(){if(page.blocks.length){pages.push(page);if(pages.length>=100)throw Error('Examination exceeds the 100-page limit.');}page={width,height,blocks:[]};y=margin;}
 // Headings and short lead-ins still waiting for their content move to the
 // next page with it rather than being left at the foot of this one.
 const headingBlocks=new WeakSet<PdfLayoutPage['blocks'][number]>();
 function ensure(n:number){
  if(y+n<=bottom||!page.blocks.length)return;
  let keep=page.blocks.length;
  while(keep>0&&headingBlocks.has(page.blocks[keep-1]!))keep--;
  const moved=page.blocks.slice(keep),top=moved.length&&'y' in moved[0]!?moved[0]!.y:y,taken=y-top;
  if(!keep||!moved.length||taken>220){next();return;}
  page.blocks.length=keep;next();
  for(const block of moved){if('y2' in block)block.y2+=margin-top;block.y+=margin-top;page.blocks.push(block);}
  y=margin+taken;
 }
 function heading(print:()=>void){
  const from=page.blocks.length,on=page;
  print();
  for(const block of page.blocks.slice(on===page?from:0))headingBlocks.add(block);
 }
 function textBlock(text:string,x:number,top:number,w:number,h:number,format:Format={}){
  if(text.trim())push({type:'text',x,y:top,width:w,height:h,text,size:format.size??(visual?economicsLayout.bodySize:12),font:format.font??'sans',...(format.bold?{bold:true}:{}),...(format.italic?{italic:true}:{}),...(format.align?{align:format.align}:{})});
 }
 function paragraph(text:string,format:Format={},reserve=0){
  if(!text.trim())return;
  const size=format.size??(visual?economicsLayout.bodySize:12),indent=format.indent??0,w=bodyWidth-indent;
  const proto:LayoutText={type:'text',x:0,y:0,width:w,height:0,size,text:'',font:format.font??'sans',...(format.bold?{bold:true}:{}),...(format.italic?{italic:true}:{})};
  const rows=layoutTextRows(text,w-2,t=>measure(proto,t),proto.font==='mono'),leading=size*1.16;
  const group=rows.length*(leading+2)+(format.gap??5)+reserve;
  if(reserve&&group<=bottom-margin)ensure(group);
  for(const row of rows){ensure(leading+3);textBlock(row,margin+indent,y,w,leading+2,format);y+=leading+2;}
  y+=format.gap??5;
 }
 function rule(gray=.25){ensure(10);push({type:'line',x:margin,y:y+2,x2:width-margin,y2:y+2,weight:.7,gray});y+=9;}
 function answerLines(n:number){
  const lines=Math.min(60,Math.max(1,n));
  if(visual&&!scheme){
   let remaining=lines;
   const step=economicsLayout.lineHeight;
   while(remaining>0){
    if(remaining*step+8<=bottom-margin)ensure(remaining*step+8);else ensure(step+8);
    const count=Math.max(1,Math.min(remaining,Math.floor((bottom-y-8)/step)));
    push({type:'rect',x:margin,y,width:bodyWidth,height:count*step,weight:.7,gray:0});
    for(let i=1;i<count;i++)push({type:'line',x:margin,y:y+i*step,x2:width-margin,y2:y+i*step,weight:.4,gray:0});
    y+=count*step+8;remaining-=count;if(remaining)next();
   }
   return;
  }
  if(lines*17+10<=bottom-margin)ensure(lines*17+10);
  for(let i=0;i<lines;i++){
   ensure(19);y+=17;push({type:'line',x:margin+16,y,x2:width-margin,y2:y,weight:.35,gray:.45});
  }y+=8;
 }
 function workingBox(mm:number,grid:boolean){
  const h=Math.min(440,Math.max(28,mm*2.8346));ensure(h+8);
  push({type:'rect',x:margin+16,y,width:bodyWidth-16,height:h,weight:.5,gray:.5});
  if(grid){for(let x=margin+16+14;x<width-margin;x+=14)push({type:'line',x,y,x2:x,y2:y+h,weight:.25,gray:.8});for(let yy=y+14;yy<y+h;yy+=14)push({type:'line',x:margin+16,y:yy,x2:width-margin,y2:yy,weight:.25,gray:.8});}
  y+=h+9;
 }
 let graphIndex=0;
 function dataGraph(el:Element){
  let d:ReturnType<typeof examGraph>;
  const position=++graphIndex;
  try{
   const prompt=el.previousElementSibling;
   const task=prompt&&upper(prompt)==='P'?cleanText(prompt):'';
   // If the drawing itself is assessed, supply writing space, never a
   // worked answer. Leave supplied stimulus graphs intact.
   if(!scheme&&drawingIsAssessed(task)){
    workingBox(85,/graph/i.test(task));return;
   }
   const data=JSON.parse(el.textContent??'');
   // On a candidate paper do not print solved coordinates in point labels.
   if(!scheme&&Array.isArray(data?.markers))data.markers=data.markers.map(withoutCoordinates).filter((m:unknown)=>m!==null);
   d=examGraph(data,true);
  }
  catch(error){
   const reason=error instanceof SyntaxError?'Invalid graph JSON.':error instanceof Error?error.message:'Invalid graph.';
   throw Error((scheme?'Marking scheme':'Question paper')+' graph '+position+': '+reason);
  }
  const w=Math.min(bodyWidth,470),h=w/d.ratio;
  ensure(h+14);push({type:'figure',x:(width-w)/2,y,width:w,height:h,svg:d.svg});y+=h+9;
 }
 function diagram(el:Element){
  const d=sanitizedExamSvg(el);
  if(!d){paragraph('[Diagram unavailable in this draft.]',{italic:true,size:10.5});warn('A diagram in the '+label.toLowerCase()+' could not be drawn.');return;}
  const w=Math.min(bodyWidth,400,320*d.ratio),h=w/d.ratio;
  ensure(h+14);push({type:'figure',x:(width-w)/2,y,width:w,height:h,svg:d.svg});y+=h+9;
 }
 function table(el:Element){
  const rowEls=Array.from(el.querySelectorAll('tr')).filter(row=>row.closest('table')===el);
  if(!rowEls.length)return;
  const cellEls=rowEls.map(row=>directChildren(row,['TH','TD']));
  const span=(c:Element)=>Math.min(8,Math.max(1,Math.floor(Number(c.getAttribute('colspan'))||1)));
  const count=Math.max(...cellEls.map(row=>row.reduce((n,c)=>n+span(c),0)));
  if(count<1||count>10)throw Error('An examination table has too many columns.');
  const marking=el.classList.contains('marking-table');
  const fractions=marking&&count===4?[.09,.09,.69,.13]:marking&&count===3?[.12,.73,.15]:Array.from({length:count},()=>1/count);
  const widths=fractions.map(f=>f*bodyWidth),fontSize=marking?10.5:11;
  const lineHeight=fontSize*1.16+1;
  type Cell={x:number;w:number;lines:string[];bold:boolean};
  const model=cellEls.map((row,i)=>{
   let col=0;
   const header=Array.from(rowEls[i]!.parentElement?.children??[]).includes(rowEls[i]!)&&upper(rowEls[i]!.parentElement!)==='THEAD'||row.length>0&&row.every(c=>upper(c)==='TH');
   const cells:Cell[]=[];
   for(const cell of row){
    const n=Math.min(span(cell),count-col);if(n<=0)break;
    const x=margin+widths.slice(0,col).reduce((a,b)=>a+b,0),w=widths.slice(col,col+n).reduce((a,b)=>a+b,0);
    const bold=header||upper(cell)==='TH',proto:LayoutText={type:'text',x:0,y:0,width:w,height:0,size:fontSize,font:'sans',text:'',...(bold?{bold:true}:{})};
    const lines=layoutTextRows(cleanText(cell),Math.max(4,w-12),t=>measure(proto,t));
    cells.push({x,w,lines,bold});col+=n;
   }
   if(col<count){const x=margin+widths.slice(0,col).reduce((a,b)=>a+b,0);cells.push({x,w:width-margin-x,lines:[''],bold:false});}
   return {cells,header,lines:Math.max(1,...cells.map(c=>c.lines.length)),figures:row.flatMap(c=>Array.from(c.querySelectorAll('svg,.exam-graph')))};
  });
  const firstHeader=model[0]?.header?model[0]:undefined;
  function paint(row:(typeof model)[number],offset:number,n:number){
   const h=n*lineHeight+10;
   for(const cell of row.cells){
    push({type:'rect',x:cell.x,y,width:cell.w,height:h,weight:.45,gray:.3,...(row.header?{fill:.92}:{})});
    for(let j=0;j<n;j++)textBlock(cell.lines[offset+j]??'',cell.x+5,y+5+j*lineHeight,cell.w-10,lineHeight+1,{size:fontSize,bold:cell.bold});
   }
   y+=h;
  }
  for(const [i,row] of model.entries()){
   let offset=0;
   while(offset<row.lines){
    const available=Math.floor((bottom-y-10)/lineHeight);
    if(available<1||(offset===0&&row.lines<=25&&row.lines>available&&page.blocks.length)){
     next();if(i>0&&firstHeader&&firstHeader.lines<=8)paint(firstHeader,0,firstHeader.lines);
    }
    const n=Math.max(1,Math.min(row.lines-offset,Math.floor((bottom-y-10)/lineHeight)));
    paint(row,offset,n);offset+=n;
    if(offset<row.lines){next();if(i>0&&firstHeader&&firstHeader.lines<=8)paint(firstHeader,0,firstHeader.lines);}
   }
   // Preserve diagrams supplied inside table cells rather than dropping them.
   for(const figure of row.figures)if(figure.classList.contains('exam-graph'))dataGraph(figure);else diagram(figure);
  }
  y+=12;
 }
 function visit(node:Node,depth=0){
  if(depth>30||++visited>40_000)throw Error('Examination markup is too complex.');
  if(node.nodeType===3){paragraph(cleanText(node));return;}
  if(node.nodeType!==1)return;
  const el=node as Element,tag=upper(el),classes=el.classList;
  if(blocked.has(tag))return;
  if(tag==='SVG'){diagram(el);return;}
  if(classes.contains('exam-graph')){dataGraph(el);return;}
  if(classes.contains('page-break')){if(!visual||scheme)next();return;}
  if(classes.contains('answer-lines')){answerLines(Math.floor(Number(el.getAttribute('data-lines'))||5));return;}
  if(classes.contains('working-box')||classes.contains('graph-grid')){workingBox(Number(el.getAttribute('data-mm'))||45,classes.contains('graph-grid'));return;}
  if(classes.contains('cover')){
   if((booklet||blueprint)&&coverWritten)return;
   coverWritten=true;next();
   if(visual){
    pages.push(economicsCover(scheme));
    if(!scheme){
     paragraph('Instructions',{size:16,bold:true,gap:16});
     paragraph('This practice examination has two sections and a maximum of 400 marks.',{gap:16});
     paragraph('Section A: 100 marks',{bold:true});paragraph('Answer eight of the ten questions. Follow the internal choices where shown.',{gap:20});
     paragraph('Section B: 300 marks',{bold:true});paragraph('Answer four of the six questions. Each extended response question carries 75 marks.',{gap:20});
     paragraph('Use the spaces in this booklet. Show all workings where requested and label any additional work with the question number and part. Calculators may be used.');
     paragraph('Calculator make and model:');workingBox(12,false);next();
    }else{paragraph('Marking instructions',{size:16,bold:true,gap:14});paragraph('Apply the scoring guidance for each question. Count only the required choices and accept other valid responses consistent with the criteria.');}
    return;
   }
   y=90;
   if(booklet&&source){
    paragraph('Leaving Certificate · AI practice',{size:19,bold:true,align:'center',gap:24});
    paragraph(source.subjectName,{size:26,bold:true,align:'center',gap:15});
    paragraph(scheme?'Marking scheme':'Question paper',{size:18,bold:true,align:'center',gap:12});
    paragraph(source.subjectId==='maths'||source.subjectId==='english'||source.subjectId==='irish'?source.label:source.level==='ordinary'?'Ordinary Level':source.level==='foundation'?'Foundation Level':'Higher Level',{align:'center',gap:16});
    paragraph(booklet.minutes+' minutes · '+(source.subjectId==='home-economics'?'280 or 320':bookletTotal(booklet))+' marks',{size:15,align:'center',gap:28});
    rule();
    for(const [heading,,credit,instructions] of booklet.groups){
     paragraph(heading+' · '+credit+' marks',{bold:true,gap:3});
     paragraph(instructions,{gap:12});
    }
   }else if(blueprint&&source){
    paragraph('Leaving Certificate Practice Examination',{size:22,bold:true,align:'center',gap:24});
    paragraph('Economics',{size:29,bold:true,align:'center',gap:18});
    paragraph(source.level==='higher'?'Higher Level':'Ordinary Level',{size:18,bold:true,align:'center',gap:28});
    paragraph(scheme?'Marking Scheme':'2 hours 30 minutes',{size:16,bold:true,align:'center',gap:15});
    paragraph('400 marks',{size:16,bold:true,align:'center',gap:35});
    rule();
    paragraph('Instructions',{size:14,bold:true,gap:12});
    paragraph('Answer both sections. Section A: answer eight of ten questions (100 marks). Section B: answer four of six questions (300 marks).');
    if(!scheme){paragraph('Write your answers in the spaces provided. Show your workings where calculations are required.');}
    else{paragraph('Award marks according to the criteria and applicable descriptor bands. Accept other valid responses consistent with the question. Use the specified scoring arrangements.');}
   }else for(const child of Array.from(el.childNodes))visit(child,depth+1);
   next();return;
  }
  if(tag==='TABLE'){table(el);return;}
  if(tag==='HR'){rule();return;}
  if(tag==='H1'||tag==='H2'||tag==='H3'||tag==='H4'){
   if(questionHeadings.has(el))printedQuestions++;
   const group=starts.get(el);
   if(group){
    if(y>margin+85)next();
    const own=!questionHeadings.has(el);
    heading(()=>{rule();paragraph(own?cleanText(el):group[0],{size:16,bold:true,gap:9});paragraph(group[3],{bold:true,gap:10});rule();});
    if(own)return;
   }
   if(visual&&!scheme&&tag==='H2'&&classes.contains('section-heading')){
    const section=/^Section\s+([AB])\b/i.exec(cleanText(el))?.[1]?.toUpperCase();
    if(section==='A'||section==='B'){next();for(const b of economicsSectionBar(section,y))push(b);y+=43;paragraph(section==='A'?'Answer 8 out of 10 questions.':'Answer 4 out of 6 questions.',{bold:true,gap:12});return;}
   }
   if(visual&&!scheme&&tag==='H3'&&/^Question\s+(?:[2-9]|10|1[2-6])$/i.test(cleanText(el)))next();
   if(blueprint&&!scheme&&tag==='H2'&&/\bsection\s+B\b/i.test(cleanText(el)))next();
   if(blueprint&&!scheme&&tag==='H3'&&/^\s*(?:question\s+)?(?:1[2-6])\b/i.test(cleanText(el)))next();
   ensure(tag==='H1'?65:42);
   heading(()=>{
    if(visual&&!scheme&&tag==='H3')paragraph(cleanText(el),{size:12,bold:true,gap:13});
    else if(tag==='H2'&&classes.contains('section-heading')){rule();paragraph(cleanText(el),{size:16,bold:true,gap:10});rule();}
    else paragraph(cleanText(el),{size:tag==='H1'?24:tag==='H2'?16:tag==='H3'?14:12,bold:true,align:classes.contains('center')||tag==='H1'?'center':'left',gap:tag==='H1'?16:8},80);
   });
   const notice=notices.get(el);
   if(notice)heading(()=>paragraph(notice,{italic:true,size:10.5,gap:8}));
   return;
  }
  if(tag==='PRE'){paragraph(el.textContent??'',{font:'mono',size:10});return;}
  if(tag==='UL'||tag==='OL'){
   for(const [i,li] of directChildren(el,['LI']).entries())paragraph((tag==='OL'?String(i+1)+'. ':'• ')+cleanText(li),{indent:14,size:11.5});
   return;
  }
  if(tag==='P'||tag==='BLOCKQUOTE'||tag==='FIGCAPTION'||classes.contains('question')||classes.contains('prompt')||classes.contains('marking-note')||classes.contains('stimulus')){
   // Keep the prompt with its writing space whenever both fit on a page.
   const space=el.nextElementSibling;
   let reserve=0;
   if(!scheme&&space){
    if(space.classList.contains('answer-lines')){
     const count=Math.max(1,Math.min(60,Math.floor(Number(space.getAttribute('data-lines'))||5)));
     reserve=count*(visual?economicsLayout.lineHeight:17)+10;
    }else if(space.classList.contains('working-box')||space.classList.contains('graph-grid')){
     reserve=Math.min(440,Math.max(28,(Number(space.getAttribute('data-mm'))||45)*2.8346))+9;
    }
   }
   // "(a)" is sometimes tagged as marks too; the allocation has a number.
   const marks=Array.from(el.children).filter(c=>c.classList.contains('marks')&&/\d/.test(c.textContent??'')).at(-1);
   // The template already prints each Economics section's choice rule.
   if(visual&&!scheme&&/^Answer (?:8|4|eight|four) (?:out )?of (?:the )?(?:10|6|ten|six)\b/i.test(cleanText(el)))return;
   if(marks){
    const markText=cleanText(marks),text=Array.from(el.childNodes).filter(n=>n!==marks).map(inlineText).join('').trim();
    const size=12,markWidth=Math.min(210,Math.max(90,Math.ceil(measure({type:"text",x:0,y:0,width:0,height:0,size:11,font:"sans",bold:true,text:markText},markText))+8)),proto:LayoutText={type:'text',x:0,y:0,width:bodyWidth-markWidth,height:0,size,text:'',font:'sans',bold:classes.contains('question')};
    const rows=layoutTextRows(text,bodyWidth-markWidth-8,t=>measure(proto,t));
    const group=rows.length*16+7+reserve;
    ensure(group<=bottom-margin?Math.max(32,group):32);textBlock(markText,margin+bodyWidth-markWidth,y,markWidth,16,{size:11,bold:true,align:'right'});
    for(const row of rows){ensure(18);textBlock(row,margin,y,bodyWidth-markWidth-6,16,{size,bold:classes.contains('question')});y+=16;}
    y+=7;
    for(const child of Array.from(el.children))if(child!==marks&&(['SVG','FIGURE','TABLE'].includes(upper(child))||child.classList.contains('exam-graph')))visit(child,depth+1);
   }else if(!Array.from(el.children).some(c=>['TABLE','SVG','DIV','P','UL','OL','FIGURE','PRE'].includes(upper(c)))){
    if(classes.contains('stimulus'))rule(.6);
    const text=cleanText(el),bold=classes.contains('question')||classes.contains('prompt')||el.children.length===1&&['B','STRONG'].includes(upper(el.children[0]!));
    const print=()=>paragraph(text,{size:tag==='FIGCAPTION'?10.5:classes.contains('marking-note')?11:12,bold,italic:tag==='FIGCAPTION'||tag==='BLOCKQUOTE',align:classes.contains('center')?'center':'left',indent:tag==='BLOCKQUOTE'?15:0},reserve);
    const previous=page.blocks.at(-1),leadIn=!reserve&&text.length<90&&!/[.?!]$/.test(text)&&(bold||!!previous&&headingBlocks.has(previous));
    if(leadIn||!reserve&&bold&&text.length<90&&text.endsWith(':'))heading(print);else print();
    if(classes.contains('stimulus'))rule(.6);
   }else for(const child of Array.from(el.childNodes))visit(child,depth+1);
   return;
  }
  // Browser error recovery can extend an unclosed emphasis tag around
  // subsequent questions. Preserve the child blocks instead of flattening
  // entire sections, tables and diagrams into one paragraph.
  if(['SPAN','B','STRONG','I','EM','U','SMALL','SUP','SUB'].includes(tag)){
   if(el.querySelector('h2,h3,h4,p,table,div,figure,svg,ul,ol,pre')){
    for(const child of Array.from(el.childNodes))visit(child,depth+1);
    return;
   }
   const text=cleanText(el),print=()=>paragraph(text,{bold:['B','STRONG'].includes(tag),italic:['I','EM'].includes(tag)});
   if(['B','STRONG'].includes(tag)&&text.length<90&&!/[.?!]$/.test(text))heading(print);else print();return;}
  for(const child of Array.from(el.childNodes))visit(child,depth+1);
 }
 if(blueprint||booklet){const cover=document.createElement('section');cover.className='cover';visit(cover);}
 for(const node of Array.from(template.content.childNodes))visit(node);
 if(printedQuestions!==questionHeadings.size)throw Error('Some numbered questions could not be printed. Check the original response.');
 if(page.blocks.length)pages.push(page);
 if(!pages.length)throw Error('The examination markup has no printable content.');
 pages.forEach((p,i)=>{
  if(visual){if(i>0)p.blocks.push(...economicsFooter(i+1,scheme));return;}
  p.blocks.push({type:'line',x:margin,y:height-44,x2:width-margin,y2:height-44,weight:.4,gray:.5});
  p.blocks.push({type:'text',x:margin,y:height-36,width:bodyWidth-45,height:15,size:9,font:'sans',text:scheme?'StudyLC • Practice marking scheme':'StudyLC • Practice examination'});
  p.blocks.push({type:'text',x:width-margin-45,y:height-36,width:45,height:15,size:9,font:'sans',align:'right',text:String(i+1)});
 });
 return pages;
}
