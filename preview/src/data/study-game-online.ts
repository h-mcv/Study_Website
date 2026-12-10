import type {SupabaseClient} from '@supabase/supabase-js';
import type {StudyAccountConfig} from './account-config.ts';
import type {VerifiedStudySession} from './verified-study-read.ts';
import {isRecord} from './legacy-snapshot.ts';
import type {GameOnlinePort} from '../features/games/game-online.ts';
import type {AccountStudyWriter} from './account-study-writer.ts';
import {progressGameId} from '../features/games/game-progress.ts';

const id=(value:unknown):value is string=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const matchFields='id,game_type,player_x,player_o,player_x_name,player_o_name,board,turn,status,updated_at';
const inviteFields='id,game_type,inviter_id,invitee_id,inviter_name,status';
function single(value:unknown){
 const row=Array.isArray(value)&&value.length===1?value[0]:value;
 if(!isRecord(row))throw Error('No confirmed receipt. Refresh before retrying.');
 return row;
}
/** Authenticated multiplayer with pinned identity and server-side move checks.
 * No client-supplied board, win status or score is accepted by the move RPC. */
export function createStudyUltimateOnline(auth:Pick<SupabaseClient['auth'],'getSession'|'getUser'>,session:VerifiedStudySession,
 config:Pick<StudyAccountConfig,'projectUrl'|'publicKey'>,transport:typeof fetch,ownerId:string,writer?:Pick<AccountStudyWriter,'commit'>):GameOnlinePort{
 let writing=false;
 type Request=(table:string,params?:Record<string,string>,payload?:object)=>Promise<unknown>;
 async function execute<T>(signal:AbortSignal,write:boolean,action:(request:Request)=>Promise<T>):Promise<T>{
  const account=session.getSnapshot();
  const current=()=>!signal.aborted&&session.getSnapshot()===account;
  if(!id(ownerId)||account.status!=='account'||account.accountId!==ownerId||signal.aborted)throw Error('Account changed.');
  if(write&&writing)throw Error('A game operation is already in progress.');
  if(write)writing=true;
  const controller=new AbortController(),abort=()=>controller.abort();
  const unsubscribe=session.subscribe(()=>{if(!current())abort();});
  signal.addEventListener('abort',abort,{once:true});
  try{
   const cached=await auth.getSession(),token=cached.data.session?.access_token;
   if(!current()||cached.error||!token||cached.data.session?.user.id!==ownerId)throw Error('Game session unavailable.');
   const verified=await auth.getUser(token);
   if(!current()||verified.error||verified.data.user?.id!==ownerId)throw Error('Game session unavailable.');
   const result=await action(async(table,params={},payload)=>{
    if(!current())throw Error('Account changed.');
    const url=new URL('/rest/v1/'+table,config.projectUrl);
    for(const [key,value] of Object.entries(params))url.searchParams.set(key,value);
    const response=await transport(url,{method:payload?'POST':'GET',headers:{apikey:config.publicKey,Authorization:'Bearer '+token,...(payload?{'Content-Type':'application/json'}:{})},...(payload?{body:JSON.stringify(payload)}:{}),signal:controller.signal,credentials:'omit',cache:'no-store',redirect:'error'});
    if(!response.ok||!current())throw Error('Online game request was not confirmed. Refresh before trying again.');
    return response.status===204?null:response.json();
   });
   if(!current())throw Error('Account changed.');
   return result;
  }finally{unsubscribe();signal.removeEventListener('abort',abort);if(write)writing=false;}
 }
 const rpc=(name:string)=>'rpc/'+name;
 return {
  ownerId,
  leaderboard:(gameId,signal)=>execute(signal,false,request=>{
   if(!progressGameId(gameId))throw Error('Unknown game.');
   return request(rpc('study_game_leaderboard'),{},{p_game_id:gameId});
  }),
  publishSavedScore:({gameId,expectedRevision},signal)=>execute(signal,true,request=>{
   if(!progressGameId(gameId)||!Number.isFinite(Date.parse(expectedRevision)))throw Error('Refresh saved records.');
   return request(rpc('study_publish_game_score'),{},{p_game_id:gameId,p_expected_revision:expectedRevision});
  }),
  async setLeaderboardVisibility({gameId,show,expectedRevision},signal){
   if(!writer||!progressGameId(gameId)||typeof show!=='boolean'||signal.aborted||writing)throw Error('Visibility cannot be saved.');
   const account=session.getSnapshot();
   if(account.status!=='account'||account.accountId!==ownerId||account.cloud.status!=='ready'||account.cloud.revision!==expectedRevision)throw Error('Account changed. Refresh first.');
   writing=true;
   try{
    const result=await writer.commit(expectedRevision,snapshot=>({snapshot:{...snapshot,settings:{...snapshot.settings,gameLbHidden:!show}}}));
    const next=session.getSnapshot();
    if(signal.aborted||result.status!=='saved'||next.status!=='account'||next.accountId!==ownerId||next.cloud.status!=='ready'||next.cloud.revision!==result.revision)throw Error('Visibility not confirmed. Refresh account data before retrying.');
   }finally{writing=false;}
   return execute(signal,false,request=>request(rpc('study_game_leaderboard'),{},{p_game_id:gameId}));
  },
  ultimateLobby:signal=>execute(signal,false,async request=>{
   const [invites,matches]=await Promise.all([request('game_invites',{select:inviteFields,game_type:'eq.ultimate_ttt',status:'eq.pending',order:'created_at.desc',limit:'100'}),
    request('game_matches',{select:matchFields,game_type:'eq.ultimate_ttt',order:'updated_at.desc',limit:'100'})]);
   return {ownerId,invites,matches};
  }),
  searchPlayers:(query,signal)=>execute(signal,false,async request=>{
   if(query.trim().length<3||query.length>254)throw Error('Enter an exact name or email.');
   return {ownerId,players:await request(rpc('study_find_chat_user'),{},{p_query:query.trim()})};
  }),
  sendChallenge:({playerId},signal)=>execute(signal,true,async request=>{
   if(!id(playerId)||playerId===ownerId)throw Error('Invalid player.');
   const result=single(await request(rpc('create_game_invite'),{},{p_invitee_id:playerId,p_game_type:'ultimate_ttt'}));
   if(result.inviter_id!==ownerId||result.invitee_id!==playerId||result.status!=='pending'||result.game_type!=='ultimate_ttt')throw Error('Challenge receipt unavailable.');
   return {ownerId,ok:true};
  }),
  respondChallenge:({inviteId,accept},signal)=>execute(signal,true,async request=>{
   if(!id(inviteId))throw Error('Invalid challenge.');
   if(accept){
    const row=single(await request(rpc('accept_game_invite'),{},{p_invite_id:inviteId}));
    if(row.player_o!==ownerId||row.game_type!=='ultimate_ttt')throw Error('Invalid acceptance receipt.');
   }else await request(rpc('decline_game_invite'),{},{p_invite_id:inviteId});
   const invite=single(await request('game_invites',{select:'id,invitee_id,status',id:'eq.'+inviteId,invitee_id:'eq.'+ownerId,limit:'1'}));
   if(invite.id!==inviteId||invite.invitee_id!==ownerId||invite.status!==(accept?'accepted':'declined'))throw Error('Response not confirmed.');
   return {ownerId,ok:true};
  }),
  ultimateMatch:(matchId,signal)=>execute(signal,false,async request=>{
   if(!id(matchId))throw Error('Invalid match.');
   return {ownerId,match:single(await request('game_matches',{select:matchFields,id:'eq.'+matchId,game_type:'eq.ultimate_ttt',limit:'1'}))};
  }),
  moveUltimate:(move,signal)=>execute(signal,true,async request=>{
   if(!id(move.matchId)||!Number.isFinite(Date.parse(move.expectedRevision))||!Number.isInteger(move.big)||!Number.isInteger(move.small)||move.big<0||move.big>8||move.small<0||move.small>8)throw Error('Invalid move.');
   return {ownerId,match:single(await request(rpc('study_move_ultimate'),{},{p_match_id:move.matchId,p_expected_revision:move.expectedRevision,p_big:move.big,p_small:move.small}))};
  })
 };
}
