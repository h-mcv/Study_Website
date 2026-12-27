import type {PaperDocument} from './paper-catalogue.ts';
import {openPdfData} from './pdf-renderer.ts';

export type ExamQualityAudit={warnings:string[];checked:number;matched:number;template:string|null};
const normalized=(value:string)=>value.normalize('NFKC').toLowerCase().replace(/[\u00ad]/g,'').replace(/[\u2018\u2019]/g,"'").replace(/[\u2010-\u2015]/g,'-').replace(/-\s+(?=\p{L})/gu,'').replace(/\s+/g,' ').trim();
export function verifyCurriculumQuotes(quotes:readonly {id:string;quote:string}[],spec:string){
 const source=normalized(spec),warnings:string[]=[];let matched=0;
 for(const {id,quote} of quotes){
  // Models often wrap verbatim evidence in quotation marks.
  const needle=normalized(quote).replace(/^"(.+)"$|^“(.+)”$/u,'$1$2').trim();
  if(needle.length<25||needle.length>180||!source.includes(needle))warnings.push('Question '+id+': specification quotation could not be matched.');
  else matched++;
 }
 return {checked:quotes.length,matched,warnings};
}
export function economicsTemplate(paper:Pick<PaperDocument,'cycle'|'subjectName'|'year'|'level'>){
 // The 2024–2026 written papers use these section counts. Do not apply
 // this blueprint to earlier arrangements or a future revised specification.
 if(paper.cycle!=='lc'||paper.subjectName.trim().toLowerCase()!=='economics'||paper.year<2024||paper.year>2026||!['higher','ordinary'].includes(paper.level))return null;
 return {name:'LC Economics 2024–2026 written paper',minutes:150,total:400,sections:[{id:'A',choose:8,marks:100,questions:Array.from({length:10},(_,i)=>i+1)},{id:'B',choose:4,marks:300,questions:Array.from({length:6},(_,i)=>i+11)}]};
}
export function verifyEconomicsQuestions(ids:readonly number[]){
 const expected=Array.from({length:16},(_,i)=>i+1);
 if(ids.length===16&&ids.every((n,i)=>n===expected[i]))return [];
 return ['The paper does not contain exactly Questions 1–16 in order (10 short, 6 extended). Check the assessment structure.'];
}
export async function auditExamQuality(paperHtml:string,schemeHtml:string,source:Pick<PaperDocument,'cycle'|'subjectName'|'year'|'level'>,specData:string,signal:AbortSignal,specIsText=false):Promise<ExamQualityAudit>{
 const template=economicsTemplate(source),warnings:string[]=[];
 const result:ExamQualityAudit={warnings,checked:0,matched:0,template:template?.name??null};
 // Inert HTML parsing; never execute or attach model output.
 if(typeof document==='undefined')return {...result,warnings:['Curriculum check unavailable outside the browser.']};
 const paper=document.createElement('template'),scheme=document.createElement('template');
 paper.innerHTML=paperHtml;scheme.innerHTML=schemeHtml;
 if(template){
  const ids=Array.from(paper.content.querySelectorAll('h3')).map(h=>/^\s*(?:question\s+)?(\d+)\b/i.exec(h.textContent??'')).filter(m=>m!==null).map(m=>Number(m![1]));
  warnings.push(...verifyEconomicsQuestions(ids));
 }
 const quotes=Array.from(scheme.content.querySelectorAll('p.curriculum-evidence')).slice(0,200).map(p=>({id:(p.getAttribute('data-question')??'?').slice(0,20),quote:(p.textContent??'').trim()}));
 if(!quotes.length){warnings.push('No exact curriculum evidence was supplied by the model.');return result;}
 if(template){
  const ids=new Set(quotes.map(q=>q.id.toUpperCase().replace(/^[ABQ]\s*/,'').trim()));
  const missing=Array.from({length:16},(_,i)=>String(i+1)).filter(id=>!ids.has(id));
  if(missing.length)warnings.push('Missing curriculum evidence for question(s): '+missing.join(', ')+'.');
 }
 try{
  if(specIsText){
   const checked=verifyCurriculumQuotes(quotes,specData.replace(/\[Source page \d+ of \d+\]/g,'').replace(/\[No extractable text on this page; visual content or blank page not reproduced\.\]/g,''));
   result.checked=checked.checked;result.matched=checked.matched;warnings.push(...checked.warnings);return result;
  }
  const bytes=Uint8Array.from(atob(specData),c=>c.charCodeAt(0));
  const pdf=await openPdfData(bytes,signal);
  let text='';
  try{
   if(pdf.numPages>180)throw Error('Specification too long for local evidence check.');
   for(let n=1;n<=pdf.numPages;n++){
    if(signal.aborted)throw Error('Cancelled.');
    const page=await pdf.getPage(n);
    try{const content=await page.getTextContent();text+=' '+content.items.map(item=>item&&typeof item==='object'&&'str' in item&&typeof item.str==='string'?item.str:'').join(' ');}
    finally{page.cleanup();}
    if(text.length>500_000)throw Error('Specification text exceeds limit.');
   }
  }finally{await pdf.destroy().catch(()=>{});}
  if(text.trim().length<150)throw Error('Specification text is unavailable.');
  const checked=verifyCurriculumQuotes(quotes,text);
  result.checked=checked.checked;result.matched=checked.matched;warnings.push(...checked.warnings);
 }catch(error){if(signal.aborted)throw error;warnings.push('The official PDF text could not be checked locally; syllabus alignment remains unverified.');}
 return result;
}
