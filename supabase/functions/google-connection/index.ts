import {createClient} from 'npm:@supabase/supabase-js@2.120.0';
import {googleAccountKey,googleGet,readGoogleProfile,readGoogleCalendar,readGoogleClassroom,readGoogleClassroomGrades,readGoogleTasks} from './readers.ts';

const origins=new Set(['https://studylc.vercel.app','https://studyjc.vercel.app','https://h-mcv.github.io']);
const googleRoot='https://www.googleapis.com/auth/';
const scopes=['openid','profile',googleRoot+'user.birthday.read',googleRoot+'calendar.events.readonly',googleRoot+'classroom.courses.readonly',googleRoot+'classroom.coursework.me.readonly',googleRoot+'tasks.readonly'];
const encoder=new TextEncoder(),decoder=new TextDecoder();
const env=(key:string)=>Deno.env.get(key)??'';
const configured=()=>Boolean(env('GOOGLE_BACKGROUND_CLIENT_ID')&&env('GOOGLE_BACKGROUND_CLIENT_SECRET')&&env('GOOGLE_BACKGROUND_ENCRYPTION_KEY')&&env('GOOGLE_BACKGROUND_REDIRECT_URI'));
const b64=(value:Uint8Array)=>btoa(String.fromCharCode(...value)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const unb64=(value:string)=>Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/').padEnd(Math.ceil(value.length/4)*4,'=')),ch=>ch.charCodeAt(0));
const random=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
const sha=async(value:string)=>b64(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(value))));
const key=async()=>{const bytes=unb64(env('GOOGLE_BACKGROUND_ENCRYPTION_KEY'));if(bytes.length!==32)throw Error('Invalid encryption configuration');return crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['encrypt','decrypt']);};
async function encrypt(token:string,owner:string,account:string){
 const iv=crypto.getRandomValues(new Uint8Array(12)),data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(owner+':'+account)},await key(),encoder.encode(token));
 return 'v1.'+b64(iv)+'.'+b64(new Uint8Array(data));
}
async function decrypt(cipher:string,owner:string,account:string){
 const [version,iv,data]=cipher.split('.');
 if(version!=='v1'||!iv||!data)throw Error('Invalid credential envelope');
 return decoder.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(iv),additionalData:encoder.encode(owner+':'+account)},await key(),unb64(data)));
}
function backend(){
 const raw=env('SUPABASE_SECRET_KEYS'),serverKey=(raw?JSON.parse(raw).default:undefined)??env('SUPABASE_SERVICE_ROLE_KEY');
 if(!serverKey)throw Error('Backend unavailable');
 return createClient(env('SUPABASE_URL'),serverKey,{auth:{persistSession:false,autoRefreshToken:false}});
}
type DB=ReturnType<typeof backend>;
type Row={id:string;owner_id:string;account_key:string;generation:string;refresh_cipher:string;scopes:string[];snapshot:Record<string,unknown>;status:string;updated_at:string;next_sync_at:string;lease_until:string};
type Tokens={access_token?:string;refresh_token?:string;scope?:string;error?:string};
class Reconnect extends Error{}
const future=(ms:number)=>new Date(Date.now()+ms).toISOString();
const check=(error:unknown)=>{if(error)throw Error('Database operation failed');};
async function exchange(params:Record<string,string>):Promise<Tokens>{
 const response=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({...params,client_id:env('GOOGLE_BACKGROUND_CLIENT_ID'),client_secret:env('GOOGLE_BACKGROUND_CLIENT_SECRET')}),signal:AbortSignal.timeout(12000),redirect:'error'});
 const data=await response.json() as Tokens;
 if(data.error==='invalid_grant')throw new Reconnect('Google permission expired');
 if(!response.ok||!data.access_token)throw Error('Google authorisation failed');
 return data;
}
async function collect(token:string,granted:string[],account:string,prior:Record<string,unknown>){
 const snapshot={...prior},errors:string[]=[];
 const has=(scope:string)=>granted.includes(googleRoot+scope);
 const jobs:Promise<void>[]=[];
 const run=(name:string,allowed:boolean,read:()=>Promise<unknown>)=>{
  if(!allowed){delete snapshot[name];return;}
  jobs.push((async()=>{try{snapshot[name]=await read();}catch{errors.push(name);}})());
 };
 run('profile',has('user.birthday.read')||granted.includes('profile')||has('userinfo.profile'),async()=>{
  if(has('user.birthday.read'))return readGoogleProfile(token);
  const p=await googleGet<{given_name?:string;family_name?:string}>(token,'https://www.googleapis.com/oauth2/v3/userinfo');
  return {firstName:p.given_name?.slice(0,160),lastName:p.family_name?.slice(0,160)};
 });
 run('activities',has('calendar.events.readonly'),async()=>{
  const rows=await readGoogleCalendar(token,new Date(),'primary',false);
  return rows.slice(0,200).map(row=>({...row,series:account+':'+row.series}));
 });
 const classroom=has('classroom.courses.readonly')&&has('classroom.coursework.me.readonly');
 run('classroom',classroom,async()=>{const result=await readGoogleClassroom(token);return {...result,tasks:result.tasks.slice(0,200).map(task=>({...task,accountKey:account}))};});
 run('grades',classroom,async()=>(await readGoogleClassroomGrades(token)).slice(0,200).map(grade=>({...grade,id:account+':'+grade.id})));
 run('tasks',has('tasks.readonly'),async()=>(await readGoogleTasks(token)).slice(0,200));
 await Promise.all(jobs);
 snapshot.errors=errors;
 return snapshot;
}
async function sync(db:DB,row:Row,force=false){
 const now=new Date().toISOString();
 const base=db.from('google_connections').update({lease_until:future(180000)}).eq('id',row.id).eq('generation',row.generation).neq('status','reconnect').lte('lease_until',now);
 const {data:claim,error:claimError}=await (force?base:base.lte('next_sync_at',now)).select('*').maybeSingle();
 check(claimError);if(!claim)return;
 const active=claim as Row;
 const update=(patch:Record<string,unknown>)=>db.from('google_connections').update({...patch,lease_until:now}).eq('id',active.id).eq('generation',active.generation).eq('lease_until',active.lease_until);
 try{
  const refresh=await decrypt(active.refresh_cipher,active.owner_id,active.account_key);
  const tokens=await exchange({grant_type:'refresh_token',refresh_token:refresh});
  const granted=tokens.scope?.split(/\s+/).filter(Boolean)??active.scopes;
  const snapshot=await collect(tokens.access_token!,granted,active.account_key,active.snapshot??{});
  const rotated=tokens.refresh_token?await encrypt(tokens.refresh_token,active.owner_id,active.account_key):active.refresh_cipher;
  const {error}=await update({snapshot,refresh_cipher:rotated,scopes:granted,status:'connected',updated_at:new Date().toISOString(),next_sync_at:future(30*60000)});
  check(error);
 }catch(e){
  const {error}=await update({status:e instanceof Reconnect?'reconnect':'error',...(e instanceof Reconnect?{snapshot:{}}:{}),next_sync_at:future(30*60000)});
  check(error);
 }
}
async function callback(db:DB,url:URL){
 const state=url.searchParams.get('state')??'';
 if(!/^[A-Za-z0-9_-]{43}$/.test(state))throw Error('Invalid or expired connection request');
 const {data:request,error}=await db.from('google_connection_requests').delete().eq('state_hash',await sha(state)).gt('expires_at',new Date().toISOString()).select('owner_id,verifier').maybeSingle();
 check(error);if(!request)throw Error('Invalid or expired connection request');
 if(url.searchParams.has('error'))throw Error('Google permission was not granted');
 const code=url.searchParams.get('code');if(!code||code.length>4096)throw Error('Missing authorisation code');
 const tokens=await exchange({grant_type:'authorization_code',code,code_verifier:request.verifier,redirect_uri:env('GOOGLE_BACKGROUND_REDIRECT_URI')});
 const account=await googleAccountKey(tokens.access_token!);
 const {data:old,error:lookupError}=await db.from('google_connections').select('*').eq('owner_id',request.owner_id).eq('account_key',account).maybeSingle();
 check(lookupError);
 if(!old){const {count,error}=await db.from('google_connections').select('id',{count:'exact',head:true}).eq('owner_id',request.owner_id);check(error);if((count??0)>=5)throw Error('Connection limit reached');}
 if(!tokens.refresh_token&&!old)throw Error('Google did not grant offline access');
 const granted=tokens.scope?.split(/\s+/).filter(Boolean)??[];
 if(!granted.some(scope=>scope.startsWith(googleRoot)))throw Error('No study permissions were granted');
 const cipher=tokens.refresh_token?await encrypt(tokens.refresh_token,request.owner_id,account):old.refresh_cipher;
 const {data:row,error:saveError}=await db.from('google_connections').upsert({owner_id:request.owner_id,account_key:account,generation:crypto.randomUUID(),refresh_cipher:cipher,scopes:granted,snapshot:{},status:'connected',updated_at:new Date().toISOString(),next_sync_at:new Date().toISOString(),lease_until:new Date(0).toISOString()},{onConflict:'owner_id,account_key'}).select('*').single();
 check(saveError);if(!row)throw Error('Connection could not be saved');
 // The connection is visible immediately. A scheduled worker can also claim
 // it if this first refresh is interrupted.
 const work=sync(db,row as Row,true).catch(()=>{});
 const runtime=(globalThis as typeof globalThis&{EdgeRuntime?:{waitUntil:(work:Promise<void>)=>void}}).EdgeRuntime;
 if(runtime)runtime.waitUntil(work);else await work;
}
const popup=(text:string,status=200)=>new Response(text,{status,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}});
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get('origin')??'',url=new URL(req.url);
 const headers={'Content-Type':'application/json','Cache-Control':'no-store','Access-Control-Allow-Origin':origins.has(origin)?origin:'https://studylc.vercel.app','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin'};
 const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers});
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method==='GET'){
  if(!configured())return popup('Google connection is not configured.',503);
  try{await callback(backend(),url);return popup('Google is connected to StudyLC. You can close this tab and return to StudyLC.');}
  catch{return popup('Google could not be connected. Close this tab and try again in StudyLC.',400);}
 }
 if(req.method!=='POST')return reply({error:'Method not allowed'},405);
 if(origin&&!origins.has(origin))return reply({error:'Origin not allowed'},403);
 if(!configured())return reply({configured:false,connections:[]});
 try{
  const db=backend(),body=await req.json();
  if(!body||typeof body.op!=='string')return reply({error:'Invalid request'},400);
  if(body.op==='tick'){
   const secret=env('GOOGLE_BACKGROUND_CRON_SECRET');
   if(!secret||req.headers.get('x-google-sync-secret')!==secret)return reply({error:'Unauthorised'},401);
   const now=new Date().toISOString();
   const {data,error}=await db.from('google_connections').select('*').neq('status','reconnect').lte('next_sync_at',now).lte('lease_until',now).order('next_sync_at').limit(3);
   check(error);
   await Promise.all((data??[]).map(row=>sync(db,row as Row)));
   await db.from('google_connection_requests').delete().lt('expires_at',now);
   return reply({checked:data?.length??0});
  }
  const token=req.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
  if(!token)return reply({error:'Sign in first'},401);
  const {data:auth,error:authError}=await db.auth.getUser(token);
  if(authError||!auth.user||auth.user.is_anonymous)return reply({error:'Sign in first'},401);
  const owner=auth.user.id;
  if(body.op==='status'){
   const {data,error}=await db.from('google_connections').select('id,generation,status,updated_at,snapshot').eq('owner_id',owner).order('updated_at',{ascending:false}).limit(5);
   check(error);return reply({configured:true,connections:data??[]});
  }
  if(body.op==='start'){
   if(!origins.has(origin))return reply({error:'Open StudyLC in an approved website'},403);
   await db.from('google_connection_requests').delete().eq('owner_id',owner).lt('expires_at',new Date().toISOString());
   const {count,error:countError}=await db.from('google_connection_requests').select('state_hash',{count:'exact',head:true}).eq('owner_id',owner);
   check(countError);if((count??0)>=5)return reply({error:'Too many pending requests. Try again shortly.'},429);
   const state=random(),verifier=random();
   const {error}=await db.from('google_connection_requests').insert({state_hash:await sha(state),owner_id:owner,verifier,expires_at:future(10*60000)});
   check(error);
   const target=new URL('https://accounts.google.com/o/oauth2/v2/auth');
   target.search=new URLSearchParams({client_id:env('GOOGLE_BACKGROUND_CLIENT_ID'),redirect_uri:env('GOOGLE_BACKGROUND_REDIRECT_URI'),response_type:'code',scope:scopes.join(' '),access_type:'offline',prompt:'consent select_account',include_granted_scopes:'true',state,code_challenge:await sha(verifier),code_challenge_method:'S256'}).toString();
   return reply({url:target.href});
  }
  if(body.op==='disconnect'){
   if(typeof body.id!=='string')return reply({error:'Invalid connection'},400);
   const {data:row,error}=await db.from('google_connections').delete().eq('owner_id',owner).eq('id',body.id).select('owner_id,account_key,refresh_cipher').maybeSingle();
   check(error);if(!row)return reply({removed:false});
   await db.from('google_connection_requests').delete().eq('owner_id',owner);
   let revoked=false;
   try{const refresh=await decrypt(row.refresh_cipher,row.owner_id,row.account_key);
    const response=await fetch('https://oauth2.googleapis.com/revoke',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({token:refresh}),signal:AbortSignal.timeout(8000),redirect:'error'});revoked=response.ok;
   }catch{/* Local removal is already complete. */}
   return reply({removed:true,revoked});
  }
  return reply({error:'Invalid operation'},400);
 }catch{return reply({error:'Google connection service unavailable. Try again later.'},503);}
});
