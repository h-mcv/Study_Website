/**
 * Mobile candidate worker generator. The packaging owner supplies the exact
 * brand/version cache name and Vite asset list. No production activation is
 * performed here; preview and installed-app release policy remains separate.
 */
export const mobileWorkerVersion = 'worker-v5';

export function createMobileWorkerSource(cache: string, prefix: string, files: readonly string[], mode: 'preview'|'installed' = 'preview'): string {
 const brand=prefix==='studylc-react-mobile-lc-'?'StudyLC':prefix==='studylc-react-mobile-jc-'?'StudyJC':null;
 const required=['/mobile/','/mobile/manifest.json','/mobile/icon-192.png','/mobile/icon-512.png'];
 if (!brand || !cache.startsWith(prefix) || !/^[A-Za-z0-9._-]+$/.test(cache.slice(prefix.length))
  || (mode!=='preview'&&mode!=='installed') || required.some(path=>!files.includes(path)) || new Set(files).size !== files.length
  || files.some(path => !/^\/(?:mobile\/(?:manifest\.json|icon-(?:192|512)\.png)?|assets\/[A-Za-z0-9._-]+\.(?:js|css|woff2?|ttf))$/.test(path))) {
  throw new Error('Invalid mobile offline shell configuration.');
 }
 return `const CACHE=${JSON.stringify(cache)};
const FILES=${JSON.stringify(files)};
const ALLOWED=new Set(FILES);
const EXPECTED_BRAND=${JSON.stringify(brand)};
const EXPECTED_ID=${JSON.stringify(mode==='installed'?'/mobile/':'/mobile/react-preview')};
const INSTALLED_MODE=${JSON.stringify(mode==='installed')};
` + String.raw`
const CALLBACK_KEY=/^(?:auth|code|state|access_token|refresh_token|token|token_hash|id_token|error|error_code|error_description|provider_token|provider_refresh_token)$/i;
const absolute=path=>new URL(path,self.location.origin).href;
function expectedMime(path,response){
 const mime=(response.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
 if(path==='/mobile/')return mime==='text/html';
 if(path.endsWith('.json'))return mime==='application/json'||mime==='application/manifest+json';
 if(path.endsWith('.png'))return mime==='image/png';
 if(path.endsWith('.js'))return /^(?:application|text)\/(?:javascript|ecmascript)$/.test(mime);
 if(path.endsWith('.css'))return mime==='text/css';
 return /^(?:font\/|application\/(?:font-|x-font-|octet-stream))/.test(mime);
}
async function installShell(){
 // Validate the full build before writing its versioned cache. In particular
 // a successful HTML response can still be a legacy shell or a login page.
 const entries=await Promise.all(FILES.map(async path=>{

  const request=new Request(absolute(path),{credentials:'omit',cache:'reload',redirect:'error'});
  const response=await fetch(request);
  const control=response.headers.get('cache-control')||'';
  if(response.status!==200||response.redirected||response.type==='opaque'
   ||(response.url&&response.url!==request.url)
   ||/(?:^|,)\s*(?:private|no-store)(?=\s|=|,|$)/i.test(control)
   ||!expectedMime(path,response))throw new Error('Invalid offline shell asset: '+path);
  if(path==='/mobile/'){
   const html=await response.clone().text();
   if(!/<html\b[^>]*\bdata-surface\s*=\s*["']mobile["']/i.test(html))throw new Error('Invalid offline mobile document');
   // An HTML response from a newer deployment can have the correct surface
   // and brand yet reference assets outside this worker's immutable build.
   const assets=[...html.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)\s*=\s*["'](\/assets\/[^"']+)["']/gi)].map(match=>match[1]);
   if(!assets.some(asset=>asset.endsWith('.js'))||assets.some(asset=>!ALLOWED.has(asset)))
    throw new Error('Invalid offline mobile document assets');
  }
  if(path==='/mobile/manifest.json'){
   const manifest=await response.clone().json();
   const icons=manifest?.icons;
   if(manifest?.id!==EXPECTED_ID||manifest?.short_name!==EXPECTED_BRAND
    ||manifest?.start_url!=='/mobile/'||manifest?.scope!=='/mobile/'||manifest?.display!=='standalone'
    ||!Array.isArray(icons)||![192,512].every(size=>icons.some(icon=>icon?.src==='/mobile/icon-'+size+'.png'&&icon?.sizes===size+'x'+size&&icon?.type==='image/png')))
    throw new Error('Invalid offline mobile manifest identity');
  }
  return [request,response];
 }));
 const cache=await caches.open(CACHE);
 await Promise.all(entries.map(([request,response])=>cache.put(request,response)));
}
self.addEventListener('install',event=>event.waitUntil(installShell()));
// No skipWaiting and no cache deletion: retain the legacy shell and previous
// candidate generation until the release owner has verified rollback.
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
// A client can request a fresh check after an offline transition or storage
// eviction. The active worker knows its exact cache generation.
self.addEventListener('message',event=>{
 if(event.data?.type!=='STUDY_MOBILE_SHELL_STATUS'||!event.ports?.[0])return;
 const port=event.ports[0];
 event.waitUntil((async()=>{
  let complete=false;
  try{
   if(await caches.has(CACHE)){
    const cache=await caches.open(CACHE);
    complete=(await Promise.all(FILES.map(path=>cache.match(absolute(path))))).every(Boolean);
   }
  }catch{ /* Cache Storage unavailable. */ }
  port.postMessage({type:'STUDY_MOBILE_SHELL_STATUS',complete});
 })());
});
// An installed release can be rolled back by the release owner. Cache-first
// navigation would otherwise hide the restored legacy HTML forever. Require an
// explicit same-origin deployment marker, and never cache the rollback response.
// Ordinary isolated previews never perform this probe.
const ROLLBACK_HEADER='x-study-mobile-rollback';
const ROLLBACK_VALUE='legacy-v1';
async function approvedRollback(){
 const url=absolute('/mobile/');
 const abort=new AbortController();
 const timeout=setTimeout(()=>abort.abort(),1800);
 const options={credentials:'omit',cache:'no-store',redirect:'error',signal:abort.signal};
 const approved=response=>response.status===200&&!response.redirected
  &&(!response.url||response.url===url)&&response.headers.get(ROLLBACK_HEADER)===ROLLBACK_VALUE;
 try{
  const head=await fetch(new Request(url,{...options,method:'HEAD'}));
  if(!approved(head))return null;
  const response=await fetch(new Request(url,options));
  if(!approved(response)||!expectedMime('/mobile/',response))return null;
  const html=await response.clone().text();
  // Require the frozen legacy app's own worker registration, not just any
  // document carrying a header. Never hand off to a candidate or login shell.
  if(/<html\b[^>]*\bdata-surface\s*=/i.test(html)
   ||!html.includes('simple-study-v1')
   ||!/navigator\.serviceWorker\.register\(\s*['"]\/mobile\/sw\.js['"]/.test(html))return null;
  return response;
 }catch{return null;}
 finally{clearTimeout(timeout);}
}
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==self.location.origin
  ||request.headers.has('authorization')
  ||[...url.searchParams.keys()].some(key=>CALLBACK_KEY.test(key)))return;
 const navigation=request.mode==='navigate'||request.destination==='document';
 const mobileDocument=navigation&&['/mobile/','/mobile/index.html'].includes(url.pathname);
 if(url.search&&!mobileDocument)return;
 const key=mobileDocument?'/mobile/':url.pathname;
 if(!ALLOWED.has(key))return;
 event.respondWith((async()=>{
  if(INSTALLED_MODE&&mobileDocument&&!url.search){
   const rollback=await approvedRollback();
   if(rollback)return rollback;
  }
  const cache=await caches.open(CACHE);
  const hit=await cache.match(absolute(key));
  if(hit)return hit;
  // Never write runtime requests, cookies, query strings or account responses.
  return fetch(request);
 })());
});
`;
}
