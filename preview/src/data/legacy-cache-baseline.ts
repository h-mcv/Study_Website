import { readLegacyStudyStorage, type LegacyStudyRead } from './legacy-storage.ts';
import { type LegacyCloudStudyRead } from './legacy-cloud-state.ts';
import { sameStudyData } from './study-recovery.ts';
import { isRecord } from './legacy-snapshot.ts';

type Cloud=Extract<LegacyCloudStudyRead,{status:'ready'}>;
type Local=Extract<LegacyStudyRead,{status:'ready'}>;
type Proof={owner:string;revision:string;digest:string};
type Ports=Pick<Storage,'getItem'|'setItem'>;
const prefix='studylc-react:verified-legacy-baseline:';
const retainedPrefix='studylc-react:retained-legacy-copy:';
export type LegacyCacheReview=Readonly<{kind:'owned'|'guest'|'foreign';deckCount:number|null}>;

function revisionTime(value:string){
 const ms=Date.parse(value);
 if(!Number.isFinite(ms))return null;
 const fraction=/\.(\d{1,9})(?:Z|[+-]\d{2}:?\d{2})$/.exec(value)?.[1]??'';
 return BigInt(ms)*1_000_000n+BigInt(fraction.padEnd(9,'0').slice(3)||'0');
}
function clean(local:Local,owner:string){
 const revision=local.sync.cloudRevision;
 return local.sync.ownerId===owner&&local.sync.dirty===false&&revision!==null&&revisionTime(revision)!==null
  &&local.sync.updatedAt!==null&&local.sync.updatedAt<=Date.parse(revision);
}
function payload(local:Local){return JSON.stringify([local.sync,local.snapshot]);}
async function sha256(value:string){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
 return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
}
function readProof(raw:string|null):Proof|null{
 try{
  const value:unknown=raw===null?null:JSON.parse(raw);
  if(!isRecord(value)||typeof value.owner!=='string'||typeof value.revision!=='string'||typeof value.digest!=='string'||!/^[a-f0-9]{64}$/.test(value.digest))return null;
  return {owner:value.owner,revision:value.revision,digest:value.digest};
 }catch{return null;}
}

/** Preserve the legacy cache bytes. A prior exact, clean cloud match can prove
 * that an unchanged older cache is merely a retained backup, not unsynced work.
 * The separate proof is owner-scoped and content-bound; it grants no access.
 */
export function createLegacyCacheBaseline(storage:Ports,digest:(value:string)=>Promise<string>=sha256){
 const memory=new Map<string,Proof>(),retained=new Map<string,Proof>();
 const reviewed=new WeakMap<LegacyCacheReview,{cloud:Cloud;source:Source;exported:boolean}>();
 type Source={kind:LegacyCacheReview['kind'];signature:string;data:string|null;deckCount:number|null};
 function source(owner:string):Source|null{
  const local=readLegacyStudyStorage(storage,owner);
  if(local.status==='other-account'){
   // Never read a different owner's snapshot. Only the ownership marker is reviewed.
   try{
    const marker=storage.getItem('simple-study-v1:userId');
    if(!marker||marker===owner||readLegacyStudyStorage(storage,owner).status!=='other-account'||storage.getItem('simple-study-v1:userId')!==marker)return null;
    return {kind:'foreign',signature:JSON.stringify(['foreign',marker]),data:null,deckCount:null};
   }catch{return null;}
  }
  const guest=local.status==='guest-import-required';
  const record=guest?readLegacyStudyStorage(storage,null):local;
  if(record.status!=='ready'||record.sync.ownerId!==(guest?null:owner))return null;
  const kind=guest?'guest':'owned';
  return {kind,signature:JSON.stringify([kind,payload(record)]),data:JSON.stringify(record.snapshot),deckCount:Array.isArray(record.snapshot.flashcardDecks)?record.snapshot.flashcardDecks.length:null};
 }
 function unchanged(owner:string,original:Source){return source(owner)?.signature===original.signature;}
 function savedProof(owner:string){
  const cached=retained.get(owner);if(cached)return cached;
  try{return readProof(storage.getItem(retainedPrefix+owner));}catch{return null;}
 }
 async function verifiedRetained(cloud:Cloud){
  const proof=savedProof(cloud.ownerId),time=revisionTime(cloud.revision);
  if(!proof||proof.owner!==cloud.ownerId||time===null)return false;
  const earlier=revisionTime(proof.revision);
  if(earlier===null||time<earlier)return false;
  const original=source(cloud.ownerId);
  if(!original)return false;
  try{return await digest(original.signature)===proof.digest&&unchanged(cloud.ownerId,original);}catch{return false;}
 }
 return {
  review(cloud:Cloud):LegacyCacheReview|null{
   const original=source(cloud.ownerId);
   if(!original)return null;
   const review=Object.freeze({kind:original.kind,deckCount:original.deckCount});
   reviewed.set(review,{cloud,source:original,exported:false});
   return review;
  },
  export(review:LegacyCacheReview,cloud:Cloud){
   const entry=reviewed.get(review);
   if(!entry||entry.cloud!==cloud||!unchanged(cloud.ownerId,entry.source)||entry.source.data===null)return null;
   entry.exported=true;
   return entry.source.data;
  },
  async retain(review:LegacyCacheReview,cloud:Cloud,active:()=>boolean){
   const entry=reviewed.get(review);
   if(!entry||entry.cloud!==cloud||!active()||entry.source.kind!=='foreign'&&!entry.exported||!unchanged(cloud.ownerId,entry.source))return false;
   try{
    const hash=await digest(entry.source.signature);
    if(!active()||!unchanged(cloud.ownerId,entry.source)||!/^[a-f0-9]{64}$/.test(hash))return false;
    const proof={owner:cloud.ownerId,revision:cloud.revision,digest:hash};
    retained.set(cloud.ownerId,proof);
    try{storage.setItem(retainedPrefix+cloud.ownerId,JSON.stringify(proof));}catch{/* In-memory review remains valid until reload. */}
    reviewed.delete(review);
    return true;
   }catch{return false;}
  },
  async verify(cloud:Cloud){
   const owner=cloud.ownerId,local=readLegacyStudyStorage(storage,owner);
   if(local.status==='absent')return true;
   if(local.status!=='ready'||!clean(local,owner))return verifiedRetained(cloud);
   const revision=local.sync.cloudRevision!;
   const current=revisionTime(cloud.revision),previous=revisionTime(revision);
   if(current===null||previous===null||current<previous)return verifiedRetained(cloud);
   const exact=revision===cloud.revision&&sameStudyData(local.snapshot,cloud.snapshot);
   // A difference at the same revision is not a stale copy, even if a proof exists.
   if(!exact&&current===previous)return verifiedRetained(cloud);
   let proof=memory.get(owner)??null;
   if(!proof)try{proof=readProof(storage.getItem(prefix+owner));}catch{/* Unavailable proof is not accepted. */}
   if(!exact&&(!proof||proof.owner!==owner||proof.revision!==revision))return verifiedRetained(cloud);
   const original=payload(local);
   let hash:string;
   try{hash=await digest(original);}catch{return exact&&sameLocal();}
   function sameLocal(){
    const next=readLegacyStudyStorage(storage,owner);
    return next.status==='ready'&&payload(next)===original;
   }
   if(!sameLocal()||!/^[a-f0-9]{64}$/.test(hash))return false;
   if(!exact)return proof?.digest===hash||await verifiedRetained(cloud);
   const verified={owner,revision,digest:hash};
   memory.set(owner,verified);
   try{storage.setItem(prefix+owner,JSON.stringify(verified));}catch{/* In-memory proof is still valid for this session. */}
   return true;
  }
 };
}
