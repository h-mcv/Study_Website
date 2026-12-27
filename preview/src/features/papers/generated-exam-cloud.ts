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
export const noExamJob='There is no unfinished exam job to reconnect to.';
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
 async function generateWhole(body:WholeExamRequest,signal:AbortSignal,onSubmitted?:()=>void,onStatus?:(message:string)=>void,onResult?:(result:unknown)=>Promise<void>,resumeOnly=false):Promise<unknown>{
  current(signal);
  type Reply={status?:string;ticket?:string;result?:unknown;error?:string;retryable?:boolean;pollAfterMs?:number;notice?:string};
  async function invoke(payload:(WholeExamRequest&{retryModel?:boolean})|{stage:'poll'|'cancel';ticket:string},cancellable=true):Promise<Reply>{
   let timer:ReturnType<typeof setTimeout>|undefined;
   let rejectAbort:()=>void=()=>{};
   try{
    const cancelled=new Promise<never>((_,reject)=>{rejectAbort=()=>reject(Error('Generation cancelled.'));if(cancellable)signal.addEventListener('abort',rejectAbort,{once:true});});
    if(cancellable)current(signal);
    const {data,error}=await Promise.race([client.functions.invoke<Reply>('whole-exam-background',{body:payload}),cancelled,new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(Error('Exam job connection timed out.')),105_000);})]);
    if(cancellable)current(signal);
    if(error){
     const context=(error as {context?:unknown}).context;
     if(context instanceof Response){
      const payload:unknown=await context.json().catch(()=>null);
      if(payload&&typeof payload==='object'&&'error' in payload&&typeof payload.error==='string')throw Error(payload.error);
     }
     throw Error('The PDF-capable AI service could not be reached.');
    }
    if(!data||data.error&&data.status!=='failed')throw Error(data?.error??'Invalid exam AI response.');
    return data;
   }finally{if(timer!==undefined)clearTimeout(timer);signal.removeEventListener('abort',rejectAbort);}
  }
  async function pause(ms:number){
   current(signal);
   await new Promise<void>((resolve,reject)=>{
    const cancel=()=>{clearTimeout(timer);signal.removeEventListener('abort',cancel);reject(Error('Generation cancelled.'));};
    const timer=setTimeout(()=>{signal.removeEventListener('abort',cancel);resolve();},ms);
    signal.addEventListener('abort',cancel,{once:true});
   });
   current(signal);
  }
  // Recover a submitted job after a temporary network problem without generating again.
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(body)));
  const cacheKey='studylc:whole-exam-job:'+owner+':'+Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
  let ticket:string|undefined,retryModel=false;
  try{
   const stored=localStorage.getItem(cacheKey)??sessionStorage.getItem(cacheKey);
   if(stored){
    try{const parsed=JSON.parse(stored);if(typeof parsed.ticket==='string'){ticket=parsed.ticket;retryModel=parsed.retryModel===true;}}catch{ticket=stored;}
   }
  }catch{/* Storage is optional. */}
  const forget=()=>{try{localStorage.removeItem(cacheKey);sessionStorage.removeItem(cacheKey);}catch{/* Storage is optional. */}};
  const remember=(value:string)=>{try{localStorage.setItem(cacheKey,JSON.stringify({ticket:value,retryModel}));}catch{/* Storage is optional. */}};
  async function submit():Promise<Reply>{
   current(signal);
   // Reconnecting after a reload must never start a new generation by itself.
   if(resumeOnly)throw Error(noExamJob);
   onSubmitted?.();
   const response=await invoke({...body,...(retryModel?{retryModel:true}:{})});
   if(response.status==='pending'){
    if(typeof response.ticket!=='string')throw Error('Exam job receipt was missing.');
    ticket=response.ticket;remember(ticket);
   }
   return response;
  }
  try{
   let response:Reply=ticket?{status:'pending'}:await submit();
   const started=Date.now(),deadline=started+20*60_000;
   let failures=0;
   for(;;){
    if(response.status==='failed'){
     forget();ticket=undefined;
     if(body.format!=='one-shot-v1'&&body.format!=='one-shot-html-v2'&&body.format!=='one-shot-quality-v3'&&body.format!=='one-shot-balanced-v4'&&body.format!=='one-shot-compact-v5'&&!retryModel&&response.retryable===true){
      retryModel=true;
      onStatus?.('Gemini could not complete the first job. Trying one alternative PDF-capable model…');
      response=await submit();failures=0;continue;
     }
     throw Error(response.error??'Gemini could not complete the examination.');
    }
    if(response.status==='completed'&&'result' in response){if(onResult)await onResult(response.result);forget();ticket=undefined;return response.result;}
    if(response.status!=='pending'||!ticket){forget();throw Error('Invalid examination job response.');}
    if(Date.now()>deadline)throw Error('Gemini is still generating the exam. Click Create exam to reconnect to this job.');
    onStatus?.((body.stage==='generate'?'Gemini is generating both documents':body.stage==='review'?'Gemini is checking the complete examination':'Gemini is repairing the examination')+(retryModel?' (alternative model)':'')+' · '+Math.floor((Date.now()-started)/1000)+'s elapsed…');
    const normalDelay=body.format==='one-shot-compact-v5'?60_000:8_000;
    const requestedDelay=typeof response.pollAfterMs==='number'&&Number.isFinite(response.pollAfterMs)?Math.max(0,Math.min(180_000,response.pollAfterMs)):0;
    if(response.notice&&requestedDelay)onStatus?.(response.notice+' Reconnecting to the same job…');
    await pause(Math.max(normalDelay,requestedDelay,failures?15_000:0));
    try{response=await invoke({stage:'poll',ticket});failures=0;}
    catch(error){
     if(signal.aborted)throw error;
     const message=error instanceof Error?error.message:'';
     if(/ended with status|expired examination job|invalid document JSON|empty or oversized/.test(message)){forget();throw error;}
     if(++failures>=4)throw Error(message+' Click Create exam to reconnect to the submitted job.');
    }
   }
  }finally{
   if(signal.aborted&&ticket&&signal.reason==='cancel-exam'){forget();void invoke({stage:'cancel',ticket},false).catch(()=>{});}
  }
 }
 return {save,sync,loadCurriculum,generateWhole};
}
export type AiPaperCloud=ReturnType<typeof createAiPaperCloud>;
