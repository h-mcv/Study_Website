import assert from 'node:assert/strict';
// Dedicated staging origin, no keys, no account, no valid code or token.
// These requests exercise only the authentication / input rejection path.
const origin='https://qsvttqhjbrxoqynwvqwt.supabase.co';
for(const [name,path,init,expected] of [
 ['watch-pair requires authentication','/functions/v1/watch-pair',{method:'POST',headers:{'content-type':'application/json'},body:'{}'},401],
 ['watch-exchange rejects malformed codes','/functions/v1/watch-exchange',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({code:'not-a-code'})},401],
 ['watch-schedule requires a watch token','/functions/v1/watch-schedule?date=2026-12-12',{method:'GET'},401]
]){
 const result=await fetch(origin+path,{...init,redirect:'error',signal:AbortSignal.timeout(20000)});
 assert.equal(result.status,expected,name+' returned HTTP '+result.status);
 console.log(name+' — HTTP '+result.status);
}
console.log('Staging Garmin edge endpoints reject unauthenticated or malformed requests.');
