import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {previewMobileAssets} from '../scripts/preview-mobile-assets.ts';

test('production candidate preserves installed mobile identity and uses existing worker URLs without deleting legacy caches',async()=>{
 const root=await mkdtemp(join(tmpdir(),'react-mobile-'));
 try{
  for(const candidate of [false,true]){
   const dir=join(root,candidate?'candidate':'preview');
   await mkdir(join(dir,'mobile'),{recursive:true});
   await writeFile(join(dir,'mobile/index.html'),'<html></html>');
   const plugin=previewMobileAssets('lc','StudyLC',candidate);
   await plugin.writeBundle({dir},{'assets/entry.js':{},'assets/style.css':{}});
   const manifest=JSON.parse(await readFile(join(dir,'mobile/manifest.json'),'utf8'));
   assert.equal(manifest.id,candidate?'/mobile/':'/mobile/react-preview');
   assert.equal(manifest.start_url,'/mobile/');
   assert.equal(manifest.scope,'/mobile/');
   const worker=await readFile(join(dir,'mobile',candidate?'sw.js':'react-preview-sw.js'),'utf8');
   assert.match(worker,/credentials:'omit'/);
   assert.match(worker,/url.search/);
   assert.match(worker,/request.headers.has\('authorization'\)/);
   assert.doesNotMatch(worker,/skipWaiting|simple-study-mobile-/);
   if(candidate){
    assert.match(worker,/studylc-react-mobile-production-lc-/);
    const rootWorker=await readFile(join(dir,'sw.js'),'utf8');
    assert.doesNotMatch(rootWorker,/caches|skipWaiting|addEventListener\('fetch'/);
   }else await assert.rejects(readFile(join(dir,'sw.js')));
  }
 }finally{await rm(root,{recursive:true,force:true});}
});
