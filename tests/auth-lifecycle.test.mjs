import test from 'node:test';
import assert from 'node:assert/strict';
import {authReturnUrl,readAuthReturn,createRecoveryFetch,validNewPassword,readLegacyAuthReturn,createRecoveryLock,recoveryOwner,runExclusiveRecovery} from '../preview/src/features/account/auth-lifecycle.ts';

test('auth return URLs are fixed to the current HTTPS workspace and reject ambiguous codes',()=>{
 const origin='https://staging.example.test';
 assert.equal(authReturnUrl(origin,false,'signup'),origin+'/account-preview?auth=signup');
 assert.equal(authReturnUrl(origin,true,'recovery'),origin+'/mobile/?auth=recovery');
 assert.deepEqual(readAuthReturn(origin+'/account-preview?auth=signup&code=abc-123'),{status:'code',mode:'signup',code:'abc-123'});
 assert.equal(readAuthReturn(origin+'/classes?auth=signup&code=abc'),null);
 assert.deepEqual(readAuthReturn(origin+'/account-preview?auth=recovery&code=a&code=b'),{status:'invalid'});
 assert.deepEqual(readAuthReturn(origin+'/account-preview?auth=recovery&code=a#access_token=other'),{status:'invalid'});
 assert.deepEqual(readAuthReturn(origin+'/account-preview?auth=recovery&error=expired'),{status:'invalid'});
 assert.throws(()=>authReturnUrl('http://staging.example.test',false,'oauth'));
 assert.equal(validNewPassword('longpassword','longpassword'),true);
 assert.equal(validNewPassword('short','short'),false);
 assert.equal(validNewPassword('longpassword','otherpassword'),false);
});
test('password transport rejects any SDK update made with a switched or unapproved session token',async()=>{
 const origin='https://staging.example.test',calls=[];
 const guard=createRecoveryFetch(origin,async(input,init)=>{calls.push({input,init});return new Response('{}');});
 const request=token=>guard.fetch(origin+'/auth/v1/user',{method:'PUT',headers:{Authorization:'Bearer '+token}});
 await assert.rejects(request('first'));
 await guard.bound('first',async()=>{
  await assert.rejects(request('second'));
  await request('first');
 });
 await assert.rejects(request('first'));
 assert.equal(calls.length,1);
});

test('legacy fragment callbacks require strict, unique bearer credentials and supported mode',()=>{
 const origin='https://studylc.vercel.app',fragment='access_token=aaa.bbb.ccc&refresh_token=refresh-123&token_type=bearer';
 assert.deepEqual(readLegacyAuthReturn(origin+'/study#'+fragment+'&type=recovery'),{status:'tokens',mode:'recovery',accessToken:'aaa.bbb.ccc',refreshToken:'refresh-123'});
 assert.equal(readLegacyAuthReturn(origin+'/mobile/#'+fragment+'&type=signup').mode,'signup');
 assert.equal(readLegacyAuthReturn(origin+'/#'+fragment+'&provider_token=ignored').mode,'oauth');
 for(const href of [origin+'/#'+fragment+'&access_token=other.token.here',origin+'/#'+fragment+'&type=magiclink',
  origin+'/#'+fragment+'&unknown=value',origin+'/#'+fragment+'&error=expired',origin+'/?code=abc#'+fragment,
  origin+'/#access_token=broken&refresh_token=abc&token_type=bearer',
  'http://studylc.vercel.app/#'+fragment])assert.deepEqual(readLegacyAuthReturn(href),{status:'invalid'});
 assert.equal(readLegacyAuthReturn(origin+'/study#content'),null);
});
test('shared recovery marker is generation-bound, visible across lock readers and never clears a newer attempt',()=>{
 const slots=new Map();
 const storage={getItem:key=>slots.get(key)??null,setItem:(key,value)=>slots.set(key,value),removeItem:key=>slots.delete(key)};
 const first=createRecoveryLock(storage,'lock'),peer=createRecoveryLock(storage,'lock');
 const pending=first.begin('nonce-one');
 assert.equal(peer.read(),pending);
 assert.equal(peer.begin('nonce-two'),null);
 assert.equal(recoveryOwner(pending),null);
 const marker=first.confirm(pending,'account-a');
 assert.equal(recoveryOwner(marker),'account-a');
 assert.equal(peer.clear(pending),false);
 assert.equal(peer.read(),marker);
 assert.equal(first.clear(marker),true);
 const newer=peer.begin('nonce-two');
 assert.equal(first.clear(marker),false);
 assert.equal(first.confirm(pending,'account-a'),null);
 assert.equal(peer.read(),newer);
 const another=createRecoveryLock(storage,'other-brand');
 assert.equal(another.read(),null);
});
test('unavailable storage and malformed markers fail closed',()=>{
 const storage={getItem(){throw Error('disabled');},setItem(){throw Error('disabled');},removeItem(){throw Error('disabled');}};
 const lock=createRecoveryLock(storage,'lock');
 assert.notEqual(lock.read(),null);
 assert.equal(lock.begin('nonce'),null);
 assert.equal(lock.clear(lock.read()),false);
 assert.equal(recoveryOwner('recovery:bad:value:extra'),null);
});
test('the recovery transport blocks private data immediately and refuses a superseded password update',async()=>{
 const origin='https://staging.example.test',calls=[];
 let locked=false,current=true;
 const guard=createRecoveryFetch(origin,async(input,init)=>{calls.push({input,init});return new Response('{}');},()=>locked);
 await guard.fetch(origin+'/rest/v1/study_state');
 locked=true;
 for(const path of ['/rest/v1/study_state','/storage/v1/object/music-audio/a.mp3','/functions/v1/ai-chat'])await assert.rejects(guard.fetch(origin+path));
 await guard.fetch(origin+'/auth/v1/user');
 await guard.bound('verified',async()=>{
  current=false;
  await assert.rejects(guard.fetch(origin+'/auth/v1/user',{method:'PUT',headers:{Authorization:'Bearer verified'}}));
 },()=>current);
 assert.equal(calls.length,2);
});

test('exclusive recovery operation rejects unavailable mutex or concurrent cleanup without running its action',async()=>{
 let active=false,release,ran=0;
 const manager={request:async(name,options,callback)=>{
  assert.equal(name,'account-lock');
  assert.equal(options.ifAvailable,true);
  if(active)return callback(null);
  active=true;
  try{return await callback({name});}finally{active=false;}
 }};
 await assert.rejects(runExclusiveRecovery(undefined,'account-lock',async()=>{ran++;}));
 const pending=runExclusiveRecovery(manager,'account-lock',async()=>{ran++;await new Promise(resolve=>{release=resolve;});return 'done';});
 await assert.rejects(runExclusiveRecovery(manager,'account-lock',async()=>{ran++;}));
 assert.equal(ran,1);
 release();assert.equal(await pending,'done');
 assert.equal(await runExclusiveRecovery(manager,'account-lock',async()=>++ran),2);
});

test('Pages callbacks stay in the approved project subpath',()=>{
 const origin='https://h-mcv.github.io';
 assert.equal(authReturnUrl(origin,false,'oauth'),origin+'/Study_Website/account-preview/?auth=oauth');
 assert.equal(authReturnUrl(origin,true,'recovery'),origin+'/Study_Website/mobile/?auth=recovery');
 assert.deepEqual(readAuthReturn(origin+'/Study_Website/account-preview/?auth=oauth&code=fixture'),{status:'code',mode:'oauth',code:'fixture'});
 assert.equal(readAuthReturn(origin+'/other/account-preview/?auth=oauth&code=fixture'),null);
});
