import { build } from 'vite';
import {cp,mkdir,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import path from 'node:path';
import {referencePages} from '../study-prep/pages.js';
import {releaseAliases,releaseCatalogue,candidateMetadata,reactReferenceHtml,reactOpenKrillionHtml} from './react-release-seo.mjs';

// Approved StudyLC production frontend, with the same account and release
// flags as Vercel. Only the publishable browser key is included; no server keys.
// Pages cannot publish a production account bundle from another branch.
if(process.env.GITHUB_ACTIONS==='true'&&process.env.GITHUB_REF!=='refs/heads/main')throw Error('Pages production builds require main.');
if(process.env.VITE_STUDY_STAGING_PUBLIC_KEY)throw Error('Pages must never use staging credentials.');
const root=fileURLToPath(new URL('../',import.meta.url));
const out=path.join(root,'dist-pages');
const config=JSON.parse(await readFile(path.join(root,'config/github-pages-public.json'),'utf8'));
const base='/Study_Website/';
const variant='lc';
if(config.origin!=='https://h-mcv.github.io'||config.base!==base||config.projectUrl!=='https://rlwfxvnwekkyfslxltus.supabase.co'||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(config.publishableKey)||config.publishableKey==='sb_publishable_synthetic_candidate')throw Error('Invalid public Pages account configuration.');
Object.assign(process.env,{SITE_VARIANT:variant,STUDY_PARITY_SHELL:'1',STUDY_DESIGN_PREVIEW:'0',STUDY_REACT_PRODUCTION_CANDIDATE:'1',STUDY_REACT_RELEASE_BUILD:'1',STUDY_REACT_PRODUCTION_PUBLIC_KEY:config.publishableKey});
const require=createRequire(import.meta.url);
await rm(out,{recursive:true,force:true});
await build({
 configFile:path.join(root,'vite.config.ts'),base,
 define:{__STUDY_PAGES_BASE__:JSON.stringify(base)},
 resolve:{alias:[
  {find:/^react\/jsx-runtime$/,replacement:path.join(root,'scripts/github-pages-jsx-runtime.ts')},
  {find:'study-pages-original-runtime',replacement:require.resolve('react/jsx-runtime')}
 ]},
 build:{outDir:out,emptyOutDir:true}
});
const catalogue=releaseCatalogue(variant);
const rootShell=await readFile(path.join(out,'index.html'),'utf8');
const referenceShell=rootShell.replaceAll(base+'assets/','/assets/');
for(const reference of referencePages(variant,catalogue.brand,catalogue.origin)){
 const dest=path.join(out,reference.path,'index.html');
 await mkdir(path.dirname(dest),{recursive:true});await writeFile(dest,reactReferenceHtml(referenceShell,reference));
}
await mkdir(path.join(out,'openkrillion'),{recursive:true});
await writeFile(path.join(out,'openkrillion/index.html'),reactOpenKrillionHtml(referenceShell,catalogue));
for(const file of ['favicon.svg','favicon.png','icon.svg','study-prep/style.css']){await mkdir(path.dirname(path.join(out,file)),{recursive:true});await cp(path.join(root,file),path.join(out,file));}
// Offline install requires a separately reviewed subpath worker contract.
// Publish online mobile pages, not an unsafe root-scoped manifest or worker.
for(const name of ['manifest.json','react-preview-sw.js','sw.js'])await rm(path.join(out,'mobile',name),{force:true});
await rm(path.join(out,'sw.js'),{force:true});
function prefixHtml(html){
 return html.replace(/\s*<link\b[^>]*\brel=["'](?:manifest|apple-touch-icon)["'][^>]*>/gi,'')
  .replace(/\b(href|src|action)=(["'])(\/(?!\/)[^"']*)\2/g,(_match,attribute,quote,url)=>attribute+'='+quote+(url.startsWith(base)?url:base.slice(0,-1)+url)+quote);
}
async function htmlFiles(dir,prefix=''){
 const found=[];
 for(const entry of await readdir(dir,{withFileTypes:true})){
  const rel=prefix+entry.name;
  if(entry.isDirectory()&&entry.name!=='assets')found.push(...await htmlFiles(path.join(dir,entry.name),rel+'/'));
  else if(entry.isFile()&&entry.name.endsWith('.html'))found.push(rel);
 }
 return found;
}
const html=await htmlFiles(out);
for(const rel of html){
 const file=path.join(out,rel);
 let source=await readFile(file,'utf8');
 // Match production route metadata while retaining noindex on the backup host.
 const route=rel==='index.html'?'/':rel==='mobile/index.html'?'/mobile/':rel.endsWith('/index.html')?'/'+rel.slice(0,-10):'/'+rel.slice(0,-5);
 if((catalogue.publicRoutes.has(route)||catalogue.privateRoutes.has(route))&&!source.includes('rel="canonical"'))source=candidateMetadata(source.replaceAll(base+'assets/','/assets/'),route,catalogue);
 // This backup is noindex. A canonical to another host alongside noindex gives
 // search engines contradictory instructions, so the copy names no canonical.
 const content=prefixHtml(source.replace(/[ \t]*<link rel="canonical"[^>]*>\n?/g,'').replace(/[ \t]*<meta property="og:url"[^>]*>\n?/g,''));
 if(!content.includes('<meta name="robots" content="noindex, nofollow">')||!content.includes(base+'assets/'))throw Error('Invalid compiled Pages document: '+rel);
 await writeFile(file,content);
 if(!rel.endsWith('index.html')){
  const index=path.join(out,rel.slice(0,-5),'index.html');
  await mkdir(path.dirname(index),{recursive:true});await writeFile(index,content);
 }
}
for(const [source,destination] of releaseAliases(variant)){
 const target=base.slice(0,-1)+destination;
 const dest=path.join(out,source,'index.html');
 await mkdir(path.dirname(dest),{recursive:true});
 // Aliases are fixed, same-origin paths from the existing route catalogue.
 await writeFile(dest,'<!doctype html><html lang="en"><meta charset="utf-8"><meta name="robots" content="noindex, nofollow"><title>StudyLC – Redirecting</title><script>const next=new URL('+JSON.stringify(target)+',location.origin);for(const [key,value] of new URLSearchParams(location.search))if(!next.searchParams.has(key))next.searchParams.append(key,value);next.hash=location.hash;location.replace(next.href);</script><a href="'+target.replaceAll('&','&amp;')+'">Continue to StudyLC</a></html>');
}
await writeFile(path.join(out,'404.html'),'<!doctype html><html lang="en"><meta charset="utf-8"><meta name="robots" content="noindex, nofollow"><title>StudyLC – Page not found</title><h1>Page not found</h1><p><a href="'+base+'">Open StudyLC</a></p></html>');
await writeFile(path.join(out,'.nojekyll'),'');
await writeFile(path.join(out,'robots.txt'),'User-agent: *\nDisallow: /Study_Website/\n');
await writeFile(path.join(out,'pages-build.json'),JSON.stringify({variant,base,commit:process.env.GITHUB_SHA??'local',accountMode:'production',presentation:'legacy-parity'},null,2)+'\n');
for(const route of ['index.html','university-tools/index.html','tools/index.html','past-papers/index.html','mobile/index.html']){
 const content=await readFile(path.join(out,route),'utf8');
 if(!content.includes(base+'assets/'))throw Error('Missing compiled route '+route);
}
console.log('Packaged StudyLC production frontend for GitHub Pages at '+base+' with '+html.length+' compiled pages.');
