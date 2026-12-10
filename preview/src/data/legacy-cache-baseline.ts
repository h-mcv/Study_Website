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
const foreignPrefix='studylc-react:retained-other-owner:';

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
/** Only a verified owner or an explicitly unowned guest copy can be reviewed.
 * Foreign account caches are never read as guest data.
 */
export function readReviewableLegacyCopy(storage:Pick<Storage,'getItem'>,owner:string){
 const scoped=readLegacyStudyStorage(storage,owner);
 if(scoped.status==='ready'&&scoped.sync.ownerId===owner)
  return {kind:'account' as const,snapshot:scoped.snapshot,fingerprint:JSON.stringify(['account',scoped.sync,scoped.snapshot])};
 if(scoped.status!=='guest-import-required')return null;
 const guest=readLegacyStudyStorage(storage,null);
 if(guest.status!=='ready'||guest.sync.ownerId!==null||guest.sync.cloudRevision!==null
  ||readLegacyStudyStorage(storage,owner).status!=='guest-import-required')return null;
 return {kind:'guest' as const,snapshot:guest.snapshot,fingerprint:JSON.stringify(['guest',guest.sync,guest.snapshot])};
}

/** Observe only ownership metadata. Never read or expose another account's
 * study snapshot, even for a fingerprint or a backup preview. */
export function otherCacheOwner(storage:Pick<Storage,'getItem'>,owner:string):string|null{
 try{
  const key='simple-study-v1:userId';
  const value=storage.getItem(key);
  return value&&value!==owner&&value.length<=512&&storage.getItem(key)===value?value:null;
 }catch{return null;}
}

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
 const memory=new Map<string,Proof>();
 const retained=new Map<string,Proof>();
 const foreign=new Map<string,Proof>();
 function retainedProof(owner:string){
  try{return retained.get(owner)??readProof(storage.getItem(retainedPrefix+owner));}catch{return retained.get(owner)??null;}
 }
 async function verifyRetained(cloud:Cloud){
  const proof=retainedProof(cloud.ownerId);
  if(!proof||proof.owner!==cloud.ownerId)return false;
  const current=revisionTime(cloud.revision),approved=revisionTime(proof.revision);
  if(current===null||approved===null||current<approved)return false;
  const copy=readReviewableLegacyCopy(storage,cloud.ownerId);
  if(!copy)return false;
  try{
   const hash=await digest(copy.fingerprint);
   if(readReviewableLegacyCopy(storage,cloud.ownerId)?.fingerprint!==copy.fingerprint)return false;
   if(hash===proof.digest)return true;
   // Earlier main used a nested [kind, serialized payload] signature. The
   // existing owner/guest reader must still accept the exact same copy.
   const local=readLegacyStudyStorage(storage,copy.kind==='guest'?null:cloud.ownerId);
   if(local.status!=='ready'||local.sync.ownerId!==(copy.kind==='guest'?null:cloud.ownerId))return false;
   const old=JSON.stringify([copy.kind==='account'?'owned':'guest',payload(local)]);
   const oldHash=await digest(old);
   return oldHash===proof.digest&&readReviewableLegacyCopy(storage,cloud.ownerId)?.fingerprint===copy.fingerprint&&JSON.stringify([copy.kind,local.sync,local.snapshot])===copy.fingerprint;
  }catch{return false;}
 }
 async function verifyForeign(cloud:Cloud){
  const other=otherCacheOwner(storage,cloud.ownerId);
  if(!other)return false;
  let proof=foreign.get(cloud.ownerId);
  if(!proof)try{proof=readProof(storage.getItem(foreignPrefix+cloud.ownerId))??undefined;}catch{return false;}
  // Earlier versions stored foreign-cache consent under the general retained
  // proof key. Only the exact foreign marker digest is compatible; never read
  // the other owner's snapshot or fall back past a newer foreign proof.
  const prior=!proof;
  if(!proof)proof=retainedProof(cloud.ownerId)??undefined;
  if(!proof||proof.owner!==cloud.ownerId)return false;
  const current=revisionTime(cloud.revision),approved=revisionTime(proof.revision);
  if(current===null||approved===null||current<approved)return false;
  try{
   const hash=await digest(JSON.stringify([prior?'foreign':'foreign-owner',other]));
   return hash===proof.digest&&otherCacheOwner(storage,cloud.ownerId)===other;
  }catch{return false;}
 }
 return {
  /** A separate consent proof for leaving an inaccessible foreign cache alone.
   * The only examined input is its owner marker, not its private data. */
  async approveForeignCache(cloud:Cloud,other:string,isCurrent:()=>boolean){
   if(!isCurrent()||revisionTime(cloud.revision)===null||otherCacheOwner(storage,cloud.ownerId)!==other)return false;
   try{
    const hash=await digest(JSON.stringify(['foreign-owner',other]));
    if(!isCurrent()||!/^[a-f0-9]{64}$/.test(hash)||otherCacheOwner(storage,cloud.ownerId)!==other)return false;
    const proof={owner:cloud.ownerId,revision:cloud.revision,digest:hash};
    foreign.set(cloud.ownerId,proof);
    try{storage.setItem(foreignPrefix+cloud.ownerId,JSON.stringify(proof));}catch{/* Session-scoped approval only. */}
    return true;
   }catch{return false;}
  },
  /** Consent is bound to the exact reviewed local copy, destination owner and
   * verified cloud revision. Never rewrite the legacy cache or grant auth. */
  async approveRetainedCopy(cloud:Cloud,fingerprint:string,isCurrent:()=>boolean){
   if(!isCurrent()||revisionTime(cloud.revision)===null||readReviewableLegacyCopy(storage,cloud.ownerId)?.fingerprint!==fingerprint)return false;
   try{
    const hash=await digest(fingerprint);
    if(!isCurrent()||!/^[a-f0-9]{64}$/.test(hash)||readReviewableLegacyCopy(storage,cloud.ownerId)?.fingerprint!==fingerprint)return false;
    const proof={owner:cloud.ownerId,revision:cloud.revision,digest:hash};
    retained.set(cloud.ownerId,proof);
    try{storage.setItem(retainedPrefix+cloud.ownerId,JSON.stringify(proof));}catch{/* Session-scoped approval remains valid. */}
    return true;
   }catch{return false;}
  },
  async verify(cloud:Cloud){
   const owner=cloud.ownerId,local=readLegacyStudyStorage(storage,owner);
   if(local.status==='absent')return true;
   if(local.status==='other-account')return verifyForeign(cloud);
   if(local.status!=='ready'||!clean(local,owner))return verifyRetained(cloud);
   const revision=local.sync.cloudRevision!;
   const current=revisionTime(cloud.revision),previous=revisionTime(revision);
   if(current===null||previous===null||current<previous)return verifyRetained(cloud);
   const exact=revision===cloud.revision&&sameStudyData(local.snapshot,cloud.snapshot);
   // A difference at the same revision is not a stale copy, even if a proof exists.
   if(!exact&&current===previous)return verifyRetained(cloud);
   let proof=memory.get(owner)??null;
   if(!proof)try{proof=readProof(storage.getItem(prefix+owner));}catch{/* Unavailable proof is not accepted. */}
   if(!exact&&(!proof||proof.owner!==owner||proof.revision!==revision))return verifyRetained(cloud);
   const original=payload(local);
   let hash:string;
   try{hash=await digest(original);}catch{return exact&&sameLocal();}
   function sameLocal(){
    const next=readLegacyStudyStorage(storage,owner);
    return next.status==='ready'&&payload(next)===original;
   }
   if(!sameLocal()||!/^[a-f0-9]{64}$/.test(hash))return false;
   if(!exact)return proof?.digest===hash||verifyRetained(cloud);
   const verified={owner,revision,digest:hash};
   memory.set(owner,verified);
   try{storage.setItem(prefix+owner,JSON.stringify(verified));}catch{/* In-memory proof is still valid for this session. */}
   return true;
  }
 };
}
