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

const shell='<!doctype html><html data-surface="mobile"><body>Fixture</body></html>';
function fixture(overrides={},mode='preview'){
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
  caches,URL,Request,Response,
  fetch:async request=>{
   network.push(request);
   if(offline)throw Error('offline');
   const path=new URL(request.url).pathname;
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
 return {names,network,request,lifecycle,status,offline(){offline=true;},claimed:()=>claimed};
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
