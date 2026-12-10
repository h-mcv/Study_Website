import { type SupabaseClient } from '@supabase/supabase-js';
import { type StudyAccountConfig } from './account-config.ts';
import { type VerifiedStudySession } from './verified-study-read.ts';
import { isRecord } from './legacy-snapshot.ts';

type Provider='watch'|'spotify';
type Unavailable={status:'unavailable'|'superseded'|'busy'};
type Counts={status:'ready';watches:number;spotify:boolean};
type Pair={status:'ready';code:string;expiresAt:string};
type Removed={status:'removed'};
const tables={watch:'watch_tokens',spotify:'spotify_tokens'} as const;

/** A narrow owner-scoped adapter for the existing integration tables and
 * watch-pair endpoint. Never fetch tokens or persist credentials. Each request
 * carries the exact server-verified session JWT, not a mutable SDK session.
 * The caller supplies the same recovery-locked fetch used by account auth. */
export function createAccountConnections(
 auth:Pick<SupabaseClient['auth'],'getSession'|'getUser'>,
 session:Pick<VerifiedStudySession,'getSnapshot'>,
 config:Pick<StudyAccountConfig,'projectUrl'|'publicKey'>,
 transport:typeof fetch,now=()=>Date.now()
){
 let pending=false;
 async function execute<T>(action:(owner:string,token:string,current:()=>boolean)=>Promise<T|Unavailable>):Promise<T|Unavailable>{
  if(pending)return {status:'busy'};
  const account=session.getSnapshot();
  if(account.status!=='account')return {status:'unavailable'};
  const current=()=>session.getSnapshot()===account;
  pending=true;
  try{
   const cached=await auth.getSession();
   const token=cached.data.session?.access_token;
   if(!current())return {status:'superseded'};
   if(cached.error||!token||cached.data.session?.user.id!==account.accountId)return {status:'unavailable'};
   const verified=await auth.getUser(token);
   if(!current())return {status:'superseded'};
   if(verified.error||verified.data.user?.id!==account.accountId)return {status:'unavailable'};
   const result=await action(account.accountId,token,current);
   return current()?result:{status:'superseded'};
  }catch{return {status:current()?'unavailable':'superseded'};}
  finally{pending=false;}
 }
 function urlFor(provider:Provider,owner:string){
  const url=new URL('/rest/v1/'+tables[provider],config.projectUrl);
  url.searchParams.set('user_id','eq.'+owner);
  return url;
 }
 async function request(url:URL,token:string,current:()=>boolean,init:RequestInit){
  if(!current())throw Error('Account changed');
  const headers=new Headers(init.headers);
  headers.set('apikey',config.publicKey);
  headers.set('authorization','Bearer '+token);
  return transport(url,{...init,headers,cache:'no-store',credentials:'omit',redirect:'error'});
 }
 async function count(provider:Provider,owner:string,token:string,current:()=>boolean){
  const url=urlFor(provider,owner);
  url.searchParams.set('select','user_id');
  const response=await request(url,token,current,{method:'HEAD',headers:{Prefer:'count=exact'}});
  const match=/^(?:\*|\d+-\d+)\/(\d+)$/.exec(response.headers.get('content-range')??'');
  const total=match?Number(match[1]):NaN;
  if(!response.ok||!Number.isSafeInteger(total)||total<0)throw Error('Connection count unavailable');
  return total;
 }
 return {
  status:()=>execute<Counts>(async(owner,token,current)=>{
   const watches=await count('watch',owner,token,current);
   const spotify=await count('spotify',owner,token,current);
   if(spotify>1)return {status:'unavailable'};
   return {status:'ready',watches,spotify:spotify===1};
  }),
  pairWatch:()=>execute<Pair>(async(_owner,token,current)=>{
   const url=new URL('/functions/v1/watch-pair',config.projectUrl);
   const response=await request(url,token,current,{method:'POST',headers:{'content-type':'application/json'},body:'{}'});
   if(!response.ok)return {status:'unavailable'};
   const value:unknown=await response.json();
   if(!isRecord(value)||typeof value.code!=='string'||!/^\d{8}$/.test(value.code)||typeof value.expiresAt!=='string')return {status:'unavailable'};
   const expiration=Date.parse(value.expiresAt),time=now();
   if(!Number.isFinite(expiration)||expiration<=time||expiration>time+15*60*1000)return {status:'unavailable'};
   return {status:'ready',code:value.code,expiresAt:value.expiresAt};
  }),
  removeSavedConnection:(provider:Provider)=>execute<Removed>(async(owner,token,current)=>{
   if(provider!=='watch'&&provider!=='spotify')return {status:'unavailable'};
   const response=await request(urlFor(provider,owner),token,current,{method:'DELETE',headers:{Prefer:'return=minimal'}});
   if(!response.ok)return {status:'unavailable'};
   // A successful HTTP delete alone is not evidence that RLS allowed deletion.
   if(await count(provider,owner,token,current)!==0)return {status:'unavailable'};
   return {status:'removed'};
  })
 };
}
export type AccountConnections=ReturnType<typeof createAccountConnections>;
