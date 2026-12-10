import test from 'node:test';
import assert from 'node:assert/strict';
import {createAdminReader} from '../preview/src/data/admin-reader.ts';
const config={projectUrl:'https://fixture.example.test',publicKey:'fixture-public'};
const time=1_800_000_000_000,expiry=time+60_000;
function fixture(){
 let state={status:'account',accountId:'owner'},now=time;
 const listeners=new Set();
 const session={getSnapshot:()=>state,subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn);}};
 const auth={async getSession(){return {data:{session:{user:{id:'owner'},access_token:'jwt'}},error:null};},async getUser(token){assert.equal(token,'jwt');return {data:{user:{id:'owner'}},error:null};}};
 return {session,auth,now:()=>now,expire(){now=expiry;},change(){state={status:'guest'};listeners.forEach(fn=>fn());}};
}
test('admin requires server-issued owner-bound token; expires and rejects writes',async()=>{
 const f=fixture(),calls=[];
 const reader=createAdminReader(f.auth,f.session,config,async(url,init)=>{
  assert.equal(url.pathname,'/functions/v1/admin-api');assert.equal(init.headers.authorization,'Bearer jwt');assert.equal(init.cache,'no-store');assert.equal(init.redirect,'error');
  const body=JSON.parse(init.body);calls.push(body);
  return new Response(JSON.stringify(body.action==='unlock'?{token:'owner.'+expiry+'.sig',expiresAt:expiry}:{users:[]}));
 },f.now);
 assert.equal((await reader.read('list-users')).status,'locked');assert.equal(calls.length,0);
 assert.equal((await reader.unlock('fixture-password')).status,'unlocked');
 assert.deepEqual(await reader.read('list-users'),{status:'ready',data:{users:[]}});
 assert.deepEqual(calls[1],{action:'list-users',adminToken:'owner.'+expiry+'.sig'});
 assert.equal((await reader.read('delete-user')).status,'unavailable');
 f.expire();assert.equal((await reader.read('list-users')).status,'locked');assert.equal(calls.length,2);
});
test('wrong owner and account changes fail closed',async()=>{
 const f=fixture();let calls=0;
 const reader=createAdminReader(f.auth,f.session,config,async()=>{calls++;return new Response(JSON.stringify({token:'other.'+expiry+'.sig',expiresAt:expiry}));},f.now);
 assert.equal((await reader.unlock('pw')).status,'locked');
 assert.equal((await reader.read('list-users')).status,'locked');assert.equal(calls,1);
 const changed=createAdminReader(f.auth,f.session,config,async()=>{f.change();return new Response(JSON.stringify({token:'owner.'+expiry+'.sig',expiresAt:expiry}));},f.now);
 assert.equal((await changed.unlock('pw')).status,'cancelled');
 const guest=createAdminReader(f.auth,f.session,config,async()=>{throw Error('must not fetch');},f.now);
 assert.equal((await guest.unlock('pw')).status,'cancelled');
});
test('an in-flight admin read cannot expose a previous account response',async()=>{
 const f=fixture();let calls=0;
 const reader=createAdminReader(f.auth,f.session,config,async(_url,init)=>{
  calls++;if(calls===1)return new Response(JSON.stringify({token:'owner.'+expiry+'.sig',expiresAt:expiry}));
  f.change();assert.equal(init.signal.aborted,true);return new Response(JSON.stringify({users:[{email:'private@example.test'}]}));
 },f.now);
 assert.equal((await reader.unlock('pw')).status,'unlocked');
 assert.equal((await reader.read('list-users')).status,'cancelled');
 assert.equal((await reader.read('list-users')).status,'locked');
});
