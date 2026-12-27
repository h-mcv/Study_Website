import {scanSourcePage} from './scan-source-page.ts';
import {fieldsForFile} from './source-fields.ts';
import type { DetectedPaperField } from './paper-field-geometry.ts';
import { getPdfOperatorCodes, openRenderedPdf } from './pdf-renderer.ts';
import type { PaperDocument } from './paper-catalogue.ts';
import type { PaperDraft } from './paper-workspace.ts';
export type { DetectedPaperField };
export type PaperFieldScan={fields:DetectedPaperField[];scanned:number[];failed:number[];requested:number[]};
/** `next` picks which waiting page to read (the one being looked at); `onPage` hands each page's
 * fields over as soon as it is read, so boxes do not wait for the whole paper. */
export type PaperScanOptions={next?:(pending:readonly number[])=>number|undefined;onPage?:(page:number,fields:DetectedPaperField[])=>void};
export async function scanPaperAnswerFields(document:PaperDocument,pages:readonly number[],signal:AbortSignal,onProgress:(done:number,total:number)=>void=()=>{},localFile?:File,options:PaperScanOptions={}):Promise<PaperFieldScan>{
 const requested=[...new Set(pages)];
 if(document.kind!=='paper'||!requested.length||requested.length>60||requested.some(p=>!Number.isInteger(p)||p<1||p>1000))throw Error('Choose up to 60 PDF pages.');
 signal.throwIfAborted();
 const mapped=document.generated?fieldsForFile(localFile):undefined;
 if(mapped){
  const pages=new Set(requested.map(n=>'pdf-'+n));
  const fields=mapped.filter(field=>pages.has(field.page));
  onProgress(requested.length,requested.length);
  return {fields,scanned:requested,failed:[],requested};
 }
 const operators=await getPdfOperatorCodes().catch(()=>null);
 if(signal.aborted)throw Error('Detection cancelled.');
 // Geometry touches the operator list on an isolated PDF document, never the displayed pages.
 const pdf=await openRenderedPdf(document,signal,localFile);
 const fields:DetectedPaperField[]=[],scanned:number[]=[],failed:number[]=[];
 try{
  const pending=[...requested];
  while(pending.length){
   if(signal.aborted)throw Error('Detection cancelled.');
   const wanted=options.next?.(pending);
   const number=pending.splice(Math.max(0,wanted===undefined?0:pending.indexOf(wanted)),1)[0]!;
   try{
    if(number>pdf.numPages)throw Error('Page is not in this PDF.');
    const page=await pdf.getPage(number);
    const found=await scanSourcePage(page,operators,number,signal,document.id);
    page.cleanup();
    if(fields.length+found.length>5000)throw Error('Too many detected fields.');
    fields.push(...found);scanned.push(number);
    if(!signal.aborted)options.onPage?.(number,found);
   }catch{failed.push(number);}
   if(signal.aborted)throw Error('Detection cancelled.');
   onProgress(scanned.length+failed.length,requested.length);
   await new Promise<void>(resolve=>setTimeout(resolve,0));
  }
  return {fields,scanned,failed,requested};
 }finally{await pdf.destroy().catch(()=>{});}
}
const bounded=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=100;
function validField(field:DetectedPaperField){
 return (field.type==='text'||field.type==='checkbox')&&/^pdf-[1-9]\d{0,3}$/.test(field.page)
 &&[field.x,field.y,field.w,field.h].every(bounded)&&field.w>0&&field.h>0
 &&field.x+field.w<=100.001&&field.y+field.h<=100.001
 &&(field.ind===undefined||bounded(field.ind))&&(field.lh===undefined||bounded(field.lh));
}
function overlaps(existing:Readonly<Record<string,unknown>>,field:DetectedPaperField){
 if(existing.page!==field.page)return false;
 const {x,y,w,h}=existing;
 // Unknown placement is not a licence to overlay an existing answer.
 if(!bounded(x)||!bounded(y))return true;
 const width=bounded(w)&&w>0?w:3,height=bounded(h)&&h>0?h:3;
 return Math.min(x+width,field.x+field.w)>Math.max(x,field.x)&&Math.min(y+height,field.y+field.h)>Math.max(y,field.y);
}
export function appendDetectedPaperFields(draft:PaperDraft,fields:readonly DetectedPaperField[],now:number){
 if(!Number.isSafeInteger(now)||now<draft.updatedAt||fields.length>5000||fields.some(f=>!validField(f)))throw Error('Invalid detected answer fields.');
 const boxes=[...draft.data.boxes],pages=new Set(draft.data.pageOrder);
 let added=0;
 for(const field of fields){
  if(!pages.has(field.page)||boxes.some(box=>overlaps(box,field))||boxes.length>=5000)continue;
  boxes.push({...field,id:crypto.randomUUID(),value:field.type==='text'?'':false,auto:true,fit:true});added++;
 }
 return {draft:added?{...draft,updatedAt:now,data:{...draft.data,boxes}}:draft,added,skipped:fields.length-added};
}
export function isUntouchedDetectedField(box:Readonly<Record<string,unknown>>){
 return box.auto===true&&(box.type==='text'&&box.value===''||box.type==='checkbox'&&box.value===false);
}
export function clearUntouchedDetectedFields(draft:PaperDraft,now:number){
 if(!Number.isSafeInteger(now)||now<draft.updatedAt)throw Error('Invalid edit timestamp.');
 const boxes=draft.data.boxes.filter(box=>!isUntouchedDetectedField(box));
 return boxes.length===draft.data.boxes.length?draft:{...draft,updatedAt:now,data:{...draft.data,boxes}};
}

// Refresh only untouched suggestions on successfully read pages. Manual moves
// and resizes clear auto, and a filled field always wins an overlap. A suggestion
// that is found again keeps its box, so a focused empty field stays focused.
export function refreshPaperFields(draft:PaperDraft,scan:PaperFieldScan,now:number){
 const pages=new Set(scan.scanned.map(n=>'pdf-'+n));
 const found=scan.fields.filter(f=>pages.has(f.page)),kept=new Set<DetectedPaperField>();
 const boxes=draft.data.boxes.filter(box=>{
  if(!pages.has(String(box.page))||!isUntouchedDetectedField(box))return true;
  const match=found.find(f=>!kept.has(f)&&f.page===box.page&&f.type===box.type&&f.x===box.x&&f.y===box.y&&f.w===box.w&&f.h===box.h);
  if(match)kept.add(match);
  return !!match;
 });
 const base=boxes.length===draft.data.boxes.length?draft:{...draft,data:{...draft.data,boxes}};
 // A writing space that now covers an answer cannot be placed, so offer what is left below it:
 // a half-written page keeps room for the rest.
 const answered=boxes.filter(box=>pages.has(String(box.page))&&!isUntouchedDetectedField(box));
 const below=found.flatMap(f=>{
  const covering=f.type==='text'?answered.filter(box=>overlaps(box,f)):[];
  const bottom=Math.max(...covering.map(box=>bounded(box.y)?box.y+(bounded(box.h)&&box.h>0?box.h:3):100));
  const h=f.y+f.h-bottom;
  if(!covering.length||h<3||h<.3*f.h)return [];
  return [{...f,y:bottom,h,...(f.lh===undefined?{}:{lh:Math.min(100,f.lh*f.h/h)})}];
 });
 return appendDetectedPaperFields(base,[...found.filter(f=>!kept.has(f)),...below],now);
}
