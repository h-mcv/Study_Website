import test from 'node:test';
import assert from 'node:assert/strict';
import {createAiPaperCloud} from '../preview/src/features/papers/generated-exam-cloud.ts';

const body={stage:'generate',identity:'test exam',sources:[]};
test('background status requests do not resubmit generation or increment AI count',async t=>{
 const calls=[],updates=[];let submitted=0;
 const original=setTimeout;
 t.mock.method(globalThis,'setTimeout',(fn,ms,...args)=>original(fn,ms===8000?0:ms,...args));
 const client={functions:{invoke:async(name,{body})=>{
  assert.equal(name,'whole-exam-background');calls.push(body.stage);
  if(body.stage==='generate')return {data:{status:'pending',ticket:'test-ticket'},error:null};
  assert.equal(body.ticket,'test-ticket');
  return {data:calls.length===2?{status:'pending'}:{status:'completed',result:{paper:'finished'}},error:null};
 }}};
 const cloud=createAiPaperCloud(client,{getSnapshot:()=>({status:'account',accountId:'test-owner'})},'test-owner');
 const result=await cloud.generateWhole(body,new AbortController().signal,()=>submitted++,m=>updates.push(m));
 assert.deepEqual(result,{paper:'finished'});
 assert.deepEqual(calls,['generate','poll','poll']);
 assert.equal(submitted,1);
 assert.ok(updates.every(m=>m.includes('elapsed')));
});
test('background submission rejects account changes before provider access',async()=>{
 const client={functions:{invoke:async()=>{throw Error('must not invoke');}}};
 const cloud=createAiPaperCloud(client,{getSnapshot:()=>({status:'account',accountId:'different-owner'})},'test-owner');
 await assert.rejects(cloud.generateWhole(body,new AbortController().signal),/account changed/);
});
