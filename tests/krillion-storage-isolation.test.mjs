import test from 'node:test';
import assert from 'node:assert/strict';
import {diveStoragePrefix,diveShareText,hasUnscopedPreviewDives} from '../preview/src/features/games/krillion-storage.ts';
import {createLocalGameApi} from '../preview/src/features/games/krillion-backend.ts';
test('canonical game retains legacy keys; previews isolate each brand and do not adopt unscoped data',async()=>{
 const lc=diveStoragePrefix('https://studylc.vercel.app','lc'),jc=diveStoragePrefix('https://studyjc.vercel.app','jc');
 assert.equal(lc,'ok:');assert.equal(jc,'ok:');
 const p1=diveStoragePrefix('https://preview.example.test','lc'),p2=diveStoragePrefix('https://preview.example.test','jc');
 assert.notEqual(p1,p2);assert.notEqual(p1,lc);assert.notEqual(diveStoragePrefix('https://studyjc.vercel.app','lc'),lc);
 const values=new Map(),storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)},clock=()=>Date.parse('2026-12-10T12:00Z');
 const legacy=createLocalGameApi(storage,lc,clock),preview=createLocalGameApi(storage,p1,clock),other=createLocalGameApi(storage,p2,clock);
 const old=await legacy('start',{practice:false}),original=values.get('ok:local-runs');
 assert.equal(await preview('resume'),null);assert.equal(hasUnscopedPreviewDives(storage,p1),true);assert.equal(hasUnscopedPreviewDives(storage,lc),false);
 const run=await preview('start',{practice:false});
 assert.notEqual(run.runId,old.runId);assert.equal(await other('resume'),null);assert.equal(values.get('ok:local-runs'),original);
 assert.equal((await preview('resume')).runId,run.runId);
});
test('share text directs users to the correct canonical branded route, or omits the link',()=>{
 for(const brand of ['lc','jc']){
  const text=diveShareText(12,[{score:100,tier:'krillion'}],'daily',brand,true);
  assert.ok(text.endsWith('https://study'+brand+'.vercel.app/openkrillion/'));
  assert.ok(!diveShareText(12,[{score:100,tier:'krillion'}],'practice',brand,false).includes('https://'));
 }
});
