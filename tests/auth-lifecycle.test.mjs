import test from 'node:test';
import assert from 'node:assert/strict';
import {authReturnUrl,readAuthReturn,createRecoveryFetch,validNewPassword} from '../preview/src/features/account/auth-lifecycle.ts';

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
