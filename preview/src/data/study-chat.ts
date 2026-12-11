import type {SupabaseClient} from '@supabase/supabase-js';
import type {StudyAccountConfig} from './account-config.ts';
import type {VerifiedStudySession} from './verified-study-read.ts';
import {isRecord} from './legacy-snapshot.ts';

export type ChatRoom={id:string;name:string;kind:'global'|'group'|'direct'|'school';canLeave:boolean};
export type ChatMessage={id:string;author:string;mine:boolean;body:string;sentAt:string;imagePath:string|null};
export type ChatInvite={id:string;roomId:string;room:string;from:string};
export type ChatPerson={id:string;name:string};
export type ChatRoomScore={id:string;name:string;points:number;streak:number;reviewed:number};
export type ChatMentionQuery={start:number;end:number;query:string};
const mentionName=/^[^\[\]<>\r\n]{1,60}$/;
export function chatMentionQuery(body:string,cursor:number):ChatMentionQuery|null{
 if(!Number.isInteger(cursor)||cursor<0||cursor>body.length)return null;
 const match=body.slice(0,cursor).match(/(?:^|\s)@([\p{L}\p{M}\p{N}_'-]{0,40})$/u);
 return match?{start:cursor-match[1]!.length-1,end:cursor,query:match[1]!}:null;
}
export function chatMentionChoices(query:ChatMentionQuery|null,members:readonly ChatPerson[],owner:string){
 if(!query)return [];
 const names=new Set<string>();
 return members.filter(person=>{const name=person.name.trim(),normalized=name.toLocaleLowerCase();if(person.id===owner||!mentionName.test(name)||!normalized.includes(query.query.toLocaleLowerCase())||names.has(normalized))return false;names.add(normalized);return true;}).slice(0,6);
}
export function insertChatMention(body:string,query:ChatMentionQuery,name:string){
 const current=chatMentionQuery(body,query.end),clean=name.trim();
 if(!current||current.start!==query.start||current.query!==query.query||!mentionName.test(clean))return null;
 const prefix=body.slice(0,query.start)+'@['+clean+'] ',next=prefix+body.slice(query.end);
 return next.length<=4000?{body:next,cursor:prefix.length}:null;
}
export function chatMessageParts(body:string,ownName:string){
 const parts:{text:string;mention:boolean;mine:boolean}[]=[];let end=0;
 for(const match of body.matchAll(/@\[([^\[\]<>\r\n]{1,60})\]/g)){
  const start=match.index??0;if(start>end)parts.push({text:body.slice(end,start),mention:false,mine:false});
  const name=match[1]!;parts.push({text:'@'+name,mention:true,mine:!!ownName.trim()&&name.trim().toLocaleLowerCase()===ownName.trim().toLocaleLowerCase()});end=start+match[0].length;
 }
 if(end<body.length)parts.push({text:body.slice(end),mention:false,mine:false});
 return parts;
}
type Result<T>={status:'ready';value:T}|{status:'unavailable'|'cancelled'|'unconfirmed'|'busy'};
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const text=(v:unknown,max:number):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
const display=(v:unknown,fallback='Student')=>text(v,100)&&!v.includes('@')?v.trim():fallback;
const roomFields='id,name,is_global,is_dm,auto_key,created_by,dm_user_a,dm_user_b,dm_a_name,dm_b_name';
const messageFields='id,room_id,user_id,author_name,body,created_at,image_path';
const inviteFields='id,room_id,room_name,inviter_name,invitee_id,status';
const maxPage=40;
const imageTypes:Record<string,string>={'image/png':'png','image/jpeg':'jpg','image/gif':'gif','image/webp':'webp'};
async function validImageFile(file:File){
 if(!Object.hasOwn(imageTypes,file.type)||file.size<12||file.size>8388608)return false;
 const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer());
 const ascii=(start:number,length:number)=>String.fromCharCode(...bytes.slice(start,start+length));
 return file.type==='image/png'?bytes[0]===137&&ascii(1,3)==='PNG'&&bytes[4]===13&&bytes[5]===10&&bytes[6]===26&&bytes[7]===10:file.type==='image/jpeg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:file.type==='image/gif'?ascii(0,6)==='GIF87a'||ascii(0,6)==='GIF89a':ascii(0,4)==='RIFF'&&ascii(8,4)==='WEBP';
}
function room(v:unknown,owner:string):ChatRoom{
 if(!isRecord(v)||!uuid(v.id)||typeof v.is_global!=='boolean'||typeof v.is_dm!=='boolean')throw Error('Invalid room');
 if(v.is_dm){
  if(v.dm_user_a!==owner&&v.dm_user_b!==owner)throw Error('Foreign direct conversation');
  return {id:v.id,name:display(v.dm_user_a===owner?v.dm_b_name:v.dm_a_name,'Direct message'),kind:'direct',canLeave:false};
 }
 if(!text(v.name,60))throw Error('Invalid room name');
 const kind=v.is_global?'global':typeof v.auto_key==='string'&&v.auto_key?'school':'group';
 return {id:v.id,name:v.name,kind,canLeave:kind==='group'&&v.created_by!==owner};
}
function messageId(v:unknown){
 const id=typeof v==='number'&&Number.isSafeInteger(v)?String(v):v;
 if(typeof id!=='string'||!/^[1-9][0-9]{0,18}$/.test(id)||BigInt(id)>9223372036854775807n)throw Error('Invalid message ID');
 return id;
}
function imagePath(v:unknown,roomId:string):string|null{
 if(v===null||v===undefined)return null;
 if(typeof v!=='string'||!v.startsWith(roomId+'/')||!/^[-a-zA-Z0-9_]{1,140}\.(png|jpe?g|gif|webp)$/i.test(v.slice(roomId.length+1)))throw Error('Invalid attachment path');
 return v;
}
function message(v:unknown,roomId:string,owner:string):ChatMessage{
 if(!isRecord(v)||v.room_id!==roomId||!uuid(v.user_id)||typeof v.created_at!=='string'||!Number.isFinite(Date.parse(v.created_at))||!(v.body===null||typeof v.body==='string'&&v.body.length<=4000))throw Error('Invalid message');
 const attachment=imagePath(v.image_path,roomId);
 if(!attachment&&!text(v.body,4000))throw Error('Empty message');
 return {id:messageId(v.id),author:display(v.author_name),mine:v.user_id===owner,body:typeof v.body==='string'?v.body:'',sentAt:v.created_at,imagePath:attachment};
}
function array<T>(v:unknown,max:number,parse:(row:unknown)=>T):T[]{
 if(!Array.isArray(v)||v.length>max)throw Error('Invalid result');
 return v.map(parse);
}
function single(v:unknown):unknown{
 if(Array.isArray(v)){if(v.length!==1)throw Error('Missing receipt');return v[0];}
 return v;
}

/** All chat requests use a server-verified JWT pinned to this session. No
 * email fields, global directory scans, optimistic writes or automatic retries. */
export function createStudyChat(auth:Pick<SupabaseClient['auth'],'getSession'|'getUser'>,session:VerifiedStudySession,
 config:Pick<StudyAccountConfig,'projectUrl'|'publicKey'>,transport:typeof fetch){
 let writing=false;
 async function execute<T>(owner:string,signal:AbortSignal,write:boolean,action:(request:(path:string,params?:Record<string,string>,init?:RequestInit)=>Promise<Response>)=>Promise<T>):Promise<Result<T>>{
  if(write&&writing)return {status:'busy'};
  const account=session.getSnapshot();
  if(!uuid(owner)||account.status!=='account'||account.accountId!==owner||signal.aborted)return {status:'cancelled'};
  const current=()=>session.getSnapshot()===account&&!signal.aborted;
  if(write)writing=true;
  const aborter=new AbortController();
  const abort=()=>aborter.abort();
  const unsubscribe=session.subscribe(()=>{if(!current())abort();});
  signal.addEventListener('abort',abort,{once:true});
  let dispatched=false;
  try{
   const cached=await auth.getSession();
   const token=cached.data.session?.access_token;
   if(!current())return {status:'cancelled'};
   if(cached.error||!token||cached.data.session?.user.id!==owner)return {status:'unavailable'};
   const verified=await auth.getUser(token);
   if(!current())return {status:'cancelled'};
   if(verified.error||verified.data.user?.id!==owner)return {status:'unavailable'};
   const value=await action(async(path,params={},init={})=>{
    if(!current())throw Error('Account changed');
    const url=new URL(path,config.projectUrl);
    if(url.origin!==new URL(config.projectUrl).origin)throw Error('Invalid origin');
    for(const [key,value] of Object.entries(params))url.searchParams.set(key,value);
    const headers=new Headers(init.headers);
    headers.set('apikey',config.publicKey);headers.set('Authorization','Bearer '+token);
    if(init.method&&init.method!=='GET')dispatched=true;
    const response=await transport(url,{...init,headers,cache:'no-store',credentials:'omit',redirect:'error',signal:aborter.signal});
    if(!response.ok||!current())throw Error('Request failed');
    return response;
   });
   return current()?{status:'ready',value}:{status:dispatched?'unconfirmed':'cancelled'};
  }catch{return {status:dispatched?'unconfirmed':current()?'unavailable':'cancelled'};}
  finally{unsubscribe();signal.removeEventListener('abort',abort);if(write)writing=false;}
 }
 const body=(value:object,method='POST',representation=false):RequestInit=>({method,headers:{'Content-Type':'application/json',...(representation?{Prefer:'return=representation'}:{})},body:JSON.stringify(value)});
 const rpc=(name:string)=>'/rest/v1/rpc/'+name;
 return {
  listRooms:(owner:string,signal:AbortSignal)=>execute(owner,signal,false,async request=>array(await (await request('/rest/v1/chat_rooms',{select:roomFields,order:'is_global.desc,name.asc,id.asc',limit:'100'})).json(),100,v=>room(v,owner))),
  listInvites:(owner:string,signal:AbortSignal)=>execute(owner,signal,false,async request=>array(await (await request('/rest/v1/chat_invites',{select:inviteFields,invitee_id:'eq.'+owner,status:'eq.pending',order:'created_at.desc',limit:'100'})).json(),100,v=>{
   if(!isRecord(v)||!uuid(v.id)||!uuid(v.room_id)||v.invitee_id!==owner||v.status!=='pending'||!text(v.room_name,60))throw Error('Invalid invitation');
   return {id:v.id,roomId:v.room_id,room:v.room_name,from:display(v.inviter_name)};
  })),
  messages:(owner:string,roomId:string,before:string|null,signal:AbortSignal)=>execute(owner,signal,false,async request=>{
   if(!uuid(roomId))throw Error('Invalid room');
   const rows=array(await (await request('/rest/v1/chat_messages',{select:messageFields,room_id:'eq.'+roomId,order:'id.desc',limit:String(maxPage+1),...(before?{id:'lt.'+messageId(before)}:{})})).json(),maxPage+1,v=>message(v,roomId,owner));
   let previous=before?BigInt(before):null;
   for(const row of rows){const id=BigInt(row.id);if(previous!==null&&id>=previous)throw Error('Invalid message order');previous=id;}
   const page=rows.slice(0,maxPage);
   return {messages:page.reverse(),next:rows.length>maxPage?page[0]?.id??null:null};
  }),
  send:(owner:string,roomId:string,value:string,signal:AbortSignal)=>execute(owner,signal,true,async request=>{
   const content=value.trim();if(!uuid(roomId)||!text(content,4000))throw Error('Invalid message');
   const result=message(single(await (await request('/rest/v1/chat_messages',{select:messageFields},body({room_id:roomId,user_id:owner,body:content},'POST',true))).json()),roomId,owner);
   if(!result.mine||result.body!==content||result.imagePath!==null)throw Error('Invalid receipt');return result;
  }),
  sendAttachment:(owner:string,roomId:string,file:File,value:string,signal:AbortSignal)=>execute(owner,signal,true,async request=>{
   const content=value.trim();if(!uuid(roomId)||content.length>4000||!await validImageFile(file))throw Error('Invalid image');
   const path=roomId+'/'+crypto.randomUUID()+'.'+imageTypes[file.type];
   const receipt=await (await request('/storage/v1/object/chat-images/'+path,{}, {method:'POST',headers:{'Content-Type':file.type,'x-upsert':'false'},body:file})).json();
   if(!isRecord(receipt)||receipt.Key!=='chat-images/'+path)throw Error('Upload receipt unavailable');
   const result=message(single(await (await request('/rest/v1/chat_messages',{select:messageFields},body({room_id:roomId,user_id:owner,body:content||null,image_path:path},'POST',true))).json()),roomId,owner);
   if(!result.mine||result.body!==content||result.imagePath!==path)throw Error('Message receipt unavailable');
   return result;
  }),
  createRoom:(owner:string,name:string,signal:AbortSignal)=>execute(owner,signal,true,async request=>{
   const clean=name.trim();if(!text(clean,60))throw Error('Invalid name');
   const result=room(single(await (await request(rpc('create_chat_room'),{},body({p_name:clean}))).json()),owner);
   if(result.name!==clean||result.kind!=='group'||result.canLeave)throw Error('Invalid receipt');return result;
  }),
  respond:(owner:string,invite:ChatInvite,accept:boolean,signal:AbortSignal)=>execute(owner,signal,true,async request=>{
   if(!uuid(invite.id)||!uuid(invite.roomId))throw Error('Invalid invitation');
   if(accept){
    await request(rpc('accept_chat_invite'),{},body({p_invite_id:invite.id}));
    const rooms=array(await (await request('/rest/v1/chat_rooms',{select:roomFields,id:'eq.'+invite.roomId,limit:'1'})).json(),1,v=>room(v,owner));
    if(rooms[0]?.id!==invite.roomId)throw Error('Membership not confirmed');
   }else{
    const v=single(await (await request('/rest/v1/chat_invites',{select:'id,invitee_id,status',id:'eq.'+invite.id,invitee_id:'eq.'+owner,status:'eq.pending'},body({status:'declined',responded_at:new Date().toISOString()},'PATCH',true))).json());
    if(!isRecord(v)||v.id!==invite.id||v.invitee_id!==owner||v.status!=='declined')throw Error('Invalid receipt');
   }
   return true;
  }),
  leave:(owner:string,selected:ChatRoom,signal:AbortSignal)=>execute(owner,signal,true,async request=>{
   if(!uuid(selected.id)||!selected.canLeave||selected.kind!=='group')throw Error('Cannot leave this room');
   const v=single(await (await request('/rest/v1/chat_room_members',{select:'room_id,user_id',room_id:'eq.'+selected.id,user_id:'eq.'+owner},{method:'DELETE',headers:{Prefer:'return=representation'}})).json());
   if(!isRecord(v)||v.room_id!==selected.id||v.user_id!==owner)throw Error('Invalid receipt');return true;
  }),
  members:(owner:string,roomId:string,signal:AbortSignal)=>execute(owner,signal,false,async request=>{
   if(!uuid(roomId))throw Error('Invalid room');
   return array(await (await request('/rest/v1/chat_room_members',{select:'room_id,user_id,member_name',room_id:'eq.'+roomId,limit:'100',order:'member_name.asc'})).json(),100,v=>{
    if(!isRecord(v)||v.room_id!==roomId||!uuid(v.user_id))throw Error('Invalid member');
    return {id:v.user_id,name:display(v.member_name)};
   });
  }),
  leaderboard:(owner:string,selected:ChatRoom,signal:AbortSignal)=>execute(owner,signal,false,async request=>{
   if(!uuid(selected.id)||!['group','school'].includes(selected.kind))throw Error('Choose a group room');
   // Verify membership of this exact room, not a caller-supplied list of people.
   const membership=array(await (await request('/rest/v1/chat_room_members',{select:'room_id,user_id',room_id:'eq.'+selected.id,user_id:'eq.'+owner,limit:'1'})).json(),1,v=>{
    if(!isRecord(v)||v.room_id!==selected.id||v.user_id!==owner)throw Error('Invalid membership');
    return v;
   });
   if(membership.length!==1)throw Error('Membership unavailable');
   const members=array(await (await request('/rest/v1/chat_room_members',{select:'room_id,user_id,member_name',room_id:'eq.'+selected.id,limit:'100',order:'member_name.asc,user_id.asc'})).json(),100,v=>{
    if(!isRecord(v)||v.room_id!==selected.id||!uuid(v.user_id))throw Error('Invalid room member');
    return {id:v.user_id,name:display(v.member_name)};
   });
   const ids=new Set(members.map(member=>member.id));
   if(ids.size!==members.length)throw Error('Duplicate membership');
   if(!members.length)return [];
   // Existing user_public_stats RLS independently checks shared membership.
   // Request only the three leaderboard metrics and only verified room members.
   const boundedInt=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<=2147483647;
   const stats=array(await (await request('/rest/v1/user_public_stats',{select:'user_id,memory_points,streak_days,cards_reviewed_total',user_id:'in.('+[...ids].join(',')+')',limit:String(ids.size)})).json(),ids.size,v=>{
    if(!isRecord(v)||!uuid(v.user_id)||!ids.has(v.user_id)||!boundedInt(v.memory_points)||!boundedInt(v.streak_days)||!boundedInt(v.cards_reviewed_total))throw Error('Invalid shared stats');
    return {id:v.user_id,points:v.memory_points,streak:v.streak_days,reviewed:v.cards_reviewed_total};
   });
   const byId=new Map(stats.map(row=>[row.id,row]));if(byId.size!==stats.length)throw Error('Duplicate stats');
   return members.map(member=>{const stat=byId.get(member.id);return {id:member.id,name:member.name,points:stat?.points??0,streak:stat?.streak??0,reviewed:stat?.reviewed??0};}).sort((a,b)=>b.points-a.points||b.streak-a.streak||a.name.localeCompare(b.name));
  }),
  search:(owner:string,query:string,signal:AbortSignal)=>execute(owner,signal,false,async request=>{
   const clean=query.trim();if(!text(clean,254)||clean.length<3)throw Error('Invalid search');
   return array(await (await request(rpc('study_find_chat_user'),{},body({p_query:clean}))).json(),8,v=>{
    if(!isRecord(v)||!uuid(v.user_id)||v.user_id===owner)throw Error('Invalid person');
    return {id:v.user_id,name:display(v.name)};
   });
  }),
  startDirect:(owner:string,person:ChatPerson,signal:AbortSignal)=>execute(owner,signal,true,async request=>{
   if(!uuid(person.id)||person.id===owner)throw Error('Invalid person');
   const v=single(await (await request(rpc('start_dm'),{},body({p_other_user_id:person.id}))).json());
   if(!isRecord(v)||!((v.dm_user_a===owner&&v.dm_user_b===person.id)||(v.dm_user_b===owner&&v.dm_user_a===person.id)))throw Error('Invalid participants');
   return room(v,owner);
  }),
  invite:(owner:string,selected:ChatRoom,person:ChatPerson,signal:AbortSignal)=>execute(owner,signal,true,async request=>{
   if(selected.kind!=='group'||!uuid(selected.id)||!uuid(person.id)||person.id===owner)throw Error('Invalid invitation');
   const v=single(await (await request('/rest/v1/chat_invites',{select:'id,room_id,invitee_id,inviter_id,status'},body({room_id:selected.id,invitee_id:person.id,inviter_id:owner},'POST',true))).json());
   if(!isRecord(v)||!uuid(v.id)||v.room_id!==selected.id||v.invitee_id!==person.id||v.inviter_id!==owner||v.status!=='pending')throw Error('Invalid receipt');return true;
  }),
  attachment:(owner:string,roomId:string,path:string,signal:AbortSignal)=>execute(owner,signal,false,async request=>{
   if(!uuid(roomId)||!imagePath(path,roomId))throw Error('Invalid attachment');
   const response=await request('/storage/v1/object/authenticated/chat-images/'+path.split('/').map(encodeURIComponent).join('/'));
   const mime=response.headers.get('content-type')?.split(';')[0];
   if(!mime||!['image/png','image/jpeg','image/gif','image/webp'].includes(mime)||Number(response.headers.get('content-length'))>8388608)throw Error('Invalid image');
   const blob=await response.blob();if(blob.size>8388608)throw Error('Image too large');return blob;
  })
 };
}
export type StudyChat=ReturnType<typeof createStudyChat>;
