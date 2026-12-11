import {documentUrl,type PaperDocument} from '../features/papers/paper-catalogue.ts';
import {readPaperDraft,type PaperDraft} from '../features/papers/paper-workspace.ts';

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
