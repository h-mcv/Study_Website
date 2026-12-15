import {isRecord} from '../../data/legacy-snapshot.ts';
import {manifestUrl,readPaperCatalogue,schemeMatches,type ExamCycle,type PaperDocument} from '../papers/paper-catalogue.ts';
import {openRenderedPdf,type RenderedPdf} from '../papers/pdf-renderer.ts';
import {archiveSelection,type ArchiveSelection} from './exam-evidence.ts';
import {extractMaterialQuestions,type ExtractedQuestion} from './material-extraction.ts';
import {type createStudyAiJson} from '../../data/study-ai-json.ts';

export async function loadMaterialArchive(cycle:ExamCycle,signal:AbortSignal){
 const response=await fetch(manifestUrl,{signal,credentials:'omit',referrerPolicy:'no-referrer'});
 if(!response.ok||Number(response.headers.get('content-length'))>8_000_000)throw Error('Exam catalogue unavailable.');
 const raw=await response.text();
 if(raw.length>8_000_000||signal.aborted)throw Error('Exam catalogue unavailable.');
 return readPaperCatalogue(JSON.parse(raw),cycle).documents;
}
/** Reuse the same decoded PDF for every page in a reviewed range.
 * Never silently omit a blank, unreadable or missing continuation page. */
export async function readArchiveMaterialRange(document:PaperDocument,first:number,last:number,signal:AbortSignal,open:(doc:PaperDocument,signal:AbortSignal)=>Promise<RenderedPdf>=openRenderedPdf){
 if(!Number.isInteger(first)||!Number.isInteger(last)||first<1||last>1000||last<first||last-first>=6||signal.aborted)throw Error('Choose a valid range of up to six PDF pages.');
 const pdf=await open(document,signal);
 try{
  if(signal.aborted||last>pdf.numPages)throw Error('Page unavailable.');
  const rows:{page:number;text:string}[]=[];
  for(let n=first;n<=last;n++){
   if(signal.aborted)throw Error('Reading cancelled.');
   const page=await pdf.getPage(n);
   try{
    const content=await page.getTextContent();
    if(signal.aborted)throw Error('Reading cancelled.');
    const parts:string[]=[];let size=0;
    for(const item of content.items){
     if(!isRecord(item)||typeof item.str!=='string')continue;
     const piece=item.str+(item.hasEOL===true?'\n':' ');
     size+=piece.length;if(size>14000)throw Error('Page text is too long. Use a smaller permitted excerpt.');
     parts.push(piece);
    }
    const text=parts.join('').trim();
    if(!text)throw Error('PDF page '+n+' has no readable text. Use the original viewer.');
    rows.push({page:n,text});
   }finally{page.cleanup();}
  }
  return rows;
 }finally{await pdf.destroy().catch(()=>{});}
}
export async function readArchiveMaterialPage(document:PaperDocument,pageNumber:number,signal:AbortSignal,open:(doc:PaperDocument,signal:AbortSignal)=>Promise<RenderedPdf>=openRenderedPdf){
 const rows=await readArchiveMaterialRange(document,pageNumber,pageNumber,signal,open);
 return rows[0]!;
}
export type ArchiveImportDraft={row:ExtractedQuestion;archive:ArchiveSelection;minutes?:number};
export async function extractArchiveMaterial(paper:PaperDocument,scheme:PaperDocument,paperPage:number,schemePage:number,request:ReturnType<typeof createStudyAiJson>,signal:AbortSignal){
 const archive=archiveSelection(paper,scheme,schemePage,paperPage);
 if(!archive||!schemeMatches(paper,[paper,scheme]).length)throw Error('Choose a compatible examination paper and marking scheme.');
 const page=await readArchiveMaterialPage(paper,paperPage,signal);
 const result=await extractMaterialQuestions({kind:'sec-paper',page},request,signal);
 if(result.status!=='ready')return {status:result.status};
 const marking=await readArchiveMaterialPage(scheme,schemePage,signal);
 // Never auto-match scheme marks or transcribe a guessed solution. The
 // student chooses the exact relevant excerpt in the reviewed question editor.
 const drafts:ArchiveImportDraft[]=result.value.map(row=>({row:{...row,solution:'',workings:'',teacherMarks:null,uncertain:true},archive}));
 return {status:'ready' as const,drafts,schemeText:marking.text};
}
