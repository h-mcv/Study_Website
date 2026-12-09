import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { createMobileWorkerSource } from '../preview/mobile/worker-source.ts';
import { createMobileManifest } from '../preview/mobile/manifest-contract.ts';

const origin='https://preview.invalid';
const prefix='studylc-react-mobile-lc-';
const cacheName=prefix+'fixture';
const files=['/mobile/','/mobile/manifest.json','/mobile/icon-192.png','/mobile/icon-512.png','/assets/main.js','/assets/main.css'];
const mime=path=>path==='/mobile/'?'text/html':path.endsWith('.json')?'application/manifest+json':path.endsWith('.png')?'image/png':path.endsWith('.js')?'application/javascript':'text/css';

const shell='<!doctype html><html data-surface="mobile"><head><script type="module" src="/assets/main.js"></script><link rel="stylesheet" href="/assets/main.css"></head><body>Fixture</body></html>';
function fixture(overrides={},mode='preview'){
 let rollbackResponse=null;
 const handlers={},names=new Map(),network=[];
 names.set(prefix+'older',new Map());
 names.set('simple-study-mobile-v6',new Map());
 names.set('studylc-react-mobile-jc-other',new Map());
 let offline=false,claimed=false;
 const urlOf=request=>typeof request==='string'?new URL(request,origin).href:request.url;
 const caches={
  async open(name){
   if(!names.has(name))names.set(name,new Map());
   const contents=names.get(name);
   return {
    async match(request){return contents.get(urlOf(request))?.clone();},
    async put(request,response){contents.set(urlOf(request),response.clone());}
   };
  },
  async keys(){return [...names.keys()];},
  async has(name){return names.has(name);},
  async delete(name){return names.delete(name);}
 };
 vm.runInNewContext(createMobileWorkerSource(cacheName,prefix,files,mode),{
  self:{location:{origin},clients:{async claim(){claimed=true;}},addEventListener(name,fn){handlers[name]=fn;}},
  caches,URL,Request,Response,AbortController,setTimeout,clearTimeout,
  fetch:async request=>{
   network.push(request);
   if(offline)throw Error('offline');
   const path=new URL(request.url).pathname;
   if(rollbackResponse&&path==='/mobile/')return rollbackResponse(request);
   return overrides[path]?.()??new Response(path==='/mobile/'?shell:path==='/mobile/manifest.json'?JSON.stringify(createMobileManifest('lc',mode)):path,{headers:{'content-type':mime(path)}});
  }
 });
 async function lifecycle(name){
  let pending;
  handlers[name]({waitUntil(value){pending=value;}});
  await pending;
 }
 function request(path,{mode='navigate',destination='document',method='GET',headers={}}={}){
  let pending;
  handlers.fetch({request:{url:new URL(path,origin).href,mode,destination,method,headers:new Headers(headers)},respondWith(value){pending=value;}});
  return pending;
 }
 async function status(){
  let pending,result;
  handlers.message({data:{type:'STUDY_MOBILE_SHELL_STATUS'},ports:[{postMessage(value){result=value;}}],waitUntil(value){pending=value;}});
  await pending;
  return result.complete;
 }
 return {names,network,request,lifecycle,status,offline(){offline=true;},rollback(response){rollbackResponse=response;},claimed:()=>claimed};
}

test('mobile candidate uses only exact versioned public files; keeps previous and legacy caches on activation',async()=>{
 const sw=fixture();
 await sw.lifecycle('install');
 assert.equal(sw.names.get(cacheName).size,files.length);
 assert.ok(sw.network.every(request=>request.credentials==='omit'&&request.redirect==='error'));
 await sw.lifecycle('activate');
 assert.equal(sw.claimed(),true);
 assert.ok(sw.names.has(prefix+'older'));
 assert.ok(sw.names.has('simple-study-mobile-v6'));
 assert.ok(sw.names.has('studylc-react-mobile-jc-other'));
 sw.offline();
 for(const path of ['/mobile/','/mobile/index.html','/mobile/?offline-fixture']){
  assert.equal(await (await sw.request(path)).text(),shell);
 }
 assert.equal(await (await sw.request('/assets/main.js',{mode:'cors',destination:'script'})).text(),'/assets/main.js');
});

test('callback URLs and API traffic never reach candidate Cache Storage',async()=>{
 const sw=fixture();
 await sw.lifecycle('install');
 for(const path of ['/mobile/?auth=oauth','/mobile/?code=fixture','/mobile/?token_hash=fixture','/mobile/?ERROR=fixture','/mobile/?state=fixture','/mobile/api/session','/account-preview','/api/account','/mobile/other','/assets/main.js?x=1','https://outside.invalid/mobile/']){
  assert.equal(sw.request(path),undefined,path);
 }
 assert.equal(sw.request('/mobile/',{headers:{authorization:'Bearer fixture'}}),undefined);
 assert.equal(sw.request('/mobile/',{method:'POST'}),undefined);
 assert.equal(sw.names.get(cacheName).size,files.length);
});

test('incorrect MIME, private content and non-200 responses fail installation without caching the bad response',async()=>{
 for(const bad of [
  ()=>new Response('wrong shell',{headers:{'content-type':'text/html'}}),
  ()=>new Response('private',{headers:{'content-type':'application/javascript','cache-control':'private, max-age=60'}}),
  ()=>new Response('not ready',{status:503,headers:{'content-type':'application/javascript'}})
 ]){
  const sw=fixture({'/assets/main.js':bad});
  await assert.rejects(sw.lifecycle('install'),/Invalid offline shell asset/);
  assert.equal(sw.names.has(cacheName),false);
  assert.equal(sw.claimed(),false);
  assert.ok(sw.names.has(prefix+'older'));
 }
});

test('invalid build asset lists fail closed',()=>{
 for(const invalid of [['/mobile/','/api/account'],['/assets/main.js'],['/mobile/','/mobile/'],['/mobile/','/assets/main.js?private=1']]){
  assert.throws(()=>createMobileWorkerSource(cacheName,prefix,invalid),/Invalid mobile offline shell/);
 }
 assert.throws(()=>createMobileWorkerSource('unrelated',prefix,files));
});

test('wrong shell, cross-brand manifest and wrong installed identity do not touch the new cache',async()=>{
 const invalid=[
  fixture({'/mobile/':()=>new Response('<html><title>Login</title></html>',{headers:{'content-type':'text/html'}})}),
  fixture({'/mobile/manifest.json':()=>new Response(JSON.stringify(createMobileManifest('jc','preview')),{headers:{'content-type':'application/manifest+json'}})}),
  fixture({'/mobile/manifest.json':()=>new Response(JSON.stringify(createMobileManifest('lc','installed')),{headers:{'content-type':'application/manifest+json'}})})
 ];
 for(const sw of invalid){
  await assert.rejects(sw.lifecycle('install'),/Invalid offline mobile/);
  assert.equal(sw.names.has(cacheName),false);
  assert.ok(sw.names.has(prefix+'older'));
 }
 const installed=fixture({},'installed');
 await installed.lifecycle('install');
 assert.equal(await installed.status(),true);
});
test('cache completeness is checked against the exact generation without creating evicted caches',async()=>{
 const sw=fixture();
 assert.equal(await sw.status(),false);
 assert.equal(sw.names.has(cacheName),false);
 await sw.lifecycle('install');
 assert.equal(await sw.status(),true);
 sw.names.get(cacheName).delete(origin+'/assets/main.js');
 assert.equal(await sw.status(),false);
 sw.names.delete(cacheName);
 assert.equal(await sw.status(),false);
 assert.equal(sw.names.has(cacheName),false);
 assert.ok(sw.names.has(prefix+'older'));
});

const legacyHtml='<html><script>const STORE="simple-study-v1";navigator.serviceWorker.register("/mobile/sw.js")</script></html>';
const rollbackHeader={'x-study-mobile-rollback':'legacy-v1','content-type':'text/html'};
test('installed app detects a deployment-authorised rollback without overwriting either shell',async()=>{
 const sw=fixture({},'installed');
 await sw.lifecycle('install');
 const networkBefore=sw.network.length;
 assert.equal(await (await sw.request('/mobile/')).text(),shell);
 assert.equal(sw.network.length,networkBefore+1);
 assert.equal(sw.network.at(-1).method,'HEAD');
 sw.rollback(request=>new Response(request.method==='HEAD'?null:legacyHtml,{headers:rollbackHeader}));
 assert.equal(await (await sw.request('/mobile/')).text(),legacyHtml);
 assert.deepEqual(sw.network.slice(-2).map(request=>request.method),['HEAD','GET']);
 assert.ok(sw.network.slice(-2).every(request=>request.credentials==='omit'&&request.cache==='no-store'&&request.redirect==='error'));
 assert.equal(await sw.names.get(cacheName).get(origin+'/mobile/').clone().text(),shell);
 assert.ok(sw.names.has('simple-study-mobile-v6'));
 assert.ok(sw.names.has(prefix+'older'));
 assert.equal(await sw.status(),true);
});
test('rollback marker must be on both responses and the HTML must be recognisably legacy',async()=>{
 const sw=fixture({},'installed');
 await sw.lifecycle('install');
 for(const response of [
  request=>new Response(request.method==='HEAD'?null:legacyHtml,{headers:request.method==='HEAD'?rollbackHeader:{'content-type':'text/html'}}),
  request=>new Response(request.method==='HEAD'?null:'<html>Login</html>',{headers:rollbackHeader}),
  request=>new Response(request.method==='HEAD'?null:shell,{headers:rollbackHeader}),
  ()=>new Response(null,{status:503,headers:rollbackHeader})
 ]){
  sw.rollback(response);
  assert.equal(await (await sw.request('/mobile/')).text(),shell);
 }
 sw.offline();
 assert.equal(await (await sw.request('/mobile/')).text(),shell);
});
test('preview, callback and query navigation do not probe installed rollback',async()=>{
 const preview=fixture();
 await preview.lifecycle('install');
 const count=preview.network.length;
 preview.rollback(()=>new Response(legacyHtml,{headers:rollbackHeader}));
 assert.equal(await (await preview.request('/mobile/')).text(),shell);
 assert.equal(preview.network.length,count);
 const installed=fixture({},'installed');
 await installed.lifecycle('install');
 const before=installed.network.length;
 assert.equal(await (await installed.request('/mobile/?offline-fixture')).text(),shell);
 assert.equal(installed.request('/mobile/?auth=oauth&code=fixture'),undefined);
 assert.equal(installed.network.length,before);
});

test('mobile document must reference only the exact versioned entry assets',async()=>{
 for(const html of [
  '<html data-surface="mobile"><body>Missing bundle</body></html>',
  '<html data-surface="mobile"><script src="/assets/newer-release.js"></script></html>',
  '<html data-surface="mobile"><script src="/assets/main.js"></script><link rel="stylesheet" href="/assets/newer-release.css"></html>'
 ]){
  const sw=fixture({'/mobile/':()=>new Response(html,{headers:{'content-type':'text/html'}})});
  await assert.rejects(sw.lifecycle('install'),/Invalid offline mobile document assets/);
  assert.equal(sw.names.has(cacheName),false);
  assert.ok(sw.names.has(prefix+'older'));
 }
});
