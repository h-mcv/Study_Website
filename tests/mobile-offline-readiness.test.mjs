import assert from 'node:assert/strict';
import test from 'node:test';
import {inspectLegacyPreviewShell,requestShellStatus} from '../preview/src/features/mobile/offline-readiness.ts';
import {createMobileManifest} from '../preview/mobile/manifest-contract.ts';

test('worker cache status uses the exact response, rejects malformed replies and times out on v1',async()=>{
 const make=(data)=>({postMessage(_message,[port]){port.postMessage(data);port.close();}});
 assert.equal(await requestShellStatus(make({type:'STUDY_MOBILE_SHELL_STATUS',complete:true}),100),'complete');
 assert.equal(await requestShellStatus(make({type:'STUDY_MOBILE_SHELL_STATUS',complete:false}),100),'incomplete');
 assert.equal(await requestShellStatus(make({type:'STUDY_MOBILE_SHELL_STATUS',complete:'yes'}),20),'unsupported');
 assert.equal(await requestShellStatus({postMessage(){throw Error('not supported');}},20),'unsupported');
});
const origin='https://preview.invalid';
const prefix='studylc-react-mobile-lc-';
const cacheName=prefix+'fixture';
function fixture(){
 const cache=new Map([
  ['/mobile/','<!doctype html><html data-surface="mobile"><head><script type="module" src="/assets/main.js"></script><link rel="stylesheet" href="/assets/main.css"></head></html>'],
  ['/mobile/manifest.json',JSON.stringify(createMobileManifest('lc','preview'))],
  ['/mobile/icon-192.png','icon'],['/mobile/icon-512.png','icon'],
  ['/assets/main.js','fixture'],['/assets/main.css','fixture']
 ]);
 const names=[cacheName,'simple-study-mobile-v6','studylc-react-mobile-jc-other'];
 const storage={
  async keys(){return names;},
  async match(url,options){
   assert.equal(options.cacheName,cacheName);
   const item=cache.get(new URL(url).pathname);
   return typeof item==='string'?new Response(item):undefined;
  }
 };
 return {cache,names,storage};
}
test('legacy fallback requires the same brand, one generation and all document entry assets',async()=>{
 const {cache,names,storage}=fixture();
 assert.equal(await inspectLegacyPreviewShell(storage,origin,'lc'),true);
 cache.delete('/assets/main.css');
 assert.equal(await inspectLegacyPreviewShell(storage,origin,'lc'),false);
 cache.set('/assets/main.css','fixture');
 cache.set('/mobile/manifest.json',JSON.stringify(createMobileManifest('jc','preview')));
 assert.equal(await inspectLegacyPreviewShell(storage,origin,'lc'),false);
 cache.set('/mobile/manifest.json',JSON.stringify(createMobileManifest('lc','preview')));
 names.push(prefix+'waiting');
 assert.equal(await inspectLegacyPreviewShell(storage,origin,'lc'),false);
 names.pop();
 cache.set('/mobile/','<html><title>Login</title></html>');
 assert.equal(await inspectLegacyPreviewShell(storage,origin,'lc'),false);
});
test('unavailable cache storage cannot report readiness',async()=>{
 assert.equal(await inspectLegacyPreviewShell({async keys(){throw Error('blocked');}},origin,'lc'),false);
 assert.equal(await inspectLegacyPreviewShell({async keys(){return [];},async match(){throw Error('no cache');}},origin,'lc'),false);
});
