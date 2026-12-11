import {asLegacyStudySnapshot,isRecord} from './legacy-snapshot.ts';

const forbidden=new Set(['__proto__','prototype','constructor']);
export function validAdminRevision(value:unknown):value is string{
 return typeof value==='string'&&value.length<=64&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}(?::?\d{2})?)$/.test(value)&&Number.isFinite(Date.parse(value));
}
function jsonType(value:unknown){return value===null?'null':Array.isArray(value)?'array':typeof value;}
function safeJson(value:unknown){
 const stack=[value];let count=0;
 while(stack.length){
  if(++count>200_000)return false;
  const item=stack.pop();
  if(item===null||typeof item==='boolean'||typeof item==='string')continue;
  if(typeof item==='number'){if(!Number.isFinite(item))return false;continue;}
  if(Array.isArray(item)){for(const child of item)stack.push(child);continue;}
  if(!isRecord(item)||Object.getPrototypeOf(item)!==Object.prototype)return false;
  for(const [key,child] of Object.entries(item)){if(forbidden.has(key))return false;stack.push(child);}
 }
 return true;
}
export function adminPatchKeys(state:unknown){
 const snapshot=asLegacyStudySnapshot(state);
 return snapshot?Object.keys(snapshot).filter(key=>!forbidden.has(key)).sort():[];
}
export function validAdminPatch(patch:unknown):patch is Record<string,unknown>{
 if(!isRecord(patch)||Object.keys(patch).length!==1||!safeJson(patch))return false;
 try{return JSON.stringify(patch).length<=1_000_000;}catch{return false;}
}
export type ReviewedAdminPatch={key:string;revision:string;before:string;after:string;patch:Record<string,unknown>};
export function reviewAdminPatch(state:unknown,revision:unknown,key:string,text:string):{status:'ready';review:ReviewedAdminPatch}|{status:'invalid';message:string}{
 const snapshot=asLegacyStudySnapshot(state);
 if(!snapshot||!validAdminRevision(revision)||!adminPatchKeys(snapshot).includes(key))return {status:'invalid',message:'Reload an existing saved account report.'};
 if(text.length>1_000_000)return {status:'invalid',message:'This field is too large for the reviewed editor.'};
 let proposed:unknown;
 try{proposed=JSON.parse(text);}catch{return {status:'invalid',message:'Enter valid JSON for the selected field.'};}
 const patch={[key]:proposed};
 if(!validAdminPatch(patch)||jsonType(snapshot[key])!==jsonType(proposed))return {status:'invalid',message:'Preserve the field type and use valid JSON without unsafe keys.'};
 const before=JSON.stringify(snapshot[key],null,2),after=JSON.stringify(proposed,null,2);
 if(before===after)return {status:'invalid',message:'No change to review.'};
 return {status:'ready',review:{key,revision,before,after,patch}};
}
