import type {SupabaseClient} from '@supabase/supabase-js';
import type {StudyAccountConfig} from './account-config.ts';
import type {VerifiedStudySession} from './verified-study-read.ts';
import {isRecord} from './legacy-snapshot.ts';

const reads=['list-users','analytics-overview','list-announcements','list-study-feature-requests','list-chatrooms'] as const;
export type AdminRead=typeof reads[number];
type Failure={status:'locked'|'unavailable'|'cancelled'|'busy'};
type Unlocked={status:'unlocked';expiresAt:number};
type Ready={status:'ready';data:Record<string,unknown>};
/** Read-only adapter for the existing server-authorized admin API. The
 * second token is held only in this closure, bound to the verified snapshot.
 * Each request verifies the exact JWT independently. */
export function createAdminReader(auth:Pick<SupabaseClient['auth'],'getSession'|'getUser'>,session:VerifiedStudySession,config:Pick<StudyAccountConfig,'projectUrl'|'publicKey'>,transport:typeof fetch,now=()=>Date.now()){
 const scope=session.getSnapshot();
 let grant:{token:string;expiresAt:number}|null=null;
 let generation=0,pending:AbortController|null=null;
 const current=()=>scope.status==='account'&&session.getSnapshot()===scope;
 function lock(){grant=null;generation++;pending?.abort();}
 function active(){return current()&&grant!==null&&grant.expiresAt>now();}
 async function request<T>(body:Record<string,unknown>,decode:(data:Record<string,unknown>)=>T|Failure):Promise<T|Failure>{
  if(!current())return {status:'cancelled'};
  if(pending)return {status:'busy'};
  const controller=new AbortController(),epoch=generation;
  pending=controller;
  const valid=()=>current()&&epoch===generation&&!controller.signal.aborted;
  const unsubscribe=session.subscribe(()=>{if(!current())lock();});
  try{
   const cached=await auth.getSession();
   const token=cached.data.session?.access_token;
   if(!valid())return {status:'cancelled'};
   if(cached.error||!token||scope.status!=='account'||cached.data.session?.user.id!==scope.accountId){lock();return {status:'locked'};}
   const verified=await auth.getUser(token);
   if(!valid())return {status:'cancelled'};
   if(verified.error||verified.data.user?.id!==scope.accountId){lock();return {status:'locked'};}
   if(body.action!=='unlock'&&!active()){lock();return {status:'locked'};}
   const response=await transport(new URL('/functions/v1/admin-api',config.projectUrl),{
    method:'POST',headers:{apikey:config.publicKey,authorization:'Bearer '+token,'content-type':'application/json'},
    body:JSON.stringify(body),credentials:'omit',cache:'no-store',redirect:'error',signal:controller.signal});
   if(!valid())return {status:'cancelled'};
   if(response.status===401||response.status===403){lock();return {status:'locked'};}
   if(!response.ok)return {status:'unavailable'};
   const data:unknown=await response.json();
   if(!valid())return {status:'cancelled'};
   if(!isRecord(data)||data.error)return {status:'unavailable'};
   return decode(data);
  }catch{return {status:valid()?'unavailable':'cancelled'};}
  finally{unsubscribe();if(pending===controller)pending=null;}
 }
 return {
  lock,
  async unlock(password:string):Promise<Unlocked|Failure>{
   if(pending)return {status:'busy'};
   lock();
   if(!password||password.length>1024)return {status:'locked'};
   return request<Unlocked>({action:'unlock',password},data=>{
    const token=data.token,expiresAt=data.expiresAt,time=now();
    if(scope.status!=='account'||typeof token!=='string'||typeof expiresAt!=='number'||!Number.isSafeInteger(expiresAt)||expiresAt<=time||expiresAt>time+6*60*60*1000+60_000)return {status:'locked'};
    const parts=token.split('.');
    if(parts.length!==3||parts[0]!==scope.accountId||parts[1]!==String(expiresAt)||!parts[2]||token.length>2048)return {status:'locked'};
    grant={token,expiresAt};
    return {status:'unlocked',expiresAt};
   });
  },
  async read(action:AdminRead):Promise<Ready|Failure>{
   if(!reads.includes(action))return {status:'unavailable'};
   if(!active()||!grant){lock();return {status:'locked'};}
   return request<Ready>({action,adminToken:grant.token},data=>active()?{status:'ready',data}:{status:'locked'});
  }
 };
}
export type AdminReader=ReturnType<typeof createAdminReader>;
