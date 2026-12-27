/** Recordings and listening audio stay in this browser. Nothing here is
 * uploaded. Every read and delete is scoped to the account that saved it. */
export type MediaKind='recording'|'listening';
export type StoredMedia={id:string;owner:string;kind:MediaKind;key:string;label:string;createdAt:number;seconds:number;blob:Blob};
export const MEDIA_LIMITS:Readonly<Record<MediaKind,{count:number;bytes:number}>>={
 recording:{count:30,bytes:25*1024*1024},
 listening:{count:4,bytes:80*1024*1024}
};

function open(){
 return new Promise<IDBDatabase>((resolve,reject)=>{
  const request=indexedDB.open('studylc-practice-media',1);
  request.onupgradeneeded=()=>{request.result.createObjectStore('media',{keyPath:'id'}).createIndex('scope',['owner','kind']);};
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error);
  request.onblocked=()=>reject(new Error('Saved audio is busy.'));
 });
}
async function run<T>(mode:IDBTransactionMode,action:(store:IDBObjectStore,finish:(value:T)=>void)=>void){
 const database=await open();
 try{
  return await new Promise<T>((resolve,reject)=>{
   const transaction=database.transaction('media',mode);
   let result:T;
   transaction.oncomplete=()=>resolve(result);
   transaction.onabort=transaction.onerror=()=>reject(transaction.error??new Error('Saved audio could not be used.'));
   action(transaction.objectStore('media'),value=>{result=value;});
  });
 }finally{database.close();}
}
const readable=(row:unknown,owner:string,kind:MediaKind):row is StoredMedia=>{
 const value=row as Partial<StoredMedia>|null;
 return !!value&&typeof value.id==='string'&&value.owner===owner&&value.kind===kind&&typeof value.key==='string'&&typeof value.label==='string'
  &&typeof value.createdAt==='number'&&typeof value.seconds==='number'&&value.blob instanceof Blob;
};

export function listMedia(owner:string,kind:MediaKind){
 return run<StoredMedia[]>('readonly',(store,finish)=>{
  const request=store.index('scope').getAll(IDBKeyRange.only([owner,kind]));
  request.onsuccess=()=>finish((request.result as unknown[]).filter((row):row is StoredMedia=>readable(row,owner,kind)).sort((a,b)=>b.createdAt-a.createdAt));
 });
}

/** Saves one file and drops the oldest of the same account past the limit. */
export async function saveMedia(media:StoredMedia){
 const limit=MEDIA_LIMITS[media.kind];
 if(!media.blob.size||media.blob.size>limit.bytes)throw new Error('This audio file is too large to keep in the browser.');
 await run<void>('readwrite',(store,finish)=>{
  store.put(media);
  const request=store.index('scope').getAll(IDBKeyRange.only([media.owner,media.kind]));
  request.onsuccess=()=>{
   const rows=(request.result as StoredMedia[]).sort((a,b)=>b.createdAt-a.createdAt);
   for(const old of rows.slice(limit.count))store.delete(old.id);
   finish(undefined);
  };
 });
}

export function deleteMedia(owner:string,id:string){
 return run<void>('readwrite',(store,finish)=>{
  const request=store.get(id);
  request.onsuccess=()=>{if((request.result as StoredMedia|undefined)?.owner===owner)store.delete(id);finish(undefined);};
 });
}
