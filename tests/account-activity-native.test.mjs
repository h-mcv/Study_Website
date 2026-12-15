import assert from 'node:assert/strict';
import test from 'node:test';
import {accountViewEvent,plannerViewEvent,plannerSaveEvent,createAccountActivity,readSocialActivity,compareSocialActivity,readChatSeen,updateChatSeen} from '../preview/src/data/account-activity.ts';
const owner='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222',room='33333333-3333-4333-8333-333333333333';
const config={projectUrl:'https://staging.example.test',publicKey:'test'};
function fixture(){
 let state={status:'account',accountId:owner,cloud:{status:'ready',ownerId:owner}},verified=owner,handle;
 const calls=[],listeners=new Set();
 const service=createAccountActivity({getSession:async()=>({data:{session:{user:{id:owner},access_token:'test-session'}},error:null}),getUser:async()=>({data:{user:{id:verified}},error:null})},{getSnapshot:()=>state,subscribe:fn=>{listeners.add(fn);return()=>listeners.delete(fn);}},config,async(url,init)=>{calls.push({url,init});assert.equal(url.origin,config.projectUrl);assert.equal(new Headers(init.headers).get('authorization'),'Bearer test-session');return handle(url,init);});
 return {service,calls,handle:fn=>handle=fn,verified:v=>verified=v,state:v=>{state=v;for(const listener of listeners)listener();}};
}
test('only allowlisted feature labels are recorded; no input or metadata is accepted',async()=>{
 const f=fixture();f.handle((url,init)=>{assert.equal(url.pathname,'/rest/v1/feature_events');assert.deepEqual(JSON.parse(init.body),{user_id:owner,event:'save-task',meta:null});return new Response(null,{status:201});});
 assert.equal(plannerSaveEvent('save-task'),'save-task');assert.equal(plannerViewEvent('Tasks and study plan'),'view:tasks');assert.equal(accountViewEvent('flashcards'),'view:flashcards');
 assert.equal(accountViewEvent('constructor'),undefined);
 assert.equal(await f.service.record(owner,'private user text'),false);assert.equal(await f.service.record(owner,'admin-delete-user'),false);
 assert.equal(await f.service.record(owner,'save-task'),true);f.verified(other);assert.equal(await f.service.record(owner,'save-task'),false);assert.equal(f.calls.length,1);
});
test('social poll selects metadata only and suppresses a changed-account response',async()=>{
 const f=fixture();f.handle(url=>{assert.ok(!/body|author_name|image_path|player_x_name|player_o_name/.test(url.searchParams.get('select')));if(url.pathname.endsWith('/chat_messages')){assert.equal(url.searchParams.get('select'),'id::text,room_id,user_id');assert.equal(url.searchParams.get('order'),'id.desc');assert.equal(url.searchParams.get('user_id'),'neq.'+owner);}return new Response(JSON.stringify(url.pathname.endsWith('/chat_messages')?[{id:'9007199254740993',room_id:room,user_id:other}]:[]));});
 const result=await f.service.social(owner,new AbortController().signal);assert.deepEqual(result.messages,[{roomId:room,id:'9007199254740993'}]);
 let releases=[];f.handle(()=>new Promise(resolve=>releases.push(resolve)));const pending=f.service.social(owner,new AbortController().signal);
 for(let i=0;i<30&&releases.length<4;i++)await Promise.resolve();
 assert.equal(releases.length,4);f.state({status:'account',accountId:other,cloud:{status:'ready',ownerId:other}});for(const release of releases)release(new Response('[]'));
 assert.equal(await pending,null);assert.ok(f.calls.slice(-4).every(c=>c.init.signal.aborted));
});
test('first social poll is baseline, new messages use exact bigint IDs and opened rooms are excluded',()=>{
 const old=readSocialActivity(owner,[{id:'9007199254740993',room_id:room,user_id:other}],[],[],[]);
 const next=readSocialActivity(owner,[{id:'9007199254740994',room_id:room,user_id:other}],[{id:other,invitee_id:owner,status:'pending'}],[],[]);
 assert.deepEqual(compareSocialActivity(null,old,null),{newRooms:[],chatInvites:0,gameInvites:0,turns:0,newSocial:false});
 assert.deepEqual(compareSocialActivity(old,next,null).newRooms,[room]);assert.deepEqual(compareSocialActivity(old,next,room).newRooms,[]);
 assert.throws(()=>readSocialActivity(owner,[{id:9007199254740994,room_id:room,user_id:other}],[],[],[]));
 assert.throws(()=>readSocialActivity(owner,[],[{id:room,invitee_id:other,status:'pending'}],[],[]));
 assert.throws(()=>readSocialActivity(owner,[],[],[],[{id:room,player_x:room,player_o:other}]));
});

test('unread room badges persist exact read cursors and exclude only the open room',()=>{
 const seen=readChatSeen({[room]:'9007199254740993',[other]:42,invalid:'123',[owner]:9007199254740994});
 assert.deepEqual(seen,{[room]:'9007199254740993',[other]:'42'});
 const messages=[{roomId:room,id:'9007199254740994'},{roomId:other,id:'43'}];
 assert.deepEqual(updateChatSeen(seen,messages,null),{seen,unread:[room,other]});
 const opened=updateChatSeen(seen,messages,room);
 assert.deepEqual(opened,{seen:{[room]:'9007199254740994',[other]:'42'},unread:[other]});
 assert.deepEqual(updateChatSeen(opened.seen,messages,null).unread,[other]);
 assert.equal(updateChatSeen(opened.seen,[{roomId:room,id:'1'}],room).seen[room],'9007199254740994');
 assert.deepEqual(readChatSeen(null),{});
 assert.deepEqual(readChatSeen({[room]:'9223372036854775808'}),{});
});
