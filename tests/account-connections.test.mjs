import assert from 'node:assert/strict';
import test from 'node:test';
import {createAccountConnections} from '../preview/src/data/account-connections.ts';

const now=Date.parse('2026-12-10T09:00:00Z');
const expiresAt='2026-12-10T09:10:00.000Z';
const owner='synthetic-account';
const config={projectUrl:'https://staging.example.test',publicKey:'synthetic-public-key'};
function fixture(){
 let state={status:'account',accountId:owner};
 let user=owner,verifiedUser=owner;
 let watches=2,spotify=1;
 const calls=[];
 let handle=null,ignoreRemoval=false;
 const auth={
  async getSession(){return {data:{session:{user:{id:user},access_token:'synthetic-session'}},error:null};},
  async getUser(token){assert.equal(token,'synthetic-session');return {data:{user:{id:verifiedUser}},error:null};}
 };
 const service=createAccountConnections(auth,{getSnapshot:()=>state},config,async(url,init)=>{
  const headers=new Headers(init.headers);
  assert.equal(url.origin,config.projectUrl);
  assert.equal(headers.get('authorization'),'Bearer synthetic-session');
  assert.equal(headers.get('apikey'),config.publicKey);
  assert.equal(init.cache,'no-store');
  assert.equal(init.redirect,'error');
  calls.push({url,method:init.method,headers});
  if(handle)return handle(url,init);
  if(url.pathname==='/functions/v1/watch-pair')return new Response(JSON.stringify({code:'12345678',expiresAt}),{status:200});
  assert.equal(url.searchParams.get('user_id'),'eq.'+owner);
  const watch=url.pathname==='/rest/v1/watch_tokens';
  assert.ok(watch||url.pathname==='/rest/v1/spotify_tokens');
  if(init.method==='HEAD'){
   assert.equal(url.searchParams.get('select'),'user_id');
   assert.equal(headers.get('Prefer'),'count=exact');
   return new Response(null,{status:200,headers:{'content-range':'*/'+(watch?watches:spotify)}});
  }
  assert.equal(init.method,'DELETE');
  if(!ignoreRemoval){if(watch)watches=0;else spotify=0;}
  return new Response(null,{status:204});
 },()=>now);
 return {service,calls,setState:value=>state=value,setUser:value=>user=value,setVerified:value=>verifiedUser=value,
  handle:value=>handle=value,ignoreRemoval:()=>ignoreRemoval=true};
}
test('connection status only requests owner-scoped counts, not private token fields',async()=>{
 const {service,calls}=fixture();
 assert.deepEqual(await service.status(),{status:'ready',watches:2,spotify:true});
 assert.equal(calls.length,2);
 assert.ok(calls.every(call=>call.method==='HEAD'&&call.url.searchParams.get('select')==='user_id'));
});
test('pairing code is verified for format and bounded expiration',async()=>{
 const env=fixture();
 assert.deepEqual(await env.service.pairWatch(),{status:'ready',code:'12345678',expiresAt});
 for(const value of [{code:'123',expiresAt},{code:'12345678',expiresAt:'2026-12-10T08:59:00Z'},
 {code:'12345678',expiresAt:'2026-12-11T09:00:00Z'},null]){
  env.handle(()=>new Response(JSON.stringify(value),{status:200}));
  assert.deepEqual(await env.service.pairWatch(),{status:'unavailable'});
 }
});
test('removal requires verified zero remaining records rather than trusting a delete receipt',async()=>{
 const env=fixture();
 env.ignoreRemoval();
 assert.deepEqual(await env.service.removeSavedConnection('watch'),{status:'unavailable'});
 assert.deepEqual(env.calls.map(call=>call.method),['DELETE','HEAD']);
 const other=fixture();
 assert.deepEqual(await other.service.removeSavedConnection('spotify'),{status:'removed'});
 assert.deepEqual(await other.service.status(),{status:'ready',watches:2,spotify:false});
});
test('foreign cached or verified identities and recovery sessions cannot issue connection requests',async()=>{
 const env=fixture();
 env.setUser('other');
 assert.deepEqual(await env.service.status(),{status:'unavailable'});
 env.setUser(owner);env.setVerified('other');
 assert.deepEqual(await env.service.pairWatch(),{status:'unavailable'});
 env.setVerified(owner);env.setState({status:'password-recovery'});
 assert.deepEqual(await env.service.removeSavedConnection('watch'),{status:'unavailable'});
 assert.equal(env.calls.length,0);
});
test('account changes suppress in-flight results and prevent subsequent requests; duplicate actions are blocked',async()=>{
 const env=fixture();
 let release;
 env.handle(()=>new Promise(resolve=>{release=resolve;}));
 const pending=env.service.status();
 for(let i=0;i<10&&!release;i++)await Promise.resolve();
 assert.equal(typeof release,'function');
 assert.deepEqual(await env.service.pairWatch(),{status:'busy'});
 env.setState({status:'guest'});
 release(new Response(null,{status:200,headers:{'content-range':'*/2'}}));
 assert.deepEqual(await pending,{status:'superseded'});
 assert.equal(env.calls.length,1);
});
