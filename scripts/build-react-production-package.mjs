// Package only: never deploys, promotes or modifies root Vercel configuration.
import {execFileSync} from 'node:child_process';
import {cp,mkdir,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {build} from 'vite';
import {releaseCatalogue,searchVerification} from './react-release-seo.mjs';
import {releasePolicy,productionMetadata,productionRobots,productionLlms,hubMetadata} from './react-production-package-policy.mjs';
const policy=releasePolicy(process.env),{variant,mode,origin}=policy;
// The production package must carry the same presentation as the tested
// parity shell. The hub retains its separate native chooser.
process.env.STUDY_PARITY_SHELL=variant==='hub'?'0':'1';
const root=fileURLToPath(new URL('../',import.meta.url));
const out=path.join(root,'dist-react-production',variant);
await rm(out,{recursive:true,force:true});
await mkdir(out,{recursive:true});
if(variant==='hub'){
 process.env.STUDY_REACT_RELEASE_BUILD='1';process.env.STUDY_DESIGN_PREVIEW='0';
 await build({configFile:path.join(root,'vite.config.ts'),build:{outDir:out,emptyOutDir:true}});
 const file=path.join(out,'index.html');
 await writeFile(file,productionMetadata(hubMetadata(await readFile(file,'utf8'),policy,process.env.GOOGLE_SITE_VERIFICATION||searchVerification),true,origin,'/'));
 for(const name of ['favicon.svg','favicon.png','icon.svg'])await cp(path.join(root,name),path.join(out,name));
 await writeFile(path.join(out,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>'+origin+'/</loc></url></urlset>\n');
 await writeFile(path.join(out,'llms.txt'),productionLlms(policy));
 await writeFile(path.join(out,'vercel.json'),JSON.stringify({cleanUrls:true},null,2)+'\n');
}else{
 execFileSync(process.execPath,[path.join(root,'scripts/build-react-release-candidate.mjs')],{cwd:root,env:{...process.env,STUDY_REACT_PRODUCTION_CANDIDATE:'1',STUDY_REACT_RELEASE_BUILD:'1',STUDY_REACT_PACKAGE_INTERNAL:'1',STUDY_DESIGN_PREVIEW:'0'},stdio:'inherit'});
 await cp(path.join(root,'dist-release-candidate',variant),out,{recursive:true});
 const manifest=JSON.parse(await readFile(path.join(out,'release-candidate.json'),'utf8'));
 const startup=JSON.parse(await readFile(path.join(out,'react-startup-report.json'),'utf8'));
 if(startup.presentation!=='legacy-parity')throw Error('Release package does not use the verified legacy-parity presentation.');
 if(manifest.variant!==variant||manifest.canonicalOrigin!==origin||!manifest.productionAccountEnabled||!manifest.notForProduction)throw Error('Invalid source candidate.');
 const publicRoutes=new Set(manifest.publicRoutes),privateRoutes=new Set(manifest.privateRoutes),discovered=new Set();
 async function visit(dir,prefix=''){
  for(const entry of await readdir(dir,{withFileTypes:true})){
   const rel=prefix+entry.name;
   if(entry.isDirectory()&&entry.name!=='assets'){await visit(path.join(dir,entry.name),rel+'/');continue;}
   if(!entry.isFile()||!rel.endsWith('.html'))continue;
   const route=rel==='index.html'?'/':rel.endsWith('/index.html')?'/'+rel.slice(0,-10):'/'+rel.slice(0,-5);
   if(publicRoutes.has(route)===privateRoutes.has(route)||discovered.has(route))throw Error('Unexpected or duplicate HTML route: '+route);
   discovered.add(route);
   const filename=path.join(out,rel);
   await writeFile(filename,productionMetadata(await readFile(filename,'utf8'),publicRoutes.has(route),origin,route));
  }
 }
 await visit(out);
 if(discovered.size!==publicRoutes.size+privateRoutes.size)throw Error('Missing HTML pages in production package.');
 const mobileManifest=JSON.parse(await readFile(path.join(out,'mobile/manifest.json'),'utf8'));
 if(mobileManifest.id!=='/mobile/'||mobileManifest.scope!=='/mobile/'||mobileManifest.start_url!=='/mobile/'||mobileManifest.short_name!==policy.brand)throw Error('Installed app identity mismatch.');
 const worker=await readFile(path.join(out,'mobile/sw.js'),'utf8');
 if(!worker.includes('const INSTALLED_MODE=true;')||!worker.includes('STUDY_MOBILE_SHELL_STATUS')||worker.includes('self.skipWaiting(')||worker.includes('caches.delete('))throw Error('Unsafe installed worker.');
 const desktopWorker=await readFile(path.join(out,'sw.js'),'utf8');
 if(desktopWorker.includes('caches.')||desktopWorker.includes('skipWaiting')||desktopWorker.includes("addEventListener('fetch'"))throw Error('Unsafe desktop retirement worker.');
 const config=JSON.parse(await readFile(path.join(out,'vercel.json'),'utf8'));
 config.headers=[
  {source:'/mobile/sw.js',headers:[{key:'Cache-Control',value:'no-cache'}]},
  {source:'/sw.js',headers:[{key:'Cache-Control',value:'no-cache'}]}
 ];
 await writeFile(path.join(out,'vercel.json'),JSON.stringify(config,null,2)+'\n');
 await writeFile(path.join(out,'sitemap.xml'),await readFile(path.join(out,'sitemap.candidate.xml'),'utf8'));
 await writeFile(path.join(out,'llms.txt'),productionLlms(policy,releaseCatalogue(variant)));
 await rm(path.join(out,'sitemap.candidate.xml'));await rm(path.join(out,'release-candidate.json'));
}
await writeFile(path.join(out,'robots.txt'),productionRobots(origin));
await writeFile(path.join(out,'react-production-package.json'),JSON.stringify({variant,canonicalOrigin:origin,synthetic:mode==='synthetic',notForProduction:mode==='synthetic',packageOnly:true,presentation:variant==='hub'?'hub':'legacy-parity'},null,2)+'\n');
console.log('Prepared '+policy.brand+' '+mode+' React package. No deployment performed.');
