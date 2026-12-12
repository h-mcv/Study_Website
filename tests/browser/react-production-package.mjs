import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile,rm,access} from 'node:fs/promises';
import {join} from 'node:path';
import sites from '../../config/site-variants.json' with {type:'json'};
const env={...process.env,STUDY_REACT_RELEASE_MODE:'synthetic',STUDY_REACT_PRODUCTION_CANDIDATE:'',STUDY_REACT_RELEASE_BUILD:'',VITE_STUDY_STAGING_PUBLIC_KEY:'',STUDY_DESIGN_PREVIEW:'0'};
try{
 for(const variant of ['lc','jc','hub']){
  execFileSync(process.execPath,['scripts/build-react-production-package.mjs'],{env:{...env,SITE_VARIANT:variant,STUDY_REACT_PRODUCTION_PUBLIC_KEY:variant==='hub'?'':'sb_publishable_synthetic_candidate'},stdio:'inherit'});
  const dir=join('dist-react-production',variant),read=file=>readFile(join(dir,file),'utf8'),policy=JSON.parse(await read('react-production-package.json'));
  assert.equal(policy.notForProduction,true);assert.equal(policy.canonicalOrigin,sites[variant].origin);
  assert.equal(policy.presentation,variant==='hub'?'hub':'legacy-parity');
  const startup=JSON.parse(await read('react-startup-report.json'));
  assert.equal(startup.presentation,policy.presentation);
  const audit=JSON.parse(await read('react-script-audit.json'));
  assert.deepEqual(audit.firstPartyJavaScriptDependencies,[]);assert.equal(audit.complete,true);
  const home=await read('index.html');assert.match(home,/index, follow, max-image-preview:large/);assert.match(home,/src="\/assets\//);
  assert.match(await read('robots.txt'),/Sitemap:/);assert.ok((await read('sitemap.xml')).includes(sites[variant].origin+'/'));assert.match(await read('llms.txt'),/# /);
  if(variant==='hub'){assert.ok(home.includes('https://studylc.vercel.app/'));assert.ok(home.includes('https://studyjc.vercel.app/'));continue;}
  assert.match(await read('flashcards.html'),/noindex, nofollow/);assert.match(await read('mobile/index.html'),/noindex, nofollow/);
  assert.match(await read('scientific-calculator.html'),/index, follow, max-image-preview:large/);
  assert.ok(!(await read('sitemap.xml')).includes('/flashcards'));assert.equal(JSON.parse(await read('mobile/manifest.json')).id,'/mobile/');
  assert.match(await read('mobile/sw.js'),/const INSTALLED_MODE=true/);
  await assert.rejects(access(join(dir,'mobile/react-preview-sw.js')));
  assert.doesNotMatch(await read('sw.js'),/caches\.|skipWaiting/);
  assert.ok(JSON.parse(await read('vercel.json')).headers.every(row=>row.source!=='/(.*)'));
 }
 console.log('All three synthetic production packages verified; no upload or deployment.');
}finally{await rm('dist-react-production',{recursive:true,force:true});}
