import test from 'node:test';
import assert from 'node:assert/strict';
import {createLocalGameApi} from '../openkrillion/backend.js';
import {BANK} from '../openkrillion/bank.js';

function setup(){
 const values=new Map();let time=Date.parse('2026-12-09T12:00:00Z');
 const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
 return {values,storage,clock:()=>time,advance:value=>{time=value;}};
}
test('strict native backend keeps original keys and resumes daily and practice runs',async()=>{
 const {values,storage,clock,advance}=setup();
 const api=createLocalGameApi(storage,'ok:',true,clock);
 assert.equal(await api('resume'),null);
 let daily=await api('start',{practice:false});
 assert.equal((await api('start',{practice:false})).runId,daily.runId);
 const practice=await api('start',{practice:true});
 assert.notEqual(practice.runId,daily.runId);
 daily=await api('pause',{runId:daily.runId,paused:true});
 advance(clock()+60000);
 daily=await api('pause',{runId:daily.runId,paused:false});
 assert.equal(daily.roundStart,clock()+3000);
 advance(daily.roundStart);
 const prompt=BANK.find(p=>p.id===daily.prompts[0].id);
 const scored=await api('answer',{runId:daily.runId,round:0,answer:prompt.answers[0].answer,confirm:true});
 assert.equal(scored.state.round,1);
 const reopened=createLocalGameApi(storage,'ok:',true,clock);
 assert.equal((await reopened('resume')).score,scored.state.score);
 assert.equal((await reopened('state?run='+practice.runId)).mode,'practice');
 const stored=JSON.parse(values.get('ok:local-runs'));
 assert.equal(stored[daily.runId].next_round,1);
 assert.equal(stored[practice.runId].next_round,0);
});
test('strict backend refuses malformed existing runs without changing storage',async()=>{
 for(const raw of ['{broken','{"unknown":true}','[]']){
  let writes=0;
  const api=createLocalGameApi({getItem:()=>raw,setItem:()=>{writes++;}},'ok:',true);
  await assert.rejects(api('start',{practice:false}));
  assert.equal(writes,0);
 }
});
test('strict backend never reports an unverified storage write as saved',async()=>{
 const {clock}=setup();
 const api=createLocalGameApi({getItem:()=>null,setItem:()=>{}},'ok:',true,clock);
 await assert.rejects(api('start',{practice:true}),/could not be verified/);
 const unavailable=createLocalGameApi({getItem:()=>null,setItem:()=>{throw Error('Quota exceeded');}},'ok:',true,clock);
 await assert.rejects(unavailable('start',{practice:true}),/Quota exceeded/);
});
