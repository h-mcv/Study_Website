import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile,rm,access} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {previewMobileAssets} from '../scripts/preview-mobile-assets.ts';
test('explicit installed packaging retains the existing manifest and worker identity, staging stays isolated',async()=>{
 const root=await mkdtemp(join(tmpdir(),'react-mobile-'));
 try{
  for(const variant of ['lc','jc'])for(const release of [false,true]){
   const dir=join(root,variant+'-'+release);
   await mkdir(join(dir,'mobile'),{recursive:true});await writeFile(join(dir,'mobile/index.html'),'<html data-surface="mobile"></html>');
   const plugin=previewMobileAssets(variant,variant==='lc'?'StudyLC':'StudyJC',release);
   await plugin.writeBundle({dir},{'assets/entry.js':{},'assets/style.css':{}});
   const manifest=JSON.parse(await readFile(join(dir,'mobile/manifest.json'),'utf8'));
   assert.equal(manifest.id,release?'/mobile/':'/mobile/react-preview');assert.equal(manifest.scope,'/mobile/');assert.equal(manifest.start_url,'/mobile/');
   const worker=await readFile(join(dir,'mobile',release?'sw.js':'react-preview-sw.js'),'utf8');
   assert.ok(worker.includes('const INSTALLED_MODE='+release));assert.match(worker,/STUDY_MOBILE_SHELL_STATUS/);assert.doesNotMatch(worker,/self\.skipWaiting\(|caches\.delete\(/);
   if(release){const desktop=await readFile(join(dir,'sw.js'),'utf8');assert.doesNotMatch(desktop,/caches\.|skipWaiting|addEventListener\('fetch'/);await assert.rejects(access(join(dir,'mobile/react-preview-sw.js')));}
   else{await assert.rejects(access(join(dir,'sw.js')));await assert.rejects(access(join(dir,'mobile/sw.js')));}
  }
 }finally{await rm(root,{recursive:true,force:true});}
});
