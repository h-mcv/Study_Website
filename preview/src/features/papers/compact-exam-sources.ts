import {openPdfData,type RenderedPdf} from './pdf-renderer.ts';
import {loadWholeExamSources,type WholeExamInputs,type WholeExamSource} from './whole-exam-generator.ts';

// The compact mode sends all readable text, with page boundaries, from both
// complete reference pairs and the applicable specification. It never uses an
// AI summary, silently truncates a source, or substitutes an unknown syllabus.
export const compactSourceLimit=600_000;
export const compactDocumentLimit=320_000;
export class CompactExamSourceError extends Error {}
const pageLimit=180;
type OpenPdf=(data:Uint8Array,signal:AbortSignal)=>Promise<RenderedPdf>;
function decode(data:string){return Uint8Array.from(atob(data),c=>c.charCodeAt(0));}
function cancelled(signal:AbortSignal){if(signal.aborted)throw Error('Generation cancelled.');}
export function examPageText(items:readonly unknown[]){
 let out='';
 for(const item of items){
  if(!item||typeof item!=='object'||!('str' in item)||typeof item.str!=='string')continue;
  // Retain meaningful line breaks and mathematical notation. Remove only
  // control characters and redundant horizontal whitespace.
  const text=Array.from(item.str).filter(ch=>{const code=ch.charCodeAt(0);return code===9||code===10||code===13||code>=32&&code!==127;}).join('').replace(/[ \t]+/g,' ');
  out+=text+('hasEOL' in item&&item.hasEOL===true?'\n':' ');
 }
 return out.split('\n').map(line=>line.trim()).filter(Boolean).join('\n');
}
export async function extractExamSourceText(source:WholeExamSource,signal:AbortSignal,open:OpenPdf=openPdfData){
 cancelled(signal);
 const pdf=await open(decode(source.data),signal);
 let text='',readable=0,empty=0;
 try{
  if(pdf.numPages<1||pdf.numPages>pageLimit)throw new CompactExamSourceError(source.label+' exceeds the compact-mode page limit.');
  for(let n=1;n<=pdf.numPages;n++){
   cancelled(signal);
   const page=await pdf.getPage(n);
   try{
    const body=examPageText((await page.getTextContent()).items);
    readable+=body.length;
    if(!body)empty++;
    text+='\n[Source page '+n+' of '+pdf.numPages+']\n'+(body||'[No extractable text on this page; visual content or blank page not reproduced.]')+'\n';
    if(text.length>compactDocumentLimit)throw new CompactExamSourceError(source.label+' exceeds the compact text limit.');
   }finally{page.cleanup();}
  }
 }finally{await pdf.destroy().catch(()=>{});}
 cancelled(signal);
 if(readable<150||empty>Math.max(3,Math.floor(pdf.numPages*.5)))throw new CompactExamSourceError(source.label+' has insufficient readable text for compact generation.');
 return {label:source.label,data:text.trim()};
}
export async function compactExamSources(sources:readonly WholeExamSource[],signal:AbortSignal,progress:(message:string)=>void,open:OpenPdf=openPdfData){
 if(sources.length!==5)throw Error('Compact generation requires two complete question-paper/marking-scheme pairs and the specification.');
 let total=0;
 const extracted:WholeExamSource[]=[];
 for(const source of sources){
  cancelled(signal);
  progress('Reading '+source.label.toLowerCase()+' locally…');
  const item=await extractExamSourceText(source,signal,open);
  total+=item.data.length;
  if(total>compactSourceLimit)throw new CompactExamSourceError('The five source texts exceed the compact reference limit. No source text was discarded.');
  extracted.push(item);
 }
 return extracted;
}
export async function loadCompactExamSources(input:WholeExamInputs,open:OpenPdf=openPdfData){
 const {identity,sources}=await loadWholeExamSources(input,2);
 const textSources=await compactExamSources(sources,input.signal,input.progress,open);
 return {identity,sources:textSources};
}

/** Select the transport before submitting any AI request. If faithful text
 * extraction cannot fit within the input budget, send the same original PDFs
 * once instead of discarding source material or asking the user to switch modes. */
export async function prepareCompactExamSources(sources:readonly WholeExamSource[],signal:AbortSignal,progress:(message:string)=>void,open:OpenPdf=openPdfData){
 try{return {sources:await compactExamSources(sources,signal,progress,open),compact:true as const};}
 catch(error){
  if(signal.aborted||!(error instanceof CompactExamSourceError))throw error;
  progress('Using the complete original PDFs: '+error.message);
  return {sources:[...sources],compact:false as const,reason:error.message};
 }
}

export async function loadBookletReferences(input:WholeExamInputs){
 const result=await loadWholeExamSources(input,2,async source=>{
  // The legacy engineering and construction syllabuses are scanned.
  // Keep the PDF intact instead of asking the model to infer its contents.
  if(source.label==='Official course specification'&&['engineering','construction-studies'].includes(input.paper.subjectId)&&source.data.length<=1_000_000)return source;
  return extractExamSourceText(source,input.signal);
 });
 const texts=result.sources.filter(s=>!s.data.startsWith('JVBERi0'));
 if(texts.some(s=>s.data.length>compactDocumentLimit)||texts.reduce((n,s)=>n+s.data.length,0)>compactSourceLimit)
  throw new CompactExamSourceError('The complete booklet references exceed the request budget. No request was submitted.');
 return result;
}
