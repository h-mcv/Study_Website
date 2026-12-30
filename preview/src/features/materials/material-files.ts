/** PDFs for the material library: always kept on this device, and copied to the
 * account's private storage when that bucket exists. */
export const materialBucket='study-materials';
export type ObjectStorage={from(bucket:string):{
 upload(path:string,file:Blob,options?:{contentType?:string;upsert?:boolean}):PromiseLike<{error:unknown}>;
 download(path:string):PromiseLike<{data:Blob|null;error:unknown}>;
 remove(paths:string[]):PromiseLike<{error:unknown}>;
}};
export type MaterialFileStore={
 put(id:string,file:Blob):Promise<{device:boolean;cloud:boolean}>;
 get(id:string):Promise<Blob|null>;
 remove(ids:readonly string[]):Promise<void>;
};
const database='study-material-files',store='files';
/* Bytes, not Blobs: Safari's private windows refuse to store a Blob. */
const readCached=(value:unknown)=>value instanceof ArrayBuffer?new Blob([value],{type:'application/pdf'}):null;
function open():Promise<IDBDatabase>{
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open(database,1);
  request.onupgradeneeded=()=>request.result.createObjectStore(store);
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error);
 });
}
async function run<T>(mode:IDBTransactionMode,work:(files:IDBObjectStore)=>IDBRequest<T>):Promise<T>{
 const db=await open();
 try{
  return await new Promise<T>((resolve,reject)=>{
   const transaction=db.transaction(store,mode),request=work(transaction.objectStore(store));
   transaction.oncomplete=()=>resolve(request.result);
   transaction.onerror=transaction.onabort=()=>reject(transaction.error);
  });
 }finally{db.close();}
}
export function createMaterialFileStore(owner:string,storage?:ObjectStorage):MaterialFileStore{
 const key=(id:string)=>owner+'/'+id,path=(id:string)=>owner+'/'+id+'.pdf';
 return {
  async put(id,file){
   let device=true,cloud=false;
   try{const bytes=await file.arrayBuffer();await run('readwrite',files=>files.put(bytes,key(id)));}catch{device=false;}
   try{cloud=!!storage&&!(await storage.from(materialBucket).upload(path(id),file,{contentType:'application/pdf'})).error;}catch{cloud=false;}
   return {device,cloud};
  },
  async get(id){
   try{const local=readCached(await run('readonly',files=>files.get(key(id))));if(local)return local;}catch{/* Fall back to the account copy. */}
   if(!storage)return null;
   try{
    const {data,error}=await storage.from(materialBucket).download(path(id));
    if(error||!data)return null;
    try{const bytes=await data.arrayBuffer();await run('readwrite',files=>files.put(bytes,key(id)));}catch{/* Caching is optional. */}
    return data;
   }catch{return null;}
  },
  async remove(ids){
   for(const id of ids)try{await run('readwrite',files=>files.delete(key(id)));}catch{/* Already gone. */}
   if(storage&&ids.length)try{await storage.from(materialBucket).remove(ids.map(path));}catch{/* The record is deleted either way. */}
  }
 };
}
