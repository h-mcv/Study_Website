import assert from 'node:assert/strict';
// Only a deliberately seeded disposable staging user is eligible for this
// opt-in test. No student account, production URL or durable credential.
const origin='https://qsvttqhjbrxoqynwvqwt.supabase.co';
const code=process.env.STUDY_WATCH_FIXTURE_CODE;
if(!/^\d{8}$/.test(code??''))throw Error('Explicit short-lived synthetic fixture code required.');
const exchange=()=>fetch(origin+'/functions/v1/watch-exchange',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({code}),redirect:'error',signal:AbortSignal.timeout(20000)});
const first=await exchange();
assert.equal(first.status,200,'Synthetic pairing exchange');
const data=await first.json();
if(typeof data.token!=='string'||!/^([a-f0-9]{64})$/.test(data.token))throw Error('Invalid watch token response.');
const schedule=async(date,token=data.token)=>fetch(origin+'/functions/v1/watch-schedule?date='+date,{headers:{authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(20000)});
const response=await schedule('2027-03-27');
assert.equal(response.status,200,'Synthetic paired schedule');
assert.match(response.headers.get('cache-control')??'',/no-store/);
const value=await response.json();
assert.equal(value.date,'2027-03-27');
assert.deepEqual(value.items.map(row=>[row.name,row.start,row.end,row.type]),[
 ['Stage 1 Saturday study',600,720,'study'],
 ['Stage 1 period study',780,840,'study'],
 ['Fixture Mathematics exam',870,1020,'examSitting']
]);
assert.equal(value.items[2].color,'#123456');
assert.equal((await exchange()).status,401,'Pairing code cannot be replayed');
assert.equal((await schedule('2027-02-30')).status,400,'Impossible date refused');
assert.equal((await schedule('2027-03-27','0'.repeat(64))).status,401,'Unknown token refused');
console.log('Real staging synthetic pairing, replay rejection, exact schedule, saved duration and invalid date/token checks passed.');
