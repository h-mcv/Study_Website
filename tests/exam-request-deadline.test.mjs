import test from 'node:test';
import assert from 'node:assert/strict';
import {withExamDeadline} from '../preview/src/features/papers/exam-generation-checkpoints.ts';
test('exam deadline returns promptly when provider never responds and aborts its signal',async()=>{
 let received;
 const request=withExamDeadline(async(_input,_decode,signal)=>{received=signal;return new Promise(()=>{});},15);
 const result=await request({system:'test',text:'test'},v=>v);
 assert.equal(result.status,'timed-out');assert.equal(received.aborted,true);
});
test('user cancellation is distinct from a timeout',async()=>{
 const controller=new AbortController();
 const request=withExamDeadline(async()=>new Promise(()=>{}),5000);
 const result=request({system:'test',text:'test'},v=>v,controller.signal);
 controller.abort();assert.equal((await result).status,'cancelled');
});
test('valid results survive the deadline wrapper unchanged',async()=>{
 const request=withExamDeadline(async()=>({status:'ready',value:42}),100);
 assert.deepEqual(await request({system:'test',text:'test'},v=>v),{status:'ready',value:42});
});
