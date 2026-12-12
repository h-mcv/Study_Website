import {cp,lstat,mkdir,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {releasePolicy} from './react-production-package-policy.mjs';
import {releaseCatalogue} from './react-release-seo.mjs';
import {referencePages} from '../study-prep/pages.js';
import {previewTools,previewToolPath,toolAvailable} from '../preview/src/tools.ts';
const internal=new Set(['vercel.json','react-production-package.json','react-startup-report.json','react-script-audit.json']);
const exact=value=>{
 if(!/^\/[a-z0-9./-]*$/.test(value)||value.includes('..')||value.includes('//'))throw Error('Invalid public path: '+value);
 return '^'+value.replaceAll('.','\\.')+'$';
};
const fileRoute=file=>file==='index.html'?'/':file.endsWith('/index.html')?'/'+file.slice(0,-10):'/'+file.slice(0,-5);
export function releaseRouteInventory(variant){
 if(variant==='hub')return new Map([['/',true]]);
 const catalogue=releaseCatalogue(variant);
 return new Map([...catalogue.publicRoutes.keys()].map(route=>[route,true]).concat([...catalogue.privateRoutes.keys()].map(route=>[route,false]),referencePages(variant,catalogue.brand,catalogue.origin).map(page=>[page.path,true])));
}
/** Exact compiled page routes, not a legacy catch-all SPA rewrite. */
export function vercelOutputConfig(variant,htmlFiles,synthetic=false){
 const pages=releaseRouteInventory(variant),found=new Map();
 for(const file of htmlFiles){
  if(typeof file!=='string'||!file.endsWith('.html'))throw Error('Invalid compiled HTML entry.');
  exact('/'+file);
  const route=fileRoute(file);
  if(!pages.has(route)||found.has(route))throw Error('Unexpected or duplicate compiled route: '+route);
  found.set(route,file);
 }
 if(found.size!==pages.size)throw Error('Missing compiled pages: '+[...pages.keys()].filter(route=>!found.has(route)).join(', '));
 const routes=[],seen=new Set();
 const redirect=(from,to)=>{
  if(from===to||seen.has(from)||pages.has(from))throw Error('Invalid or duplicate release redirect: '+from);
  seen.add(from);routes.push({src:exact(from),status:308,headers:{Location:to}});
 };
 // Keep a synthetic output non-indexable even if someone serves it for tests.
 if(synthetic)routes.push({src:'^/.*$',headers:{'X-Robots-Tag':'noindex, nofollow'},continue:true});
 if(variant==='hub'){
  redirect('/hub','/');redirect('/hub.html','/');
 }else{
  const aliases=[
   ['/practice','/tools'],['/exam-timetable','/tests-and-exams?section=exams'],
   ['/exam-question-finder','/past-papers?section=questions'],['/mock-paper-builder','/past-papers?section=mock'],
   ['/oral-practice','/tools/oral-practice'],['/listening-practice','/tools/listening-practice']
  ];
  if(variant==='lc')aliases.push(['/marks-needed-calculator','/tools/marks-needed-calculator']);
  for(const [from,to] of aliases){if(!pages.has(to.split('?')[0]))throw Error('Missing redirect target: '+to);redirect(from,to);}
  // Only link actual supported practice routes, preserving brand exclusions.
  for(const slug of Object.keys(previewTools)){
   if(!toolAvailable(slug,variant))continue;
   const target=previewToolPath(slug);
   if(!pages.has(target))throw Error('Missing tool alias target: '+target);
   redirect('/practice/'+slug,target);
   // The old generic /tools/:tool rewrite also accepted direct calculator slugs.
   const nested='/tools/'+slug;
   if(nested!==target)redirect(nested,target);
  }
  for(const worker of ['/sw.js','/mobile/sw.js'])routes.push({src:exact(worker),headers:{'Cache-Control':'no-cache'},continue:true});
 }
 for(const [route,file] of found){
  redirect('/'+file,route);
  if(route!=='/')redirect(route.endsWith('/')?route.slice(0,-1):route+'/',route);
 }
 for(const [route,file] of found){
  const privatePage=pages.get(route)===false;
  routes.push({src:exact(route),dest:'/'+file,...(privatePage?{headers:{'X-Robots-Tag':'noindex, nofollow'}}:{})});
 }
 routes.push({handle:'filesystem'});
 return {version:3,routes};
}
async function inspectPackage(dir,prefix=''){
 const files=[];
 for(const entry of await readdir(dir,{withFileTypes:true})){
  const rel=prefix+entry.name,filename=path.join(dir,entry.name);
  if(entry.name.startsWith('.')||entry.isSymbolicLink())throw Error('Unexpected hidden or symlink output: '+rel);
  if(entry.isDirectory())files.push(...await inspectPackage(filename,rel+'/'));
  else if(entry.isFile())files.push(rel);
  else throw Error('Unsupported output: '+rel);
 }
 return files;
}
/** Prepare the documented Build Output API v3 directory in a separate,
 * reviewable package. No CLI invocation, upload, alias or domain assignment. */
export async function stageVercelOutput(packageDir,destination,env){
 const policy=releasePolicy(env),synthetic=policy.mode==='synthetic';
 const manifest=JSON.parse(await readFile(path.join(packageDir,'react-production-package.json'),'utf8'));
 if(manifest.variant!==policy.variant||manifest.canonicalOrigin!==policy.origin||manifest.synthetic!==synthetic||manifest.notForProduction!==synthetic||!manifest.packageOnly||manifest.presentation!==(policy.variant==='hub'?'hub':'legacy-parity'))throw Error('Invalid or mismatched release package.');
 if(!(await lstat(packageDir)).isDirectory())throw Error('Invalid package directory.');
 const files=await inspectPackage(packageDir),htmlFiles=files.filter(file=>file.endsWith('.html')),config=vercelOutputConfig(policy.variant,htmlFiles,synthetic),pages=releaseRouteInventory(policy.variant);
 for(const file of htmlFiles){
  const route=fileRoute(file),html=await readFile(path.join(packageDir,file),'utf8');
  if(!html.includes('rel="canonical" href="'+policy.origin+route+'"')||!/<script[^>]+type="module"[^>]+src="\/assets\//.test(html))throw Error('Invalid compiled canonical page: '+file);
  const robots=pages.get(route)?'index, follow, max-image-preview:large':'noindex, nofollow';
  if(!html.includes('<meta name="robots" content="'+robots+'">'))throw Error('Invalid page indexing policy: '+file);
 }
 const output=path.join(destination,'.vercel','output'),staticDir=path.join(output,'static');
 await rm(output,{recursive:true,force:true});await mkdir(staticDir,{recursive:true});
 for(const file of files){
  if(internal.has(file))continue;
  const target=path.join(staticDir,file);
  await mkdir(path.dirname(target),{recursive:true});
  // Synthetic prebuilt files must remain noindex even when served without Vercel headers.
  if(synthetic&&file.endsWith('.html')){
   const html=await readFile(path.join(packageDir,file),'utf8');
   await writeFile(target,html.replace('<meta name="robots" content="index, follow, max-image-preview:large">','<meta name="robots" content="noindex, nofollow">'));
  }else await cp(path.join(packageDir,file),target);
 }
 if(synthetic)await writeFile(path.join(staticDir,'robots.txt'),'User-agent: *\nDisallow: /\n');
 await writeFile(path.join(output,'config.json'),JSON.stringify(config,null,2)+'\n');
 await writeFile(path.join(destination,'cutover-review.json'),JSON.stringify({variant:policy.variant,canonicalOrigin:policy.origin,synthetic,notForProduction:synthetic,packageOnly:true,pages:pages.size,staticFiles:files.filter(file=>!internal.has(file)).length},null,2)+'\n');
 return {output,pages:pages.size,synthetic};
}
