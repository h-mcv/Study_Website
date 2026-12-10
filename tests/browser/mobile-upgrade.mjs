/**
 * Disposable same-origin migration exercise. Run after npm ci and
 * npx playwright install chromium: node tests/browser/mobile-upgrade.mjs
 * No real account, production origin, staging key or external network is used.
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { chromium } from 'playwright';
import { createMobileWorkerSource } from '../../preview/mobile/worker-source.ts';
import { createMobileManifest } from '../../preview/mobile/manifest-contract.ts';

const legacyWorker=await readFile(new URL('../../mobile/sw.js',import.meta.url),'utf8')+`\nself.addEventListener('message',event=>{if(event.data?.type==='STUDY_FIXTURE_KIND')event.ports?.[0]?.postMessage('legacy');});\n`;
const legacyManifest=JSON.parse(await readFile(new URL('../../mobile/manifest.json',import.meta.url),'utf8'));
const iconFixture=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0WQAAAAASUVORK5CYII=','base64');
const fixture=JSON.parse(await readFile(new URL('../fixtures/legacy-flashcard-state.json',import.meta.url),'utf8'));
const legacyCache='simple-study-mobile-v6';
const legacyShell='<!doctype html><html><head><title>Legacy fixture</title></head><body><h1>Legacy fixture</h1><!-- __SIMPLE_STUDY_CURRICULUM_INJECTED__ --><script>const STORE="simple-study-v1";navigator.serviceWorker.register("/mobile/sw.js",{scope:"/mobile/"}).catch(()=>{});</script></body></html>';
const candidateShell='<!doctype html><html data-surface="mobile"><head><title>React fixture</title><link rel="stylesheet" href="/assets/mobile.css"></head><body><h1>React fixture</h1><script src="/assets/mobile.js"></script></body></html>';

async function serve(variant){
 let phase='legacy';
 const prefix='studylc-react-mobile-'+variant+'-';
 const candidateCache=prefix+'upgrade-fixture';
 const files=['/mobile/','/mobile/manifest.json','/mobile/icon-192.png','/mobile/icon-512.png','/assets/mobile.js','/assets/mobile.css'];
 const worker=createMobileWorkerSource(candidateCache,prefix,files,'installed')+`\nself.addEventListener('message',event=>{if(event.data?.type==='STUDY_FIXTURE_KIND')event.ports?.[0]?.postMessage('candidate');});\n`;
 const server=createServer((req,res)=>{
  const pathname=new URL(req.url,'http://127.0.0.1').pathname;
  let body,mime;
  switch(pathname){
   case '/control':body='<!doctype html><title>Migration control</title>';mime='text/html';break;
   case '/mobile/':case '/mobile/index.html':body=phase==='legacy'?legacyShell:candidateShell;mime='text/html';break;
   case '/mobile/sw.js':body=phase==='legacy'?legacyWorker:worker;mime='application/javascript';break;
   case '/mobile/manifest.json':body=JSON.stringify(phase==='legacy'?{...legacyManifest,name:variant==='lc'?'StudyLC':'StudyJC',short_name:variant==='lc'?'StudyLC':'StudyJC'}:createMobileManifest(variant,'installed'));mime='application/manifest+json';break;
   case '/mobile/icon-192.png':case '/mobile/icon-512.png':body=iconFixture;mime='image/png';break;
   case '/course-spec-feature.js.gz.b64':body='fixture';mime='text/plain';break;
   case '/course-spec-feature.css':case '/assets/mobile.css':body='body { color: black; }';mime='text/css';break;
   case '/assets/mobile.js':body='window.mobileFixtureLoaded=true;';mime='application/javascript';break;
   default:res.writeHead(404);res.end();return;
  }
  const headers={'content-type':mime,'cache-control':'no-cache'};
  if(phase==='legacy'&&pathname==='/mobile/')headers['x-study-mobile-rollback']='legacy-v1';
  res.writeHead(200,headers);res.end(req.method==='HEAD'?undefined:body);
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 return {
  origin:'http://127.0.0.1:'+server.address().port,candidateCache,
  switchTo(value){phase=value;},
  close(){return new Promise((resolve,reject)=>{server.close(error=>error?reject(error):resolve());server.closeAllConnections();});}
 };
}
const controllerPath=page=>page.evaluate(()=>navigator.serviceWorker.controller?new URL(navigator.serviceWorker.controller.scriptURL).pathname:null);
async function waitActive(control,origin,worker){
 await control.waitForFunction(async ({origin,worker})=>{
  const registration=await navigator.serviceWorker.getRegistration(origin+'/mobile/');
  return registration?.active?.state==='activated'&&new URL(registration.active.scriptURL).pathname===worker;
 },{origin,worker},{timeout:20000});
}
// Probe a particular worker instance, not its URL: installed upgrades reuse /mobile/sw.js.
async function workerKind(page,target='controller'){
 return page.evaluate(async target=>{
  const registration=await navigator.serviceWorker.getRegistration('/mobile/');
  const worker=target==='active'?registration?.active:target==='waiting'?registration?.waiting:navigator.serviceWorker.controller;
  if(!worker)return 'none';
  return new Promise(resolve=>{
   const channel=new MessageChannel();let settled=false;
   const done=value=>{if(settled)return;settled=true;clearTimeout(timer);channel.port1.close();resolve(value);};
   const timer=setTimeout(()=>done('unresponsive'),1200);
   channel.port1.onmessage=event=>done(event.data==='legacy'||event.data==='candidate'?event.data:'invalid');
   try{worker.postMessage({type:'STUDY_FIXTURE_KIND'},[channel.port2]);}catch{done('none');}
  });
 },target);
}
async function waitKind(page,target,expected){
 // Chromium can retain a just-closed controlled client while terminating the
 // previous worker. Allow the lifecycle to finish without force activation.
 const deadline=Date.now()+60000;
 let actual='none';
 while(Date.now()<deadline){actual=await workerKind(page,target);if(actual===expected)return;await new Promise(resolve=>setTimeout(resolve,300));}
 const states=await page.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration('/mobile/');return {active:r?.active?.state,waiting:r?.waiting?.state,installing:r?.installing?.state};});
 throw Error('Expected '+expected+' '+target+' worker, got '+actual+' '+JSON.stringify(states));
}
// Observe registration state passively during a handoff. Repeated postMessage
// probes to the outgoing worker can keep that worker alive while Chromium is
// trying to terminate it. Probe identity only after activation has settled.
async function waitSettledKind(control,expected){
 const deadline=Date.now()+60000;
 let actual='none',states;
 while(Date.now()<deadline){
  states=await control.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration('/mobile/');return {active:r?.active?.state,waiting:r?.waiting?.state,installing:r?.installing?.state};});
  if(states.active==='activated'&&!states.waiting&&!states.installing){
   actual=await workerKind(control,'active');
   if(actual===expected)return;
   // If the update has not appeared yet, give Chromium time to start it.
   await new Promise(resolve=>setTimeout(resolve,1500));
  }else await new Promise(resolve=>setTimeout(resolve,300));
 }
 throw Error('Expected settled '+expected+' active worker, got '+actual+' '+JSON.stringify(states));
}
async function register(page,worker){
 await page.evaluate(async worker=>{await navigator.serviceWorker.register(worker,{scope:'/mobile/',updateViaCache:'none'});},worker);
}
async function assertLegacyShellKept(control,origin){
 const cached=await control.evaluate(async ({legacyCache,origin})=>{
  const cache=await caches.open(legacyCache);
  return (await cache.match(origin+'/mobile/'))?.text();
 },{legacyCache,origin});
 assert.equal(cached,legacyShell);
}

async function checkVariant(browser,variant){
 const local=await serve(variant);
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'allow'});
 try{
  const control=await context.newPage();
  await control.goto(local.origin+'/control');
  await control.evaluate(async fixture=>{
   localStorage.setItem('simple-study-v1',JSON.stringify(fixture));
   localStorage.setItem('mobile-upgrade-draft-fixture','unsaved card');
   const unrelated=await caches.open('fixture-unrelated');
   await unrelated.put('/control',new Response('keep'));
  },fixture);
  await register(control,'/mobile/sw.js');
  await waitActive(control,local.origin,'/mobile/sw.js');
  let page=await context.newPage();
  await page.goto(local.origin+'/mobile/');
  await page.getByRole('heading',{name:'Legacy fixture'}).waitFor();
  assert.equal(await controllerPath(page),'/mobile/sw.js');

  // The legacy worker still owns this page when React first arrives.
  local.switchTo('candidate');
  await page.reload();
  await page.getByRole('heading',{name:'React fixture'}).waitFor();
  assert.equal(await controllerPath(page),'/mobile/sw.js');
  await assertLegacyShellKept(control,local.origin);
  const manifest=await page.evaluate(()=>fetch('/mobile/manifest.json').then(response=>response.json()));
  assert.equal(manifest.id,'/mobile/');
  assert.equal(manifest.icons[0].src,'/mobile/icon-192.png');
  const rollbackManifest=await control.evaluate(async name=>(await (await caches.open(name)).match('/mobile/manifest.json'))?.json(),legacyCache);
  assert.equal(rollbackManifest.icons[0].src,'/icon.svg');

  // The replacement installs but cannot claim a currently controlled client.
  await page.evaluate(async()=>{const registration=await navigator.serviceWorker.getRegistration('/mobile/');await registration.update();});
  await control.waitForFunction(async ()=>{
   const registration=await navigator.serviceWorker.getRegistration('/mobile/');
   return registration?.waiting?.state==='installed'&&registration.waiting.scriptURL.endsWith('/mobile/sw.js');
  },undefined,{timeout:20000});
  assert.equal(await workerKind(page),'legacy');
  await waitKind(control,'waiting','candidate');
  await page.close();
  await control.waitForFunction(async()=>{const registration=await navigator.serviceWorker.getRegistration('/mobile/');return registration?.active?.state==='activated'&&!registration.waiting&&!registration.installing;},undefined,{timeout:20000});
  await waitKind(control,'active','candidate');
  page=await context.newPage();
  await page.goto(local.origin+'/mobile/');
  await page.getByRole('heading',{name:'React fixture'}).waitFor();
  assert.equal(await controllerPath(page),'/mobile/sw.js');
  await waitKind(page,'controller','candidate');
  await page.waitForFunction(()=>window.mobileFixtureLoaded===true);
  const complete=await page.evaluate(()=>new Promise(resolve=>{
   const channel=new MessageChannel();
   channel.port1.onmessage=event=>{channel.port1.close();resolve(event.data.complete);};
   navigator.serviceWorker.controller.postMessage({type:'STUDY_MOBILE_SHELL_STATUS'},[channel.port2]);
  }));
  assert.equal(complete,true);
  await assertLegacyShellKept(control,local.origin);

  await context.setOffline(true);
  try{
   const response=await page.goto(local.origin+'/mobile/?offline-fixture');
   assert.equal(response?.fromServiceWorker(),true);
   await page.getByRole('heading',{name:'React fixture'}).waitFor();
   await page.waitForFunction(()=>window.mobileFixtureLoaded===true);
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('simple-study-v1')).flashcardDecks[0].id),fixture.flashcardDecks[0].id);
   assert.equal(await page.evaluate(()=>localStorage.getItem('mobile-upgrade-draft-fixture')),'unsaved card');
   const callback=await context.newPage();
   try{await assert.rejects(callback.goto(local.origin+'/mobile/?auth=oauth&code=fixture'));}finally{await callback.close();}
  }finally{await context.setOffline(false);}

  const keys=await control.evaluate(async name=>(await (await caches.open(name)).keys()).map(request=>new URL(request.url).pathname+new URL(request.url).search),local.candidateCache);
  assert.ok(keys.every(key=>!key.includes('?')));
  // Explicit, disposable rollback: no production release or cache removal.
  local.switchTo('legacy');
  // A normal installed-app navigation now discovers the explicit rollback
  // marker. The returned legacy HTML registers its original worker itself.
  await page.goto(local.origin+'/mobile/');
  await page.getByRole('heading',{name:'Legacy fixture'}).waitFor();
  // Complete rollback on an app close/reopen, avoiding a stale controlled client.
  // Wait for the actual legacy instance, not merely the reused script URL.
  await page.close();
  await register(control,'/mobile/sw.js');
  await control.evaluate(async()=>{const registration=await navigator.serviceWorker.getRegistration('/mobile/');await registration.update();});
  await waitSettledKind(control,'legacy');
  page=await context.newPage();
  await page.goto(local.origin+'/mobile/');
  await page.getByRole('heading',{name:'Legacy fixture'}).waitFor();
  await waitKind(page,'controller','legacy');
  assert.equal(await controllerPath(page),'/mobile/sw.js');
  const names=await control.evaluate(()=>caches.keys());
  assert.ok(names.includes(local.candidateCache));
  assert.ok(names.includes(legacyCache));
  assert.ok(names.includes('fixture-unrelated'));
  assert.equal(await page.evaluate(()=>localStorage.getItem('mobile-upgrade-draft-fixture')),'unsaved card');
  await context.setOffline(true);
  try{
   const response=await page.goto(local.origin+'/mobile/?rollback-offline');
   assert.equal(response?.fromServiceWorker(),true);
   await page.getByRole('heading',{name:'Legacy fixture'}).waitFor();
  }finally{await context.setOffline(false);}
  console.log(variant+': legacy controller, candidate waiting/activation, offline, callback bypass and rollback verified');
 }finally{await context.close();await local.close();}
}

const browser=await chromium.launch({
 executablePath:process.env.STUDY_CHROME_BIN,
 args:['--disable-background-networking','--proxy-server=http://127.0.0.1:9']
});
try{for(const variant of ['lc','jc'])await checkVariant(browser,variant);}finally{await browser.close();}
