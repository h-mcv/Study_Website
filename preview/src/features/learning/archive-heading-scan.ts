import {isRecord} from '../../data/legacy-snapshot.ts';
import {type PaperDocument,schemeMatches} from '../papers/paper-catalogue.ts';
import {openRenderedPdf,type RenderedPdf} from '../papers/pdf-renderer.ts';
export const MAX_SCAN_PAGES=60;
export type PageHeading={number:number;page:number;marks?:number};
export type ArchiveHeadingCandidate={reference:string;paperStarts:number[];schemeStarts:number[];marks?:number};
const clean=(line:string)=>line.normalize('NFKC').replaceAll('Ɵ','ti').trim().replace(/\s+/g,' ');
/** Header recognition is deliberately conservative, not question segmentation.
 * Headings are only page-location suggestions; a student reviews actual ranges. */
export function pageQuestionHeadings(text:string,page:number,kind:'paper'|'scheme'):PageHeading[]{
 if(!Number.isInteger(page)||page<1||page>1000||text.length>28000)return [];
 const rows=new Map<number,PageHeading>();
 for(const raw of text.split('\n')){
  const line=clean(raw);
  const model=kind==='scheme'?/^Q\s*(\d{1,2})\s+Model Solution\s*[-–—]\s*(\d{1,3})\s+marks\b/i.exec(line):null;
  const full=/^Question\s+(\d{1,2})(?:\s*\(Suggested maximum time:\s*\d{1,3}\s+minutes?\))?\s*$/i.exec(line);
  const part=kind==='scheme'?/^(\d{1,2})\s*\([a-z]\)(?:\s*\([ivx]+\))?\s*$/i.exec(line):null;
  const match=model??full??part;
  if(!match)continue;
  const number=Number(match[1]);
  if(number<1||number>40)continue;
  const marks=model?Number(model[2]):undefined,old=rows.get(number);
  if(!old||old.marks===undefined&&marks!==undefined)rows.set(number,{number,page,...(marks!==undefined&&marks>=1&&marks<=400?{marks}:{})});
 }
 return [...rows.values()];
}
export function combineArchiveHeadings(paper:readonly PageHeading[],scheme:readonly PageHeading[]):ArchiveHeadingCandidate[]{
 const unique=(values:number[])=>[...new Set(values)].sort((a,b)=>a-b);
 const numbers=unique(paper.map(h=>h.number));
 return numbers.map(number=>{
  const matching=scheme.filter(h=>h.number===number);
  const marks=unique(matching.flatMap(h=>h.marks===undefined?[]:[h.marks]));
  return {reference:'Question '+number,paperStarts:unique(paper.filter(h=>h.number===number).map(h=>h.page)),schemeStarts:unique(matching.map(h=>h.page)),...(marks.length===1?{marks:marks[0]!}:{})};
 });
}
export async function scanArchiveHeadings(paper:PaperDocument,scheme:PaperDocument,signal:AbortSignal,open:(doc:PaperDocument,signal:AbortSignal)=>Promise<RenderedPdf>=openRenderedPdf){
 if(paper.kind!=='paper'||scheme.kind!=='scheme'||!schemeMatches(paper,[paper,scheme]).some(m=>m.document.id===scheme.id)||signal.aborted)throw Error('Choose a compatible paper and scheme.');
 async function scan(doc:PaperDocument){
  const pdf=await open(doc,signal);
  try{
   if(signal.aborted||pdf.numPages>MAX_SCAN_PAGES||pdf.numPages<1)throw Error('Heading scan supports documents up to 60 pages. Use manual page selection for larger documents.');
   const rows:PageHeading[]=[];
   for(let p=1;p<=pdf.numPages;p++){
    if(signal.aborted)throw Error('Heading scan cancelled.');
    const page=await pdf.getPage(p);
    try{
     const content=await page.getTextContent();
     if(signal.aborted)throw Error('Heading scan cancelled.');
     let text='';
     for(const item of content.items){if(!isRecord(item)||typeof item.str!=='string')continue;text+=item.str+(item.hasEOL===true?'\n':' ');if(text.length>28000)break;}
     rows.push(...pageQuestionHeadings(text,p,doc.kind));
    }finally{page.cleanup();}
   }
   return {rows,pages:pdf.numPages};
  }finally{await pdf.destroy().catch(()=>{});}
 }
 const p=await scan(paper),s=await scan(scheme);
 if(signal.aborted)throw Error('Heading scan cancelled.');
 return {candidates:combineArchiveHeadings(p.rows,s.rows),paperPages:p.pages,schemePages:s.pages};
}
