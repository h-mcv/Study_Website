import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
test('local parity preview serves clean URLs, scoped assets and exact aliases, never directory listings',async()=>{
 const root=await mkdtemp(path.join(tmpdir(),'study-parity-server-'));
 let child;
 try{
  const brand=path.join(root,'jc');
  await mkdir(path.join(brand,'mobile'),{recursive:true});await mkdir(path.join(brand,'assets'),{recursive:true});
  await writeFile(path.join(brand,'index.html'),'home fixture');
  await writeFile(path.join(brand,'scientific-calculator.html'),'calculator fixture');
  await writeFile(path.join(brand,'mobile/index.html'),'mobile fixture');
  await writeFile(path.join(brand,'assets/app.js'),'export const ready=true;');
  await writeFile(path.join(root,'outside.txt'),'outside fixture');
  await writeFile(path.join(brand,'preview-routes.json'),JSON.stringify([['/tools/scientific-calculator','/scientific-calculator'],['/exam-timetable','/scientific-calculator?section=exams'],['/cao-planner','/not-available']]));
  child=spawn('python3',[fileURLToPath(new URL('../scripts/serve-parity-preview.py',import.meta.url)),'jc','--artifact',root,'--port','0'],{stdio:['ignore','pipe','pipe']});
  const origin=await new Promise((resolve,reject)=>{
   let output='';const timer=setTimeout(()=>reject(Error('Preview server did not start')),5000);
   child.once('error',error=>{clearTimeout(timer);reject(error);});
   child.once('exit',code=>{clearTimeout(timer);reject(Error('Preview server exited '+code));});
   child.stdout.on('data',data=>{output+=data;const match=output.match(/http:\/\/127\.0\.0\.1:\d+/);if(match){clearTimeout(timer);resolve(match[0]);}});
  });
  for(const [route,body] of [['/','home fixture'],['/scientific-calculator','calculator fixture'],['/mobile/','mobile fixture'],['/assets/app.js','export const ready=true;']]){
   const result=await fetch(origin+route);assert.equal(result.status,200);assert.equal(await result.text(),body);assert.equal(result.headers.get('x-robots-tag'),'noindex, nofollow');assert.equal(result.headers.get('cache-control'),'no-store');
  }
  const redirect=await fetch(origin+'/tools/scientific-calculator?test=1',{redirect:'manual'});assert.equal(redirect.status,307);assert.equal(redirect.headers.get('location'),'/scientific-calculator?test=1');
  const query=await fetch(origin+'/exam-timetable?x=1&section=old',{redirect:'manual'});assert.equal(query.headers.get('location'),'/scientific-calculator?x=1&section=exams');
  for(const route of ['/assets/','/cao-planner','/missing','/%2e%2e%2foutside.txt'])assert.equal((await fetch(origin+route,{redirect:'manual'})).status,404,route);
 }finally{if(child&&child.exitCode===null){child.kill();await new Promise(resolve=>child.once('exit',resolve));}await rm(root,{recursive:true,force:true});}
});
