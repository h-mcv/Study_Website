import {bookletIdentity} from './lc-booklet.ts';
import {layoutFont,layoutTextRows,type LayoutPage,type LayoutText} from './whole-exam-layout.ts';
import {renderWholeExamPdf,type PdfLayoutPage} from './whole-exam-pdf.ts';
import {composeRichExamHtml} from './rich-exam-html.ts';
import {auditExamQuality,economicsTemplate,type ExamQualityAudit} from './exam-quality.ts';
import type {PaperDocument} from './paper-catalogue.ts';
import {loadWholeExamSources,ReferenceLimitError,type WholeExamInputs} from './whole-exam-generator.ts';
import {loadBookletReferences,prepareCompactExamSources} from './compact-exam-sources.ts';
import {ownsEconomicsLayout} from './economics-exam-template.ts';
import {readOneShotDraft,saveOneShotDraft,discardOneShotDraft} from './one-shot-draft-store.ts';

const marker=(line:string)=>line.trim().replace(/^#+\s*/,'').replace(/^\*+|\*+$/g,'').replace(/^=+\s*|\s*=+$/g,'').trim().toLowerCase();
/** A plain document response, not an assessment schema. No model content is
 * executed or inserted as HTML. Missing sections are the only content gate. */
export function splitOneShotExam(response:unknown){
 if(typeof response!=='string'||response.length>600_000)throw Error('The one-prompt response did not contain readable document text.');
 const lines=response.replace(/\r\n?/g,'\n').split('\n');
 const explicit=(line:string,label:string)=>/^={3,}.*={3,}$/.test(line.trim())&&marker(line)===label;
 const markedPaper=lines.findIndex(l=>explicit(l,'question paper'));
 const paperStart=markedPaper>=0?markedPaper:lines.findIndex(l=>marker(l)==='question paper');
 const markedScheme=lines.findIndex((l,i)=>i>paperStart&&explicit(l,'marking scheme'));
 const schemeStart=markedScheme>=0?markedScheme:lines.findIndex((l,i)=>i>paperStart&&marker(l)==='marking scheme');
 if(schemeStart<0)throw Error('The AI did not return a separate marking scheme in its one response.');
 // An ordinary 'End' heading can be legitimate marking content. Only the
 // explicit delimiter (at the end of the response) is a completion receipt.
 let last=lines.length-1;while(last>=0&&(!lines[last]!.trim()||/^\x60\x60\x60$/.test(lines[last]!.trim())))last--;
 const end=last>schemeStart&&explicit(lines[last]!,'end')?last:-1;
 const paper=lines.slice(paperStart+1,schemeStart).join('\n').trim(),scheme=lines.slice(schemeStart+1,end<0?undefined:end).join('\n').trim();
 if(!paper||!scheme)throw Error('The AI returned an empty question paper or marking scheme.');
 return {paper,scheme,ended:end>=0};
}
export function composeOneShotText(text:string,measure:(block:LayoutText,text:string)=>number):LayoutPage[]{
 const width=595.28,height=841.89,margin=44,bottom=height-margin-24,bodyWidth=width-2*margin;
 const pages:LayoutPage[]=[];let page:LayoutPage={width,height,blocks:[]},y=margin,code=false;
 function next(){if(page.blocks.length)pages.push(page);page={width,height,blocks:[]};y=margin;}
 function ensure(n:number){if(y+n>bottom&&page.blocks.length)next();}
 function paragraph(value:string,options:{size?:number;bold?:boolean;font?:'sans'|'mono';align?:'left'|'center'}={}){
  if(!value.trim())return;
  const b:LayoutText={type:'text',x:margin,y:0,width:bodyWidth,height:0,size:options.size??12,font:options.font??'sans',text:'',...(options.bold?{bold:true}:{}),...(options.align?{align:options.align}:{})};
  const leading=b.size*1.16;
  const rows=layoutTextRows(value,b.width,t=>measure(b,t),b.font==='mono');
  for(const row of rows){
   ensure(leading+3);
   if(row.trim())page.blocks.push({...b,y,height:leading+2,text:row});
   y+=leading+2;
  }
  y+=options.font==='mono'?0:4;
 }
 for(const line of text.split('\n')){
  const trimmed=line.trim();
  if(/^~~~|^\x60\x60\x60/.test(trimmed)){code=!code;continue;}
  if(code){if(!trimmed)y+=13.6;else paragraph(line,{font:'mono',size:10});continue;}
  if(/^\[PAGE BREAK\]$/i.test(trimmed)){next();continue;}
  const space=/^\[ANSWER LINES:\s*(\d{1,3})\s*\]$/i.exec(trimmed);
  if(space){for(let i=0;i<Math.min(60,Number(space[1]));i++){ensure(19);y+=17;page.blocks.push({type:'line',x:margin,y,x2:width-margin,y2:y,weight:.35,gray:.45});}y+=7;continue;}
  if(!trimmed){y+=6;continue;}
  if(/^_{5,}$/.test(trimmed)){ensure(19);y+=17;page.blocks.push({type:'line',x:margin,y,x2:width-margin,y2:y,weight:.35,gray:.45});continue;}
  if(/^[-*_]{3,}$/.test(trimmed)){ensure(12);page.blocks.push({type:'line',x:margin,y:y+4,x2:width-margin,y2:y+4,weight:.5,gray:.4});y+=12;continue;}
  if(/^\|?\s*:?-{2,}/.test(trimmed)&&trimmed.includes('|'))continue;
  const heading=/^(#{1,6})\s+(.+)$/.exec(trimmed);
  const clean=(s:string)=>s.replace(/\*\*([^*]+)\*\*/g,'$1').replace(/__([^_]+)__/g,'$1').replace(/\x60([^\x60]+)\x60/g,'$1');
  if(heading){ensure(45);paragraph(clean(heading[2]!),{bold:true,size:heading[1]!.length===1?20:heading[1]!.length===2?16:13,...(heading[1]!.length===1?{align:'center' as const}:{})});}
  else if(trimmed.startsWith('|')&&trimmed.endsWith('|'))paragraph(clean(trimmed),{font:'mono',size:10});
  else if(/^(\*\*|__).+(\*\*|__)$/.test(trimmed))paragraph(clean(trimmed),{bold:true});
  else paragraph(clean(line));
 }
 if(page.blocks.length)pages.push(page);
 if(!pages.length||pages.length>100)throw Error('The AI document has no printable content or exceeds the 100-page safety limit.');
 pages.forEach((p,i)=>p.blocks.push({type:'text',x:margin,y:height-margin-5,width:bodyWidth,height:16,size:9,font:'sans',align:'center',text:String(i+1)}));
 return pages;
}
export async function renderOneShotResponse(response:unknown,signal:AbortSignal,options?:{source:PaperDocument;booklet?:boolean;audit?:ExamQualityAudit}){
 if(typeof response==='string'&&response.startsWith('=== PROVIDER INCOMPLETE ===\n'))throw Error('Gemini reached its generation limit before completing the exam. Its partial response is available for inspection.');
 const split=splitOneShotExam(response);
 if(options?.booklet||[split.paper,split.scheme].some(t=>/<article\b[^>]*\bdata-lc-booklet\b/i.test(t))){
  if(!split.ended||![split.paper,split.scheme].every(t=>/<article\b[^>]*>[\s\S]+<\/article>\s*(?:```)?\s*$/i.test(t)))throw Error('A complete booklet and marking scheme with a final completion marker are required.');
  split.paper=split.paper.replace(/<article\b/i,'<article data-lc-booklet="1"');
  split.scheme=split.scheme.replace(/<article\b/i,'<article data-lc-booklet="1"');
 }
 if(ownsEconomicsLayout(options?.source)&&(!split.ended||!/<article\b/i.test(split.paper)||!/<article\b/i.test(split.scheme)))throw Error('The Economics template requires a complete question paper and marking scheme in the supported structured format.');
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 if(!ctx)throw Error('Exam rendering unavailable.');
 const measure=(b:LayoutText,t:string)=>{ctx.font=layoutFont(b);return ctx.measureText(t).width;};
 const notice='Experimental AI draft - not independently reviewed.'+(split.ended?'':' The response did not include its final completion marker; check for missing material.')+'\n\n';
 const warnings:string[]=[];
 const compose=(text:string,isScheme:boolean):PdfLayoutPage[]=>{
  if(!/<(?:article|section|div|h[1-4]|p|table|svg)\b/i.test(text))return composeOneShotText(notice+text,measure);
  const safe=(value:string)=>value.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const audit=options?.audit;
  // The paper is composed first, so its findings are known to the scheme.
  const items=[...warnings,...(audit?.warnings??[])];
  const list=items.length?'<h3>Items requiring review</h3><ul>'+items.map(w=>'<li>'+safe(w)+'</li>').join('')+'</ul>':'';
  const appendix=isScheme&&(audit||items.length)?'<div class="page-break"></div><h2>StudyLC quality checks</h2>'+(audit?'<p>Specification quotations matched: '+audit.matched+' of '+audit.checked+'. Matching a quotation does not establish that the question is appropriate.</p>':'')+(list||'<p>No structural or quotation-matching warning was detected. Educational accuracy has not been independently reviewed.</p>'):'';
  // The appendix is StudyLC's own, so it sits inside the model's article.
  const pages=composeRichExamHtml(appendix?/<\/article>/i.test(text)?text.replace(/<\/article>(?![\s\S]*<\/article>)/i,()=>appendix+'</article>'):text+appendix:text,measure,isScheme,options?.source,warnings);
  const first=pages[0]!;
  // The Economics cover has its own panel on the right.
  first.blocks.push({type:'text',x:44,y:24,width:ownsEconomicsLayout(options?.source)&&!isScheme?340:first.width-88,height:21,size:9,font:'sans',align:'center',text:split.ended?'Experimental AI draft - not independently reviewed.':'Incomplete response marker - check for missing material before using this draft.'});
  return pages;
 };
 const paper=compose(split.paper,false),scheme=compose(split.scheme,true);
 canvas.width=1;canvas.height=1;
 const paperPdf=await renderWholeExamPdf(paper,false,signal),schemePdf=await renderWholeExamPdf(scheme,true,signal);
 return {paperPdf,schemePdf,ended:split.ended,paperPages:paper.length,schemePages:scheme.length,warnings};
}
export async function generateOneShotExam(input:WholeExamInputs&{scope?:string;quality?:boolean;balanced?:boolean;compact?:boolean;onDraft?:(raw:string)=>void}){
 const {signal,progress,scope}=input;
 const saved=scope?await readOneShotDraft(scope,input.paper.id):null;
 if(signal.aborted)throw Error('Generation cancelled.');
 const booklet=input.quality!==false&&input.compact?bookletIdentity(input.paper):undefined;
 const requireBooklet=saved?saved.booklet===true:!!booklet;
 let raw:unknown=saved?.raw;
 let audit=saved?.audit;
 let captured=false;
 async function capture(response:unknown){
  if(typeof response!=='string'||!response.trim()||response.length>600_000)throw Error('The one-prompt response did not contain readable document text.');
  raw=response;
  if(scope)await saveOneShotDraft(scope,input.paper.id,response,undefined,requireBooklet);
  captured=true;input.onDraft?.(response);
 }
 if(saved){
  progress('Recovering the existing AI response; no new generation request…');
  input.onDraft?.(saved.raw);
 }else{

  // Some papers without a booklet format are too large to send as PDFs.
  let text=!!booklet;
  const original=booklet?await loadBookletReferences(input):await loadWholeExamSources(input,input.compact||input.balanced?2:3).catch(error=>{
   if(signal.aborted||!(error instanceof ReferenceLimitError))throw error;
   progress('The original PDFs are too large to send. Reading their text locally…');
   text=true;return loadBookletReferences(input);
  });
  const {identity}=original;
  const {sources,compact}=text?{sources:original.sources,compact:true}:input.compact?await prepareCompactExamSources(original.sources,signal,progress):{sources:original.sources,compact:false};
  const quality=input.quality!==false,blueprint=quality?economicsTemplate(input.paper):null;

  const requestIdentity=booklet?JSON.stringify({...JSON.parse(identity),booklet}):blueprint?JSON.stringify({...JSON.parse(identity),verifiedFormat:blueprint,...(ownsEconomicsLayout(input.paper)?{layoutTemplate:'lc-economics-hl-2025-v1'}:{})}):identity;
  progress(input.paper.kind==='scheme'?'Sending language marking references to Gemini…':compact?'Sending the locally prepared paper references and syllabus to Gemini…':'Sending multiple original papers, matching schemes and syllabus to Gemini…');
  if(signal.aborted)throw Error('Generation cancelled.');
  const response=await input.call({stage:'generate',identity:requestIdentity,sources,format:compact?'one-shot-compact-v5':input.compact||input.balanced?'one-shot-balanced-v4':quality?'one-shot-quality-v3':'one-shot-html-v2'},signal,capture);
  // Mocks and alternative clients may not implement the early capture callback.
  if(!captured)await capture(response);
  if(quality&&typeof raw==='string'&&!raw.startsWith('=== PROVIDER INCOMPLETE ===')&&typeof document!=='undefined'){
   progress('Checking examination structure and the specification evidence…');
   try{
    const split=splitOneShotExam(raw);
    if(/<article\b/i.test(split.scheme)&&typeof document.createElement('template').content!=='undefined'){
     audit=sources.at(-1)?.label!=='Official course specification'?{warnings:['Practice based on marking schemes only. No question paper or specification was supplied.'],matched:0,checked:0,template:null}:await auditExamQuality(split.paper,split.scheme,input.paper,sources[sources.length-1]!.data,signal,compact&&!sources[sources.length-1]!.data.startsWith('JVBERi0'));
     if(scope)await saveOneShotDraft(scope,input.paper.id,raw,audit,requireBooklet);
    }
   }catch(error){if(signal.aborted)throw error;audit={warnings:['The curriculum check could not complete.'],checked:0,matched:0,template:blueprint?.name??null};if(scope)await saveOneShotDraft(scope,input.paper.id,raw,audit,requireBooklet);}
  }
 }
 if(signal.aborted)throw Error('Generation cancelled.');
 progress('Converting the saved AI response into two PDF files…');
 try{
  const pair=await renderOneShotResponse(raw,signal,{source:input.paper,booklet:requireBooklet,...(audit?{audit}:{})});
  return {...pair,complete:async()=>{if(scope)await discardOneShotDraft(scope,input.paper.id);}};
 }catch(error){
  if(signal.aborted)throw error;
  const incomplete=typeof raw==='string'&&raw.startsWith('=== PROVIDER INCOMPLETE ===');
  throw Error((error instanceof Error?error.message:'PDF conversion failed.')+(scope?' The original AI response has been retained. '+(incomplete?'Converting it again cannot complete it: discard the unfinished exam, then create it again.':'Retry PDF conversion or download the response.'):''));
 }
}
