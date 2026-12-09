/**
 * Mobile candidate worker generator. The packaging owner supplies the exact
 * brand/version cache name and Vite asset list. No production activation is
 * performed here; preview and installed-app release policy remains separate.
 */
export const mobileWorkerVersion = 'worker-v2';

export function createMobileWorkerSource(cache: string, prefix: string, files: readonly string[]): string {
 if (!prefix.startsWith('studylc-react-mobile-') || !cache.startsWith(prefix)
  || !files.includes('/mobile/') || new Set(files).size !== files.length
  || files.some(path => !/^\/(?:mobile\/(?:manifest\.json|icon-(?:192|512)\.png)?|assets\/[A-Za-z0-9._-]+\.(?:js|css|woff2?|ttf))$/.test(path))) {
  throw new Error('Invalid mobile offline shell configuration.');
 }
 return `const CACHE=${JSON.stringify(cache)};
const FILES=${JSON.stringify(files)};
const ALLOWED=new Set(FILES);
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
 const cache=await caches.open(CACHE);
 // Only persist validated public responses. A redirect, login HTML instead of
 // an asset, partial response or private response fails installation.
 await Promise.all(FILES.map(async path=>{
  const request=new Request(absolute(path),{credentials:'omit',cache:'reload',redirect:'error'});
  const response=await fetch(request);
  const control=response.headers.get('cache-control')||'';
  if(response.status!==200||response.redirected||response.type==='opaque'
   ||(response.url&&response.url!==request.url)
   ||/(?:^|,)\s*(?:private|no-store)(?=\s|=|,|$)/i.test(control)
   ||!expectedMime(path,response))throw new Error('Invalid offline shell asset: '+path);
  await cache.put(request,response);
 }));
}
self.addEventListener('install',event=>event.waitUntil(installShell()));
// No skipWaiting and no cache deletion: retain the legacy shell and previous
// candidate generation until the release owner has verified rollback.
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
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
 event.respondWith(caches.open(CACHE).then(async cache=>{
  const hit=await cache.match(absolute(key));
  if(hit)return hit;
  // Never write runtime requests, cookies, query strings or account responses.
  return fetch(request);
 }));
});
`;
}
