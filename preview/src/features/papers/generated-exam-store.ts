import {validPaperIdentity,type PaperDocument} from './paper-catalogue.ts';
import type {GeneratedExam} from './exam-generator.ts';
import {renderGeneratedPdf} from './generated-exam-pdf.ts';

export type SavedAiPaper={id:string;scope:string;createdAt:number;paper:PaperDocument;scheme:PaperDocument;paperPdf:Blob;schemePdf:Blob};
const dbName='studylc-generated-papers-v1',storeName='papers';
function database():Promise<IDBDatabase>{
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open(dbName,1);
  req.onupgradeneeded=()=>{const store=req.result.createObjectStore(storeName,{keyPath:['scope','id']});store.createIndex('scope','scope');};
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('Close other StudyLC tabs and retry.'));
 });
}
export function generatedPaperDocuments(source:PaperDocument,uuid:string,createdAt:number,paperBytes:number,schemeBytes:number){
 if(!/^[a-f0-9-]{36}$/.test(uuid)||!Number.isSafeInteger(createdAt)||createdAt<0)throw Error('Invalid generated paper identity.');
 const year=new Date(createdAt).getFullYear(),root=source.cycle+'/'+source.subjectId+'/'+year+'/ai-'+uuid+'/';
 const label='AI paper · '+source.label+' · '+new Date(createdAt).toLocaleDateString('en-IE');
 const paper:PaperDocument={id:root+'paper.pdf',cycle:source.cycle,subjectId:source.subjectId,subjectName:source.subjectName,year,label,language:source.language,kind:'paper',level:source.level,bytes:paperBytes,schemeFile:root+'scheme.pdf',generated:true};
 const scheme:PaperDocument={...paper,id:root+'scheme.pdf',kind:'scheme',label:'AI marking scheme · '+source.label,bytes:schemeBytes};
 delete scheme.schemeFile;
 return {paper,scheme};
}
export function validAiPaper(value:unknown,scope:string):value is SavedAiPaper{
 if(!value||typeof value!=='object')return false;
 const v=value as SavedAiPaper;
 return v.scope===scope&&typeof v.id==='string'&&Number.isSafeInteger(v.createdAt)&&v.createdAt>0&&v.paper?.id===v.id&&v.paper.generated===true&&v.paper.kind==='paper'&&v.scheme?.generated===true&&v.scheme.kind==='scheme'&&v.paper.schemeFile===v.scheme.id&&/^\b(lc|jc)\/[a-z0-9-]+\/\d{4}\/ai-[a-f0-9-]{36}\/paper\.pdf$/.test(v.id)&&v.scheme.id===v.id.replace(/paper\.pdf$/,'scheme.pdf')&&validPaperIdentity(v.paper)&&validPaperIdentity(v.scheme)&&v.paper.cycle===v.scheme.cycle&&v.paper.subjectId===v.scheme.subjectId&&typeof v.paper.subjectName==='string'&&typeof v.paper.label==='string'&&typeof v.scheme.label==='string'&&typeof v.paper.language==='string'&&['lc','jc'].includes(v.paper.cycle)&&['higher','ordinary','foundation','common','unknown'].includes(v.paper.level)&&v.paperPdf instanceof Blob&&v.schemePdf instanceof Blob&&v.paperPdf.type==='application/pdf'&&v.schemePdf.type==='application/pdf'&&v.paperPdf.size===v.paper.bytes&&v.schemePdf.size===v.scheme.bytes&&v.paperPdf.size>0&&v.schemePdf.size>0&&v.paperPdf.size<=32*1024*1024&&v.schemePdf.size<=32*1024*1024;
}
export async function listAiPapers(scope:string):Promise<SavedAiPaper[]>{
 const db=await database();
 try{return await new Promise((resolve,reject)=>{
  const transaction=db.transaction(storeName,'readonly'),request=transaction.objectStore(storeName).index('scope').getAll(scope);
  request.onsuccess=()=>resolve((request.result as unknown[]).filter(v=>validAiPaper(v,scope)).sort((a,b)=>b.createdAt-a.createdAt));request.onerror=()=>reject(request.error);
 });}finally{db.close();}
}
export async function saveAiPaper(scope:string,source:PaperDocument,exam:GeneratedExam,signal:AbortSignal):Promise<SavedAiPaper>{
 if(signal.aborted)throw Error('Generation cancelled.');
 const paperPdf=renderGeneratedPdf(exam,source,false),schemePdf=renderGeneratedPdf(exam,source,true);
 return saveAiPdfPair(scope,source,paperPdf,schemePdf,signal);
}
export async function saveAiPdfPair(scope:string,source:PaperDocument,paperPdf:Blob,schemePdf:Blob,signal:AbortSignal):Promise<SavedAiPaper>{
 if(signal.aborted)throw Error('Generation cancelled.');
 if(paperPdf.type!=='application/pdf'||schemePdf.type!=='application/pdf'||await paperPdf.slice(0,5).text()!=='%PDF-'||await schemePdf.slice(0,5).text()!=='%PDF-')throw Error('Invalid generated PDF pair.');
 if(paperPdf.size>32*1024*1024||schemePdf.size>32*1024*1024)throw Error('Generated PDF exceeds the interactive viewer size limit.');
 const createdAt=Date.now(),docs=generatedPaperDocuments(source,crypto.randomUUID(),createdAt,paperPdf.size,schemePdf.size);
 const row:SavedAiPaper={id:docs.paper.id,scope,createdAt,...docs,paperPdf,schemePdf};
 await cacheAiPaper(row,signal);
 return row;
}
export async function cacheAiPaper(row:SavedAiPaper,signal:AbortSignal){
 if(!validAiPaper(row,row.scope))throw Error('Invalid generated PDF pair.');
 const db=await database();
 try{
  if(signal.aborted)throw Error('Generation cancelled.');
  await new Promise<void>((resolve,reject)=>{
   const transaction=db.transaction(storeName,'readwrite'),abort=()=>{try{transaction.abort();}catch{/* already committed */}};
   signal.addEventListener('abort',abort,{once:true});
   const cleanup=()=>signal.removeEventListener('abort',abort);
   transaction.oncomplete=()=>{cleanup();resolve();};transaction.onerror=()=>{cleanup();reject(transaction.error);};transaction.onabort=()=>{cleanup();reject(transaction.error??Error('Save cancelled.'));};
   transaction.objectStore(storeName).put(row);
  });
 }finally{db.close();}
}
export function aiPaperFiles(rows:readonly SavedAiPaper[]){
 const files=new Map<string,File>();
 for(const row of rows){files.set(row.paper.id,new File([row.paperPdf],'paper.pdf',{type:'application/pdf'}));files.set(row.scheme.id,new File([row.schemePdf],'marking-scheme.pdf',{type:'application/pdf'}));}
 return files;
}
