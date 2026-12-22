import type {PaperAnswerService,PaperAnswerBaseline} from './paper-answer-service.ts';
import {documentUrl,validPaperIdentity,type PaperDocument} from '../features/papers/paper-catalogue.ts';
import {readPaperDraft,recentPapers,type RecentPaper,type PaperDraft} from '../features/papers/paper-workspace.ts';

export type LegacyPaperRead={status:'ready';draft:PaperDraft}|{status:'absent'|'foreign-cache'|'invalid'|'unavailable'|'changed'};
export type LegacyPaperReadPort=(document:PaperDocument)=>LegacyPaperRead;
/** The old paper storage key is not owner-scoped. Never open it automatically,
 * never infer account ownership from its presence, never write back to it. */
export function readLegacyPaperDevice(storage:Pick<Storage,'getItem'>,document:PaperDocument,verifiedOwner:string|null):LegacyPaperRead{
 try{
  if(document.kind!=='paper'||!documentUrl(document)||!document.id.startsWith(document.cycle+'/')||verifiedOwner!==null&&!verifiedOwner.trim())return {status:'invalid'};
  const ownerKey='simple-study-v1:userId',marker=storage.getItem(ownerKey);
  if(marker!==null&&marker!==verifiedOwner)return {status:'foreign-cache'};
  const key='simple-study-exam-answers:'+document.id,raw=storage.getItem(key);
  if(storage.getItem(ownerKey)!==marker||storage.getItem(key)!==raw||storage.getItem(ownerKey)!==marker)return {status:'changed'};
  if(raw===null)return {status:'absent'};
  if(raw.length>16*1024*1024)return {status:'invalid'};
  const draft=readPaperDraft(JSON.parse(raw));
  return draft?{status:'ready',draft}:{status:'invalid'};
 }catch{return {status:'unavailable'};}
}

/** Guest answers are separate from legacy and account caches. No account data
 * is copied into these keys, and no server or analytics call is made. */
export function createGuestPaperService(storage:Pick<Storage,'getItem'|'setItem'>,namespace:string,exclusive?:(key:string,action:()=>ReturnType<PaperAnswerService['save']>)=>ReturnType<PaperAnswerService['save']>):PaperAnswerService{
 const issued=new WeakMap<PaperAnswerBaseline,{key:string;raw:string|null}>();
 function keyFor(document:PaperDocument){
  const valid=document.generated?validPaperIdentity(document)&&/\/bank-(?:[a-f0-9]{24}|[a-f0-9]{64})\.pdf$/.test(document.id):!!documentUrl(document);
  if(document.kind!=='paper'||!valid||!document.id.startsWith(document.cycle+'/')||!/^[a-z0-9:-]{1,60}$/.test(namespace))throw Error('Invalid paper identity');
  return 'study-react-guest-paper:'+namespace+':'+document.id;
 }
 function baseline(key:string,raw:string|null,draft:PaperDraft|null){
  const value:PaperAnswerBaseline=Object.freeze(draft?{status:'ready',draft}:{status:'absent'});
  issued.set(value,{key,raw});return value;
 }
 return {
  async read(document){
   try{
    const key=keyFor(document),raw=storage.getItem(key);
    if(raw!==null&&raw.length>16*1024*1024)return {status:'unavailable'};
    const draft=raw===null?null:readPaperDraft(JSON.parse(raw));
    if(raw!==null&&!draft||storage.getItem(key)!==raw)return {status:'unavailable'};
    return {status:'ready',baseline:baseline(key,raw,draft)};
   }catch{return {status:'unavailable'};}
  },
  async save(document,reviewed,draft){
   let key:string;try{key=keyFor(document);}catch{return {status:'unavailable'};}
   const prior=issued.get(reviewed),parsed=readPaperDraft(draft);
   if(!prior||prior.key!==key||!parsed)return {status:'unavailable'};
   const action=async():ReturnType<PaperAnswerService['save']>=>{
    if(!issued.has(reviewed))return {status:'unavailable'};
    issued.delete(reviewed);
    try{
     if(storage.getItem(key)!==prior.raw)return {status:'conflict'};
     const raw=JSON.stringify(parsed);if(raw.length>16*1024*1024)return {status:'unavailable'};
     storage.setItem(key,raw);
     if(storage.getItem(key)!==raw)return {status:'unconfirmed'};
     return {status:'saved',baseline:baseline(key,raw,parsed)};
    }catch{return {status:'unconfirmed'};}
   };
   try{return exclusive?await exclusive(key,action):await action();}catch{return {status:'unconfirmed'};}
  }
 };
}

export type LegacyPaperRecentsRead={status:'ready';recents:RecentPaper[]}|{status:'absent'|'foreign-cache'|'invalid'|'unavailable'|'changed'};
export type LegacyPaperRecentsPort=(documents:readonly PaperDocument[])=>LegacyPaperRecentsRead;
/** Original recents are device-wide, so read only after explicit user review.
 * Never adopt another account's marked cache or overwrite the legacy key. */
export function readLegacyPaperRecents(storage:Pick<Storage,'getItem'>,documents:readonly PaperDocument[],verifiedOwner:string|null):LegacyPaperRecentsRead{
 try{
  if(verifiedOwner!==null&&!verifiedOwner.trim())return {status:'invalid'};
  const ownerKey='simple-study-v1:userId',key='simple-study-exam-recents',marker=storage.getItem(ownerKey);
  if(marker!==null&&marker!==verifiedOwner)return {status:'foreign-cache'};
  const raw=storage.getItem(key);
  if(storage.getItem(ownerKey)!==marker||storage.getItem(key)!==raw||storage.getItem(ownerKey)!==marker)return {status:'changed'};
  if(raw===null)return {status:'absent'};
  if(raw.length>128_000)return {status:'invalid'};
  const value:unknown=JSON.parse(raw);
  if(!Array.isArray(value)||value.length>100)return {status:'invalid'};
  return {status:'ready',recents:recentPapers(value,documents)};
 }catch{return {status:'unavailable'};}
}
