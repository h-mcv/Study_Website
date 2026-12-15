import {createClient} from 'npm:@supabase/supabase-js@2.120.0';
import {newHand,play,expire,publicHand,type Action,type Hand} from './engine.ts';

type Player={id:string;name:string;stack:number};
type State={host:string;players:Player[];hand:Hand|null};
type Room={id:string;code:string;revision:number;members:string[];state:State;updated_at:string};
const origins=new Set(['https://studylc.vercel.app','https://studyjc.vercel.app']);
const permittedOrigin=(origin:string)=>origins.has(origin)||/^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(origin)||/^http:\/\/(localhost|127\.0\.0\.1):[0-9]+$/.test(origin);
const actions=new Set(['fold','check','call','raise','all-in']);
const view=(r:Room,id:string)=>({id:r.id,code:r.code,revision:r.revision,host:r.state.host,players:r.state.players,hand:r.state.hand?publicHand(r.state.hand,id):null,me:id});
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get('origin')??'';
 const headers={'Content-Type':'application/json','Cache-Control':'no-store','Access-Control-Allow-Origin':permittedOrigin(origin)?origin:'https://studylc.vercel.app','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin'};
 const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers});
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return reply({error:'Method not allowed'},405);
 if(origin&&!permittedOrigin(origin))return reply({error:'Origin not allowed'},403);
 const token=req.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
 if(!token)return reply({error:'Sign in to play online'},401);
 const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}});
 try{
  const {data:auth,error:authError}=await db.auth.getUser(token);
  if(authError||!auth.user||auth.user.is_anonymous)return reply({error:'Sign in to play online'},401);
  const uid=auth.user.id,body=await req.json();
  if(!body||typeof body!=='object'||typeof body.op!=='string')return reply({error:'Invalid request'},400);
  const now=Date.now();
  if(body.op==='create'){
   // Reuse a still-active waiting room created by this account.
   const {data:existing,error:lookupError}=await db.from('poker_rooms').select('*').contains('members',[uid]).gte('updated_at',new Date(now-86400000).toISOString()).order('updated_at',{ascending:false}).limit(12);
   if(lookupError)throw lookupError;
   const owned=(existing as Room[]).find(r=>r.state.host===uid&&!r.state.hand);
   if(owned)return reply({room:view(owned,uid)});
   if((existing as Room[]).filter(r=>r.state.host===uid).length>=5)return reply({error:'You already have several recent rooms. Rejoin using a room code.'});
   const code=crypto.randomUUID().replaceAll('-','').slice(0,12).toUpperCase();
   const state:State={host:uid,players:[{id:uid,name:'Player 1',stack:1000}],hand:null};
   const {data,error}=await db.from('poker_rooms').insert({code,state,members:[uid]}).select('*').single();
   if(error)throw error;
   return reply({room:view(data as Room,uid)});
  }
  const code=typeof body.code==='string'?body.code.replace(/[\s-]/g,'').toUpperCase():'';
  if(!/^[A-F0-9]{12}$/.test(code))return reply({error:'Enter a valid room code'});
  for(let attempt=0;attempt<5;attempt++){
   const {data,error}=await db.from('poker_rooms').select('*').eq('code',code).gte('updated_at',new Date(now-86400000).toISOString()).maybeSingle();
   if(error)throw error;
   if(!data)return reply({error:'Room not found or expired'});
   const r=data as Room,member=r.members.includes(uid);
   if(!member&&body.op!=='join')return reply({error:'Join this room first'});
   if(body.op==='join'&&!member){
    if(r.state.hand||r.members.length>=6)return reply({error:r.state.hand?'This table has already started':'This table is full'});
   }else if(!member)return reply({error:'Not a member'});
   const state=structuredClone(r.state),members=[...r.members];
   let changed=false,notice:string|undefined;
   if(state.hand){
    const expired=expire(state.hand,now);
    if(expired!==state.hand){state.hand=expired;changed=true;notice=body.op==='act'?'Your turn expired.':undefined;}
   }
   if(body.op==='join'&&!member){
    state.players.push({id:uid,name:'Player '+(state.players.length+1),stack:1000});members.push(uid);changed=true;
   }else if(body.op==='start'&&!changed){
    if(state.host!==uid)return reply({room:view(r,uid),error:'Only the host can deal'});
    if(body.revision!==r.revision)return reply({room:view(r,uid),error:'Table updated. Try again.'});
    if(state.hand&&state.hand.street!=='showdown')return reply({room:view(r,uid),error:'Finish the current hand first'});
    const players=state.hand?state.hand.seats.map(s=>({id:s.id,name:s.name,stack:s.stack})):state.players;
    if(players.filter(p=>p.stack>0).length<2)return reply({room:view(r,uid),error:'Not enough players with chips. Start a new room.'});
    state.hand=newHand(players,state.hand?.dealer??-1,now);changed=true;
   }else if(body.op==='act'&&!changed){
    if(body.revision!==r.revision)return reply({room:view(r,uid),error:'Table updated. Try again.'});
    if(!state.hand||!actions.has(body.action))return reply({room:view(r,uid),error:'Invalid action'});
    try{state.hand=play(state.hand,uid,body.action as Action,body.amount,now);changed=true;}
    catch(e){return reply({room:view(r,uid),error:e instanceof Error?e.message:'Illegal action'});}
   }else if(body.op==='leave'&&!changed){
    if(state.hand)return reply({room:view(r,uid),error:'You can return with the same code. Active seats will check or fold when their turns expire.'});
    const index=members.indexOf(uid);members.splice(index,1);state.players=state.players.filter(p=>p.id!==uid);
    if(!members.length){const {error:deleteError}=await db.from('poker_rooms').delete().eq('id',r.id).eq('revision',r.revision);if(deleteError)throw deleteError;return reply({left:true});}
    if(state.host===uid)state.host=members[0]!;
    changed=true;
   }else if(!['join','get','start','act','leave'].includes(body.op))return reply({error:'Invalid operation'});
   if(!changed)return reply({room:view(r,uid)});
   const {data:updated,error:writeError}=await db.from('poker_rooms').update({state,members,revision:r.revision+1,updated_at:new Date(now).toISOString()}).eq('id',r.id).eq('revision',r.revision).select('*').maybeSingle();
   if(writeError)throw writeError;
   if(updated){if(body.op==='leave'&&!members.includes(uid))return reply({left:true});return reply({room:view(updated as Room,uid),error:notice});}
  }
  return reply({error:'Table is busy. Please retry.'});
 }catch(e){console.error('poker request failed',e instanceof Error?e.message:'database error');return reply({error:'Could not connect to the poker table'},500);}
});
