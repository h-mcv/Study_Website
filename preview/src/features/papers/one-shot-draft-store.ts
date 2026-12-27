/** Store the provider's raw response before rendering. It belongs to a single
 * account scope and reference paper, never the shared study-state JSON. */
import type {ExamQualityAudit} from './exam-quality.ts';
export type OneShotDraft={scope:string;paperId:string;raw:string;createdAt:number;booklet?:boolean;audit?:ExamQualityAudit};
const memory=new Map<string,OneShotDraft|null>();
const key=(scope:string,paperId:string)=>JSON.stringify([scope,paperId]);
function valid(value:unknown,scope:string,paperId:string):value is OneShotDraft{
 if(!value||typeof value!=='object')return false;
 const d=value as OneShotDraft;
 return d.scope===scope&&d.paperId===paperId&&typeof d.raw==='string'&&d.raw.length>0&&d.raw.length<=600_000&&Number.isFinite(d.createdAt);
}
function database():Promise<IDBDatabase>{
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('studylc-one-shot-exam-drafts-v1',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('drafts',{keyPath:['scope','paperId']});
  req.onsuccess=()=>resolve(req.result);
  req.onerror=()=>reject(req.error);
  req.onblocked=()=>reject(Error('Draft database unavailable.'));
 });
}
async function transaction<T>(mode:IDBTransactionMode,run:(store:IDBObjectStore)=>IDBRequest<T>):Promise<T>{
 const db=await database();
 try{return await new Promise<T>((resolve,reject)=>{
  const tx=db.transaction('drafts',mode),request=run(tx.objectStore('drafts'));
  tx.oncomplete=()=>resolve(request.result);tx.onerror=()=>reject(tx.error??request.error);
  tx.onabort=()=>reject(tx.error??Error('Draft storage interrupted.'));
 });}finally{db.close();}
}
export async function readOneShotDraft(scope:string,paperId:string):Promise<OneShotDraft|null>{
 const k=key(scope,paperId);
 if(memory.has(k))return memory.get(k)??null;
 try{
  const row:unknown=await transaction('readonly',store=>store.get([scope,paperId]));
  if(valid(row,scope,paperId)){memory.set(k,row);return row;}
 }catch{/* Memory is still available when browser storage is restricted. */}
 return null;
}
export async function saveOneShotDraft(scope:string,paperId:string,raw:unknown,audit?:ExamQualityAudit,booklet=false):Promise<boolean>{
 const row={scope,paperId,raw,booklet,createdAt:Date.now(),...(audit?{audit}:{})};
 if(!valid(row,scope,paperId))throw Error('The AI did not return recoverable document text.');
 memory.set(key(scope,paperId),row);
 try{await transaction('readwrite',store=>store.put(row));return true;}catch{return false;}
}
export async function discardOneShotDraft(scope:string,paperId:string):Promise<boolean>{
 memory.set(key(scope,paperId),null);
 try{await transaction('readwrite',store=>store.delete([scope,paperId]));return true;}catch{return false;}
}
