import {createClient} from 'npm:@supabase/supabase-js@2.120.0';
import {transitionRoom,roomView,STARTING_CHIPS,type Room,type RoomState,type Visibility} from './room-model.ts';

import {pokerDisplayName} from './identity.ts';

const origins=new Set(['https://studylc.vercel.app','https://studyjc.vercel.app','https://h-mcv.github.io']);
const permittedOrigin=(origin:string)=>origins.has(origin)||/^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(origin)||/^http:\/\/(localhost|127\.0\.0\.1):[0-9]+$/.test(origin);
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get('origin')??'';
 const headers={'Content-Type':'application/json','Cache-Control':'no-store','Access-Control-Allow-Origin':permittedOrigin(origin)?origin:'https://studylc.vercel.app','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin'};
 const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers});
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return reply({error:'Method not allowed'},405);
 if(origin&&!permittedOrigin(origin))return reply({error:'Origin not allowed'},403);
 const token=req.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
 if(!token)return reply({error:'Sign in to play online'},401);
 try{
  // Validate user JWTs with Supabase Auth itself, including rotatable signing
  // keys. The legacy gateway JWT check is deliberately disabled in config.
  const secretKeys=Deno.env.get('SUPABASE_SECRET_KEYS');
  const serverKey=(secretKeys?JSON.parse(secretKeys).default:undefined)??Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if(!serverKey)throw Error('Missing backend credentials');
  const db=createClient(Deno.env.get('SUPABASE_URL')!,serverKey,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:auth,error:authError}=await db.auth.getUser(token);
  if(authError||!auth.user||auth.user.is_anonymous)return reply({error:'Sign in to play online'},401);
  const user=auth.user,uid=user.id,body=await req.json();
  if(!body||typeof body!=='object'||typeof body.op!=='string')return reply({error:'Invalid request'},400);
  // Match the name displayed in StudyLC account settings. Read only the
  // authenticated user's two profile fields, not the rest of their workspace.
  // Metadata is display-only fallback; a missing name never exposes email.
  let loadedName=false,accountName:string|undefined;
  const getName=async()=>{
   if(loadedName)return accountName;
   loadedName=true;
   const {data:profile,error}=await db.from('study_state').select('first_name:state->settings->>firstName,last_name:state->settings->>lastName').eq('user_id',uid).maybeSingle();
   if(error)throw error;
   const meta=user.user_metadata??{};
   accountName=pokerDisplayName(profile?.first_name,profile?.last_name)??pokerDisplayName(meta.given_name,meta.family_name,meta.full_name??meta.name);
   return accountName;
  };
  const now=Date.now(),cutoff=new Date(now-86400000).toISOString();
  if(body.op==='list'){
   const {data,error}=await db.rpc('poker_list_rooms',{p_user:uid});
   if(error)throw error;
   return reply(data);
  }
  if(body.op==='create'){
   const visibility:Visibility=body.visibility==='public'?'public':'private';
   const permanent=body.permanent===true;
   // At most one permanent room per creator and visibility, even if the
   // creator is no longer seated. Creating again resumes that same table.
   const findPermanent=()=>db.from('poker_rooms').select('code').eq('created_by',uid).eq('visibility',visibility).eq('permanent',true).maybeSingle();
   let resume:string|undefined;
   if(permanent){
    const {data,error}=await findPermanent();if(error)throw error;
    resume=data?.code;
   }else{
    const {data:existing,error:lookupError}=await db.from('poker_rooms').select('*').contains('members',[uid]).eq('permanent',false).gte('updated_at',cutoff).order('updated_at',{ascending:false}).limit(12);
    if(lookupError)throw lookupError;
    const owned=(existing as Room[]).find(r=>r.state.host===uid&&!r.state.hand&&r.visibility===visibility);
    if(owned)resume=owned.code;
    else if((existing as Room[]).filter(r=>r.state.host===uid).length>=5)return reply({error:'You already have several recent rooms. Resume or leave one first.'});
   }
   if(!resume){
    const code=crypto.randomUUID().replaceAll('-','').slice(0,12).toUpperCase();
    const state:RoomState={host:uid,players:[{id:uid,name:(await getName())??'Player 1',stack:STARTING_CHIPS}],hand:null,...(permanent?{balances:{[uid]:STARTING_CHIPS}}:{})};
    const {data,error}=await db.from('poker_rooms').insert({code,state,members:[uid],visibility,permanent,created_by:uid}).select('*').single();
    if(!error)return reply({room:roomView(data as Room,uid)});
    if(!permanent||error.code!=='23505')throw error;
    const {data:existing,error:lookupError}=await findPermanent();if(lookupError||!existing)throw lookupError??error;
    resume=existing.code;
   }
   // The normal join transition restores the ledger, applies timeouts and
   // checks capacity; it cannot reissue the first-time allocation.
   body.op='join';body.code=resume;
  }
  const code=typeof body.code==='string'?body.code.replace(/[\s-]/g,'').toUpperCase():'';
  if(!/^[A-F0-9]{12}$/.test(code))return reply({error:'Enter a valid room code'});
  for(let attempt=0;attempt<5;attempt++){
   const {data,error}=await db.from('poker_rooms').select('*').eq('code',code).or('permanent.eq.true,updated_at.gte.'+cutoff).maybeSingle();
   if(error)throw error;
   if(!data)return reply({error:'Room not found or expired'});
   const r=data as Room,member=r.members.includes(uid);
   if(!member&&body.op!=='join')return reply({error:'Join this room first'});
   // Presence is separate from the revision so a heartbeat does not invalidate
   // another player's otherwise valid move.
   const {data:active,error:heartbeatError}=await db.rpc('poker_heartbeat',{p_room:r.id,p_user:uid});
   if(heartbeatError)throw heartbeatError;
   // Rejoining refreshes account names. Existing unnamed seats are also
   // upgraded on their next heartbeat, with no extra reads for normal moves.
   const own=r.state.players.find(p=>p.id===uid);
   const name=body.op==='join'||body.op==='get'&&(!own||/^Player \d+$/.test(own.name))?await getName():undefined;
   const result=transitionRoom(r,uid,body,Array.isArray(active)?active:[],Date.now(),name);
   if(!result.changed){
    return reply({...(member?{room:roomView(r,uid)}:{}),error:result.error,left:result.left});
   }
   if(result.remove){
    // Confirm the compare-and-swap deletion actually removed a row.
    const {data:deleted,error:deleteError}=await db.from('poker_rooms').delete().eq('id',r.id).eq('revision',r.revision).select('id').maybeSingle();
    if(deleteError)throw deleteError;
    if(deleted)return reply({left:true});
    continue;
   }
   const {data:updated,error:writeError}=await db.from('poker_rooms').update({state:result.state,members:result.members,revision:r.revision+1,updated_at:new Date().toISOString()}).eq('id',r.id).eq('revision',r.revision).select('*').maybeSingle();
   if(writeError)throw writeError;
   if(updated){
    if(result.left)return reply({left:true});
    const next=updated as Room;
    return reply({...(next.members.includes(uid)?{room:roomView(next,uid)}:{}),error:result.error});
   }
  }
  return reply({error:'Table is busy. Please retry.'});
 }catch(e){console.error('poker request failed',e instanceof Error?e.message:'database error');return reply({error:'Could not connect to the poker table'},500);}
});
