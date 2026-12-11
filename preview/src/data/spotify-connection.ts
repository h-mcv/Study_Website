import type {SupabaseClient} from '@supabase/supabase-js';
import type {StudyAccountConfig} from './account-config.ts';
import type {VerifiedStudySession} from './verified-study-read.ts';
import {isRecord} from './legacy-snapshot.ts';
import {beginSpotifyAuthorization,consumeSpotifyAuthorization,decodeSpotifyTokens,spotifyRefreshBody,spotifyReleaseEnabled,type SpotifyOAuthStorage,type SpotifyReturn,type SpotifyTokens} from './spotify-auth.ts';

type Unavailable={status:'unavailable'|'superseded'|'busy'|'disabled'|'reauthorize'|'conflict'|'disconnected'|'rate-limited'};
type Saved={refresh:string;revision:string};
type Identity={owner:string;jwt:string;current:()=>boolean;signal:AbortSignal};
type Ready={status:'ready'};
type Authorization={status:'ready';url:string};
type Access={status:'ready';accessToken:string};
const validSecret=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=8192&&/^[\x21-\x7e]+$/.test(v);
const validRevision=(v:unknown):v is string=>typeof v==='string'&&v.length<=80&&Number.isFinite(Date.parse(v));
class SpotifyFailure extends Error{
 readonly status:Unavailable['status'];
 constructor(status:Unavailable['status']){super('Spotify operation could not be confirmed.');this.status=status;}
}
/** Owner-bound Spotify adapter. Credentials never enter the study snapshot,
 * UI state, logs or legacy unowned localStorage. Only the original owner row
 * receives a refresh token; changes use an exact observed revision. */
export function createSpotifyConnection(
 auth:Pick<SupabaseClient['auth'],'getSession'|'getUser'>,
 session:VerifiedStudySession,
 config:StudyAccountConfig,
 options:{approved:boolean;origin:string;storage:SpotifyOAuthStorage;transport:typeof fetch;now?:()=>number}
){
 const enabled=spotifyReleaseEnabled({approved:options.approved,production:config.mode==='production',origin:options.origin});
 const now=options.now??Date.now;
 let pending=false,closed=false,active:AbortController|null=null;
 let accessInFlight:Promise<Access|Unavailable>|null=null;
 let cached:{owner:string;revision:string;tokens:SpotifyTokens}|null=null;
 const initial=session.getSnapshot();
 const owner=initial.status==='account'?initial.accountId:null;
 // A service instance belongs to one verified owner lifetime. Even signing
 // back in with the same account requires a newly constructed instance.
 const unsubscribe=session.subscribe(()=>{
  const next=session.getSnapshot();
  if(next.status!=='account'||next.accountId!==owner){cached=null;active?.abort();closed=true;}
 });
 function close(){closed=true;cached=null;active?.abort();unsubscribe();}
 async function run<T>(action:(identity:Identity)=>Promise<T>):Promise<T|Unavailable>{
  if(!enabled)return {status:'disabled'};
  if(closed)return {status:'superseded'};
  if(pending)return {status:'busy'};
  const account=session.getSnapshot();
  if(account.status!=='account'||account.accountId!==owner)return {status:'superseded'};
  const controller=new AbortController();active=controller;pending=true;
  const current=()=>!closed&&!controller.signal.aborted&&session.getSnapshot()===account;
  try{
   const stored=await auth.getSession();
   const jwt=stored.data.session?.access_token;
   if(!current())return {status:'superseded'};
   if(stored.error||!jwt||stored.data.session?.user.id!==account.accountId)return {status:'unavailable'};
   const verified=await auth.getUser(jwt);
   if(!current())return {status:'superseded'};
   if(verified.error||verified.data.user?.id!==account.accountId)return {status:'unavailable'};
   const result=await action({owner:account.accountId,jwt,current,signal:controller.signal});
   return current()?result:{status:'superseded'};
  }catch(error){return {status:!current()?'superseded':error instanceof SpotifyFailure?error.status:'unavailable'};}
  finally{pending=false;if(active===controller)active=null;}
 }
 function assertCurrent(identity:Identity){if(!identity.current())throw new SpotifyFailure('superseded');}
 function table(owner:string){
  const url=new URL('/rest/v1/spotify_tokens',config.projectUrl);
  url.searchParams.set('user_id','eq.'+owner);
  return url;
 }
 async function db(identity:Identity,url:URL,init:RequestInit){
  assertCurrent(identity);
  const headers=new Headers(init.headers);
  headers.set('apikey',config.publicKey);headers.set('authorization','Bearer '+identity.jwt);
  const response=await options.transport(url,{...init,headers,cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:identity.signal});
  assertCurrent(identity);return response;
 }
 async function read(identity:Identity):Promise<Saved|null>{
  const url=table(identity.owner);url.searchParams.set('select','user_id,refresh_token,updated_at');
  const response=await db(identity,url,{method:'GET'});
  if(!response.ok)throw new SpotifyFailure('unavailable');
  const value:unknown=await response.json();assertCurrent(identity);
  if(!Array.isArray(value)||value.length>1)throw new SpotifyFailure('unavailable');
  if(!value.length)return null;
  const row:unknown=value[0];
  if(!isRecord(row)||row.user_id!==identity.owner||!validSecret(row.refresh_token)||!validRevision(row.updated_at))throw new SpotifyFailure('unavailable');
  return {refresh:row.refresh_token,revision:row.updated_at};
 }
 async function save(identity:Identity,refresh:string,baseline:string|null):Promise<string>{
  if(!validSecret(refresh))throw new SpotifyFailure('unavailable');
  const url=baseline?table(identity.owner):new URL('/rest/v1/spotify_tokens',config.projectUrl);
  if(baseline)url.searchParams.set('updated_at','eq.'+baseline);
  url.searchParams.set('select','user_id,updated_at');
  const timestamp=new Date(Math.max(now(),baseline?Date.parse(baseline)+1:0)).toISOString();
  const response=await db(identity,url,{method:baseline?'PATCH':'POST',headers:{'content-type':'application/json',Prefer:'return=representation'},body:JSON.stringify({user_id:identity.owner,refresh_token:refresh,updated_at:timestamp})});
  if(response.status===409)throw new SpotifyFailure('conflict');
  if(!response.ok)throw new SpotifyFailure('unavailable');
  const value:unknown=await response.json();assertCurrent(identity);
  if(!Array.isArray(value)||value.length!==1)throw new SpotifyFailure('conflict');
  const row:unknown=value[0];
  if(!isRecord(row)||row.user_id!==identity.owner||!validRevision(row.updated_at)||Date.parse(row.updated_at)!==Date.parse(timestamp))throw new SpotifyFailure('conflict');
  return row.updated_at;
 }
 async function token(identity:Identity,body:URLSearchParams,existing?:string){
  assertCurrent(identity);
  // Only provider authorization fields go to Spotify; the Supabase bearer
  // is never attached to a request to a third party.
  const response=await options.transport('https://accounts.spotify.com/api/token',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body,cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:identity.signal});
  assertCurrent(identity);
  if(response.status===429)throw new SpotifyFailure('rate-limited');
  if(response.status===400||response.status===401||response.status===403)throw new SpotifyFailure('reauthorize');
  if(!response.ok)throw new SpotifyFailure('unavailable');
  const value:unknown=await response.json();assertCurrent(identity);
  const tokens=decodeSpotifyTokens(value,now(),existing);
  if(!tokens)throw new SpotifyFailure('reauthorize');
  return tokens;
 }
 async function refresh(identity:Identity):Promise<SpotifyTokens>{
  const row=await read(identity);
  if(!row){cached=null;throw new SpotifyFailure('disconnected');}
  const tokens=await token(identity,spotifyRefreshBody(row.refresh),row.refresh);
  let revision=row.revision;
  if(tokens.refreshToken!==row.refresh)revision=await save(identity,tokens.refreshToken,row.revision);
  else{
   // A concurrent disconnect or reconnect must not be hidden by a stale
   // successful provider response.
   const latest=await read(identity);
   if(!latest||latest.revision!==row.revision||latest.refresh!==row.refresh)throw new SpotifyFailure('conflict');
  }
  assertCurrent(identity);cached={owner:identity.owner,revision,tokens};
  return tokens;
 }
 return {
  enabled,
  begin:()=>run<Authorization>(async identity=>{
   const saved=await read(identity);
   const url=await beginSpotifyAuthorization(options.storage,{owner:identity.owner,origin:options.origin,revision:saved?.revision??null,now:now(),current:identity.current});
   return {status:'ready',url};
  }),
  complete:(returned:SpotifyReturn)=>run<Ready>(async identity=>{
   const authorization=consumeSpotifyAuthorization(options.storage,returned,{owner:identity.owner,origin:options.origin,now:now()});
   if(!authorization)throw new SpotifyFailure('reauthorize');
   const saved=await read(identity);
   if((saved?.revision??null)!==authorization.revision)throw new SpotifyFailure('conflict');
   const tokens=await token(identity,authorization.body);
   const revision=await save(identity,tokens.refreshToken,authorization.revision);
   assertCurrent(identity);cached={owner:identity.owner,revision,tokens};
   return {status:'ready'};
  }),
  loadSaved:()=>run<Ready>(async identity=>{cached=null;await refresh(identity);return {status:'ready'};}),
  access:()=>{
   if(accessInFlight)return accessInFlight;
   const request=run<Access>(async identity=>{
   if(!cached||cached.owner!==identity.owner)throw new SpotifyFailure('disconnected');
   const latest=await read(identity);
   if(!latest||latest.revision!==cached.revision||latest.refresh!==cached.tokens.refreshToken){cached=null;throw new SpotifyFailure('conflict');}
   const tokens=cached.tokens.expiresAt>now()+60000?cached.tokens:await refresh(identity);
   return {status:'ready',accessToken:tokens.accessToken};
   });
   accessInFlight=request;
   void request.finally(()=>{if(accessInFlight===request)accessInFlight=null;});
   return request;
  },
  disconnect:()=>run<Ready>(async identity=>{
   cached=null;
   const row=await read(identity);
   if(row){
    const url=table(identity.owner);url.searchParams.set('updated_at','eq.'+row.revision);
    const response=await db(identity,url,{method:'DELETE',headers:{Prefer:'return=minimal'}});
    if(!response.ok)throw new SpotifyFailure('unavailable');
   }
   if(await read(identity)!==null)throw new SpotifyFailure('conflict');
   return {status:'ready'};
  }),
  clearMemory:()=>{cached=null;active?.abort();},
  close
 };
}
export type SpotifyConnection=ReturnType<typeof createSpotifyConnection>;
