import { isRecord } from '../../data/legacy-snapshot.ts';
import { openRenderedPdf, type RenderedPdf } from './pdf-renderer.ts';
import { pageMatch,pageExcerpt,searchTerms,pageDifficulty,type SearchMode,type Difficulty,type QuestionHit } from './question-search.ts';
import type { PaperDocument } from './paper-catalogue.ts';
export type SearchSummary={hits:QuestionHit[];scanned:number;failed:number;partial:number;emptyPages:number;cancelled:boolean};
const maxPapers=8,maxBytes=64*1024*1024,maxPages=100,maxPageText=20_000;
export async function scanQuestions(documents:readonly PaperDocument[],query:string,mode:SearchMode,signal:AbortSignal,onProgress:(value:string)=>void,open:(paper:PaperDocument,signal:AbortSignal)=>Promise<RenderedPdf>=openRenderedPdf,difficulty:Difficulty='all'):Promise<SearchSummary>{
 if(!searchTerms(query,mode)||documents.length<1||documents.length>maxPapers||new Set(documents.map(doc=>doc.id)).size!==documents.length||documents.some(doc=>doc.kind!=='paper'||!Number.isSafeInteger(doc.bytes)||doc.bytes<=0)||documents.reduce((sum,doc)=>sum+doc.bytes,0)>maxBytes)throw Error('Select one to eight exam papers (up to 64 MB total) and a topic.');
 const result:SearchSummary={hits:[],scanned:0,failed:0,partial:0,emptyPages:0,cancelled:false};
 for(let index=0;index<documents.length;index++){
  if(signal.aborted)break;
  const paper=documents[index]!;
  let pdf:RenderedPdf|null=null;
  let incomplete=false;
  try{
   onProgress('Searching '+paper.year+' '+paper.label+' ('+(index+1)+'/'+documents.length+')…');
   pdf=await open(paper,signal);
   const abort=()=>{void pdf?.destroy().catch(()=>{});};
   signal.addEventListener('abort',abort,{once:true});
   try{
    if(pdf.numPages>maxPages)incomplete=true;
    for(let page=1;page<=Math.min(pdf.numPages,maxPages);page++){
     if(signal.aborted){incomplete=true;break;}
     const item=await pdf.getPage(page);
     try{
      const data=await item.getTextContent();
      const parts:string[]=[];let length=0;
      for(const entry of data.items){
       if(!isRecord(entry)||typeof entry.str!=='string')continue;
       if(length+entry.str.length+1>maxPageText){incomplete=true;break;}
       parts.push(entry.str);length+=entry.str.length+1;
      }
      const text=parts.join(' ');
      if(!text.trim())result.emptyPages++;
      else if((mode!=='topic'||page>1)&&pageMatch(text,query,mode)){
       const classification=pageDifficulty(text);
       if(difficulty==='all'||classification===difficulty){
        const matched=mode==='topic'?searchTerms(query,mode)?.find(term=>pageMatch(text,term,'phrase'))??query:query;
        result.hits.push({file:paper.id,page,snippet:pageExcerpt(text,matched),difficulty:classification});
       }
      }
     }finally{item.cleanup();}
    }
   }finally{signal.removeEventListener('abort',abort);}
   if(incomplete)result.partial++;else result.scanned++;
  }catch{if(!signal.aborted)result.failed++;}
  finally{await pdf?.destroy().catch(()=>{});}
 }
 result.cancelled=signal.aborted;
 return result;
}
