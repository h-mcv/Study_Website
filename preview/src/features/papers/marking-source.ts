import {isRecord} from '../../data/legacy-snapshot.ts';
import {schemeMatches,type PaperDocument} from './paper-catalogue.ts';
import {openRenderedPdf,type RenderedPdf} from './pdf-renderer.ts';

export type MarkingSource={paper:PaperDocument;page?:number;schemes:readonly PaperDocument[];preferred?:string};
export function buildMarkingSource(paper:PaperDocument,catalogue:readonly PaperDocument[],preferred?:string,page?:number):MarkingSource|null{
 if(paper.kind!=='paper'||!catalogue.some(doc=>doc.id===paper.id&&doc.kind==='paper'))return null;
 const schemes=schemeMatches(paper,catalogue).map(match=>match.document);
 return {paper,schemes,...(preferred&&schemes.some(doc=>doc.id===preferred)?{preferred}:{}),...(page!==undefined&&Number.isInteger(page)&&page>=1&&page<=1000?{page}:{})};
}
export async function readSchemePage(scheme:PaperDocument,pageNumber:number,signal:AbortSignal,open:(paper:PaperDocument,signal:AbortSignal)=>Promise<RenderedPdf>=openRenderedPdf){
 if(scheme.kind!=='scheme'||!Number.isInteger(pageNumber)||pageNumber<1||pageNumber>1000||signal.aborted)throw Error('Choose a valid marking scheme PDF page.');
 const pdf=await open(scheme,signal);
 const abort=()=>{void pdf.destroy().catch(()=>{});};
 signal.addEventListener('abort',abort,{once:true});
 try{
  if(signal.aborted||pageNumber>pdf.numPages)throw Error('The selected scheme page is unavailable.');
  const page=await pdf.getPage(pageNumber);
  try{
   const content=await page.getTextContent();
   if(signal.aborted)throw Error('Scheme reading cancelled.');
   const pieces:string[]=[];let size=0;
   for(const item of content.items){
    if(!isRecord(item)||typeof item.str!=='string')continue;
    if(size+item.str.length+1>20000)throw Error('This page contains too much text. Paste a relevant excerpt instead.');
    pieces.push(item.str);size+=item.str.length+1;
   }
   const text=pieces.join(' ').replace(/\s+/g,' ').trim();
   if(!text)throw Error('This page has no readable text. Paste the relevant excerpt manually.');
   return {text:text.slice(0,3500),truncated:text.length>3500};
  }finally{page.cleanup();}
 }finally{signal.removeEventListener('abort',abort);await pdf.destroy().catch(()=>{});}
}
