import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';
import type { Plugin } from 'vite';
import {createMobileManifest} from '../preview/mobile/manifest-contract.ts';
import {createMobileWorkerSource,mobileWorkerVersion} from '../preview/mobile/worker-source.ts';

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
export function previewMobileAssets(variant:'lc'|'jc'|'hub',brand:string,installedRelease=false):Plugin{
 return {name:'study-preview-mobile-assets',apply:'build',async writeBundle(options,bundle){
  if(variant==='hub'||!options.dir)return;
  const dir=options.dir,mobile=join(dir,'mobile');await mkdir(mobile,{recursive:true});
  const shell=await readFile(join(mobile,'index.html'),'utf8');
  const assets=Object.keys(bundle).filter(file=>/^assets\/[A-Za-z0-9._-]+\.(?:js|css|woff2?|ttf)$/.test(file)).sort().map(file=>'/'+file);
  const mode=installedRelease?'installed':'preview';
  const manifest=createMobileManifest(variant,mode);
  if(manifest.short_name!==brand)throw Error('Mobile brand mismatch');
  await writeFile(join(mobile,'manifest.json'),JSON.stringify(manifest,null,2));
  for(const size of [192,512])await writeFile(join(mobile,'icon-'+size+'.png'),icon(size,variant));
  const files=['/mobile/','/mobile/manifest.json','/mobile/icon-192.png','/mobile/icon-512.png',...assets];
  const version=createHash('sha256').update(shell).update(JSON.stringify(files)).update(mobileWorkerVersion).update(mode).digest('hex').slice(0,20);
  const cache='studylc-react-mobile-'+variant+'-'+version;
  const worker=createMobileWorkerSource(cache,'studylc-react-mobile-'+variant+'-',files,mode);
  await writeFile(join(mobile,installedRelease?'sw.js':'react-preview-sw.js'),worker);
  // Retire the root legacy worker only in an explicitly built installed release.
  // Keep old caches and wait for existing tabs to close; no force activation.
  if(installedRelease)await writeFile(join(dir,'sw.js'),"self.addEventListener('install',()=>{});\nself.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));\n");
 }};
}
