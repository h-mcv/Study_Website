import assert from 'node:assert/strict';
import test from 'node:test';
import {createStudyChat,chatMentionQuery,chatMentionChoices,insertChatMention,chatMessageParts} from '../preview/src/data/study-chat.ts';
const owner='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222',roomId='33333333-3333-4333-8333-333333333333';
const config={projectUrl:'https://staging.example.test',publicKey:'public-test'};
function fixture(){
 let state={status:'account',accountId:owner},verified=owner,handle;
 const calls=[],listeners=new Set();
 const service=createStudyChat({getSession:async()=>({data:{session:{user:{id:owner},access_token:'test-session'}},error:null}),getUser:async token=>{assert.equal(token,'test-session');return {data:{user:{id:verified}},error:null};}},
 {getSnapshot:()=>state,subscribe:fn=>{listeners.add(fn);return()=>listeners.delete(fn);}},config,async(url,init)=>{
  assert.equal(url.origin,config.projectUrl);assert.equal(new Headers(init.headers).get('authorization'),'Bearer test-session');
  assert.equal(init.cache,'no-store');assert.equal(init.redirect,'error');
  calls.push({url,init});return handle(url,init);
 });
 return {service,calls,handle:fn=>handle=fn,verified:v=>verified=v,state:v=>{state=v;for(const listener of listeners)listener();}};
}
const signal=()=>new AbortController().signal;
const json=v=>new Response(JSON.stringify(v),{status:200});
const row=(id='5',body='Hi',user_id=other)=>({id,room_id:roomId,user_id,author_name:'Student',body,created_at:'2026-01-01T10:00:00Z',image_path:null});
test('chat requests do not select email fields or expose a foreign DM',async()=>{
 const f=fixture();f.handle(url=>{assert.equal(url.pathname,'/rest/v1/chat_rooms');assert.ok(!url.searchParams.get('select').includes('email'));
 return json([{id:roomId,name:null,is_global:false,is_dm:true,dm_user_a:owner,dm_user_b:other,dm_b_name:'Student'}]);});
 assert.deepEqual(await f.service.listRooms(owner,signal()),{status:'ready',value:[{id:roomId,name:'Student',kind:'direct',canLeave:false}]});
 f.handle(()=>json([{id:roomId,is_global:false,is_dm:true,dm_user_a:other,dm_user_b:roomId}]));
 assert.equal((await f.service.listRooms(owner,signal())).status,'unavailable');
 f.verified(other);assert.equal((await f.service.listRooms(owner,signal())).status,'unavailable');
 assert.equal(f.calls.length,2);
});
test('bounded messages use exact bigint cursor, chronological rendering and scoped rows',async()=>{
 const f=fixture();f.handle(url=>{assert.equal(url.searchParams.get('room_id'),'eq.'+roomId);assert.equal(url.searchParams.get('limit'),'41');
 return json(Array.from({length:41},(_,i)=>row(String(100-i))));});
 const result=await f.service.messages(owner,roomId,null,signal());
 assert.equal(result.status,'ready');assert.equal(result.value.messages.length,40);assert.equal(result.value.next,'61');assert.equal(result.value.messages[0].id,'61');
 f.handle(url=>{assert.equal(url.searchParams.get('id'),'lt.61');return json([row('60'),row('59')]);});
 assert.deepEqual((await f.service.messages(owner,roomId,'61',signal())).value.messages.map(x=>x.id),['59','60']);
 f.handle(()=>json([row('60'),row('61')]));assert.equal((await f.service.messages(owner,roomId,'61',signal())).status,'unavailable');
 f.handle(()=>json([{...row(),room_id:other}]));assert.equal((await f.service.messages(owner,roomId,null,signal())).status,'unavailable');
});
test('message sends require exact owner/body receipt and never retry an uncertain request',async()=>{
 const f=fixture();f.handle((url,init)=>{assert.equal(init.method,'POST');assert.deepEqual(JSON.parse(init.body),{room_id:roomId,user_id:owner,body:'Working'});return json([row('5','Working',owner)]);});
 assert.equal((await f.service.send(owner,roomId,' Working ',signal())).status,'ready');
 f.handle(()=>json([row('6','Different',owner)]));
 assert.equal((await f.service.send(owner,roomId,'Working',signal())).status,'unconfirmed');assert.equal(f.calls.length,2);
 f.handle(()=>{throw Error('Network failed');});assert.equal((await f.service.send(owner,roomId,'Working',signal())).status,'unconfirmed');assert.equal(f.calls.length,3);
});
test('account changes suppress in-flight results and prevent other-account requests',async()=>{
 const f=fixture();let release;f.handle(()=>new Promise(resolve=>release=resolve));
 const pending=f.service.send(owner,roomId,'Working',signal());
 for(let i=0;i<20&&!release;i++)await Promise.resolve();
 assert.equal(typeof release,'function');
 assert.equal((await f.service.send(owner,roomId,'Working',signal())).status,'busy');
 f.state({status:'account',accountId:other});release(json([row('5','Working',owner)]));
 assert.equal((await pending).status,'unconfirmed');assert.ok(f.calls[0].init.signal.aborted);
 assert.equal((await f.service.messages(owner,roomId,null,signal())).status,'cancelled');assert.equal(f.calls.length,1);
});
test('invitation decline and membership deletion are filtered by owner and exact pending receipt',async()=>{
 const f=fixture(),invite={id:other,roomId,room:'Maths',from:'Student'};
 f.handle((url,init)=>{assert.equal(url.searchParams.get('id'),'eq.'+other);assert.equal(url.searchParams.get('invitee_id'),'eq.'+owner);assert.equal(url.searchParams.get('status'),'eq.pending');assert.equal(init.method,'PATCH');return json([{id:other,invitee_id:owner,status:'declined'}]);});
 assert.equal((await f.service.respond(owner,invite,false,signal())).status,'ready');
 f.handle(()=>json([]));assert.equal((await f.service.respond(owner,invite,false,signal())).status,'unconfirmed');
 f.handle((url,init)=>{assert.equal(init.method,'DELETE');assert.equal(url.searchParams.get('user_id'),'eq.'+owner);assert.equal(url.searchParams.get('room_id'),'eq.'+roomId);return json([{room_id:roomId,user_id:owner}]);});
 assert.equal((await f.service.leave(owner,{id:roomId,kind:'group',canLeave:true},signal())).status,'ready');
});
test('account search uses only the exact lookup RPC; returned emails are not exposed',async()=>{
 const f=fixture();f.handle((url,init)=>{assert.equal(url.pathname,'/rest/v1/rpc/study_find_chat_user');assert.deepEqual(JSON.parse(init.body),{p_query:'Known Student'});return json([{user_id:other,name:'Known Student',email:'private@example.test'}]);});
 assert.deepEqual(await f.service.search(owner,' Known Student ',signal()),{status:'ready',value:[{id:other,name:'Known Student'}]});
});
test('attachment fetches reject outside-room paths and non-image responses',async()=>{
 const f=fixture();assert.equal((await f.service.attachment(owner,roomId,other+'/file.png',signal())).status,'unavailable');assert.equal(f.calls.length,0);
 f.handle(url=>{assert.equal(url.pathname,'/storage/v1/object/authenticated/chat-images/'+roomId+'/file.png');return new Response('bad',{headers:{'content-type':'text/html'}});});
 assert.equal((await f.service.attachment(owner,roomId,roomId+'/file.png',signal())).status,'unavailable');
});

test('attachment upload is private, validates image signature and requires exact message receipt',async()=>{
 const f=fixture(),image=new File([new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,0])],'picture.png',{type:'image/png'});
 let path='';f.handle((url,init)=>{
  if(url.pathname.startsWith('/storage/v1/object/chat-images/')){assert.equal(init.method,'POST');assert.equal(new Headers(init.headers).get('x-upsert'),'false');path=url.pathname.slice('/storage/v1/object/chat-images/'.length);assert.ok(path.startsWith(roomId+'/'));assert.equal(init.body,image);return json({Key:'chat-images/'+path});}
  assert.deepEqual(JSON.parse(init.body),{room_id:roomId,user_id:owner,body:null,image_path:path});return json([{...row('5',null,owner),image_path:path}]);
 });
 assert.equal((await f.service.sendAttachment(owner,roomId,image,'',signal())).status,'ready');assert.equal(f.calls.length,2);
 const fake=new File(['not a real png'],'fake.png',{type:'image/png'});assert.equal((await f.service.sendAttachment(owner,roomId,fake,'',signal())).status,'unavailable');assert.equal(f.calls.length,2);
 f.handle(()=>json({Key:'chat-images/foreign'}));assert.equal((await f.service.sendAttachment(owner,roomId,image,'',signal())).status,'unconfirmed');assert.equal(f.calls.length,3);
});

test('chat room leaderboard uses verified room membership, bounded metrics and no foreign stats',async()=>{
 const f=fixture(),selected={id:roomId,name:'Study group',kind:'group',canLeave:true};
 const members=[{room_id:roomId,user_id:owner,member_name:'First student'},{room_id:roomId,user_id:other,member_name:'Second student'}];
 let allowMembership=true,foreignStats=false;
 f.handle((url,init)=>{
  assert.equal(init.method,undefined);
  if(url.pathname==='/rest/v1/chat_room_members'){
   assert.equal(url.searchParams.get('room_id'),'eq.'+roomId);
   if(url.searchParams.has('user_id')){assert.equal(url.searchParams.get('user_id'),'eq.'+owner);return json(allowMembership?[{room_id:roomId,user_id:owner}]:[]);}
   assert.equal(url.searchParams.get('limit'),'100');return json(members);
  }
  assert.equal(url.pathname,'/rest/v1/user_public_stats');
  assert.equal(url.searchParams.get('select'),'user_id,memory_points,streak_days,cards_reviewed_total');
  assert.equal(url.searchParams.get('user_id'),'in.('+owner+','+other+')');
  return json([{user_id:foreignStats?roomId:other,memory_points:300,streak_days:5,cards_reviewed_total:25}]);
 });
 const result=await f.service.leaderboard(owner,selected,signal());
 assert.deepEqual(result,{status:'ready',value:[{id:other,name:'Second student',points:300,streak:5,reviewed:25},{id:owner,name:'First student',points:0,streak:0,reviewed:0}]});
 assert.equal(f.calls.length,3);
 foreignStats=true;assert.equal((await f.service.leaderboard(owner,selected,signal())).status,'unavailable');
 allowMembership=false;const before=f.calls.length;
 assert.equal((await f.service.leaderboard(owner,selected,signal())).status,'unavailable');
 assert.equal(f.calls.length,before+1);
 assert.equal((await f.service.leaderboard(owner,{...selected,kind:'global'},signal())).status,'unavailable');
 assert.equal(f.calls.length,before+1);
});

test('legacy mentions support cursor-aware selection without matching self or malformed names',()=>{
 const text='Hello @Fia, later',cursor=10;
 const query=chatMentionQuery(text,cursor);
 assert.deepEqual(query,{start:6,end:10,query:'Fia'});
 const members=[{id:owner,name:'Fia Owner'},{id:other,name:'Fiachra Test'},{id:roomId,name:'Fia <unsafe>'}];
 assert.deepEqual(chatMentionChoices(query,members,owner),[members[1]]);
 const inserted=insertChatMention(text,query,members[1].name);
 assert.equal(inserted.body,'Hello @[Fiachra Test] , later');assert.equal(inserted.cursor,'Hello @[Fiachra Test] '.length);
 assert.equal(insertChatMention('Changed text',query,'Fiachra Test'),null);
 assert.equal(insertChatMention(text,query,'Bad]name'),null);
 assert.equal(chatMentionQuery('user@example.test',12),null);
 assert.equal(chatMentionQuery('Hi @Áo',6).query,'Áo');
 assert.deepEqual(chatMessageParts('Hi @[Fiachra Test] <script>','fiachra test'),[{text:'Hi ',mention:false,mine:false},{text:'@Fiachra Test',mention:true,mine:true},{text:' <script>',mention:false,mine:false}]);
 assert.deepEqual(chatMessageParts('@[<script>]',''),[{text:'@[<script>]',mention:false,mine:false}]);
});
