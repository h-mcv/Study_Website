import type {SupabaseClient} from '@supabase/supabase-js';
import type {StudyAccountConfig} from './account-config.ts';
import type {VerifiedStudySession} from './verified-study-read.ts';
import {isRecord} from './legacy-snapshot.ts';

const views:Readonly<Record<string,string>>={
 tools:'view:tools',settings:'view:settings',papers:'view:past-papers',assessments:'view:tests-exams',
 flashcards:'view:flashcards',review:'view:flashcards-review',recovery:'view:recovery',
 insights:'view:insights',classes:'view:classes',cao:'view:cao',maths:'view:maths-helper',
 sparky:'view:sparky',community:'view:community',requests:'view:feature-requests',
 closet:'view:closet',games:'view:games',formula:'tools-open:formulas',chat:'view:chatrooms'
};
const plannerViews:Readonly<Record<string,string>>={
 Overview:'view:dashboard','Study plan':'view:study','Recommended study':'view:study',
 Calendar:'view:timetable',Timetable:'view:timetable','Tasks and study plan':'view:tasks',
 Exams:'view:tests-exams','Focus timer':'start-study-mode','Printable timetable':'view:timetable',
 'Planner settings':'view:planner-settings'
};
const plannerSaves:Readonly<Record<string,string>>={
 'save-task':'save-task','complete-task':'toggle-task','delete-task':'delete-task','reschedule-task':'save-task',
 'save-event':'save-event','save-event-series':'save-event','import-event-series':'save-event',
 'save-event-slot':'save-event','save-managed-event-details':'save-event','delete-event':'delete-event',
 'save-holiday':'save-holiday','delete-holiday':'delete-holiday','save-exam':'examwizard-finish',
 'save-exam-period':'examwizard-finish','generate-study-plan':'generate-study-plan',
 'regenerate-study-plan':'generate-study-plan','apply-self-study-preview':'generate-study-plan',
 'log-study':'submit-log','save-study-session':'sm-save-log'
};
export const accountViewEvent=(view:string)=>Object.hasOwn(views,view)?views[view]:undefined;
export const plannerViewEvent=(view:string)=>Object.hasOwn(plannerViews,view)?plannerViews[view]:undefined;
export const plannerSaveEvent=(kind:string)=>Object.hasOwn(plannerSaves,kind)?plannerSaves[kind]:undefined;
const allowed=new Set([...Object.values(views),...Object.values(plannerViews),...Object.values(plannerSaves),'ai_study_assistant_chat']);
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const messageId=(v:unknown)=>{const s=typeof v==='number'&&Number.isSafeInteger(v)?String(v):v;return typeof s==='string'&&/^[1-9][0-9]{0,18}$/.test(s)&&BigInt(s)<=9223372036854775807n?s:null;};
/** Only validated room/message cursors are retained. The old browser used
 * numeric values, so accept safe integers as well as exact bigint strings. */
export function readChatSeen(raw:unknown):Record<string,string>{
 if(!isRecord(raw))return {};
 return Object.fromEntries(Object.entries(raw).slice(0,500).flatMap(([room,id])=>{const cursor=messageId(id);return uuid(room)&&cursor?[[room,cursor]]:[];}));
}
export function updateChatSeen(seen:Readonly<Record<string,string>>,messages:readonly {roomId:string;id:string}[],activeRoom:string|null){
 const next={...seen};
 if(activeRoom)for(const row of messages)if(row.roomId===activeRoom&&(!next[row.roomId]||BigInt(row.id)>BigInt(next[row.roomId]!)))next[row.roomId]=row.id;
 const unread=messages.filter(row=>row.roomId!==activeRoom&&(!next[row.roomId]||BigInt(row.id)>BigInt(next[row.roomId]!))).map(row=>row.roomId);
 const bounded=Object.fromEntries(Object.entries(next).sort((a,b)=>BigInt(a[1])===BigInt(b[1])?0:BigInt(a[1])>BigInt(b[1])?-1:1).slice(0,500));
 return {seen:bounded,unread:[...new Set(unread)]};
}
export type SocialActivity={messages:{roomId:string;id:string}[];chatInvites:string[];gameInvites:string[];turns:{id:string;revision:string}[]};
function rows(value:unknown,max:number){if(!Array.isArray(value)||value.length>max||value.some(v=>!isRecord(v)))throw Error('Invalid activity');return value as Record<string,unknown>[];}
export function readSocialActivity(owner:string,messages:unknown,chatInvites:unknown,gameInvites:unknown,matches:unknown):SocialActivity{
 if(!uuid(owner))throw Error('Invalid owner');
 const latest=new Map<string,string>();
 for(const row of rows(messages,50)){
  const id=messageId(row.id);
  if(!id||!uuid(row.room_id)||!uuid(row.user_id)||row.user_id===owner)throw Error('Invalid message activity');
  const previous=latest.get(row.room_id);if(!previous||BigInt(id)>BigInt(previous))latest.set(row.room_id,id);
 }
 const inviteIds=(value:unknown)=>rows(value,100).map(row=>{
  if(!uuid(row.id)||row.invitee_id!==owner||row.status!=='pending')throw Error('Invalid invitation activity');
  return row.id;
 });
 const turns=rows(matches,100).flatMap(row=>{
  if(!uuid(row.id)||!uuid(row.player_x)||!uuid(row.player_o)||row.player_x===row.player_o||(row.player_x!==owner&&row.player_o!==owner)||row.status!=='active'||row.game_type!=='ultimate_ttt'||!['x','o'].includes(String(row.turn))||typeof row.updated_at!=='string'||!Number.isFinite(Date.parse(row.updated_at)))throw Error('Invalid game activity');
  return (row.turn==='x'?row.player_x:row.player_o)===owner?[{id:row.id,revision:row.updated_at}]:[];
 });
 return {messages:[...latest].map(([roomId,id])=>({roomId,id})),chatInvites:[...new Set(inviteIds(chatInvites))],gameInvites:[...new Set(inviteIds(gameInvites))],turns};
}
export function compareSocialActivity(previous:SocialActivity|null,next:SocialActivity,activeRoom:string|null){
 const prior=new Map(previous?.messages.map(m=>[m.roomId,m.id])??[]);
 const newRooms=previous?next.messages.filter(m=>m.roomId!==activeRoom&&(!prior.has(m.roomId)||BigInt(m.id)>BigInt(prior.get(m.roomId)!))).map(m=>m.roomId):[];
 const oldTurns=new Map(previous?.turns.map(m=>[m.id,m.revision])??[]);
 return {newRooms,chatInvites:next.chatInvites.length,gameInvites:next.gameInvites.length,turns:next.turns.length,
  newSocial:!!previous&&(newRooms.length>0||next.chatInvites.some(id=>!previous.chatInvites.includes(id))||next.gameInvites.some(id=>!previous.gameInvites.includes(id))||next.turns.some(m=>oldTurns.get(m.id)!==m.revision))};
}
/** Legacy activity collection, limited to fixed feature identifiers and a
 * verified owner. No titles, input text, grades, paths, room IDs or metadata
 * are written to analytics; no retry or blocking of study operations. */
export function createAccountActivity(auth:Pick<SupabaseClient['auth'],'getSession'|'getUser'>,session:VerifiedStudySession,config:Pick<StudyAccountConfig,'projectUrl'|'publicKey'>,transport:typeof fetch){
 let inflight=0;let stamps:number[]=[];
 async function execute<T>(owner:string,signal:AbortSignal,run:(request:(table:string,params:Record<string,string>,payload?:object)=>Promise<unknown>)=>Promise<T>):Promise<T|null>{
  const account=session.getSnapshot();
  if(!uuid(owner)||account.status!=='account'||account.accountId!==owner||account.cloud.status!=='ready'||account.cloud.ownerId!==owner||signal.aborted)return null;
  const current=()=>session.getSnapshot()===account&&!signal.aborted;
  const controller=new AbortController(),abort=()=>controller.abort();
  const unsubscribe=session.subscribe(()=>{if(!current())abort();});
  signal.addEventListener('abort',abort,{once:true});
  try{
   const cached=await auth.getSession(),token=cached.data.session?.access_token;
   if(!current()||cached.error||!token||cached.data.session?.user.id!==owner)return null;
   const verified=await auth.getUser(token);
   if(!current()||verified.error||verified.data.user?.id!==owner)return null;
   const result=await run(async(table,params,payload)=>{
    if(!current())throw Error('Account changed');
    const url=new URL('/rest/v1/'+table,config.projectUrl);
    for(const [key,value] of Object.entries(params))url.searchParams.set(key,value);
    const response=await transport(url,{method:payload?'POST':'GET',headers:{apikey:config.publicKey,Authorization:'Bearer '+token,...(payload?{'Content-Type':'application/json',Prefer:'return=minimal'}:{})},...(payload?{body:JSON.stringify(payload)}:{}),signal:controller.signal,credentials:'omit',cache:'no-store',redirect:'error'});
    if(!response.ok||!current())throw Error('Activity unavailable');
    return payload?true:response.json();
   });
   return current()?result:null;
  }catch{return null;}finally{unsubscribe();signal.removeEventListener('abort',abort);}
 }
 return {
  async record(owner:string,event:string){
   if(!allowed.has(event)||inflight>=3)return false;
   const now=Date.now();stamps=stamps.filter(t=>now-t<60000);if(stamps.length>=30)return false;
   stamps.push(now);inflight++;
   try{return await execute(owner,new AbortController().signal,request=>request('feature_events',{},{user_id:owner,event,meta:null}))===true;}
   finally{inflight--;}
  },
  async social(owner:string,signal:AbortSignal){
   return execute(owner,signal,async request=>{
    const [messages,chatInvites,gameInvites,matches]=await Promise.all([
     // Cast at the API boundary, before JSON parsing can round bigint IDs.
     request('chat_messages',{select:'id::text,room_id,user_id',user_id:'neq.'+owner,order:'id.desc',limit:'50'}),
     request('chat_invites',{select:'id,invitee_id,status',invitee_id:'eq.'+owner,status:'eq.pending',limit:'100'}),
     request('game_invites',{select:'id,invitee_id,status',invitee_id:'eq.'+owner,status:'eq.pending',game_type:'eq.ultimate_ttt',limit:'100'}),
     request('game_matches',{select:'id,player_x,player_o,turn,status,updated_at,game_type',or:'(player_x.eq.'+owner+',player_o.eq.'+owner+')',status:'eq.active',game_type:'eq.ultimate_ttt',limit:'100'})
    ]);
    return readSocialActivity(owner,messages,chatInvites,gameInvites,matches);
   });
  }
 };
}
export type AccountActivity=ReturnType<typeof createAccountActivity>;
