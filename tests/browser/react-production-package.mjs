import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile,rm,access} from 'node:fs/promises';
import {join} from 'node:path';
import sites from '../../config/site-variants.json' with {type:'json'};
import {stageVercelOutput,releaseRouteInventory} from '../../scripts/react-vercel-output.mjs';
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
  const staged=await stageVercelOutput(dir,join('dist-react-prebuilt',variant),{...env,SITE_VARIANT:variant,STUDY_REACT_PRODUCTION_PUBLIC_KEY:variant==='hub'?'':'sb_publishable_synthetic_candidate'});
  const config=JSON.parse(await readFile(join(staged.output,'config.json'),'utf8'));
  const published=join(staged.output,'static');
  assert.equal(config.version,3);assert.equal(staged.synthetic,true);
  assert.equal(staged.pages,releaseRouteInventory(variant).size);
  assert.equal(config.routes.filter(row=>row.dest).length,staged.pages);
  assert.deepEqual(config.routes.at(-1),{handle:'filesystem'});
  for(const [route,isPublic] of releaseRouteInventory(variant)){
   const mapping=config.routes.find(row=>row.dest&&new RegExp(row.src).test(route));
   assert.ok(mapping,variant+' missing '+route);
   const html=await readFile(join(published,mapping.dest.slice(1)),'utf8');
   assert.ok(html.includes('rel="canonical" href="'+sites[variant].origin+route+'"'));
   assert.equal(mapping.headers?.['X-Robots-Tag'],isPublic?undefined:'noindex, nofollow');
  }
  assert.ok(config.routes.some(row=>row.src==='^/.*assert.match(home,/index, follow, max-image-preview:large/);assert.match(home,/src="\/assets\//);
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
}finally{await rm('dist-react-production',{recursive:true,force:true});await rm('dist-react-prebuilt',{recursive:true,force:true});}
&&row.headers?.['X-Robots-Tag']==='noindex, nofollow'));
  assert.match(await readFile(join(published,'robots.txt'),'utf8'),/Disallow: \/\n/);
  for(const internal of ['vercel.json','react-production-package.json','react-startup-report.json','react-script-audit.json'])await assert.rejects(access(join(published,internal)));
  assert.ok(!config.routes.some(row=>row.dest&&new RegExp(row.src).test('/not-a-valid-study-page')));
  if(variant==='jc')assert.ok(!config.routes.some(row=>row.dest&&new RegExp(row.src).test('/cao-planner')));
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
