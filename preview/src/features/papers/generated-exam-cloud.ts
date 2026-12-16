import type {SupabaseClient} from '@supabase/supabase-js';
import type {StudySessionState} from '../../data/study-session.ts';
import {cacheAiPaper,validAiPaper,type SavedAiPaper} from './generated-exam-store.ts';

import type {WholeExamRequest} from './whole-exam-generator.ts';

const table='generated_exam_papers';
const maxEncoded=12_000_000;
async function encode(blob:Blob){
 const bytes=new Uint8Array(await blob.arrayBuffer());
 if(Math.ceil(bytes.length/3)*4>maxEncoded)throw Error('Generated PDF exceeds the cloud size limit.');
 let binary='';for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));
 return btoa(binary);
}
function decode(value:unknown){
 if(typeof value!=='string'||value.length>maxEncoded||!value.startsWith('JVBERi0'))throw Error('Invalid cloud PDF.');
 const data=Uint8Array.from(atob(value),c=>c.charCodeAt(0));
 return new Blob([data],{type:'application/pdf'});
}
export function createAiPaperCloud(client:SupabaseClient,session:{getSnapshot():StudySessionState},owner:string){
 const current=(signal:AbortSignal)=>{const s=session.getSnapshot();if(signal.aborted||s.status!=='account'||s.accountId!==owner)throw Error('AI paper account changed.');};
 async function save(row:SavedAiPaper,signal:AbortSignal){
  current(signal);
  const paper=await encode(row.paperPdf),scheme=await encode(row.schemePdf);
  current(signal);
  const {data,error}=await client.from(table).insert({user_id:owner,paper_id:row.id,cycle:row.paper.cycle,created_at:new Date(row.createdAt).toISOString(),metadata:{paper:row.paper,scheme:row.scheme,createdAt:row.createdAt},paper_base64:paper,scheme_base64:scheme}).select('paper_id').abortSignal(signal).single();
  current(signal);
  if(error?.code==='23505'){
   const existing=await client.from(table).select('paper_base64,scheme_base64').eq('user_id',owner).eq('paper_id',row.id).abortSignal(signal).single();
   current(signal);
   if(existing.error||existing.data?.paper_base64!==paper||existing.data?.scheme_base64!==scheme)throw Error('Cloud paper identity conflict. Browser copy retained.');
  }else if(error||data?.paper_id!==row.id)throw Error('Account PDF save could not be confirmed.');
 }
 async function sync(scope:string,cycle:'lc'|'jc',local:readonly SavedAiPaper[],signal:AbortSignal,onRestored:(row:SavedAiPaper)=>void){
  current(signal);
  const ids=new Set<string>();
  for(let offset=0;;offset+=100){
   const {data,error}=await client.from(table).select('paper_id').eq('user_id',owner).eq('cycle',cycle).order('paper_id').range(offset,offset+99).abortSignal(signal);
   current(signal);
   if(error||!data)throw Error('Account PDF storage is unavailable.');
   for(const row of data){if(typeof row.paper_id==='string')ids.add(row.paper_id);}
   if(data.length<100)break;
  }
  const known=new Set(local.map(row=>row.id));
  for(const id of ids){
   if(known.has(id))continue;
   current(signal);
   const {data,error}=await client.from(table).select('metadata,paper_base64,scheme_base64').eq('user_id',owner).eq('paper_id',id).abortSignal(signal).single();
   current(signal);
   if(error||!data)throw Error('Saved account PDF could not be restored.');
   const metadata=data.metadata as Record<string,unknown>;
   const row={...metadata,id,scope,paperPdf:decode(data.paper_base64),schemePdf:decode(data.scheme_base64)};
   if(!validAiPaper(row,scope)||row.paper.cycle!==cycle)throw Error('Saved account PDF did not pass validation.');
   await cacheAiPaper(row,signal);current(signal);onRestored(row);
  }
  for(const row of local){if(!ids.has(row.id))await save(row,signal);}
 }
 async function loadCurriculum(id:string,signal:AbortSignal){
  current(signal);
  const {data,error}=await client.functions.invoke<Blob>('exam-curriculum-pdf',{body:{id}});
  current(signal);
  if(error||!(data instanceof Blob)||data.size>12*1024*1024)throw Error('The official syllabus for this exam could not be loaded automatically.');
  return new Uint8Array(await data.arrayBuffer());
 }
 async function generateWhole(body:WholeExamRequest,signal:AbortSignal):Promise<unknown>{
  current(signal);
  const abort=()=>new Promise<never>((_,reject)=>{signal.addEventListener('abort',()=>reject(Error('Generation cancelled.')),{once:true});});
  let timer:ReturnType<typeof setTimeout>|undefined;
  try{
   const {data,error}=await Promise.race([client.functions.invoke<{result:unknown;error?:string}>('whole-exam-generate',{body}),abort(),new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(Error('Exam AI request timed out. No incomplete paper was saved.')),148_000);})]);
   current(signal);
   if(error){
    const context=(error as {context?:unknown}).context;
    if(context instanceof Response){
     const payload:unknown=await context.json().catch(()=>null);
     if(payload&&typeof payload==='object'&&'error' in payload&&typeof payload.error==='string')throw Error(payload.error);
    }
    throw Error('The PDF-capable AI service could not be reached.');
   }
   if(!data||data.error||!('result' in data))throw Error(data?.error??'Invalid exam AI response.');
   return data.result;
  }finally{if(timer!==undefined)clearTimeout(timer);}
 }
 return {save,sync,loadCurriculum,generateWhole};
}
export type AiPaperCloud=ReturnType<typeof createAiPaperCloud>;
