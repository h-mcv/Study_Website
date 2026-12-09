import { readLegacyStudyStorage, type LegacyStudyRead } from './legacy-storage.ts';
import { type LegacyCloudStudyRead } from './legacy-cloud-state.ts';
import { sameStudyData } from './study-recovery.ts';
import { isRecord } from './legacy-snapshot.ts';

type Cloud=Extract<LegacyCloudStudyRead,{status:'ready'}>;
type Local=Extract<LegacyStudyRead,{status:'ready'}>;
type Proof={owner:string;revision:string;digest:string};
type Ports=Pick<Storage,'getItem'|'setItem'>;
const prefix='studylc-react:verified-legacy-baseline:';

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
 const memory=new Map<string,Proof>();
 return {
  async verify(cloud:Cloud){
   const owner=cloud.ownerId,local=readLegacyStudyStorage(storage,owner);
   if(local.status==='absent')return true;
   if(local.status!=='ready'||!clean(local,owner))return false;
   const revision=local.sync.cloudRevision!;
   const current=revisionTime(cloud.revision),previous=revisionTime(revision);
   if(current===null||previous===null||current<previous)return false;
   const exact=revision===cloud.revision&&sameStudyData(local.snapshot,cloud.snapshot);
   // A difference at the same revision is not a stale copy, even if a proof exists.
   if(!exact&&current===previous)return false;
   let proof=memory.get(owner)??null;
   if(!proof)try{proof=readProof(storage.getItem(prefix+owner));}catch{/* Unavailable proof is not accepted. */}
   if(!exact&&(!proof||proof.owner!==owner||proof.revision!==revision))return false;
   const original=payload(local);
   let hash:string;
   try{hash=await digest(original);}catch{return exact&&sameLocal();}
   function sameLocal(){
    const next=readLegacyStudyStorage(storage,owner);
    return next.status==='ready'&&payload(next)===original;
   }
   if(!sameLocal()||!/^[a-f0-9]{64}$/.test(hash))return false;
   if(!exact)return proof?.digest===hash;
   const verified={owner,revision,digest:hash};
   memory.set(owner,verified);
   try{storage.setItem(prefix+owner,JSON.stringify(verified));}catch{/* In-memory proof is still valid for this session. */}
   return true;
  }
 };
}
