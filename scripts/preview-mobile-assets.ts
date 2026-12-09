import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';
import type { Plugin } from 'vite';

function crc32(data:Buffer){
 let c=0xffffffff;
 for(const byte of data){c^=byte;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}
 return (c^0xffffffff)>>>0;
}
function pngChunk(type:string,data:Buffer){
 const name=Buffer.from(type),length=Buffer.alloc(4),crc=Buffer.alloc(4);
 length.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(Buffer.concat([name,data])));
 return Buffer.concat([length,name,data,crc]);
}
function icon(size:number,brand:'lc'|'jc'){
 const stride=size*3+1,rows=Buffer.alloc(stride*size),background=brand==='lc'?[46,99,246]:[16,126,113];
 const rectangle=(x:number,y:number,l:number,t:number,r:number,b:number)=>x>=l&&x<r&&y>=t&&y<b;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=x/size,v=y/size;let rgb=background;
  if(rectangle(u,v,.20,.27,.68,.69))rgb=[161,197,252];
  if(rectangle(u,v,.32,.35,.80,.77))rgb=[255,255,255];
  if(rectangle(u,v,.40,.45,.72,.49)||rectangle(u,v,.40,.55,.64,.59)||rectangle(u,v,.40,.65,.59,.69))rgb=background;
  const i=y*stride+1+x*3;rows[i]=rgb[0]!;rows[i+1]=rgb[1]!;rows[i+2]=rgb[2]!;
 }
 const header=Buffer.alloc(13);header.writeUInt32BE(size,0);header.writeUInt32BE(size,4);header[8]=8;header[9]=2;
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),pngChunk('IHDR',header),pngChunk('IDAT',deflateSync(rows)),pngChunk('IEND',Buffer.alloc(0))]);
}
export function previewMobileAssets(variant:'lc'|'jc'|'hub',brand:string,productionCandidate=false):Plugin{
 return {name:'study-preview-mobile-assets',apply:'build',async writeBundle(options,bundle){
  if(variant==='hub'||!options.dir)return;
  const dir=options.dir,mobile=join(dir,'mobile');await mkdir(mobile,{recursive:true});
  const shell=await readFile(join(mobile,'index.html'),'utf8');
  const assets=Object.keys(bundle).filter(file=>/^assets\/[A-Za-z0-9._-]+\.(?:js|css|woff2?|ttf)$/.test(file)).sort().map(file=>'/'+file);
  const manifest={id:productionCandidate?'/mobile/':'/mobile/react-preview',name:brand+(productionCandidate?' Flashcards':' Flashcards Preview'),short_name:brand,start_url:'/mobile/',scope:'/mobile/',display:'standalone',background_color:'#ffffff',theme_color:variant==='lc'?'#2e63f6':'#107e71',icons:[192,512].map(size=>({src:'/mobile/icon-'+size+'.png',sizes:size+'x'+size,type:'image/png',purpose:'any'}))};
  await writeFile(join(mobile,'manifest.json'),JSON.stringify(manifest,null,2));
  for(const size of [192,512])await writeFile(join(mobile,'icon-'+size+'.png'),icon(size,variant));
  const files=['/mobile/','/mobile/manifest.json','/mobile/icon-192.png','/mobile/icon-512.png',...assets];
  const prefix='studylc-react-mobile-'+(productionCandidate?'production-':'')+variant+'-';
  const version=createHash('sha256').update(shell).update(JSON.stringify(files)).update(prefix).update('worker-v2').digest('hex').slice(0,20);
  const cache=prefix+version;
  const worker=`const CACHE=${JSON.stringify(cache)};
const PREFIX=${JSON.stringify(prefix)};
const FILES=${JSON.stringify(files)};
const ALLOWED=new Set(FILES);
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES.map(path=>new Request(path,{credentials:'omit',cache:'reload'}))))));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith(PREFIX)&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==self.location.origin||url.search||request.headers.has('authorization'))return;
 const key=request.mode==='navigate'&&(url.pathname==='/mobile/'||url.pathname==='/mobile/index.html')?'/mobile/':url.pathname;
 if(!ALLOWED.has(key))return;
 event.respondWith(caches.open(CACHE).then(async cache=>{
  const hit=await cache.match(key);
  if(hit)return hit;
  return fetch(request);
 }));
});\n`;
  await writeFile(join(mobile,productionCandidate?'sw.js':'react-preview-sw.js'),worker);
  if(productionCandidate){
   // Retire the root legacy worker at its existing URL. No private cache reads,
   // deletes or fetch interception; old caches are retained for rollback.
   await writeFile(join(dir,'sw.js'),"self.addEventListener('install',()=>{});\nself.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));\n");
  }
 }};
}
