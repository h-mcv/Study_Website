import {decodeActionPayload,type ActionPayload} from '../../../supabase/functions/admin-api/announcement-actions.ts';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {StudyAccountConfig} from './account-config.ts';
import type {VerifiedStudySession} from './verified-study-read.ts';
import {isRecord} from './legacy-snapshot.ts';
import {validAdminPatch,validAdminRevision} from './admin-state-patch.ts';

const reads=['list-users','analytics-overview','list-announcements','list-study-feature-requests','list-chatrooms'] as const;
export type AdminRead=typeof reads[number];
type Failure={status:'locked'|'unavailable'|'cancelled'|'busy'};
type Unlocked={status:'unlocked';expiresAt:number};
type Ready={status:'ready';data:Record<string,unknown>};
export type AdminMutation=
 | {action:'create-announcement';kind:'banner'|'popup'|'action';message:string;targetEmails:string[];payload?:ActionPayload}
 | {action:'set-announcement-active';id:number;active:boolean}
 | {action:'delete-announcement';id:number}
 | {action:'moderate-study-feature-request';id:number|string;status:'published'|'declined'}
 | {action:'create-user';email:string;password:string}
 | {action:'set-password';userId:string;newPassword:string}
 | {action:'send-reset-email';email:string;redirectTo:string}
 | {action:'ban-user';userId:string;duration:'24h'|'168h'|'876000h'}
 | {action:'unban-user';userId:string}
 | {action:'delete-user';userId:string}
 | {action:'patch-state-verified';userId:string;expectedRevision:string;patch:Record<string,unknown>};
const emailAddress=(value:unknown):value is string=>typeof value==='string'&&value.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
const strongEnough=(value:unknown):value is string=>typeof value==='string'&&value.length>=8&&value.length<=500;
const resetReturn=(value:unknown,origin:string|undefined)=>{
 if(typeof value!=='string'||!origin)return false;
 try{const url=new URL(value);return url.protocol==='https:'&&url.origin===origin&&url.pathname==='/account-preview'&&url.search==='?auth=recovery'&&!url.hash&&!url.username&&!url.password;}catch{return false;}
};
const numericId=(id:unknown):id is number=>typeof id==='number'&&Number.isSafeInteger(id)&&id>0;
const entityId=(id:unknown):id is string=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(id);
/** Copy only the allowlisted fields, never caller-provided credentials or action overrides. */
export function adminMutationBody(command:AdminMutation,owner?:string,returnOrigin?:string):Record<string,unknown>|null{
 switch(command.action){
  case 'create-announcement':{
   if(command.kind!=='banner'&&command.kind!=='popup'&&command.kind!=='action'||typeof command.message!=='string'||!command.message.trim()||command.message.length>2000||!Array.isArray(command.targetEmails)||command.targetEmails.length>100)return null;
   if(command.targetEmails.some(email=>typeof email!=='string'||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())))return null;
   const payload=command.kind==='action'?decodeActionPayload(command.payload):null;
   if(command.kind==='action'&&!payload)return null;
   return {action:command.action,kind:command.kind,message:command.message.trim(),targetEmails:[...new Set(command.targetEmails.map(email=>email.trim().toLowerCase()))],...(payload?{payload}:{})};
  }
  case 'set-announcement-active':return numericId(command.id)&&typeof command.active==='boolean'?{action:command.action,id:command.id,active:command.active}:null;
  case 'delete-announcement':return numericId(command.id)?{action:command.action,id:command.id}:null;
  case 'moderate-study-feature-request':return (numericId(command.id)||entityId(command.id))&&(command.status==='published'||command.status==='declined')?{action:command.action,id:command.id,status:command.status}:null;
  case 'create-user':return emailAddress(command.email)&&strongEnough(command.password)?{action:command.action,email:command.email.trim(),password:command.password}:null;
  case 'set-password':return entityId(command.userId)&&command.userId!==owner&&strongEnough(command.newPassword)?{action:command.action,userId:command.userId,newPassword:command.newPassword}:null;
  case 'send-reset-email':return emailAddress(command.email)&&resetReturn(command.redirectTo,returnOrigin)?{action:command.action,email:command.email.trim(),redirectTo:command.redirectTo}:null;
  case 'ban-user':return entityId(command.userId)&&command.userId!==owner&&['24h','168h','876000h'].includes(command.duration)?{action:command.action,userId:command.userId,duration:command.duration}:null;
  case 'unban-user':case 'delete-user':return entityId(command.userId)&&command.userId!==owner?{action:command.action,userId:command.userId}:null;
  case 'patch-state-verified':return entityId(command.userId)&&command.userId!==owner&&validAdminRevision(command.expectedRevision)&&validAdminPatch(command.patch)?{action:command.action,userId:command.userId,expectedRevision:command.expectedRevision,patch:command.patch}:null;
  default:return null;
 }
}
/** Narrow adapter for the existing server-authorized admin API. The
 * second token is held only in this closure, bound to the verified snapshot.
 * Each request verifies the exact JWT independently. */
export function createAdminReader(auth:Pick<SupabaseClient['auth'],'getSession'|'getUser'>,session:VerifiedStudySession,config:Pick<StudyAccountConfig,'projectUrl'|'publicKey'>,transport:typeof fetch,now=()=>Date.now(),returnOrigin?:string){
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
  },
  async user(userId:string):Promise<Ready|Failure>{
   if(!entityId(userId))return {status:'unavailable'};
   if(!active()||!grant){lock();return {status:'locked'};}
   return request<Ready>({action:'get-user',userId,adminToken:grant.token},data=>active()&&isRecord(data.authUser)&&data.authUser.id===userId?{status:'ready',data}:{status:'unavailable'});
  },
  async mutate(command:AdminMutation):Promise<{status:'saved'}|Failure>{
   const body=adminMutationBody(command,scope.status==='account'?scope.accountId:undefined,returnOrigin);
   if(!body)return {status:'unavailable'};
   if(!active()||!grant){lock();return {status:'locked'};}
   return request<{status:'saved'}>({...body,adminToken:grant.token},data=>active()&&data.ok===true&&(command.action!=='create-user'||entityId(data.userId))&&(command.action!=='patch-state-verified'||validAdminRevision(data.revision)&&data.revision!==command.expectedRevision)?{status:'saved'}:{status:'unavailable'});
  }
 };
}
export type AdminReader=ReturnType<typeof createAdminReader>;
