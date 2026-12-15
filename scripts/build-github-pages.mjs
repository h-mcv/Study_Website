import { build } from 'vite';
import {cp,mkdir,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import path from 'node:path';
import {referencePages} from '../study-prep/pages.js';
import {releaseAliases,releaseCatalogue,reactReferenceHtml,reactOpenKrillionHtml} from './react-release-seo.mjs';

// This public, keyless backup is deliberately separate from Vercel production.
for(const key of ['STUDY_REACT_PRODUCTION_PUBLIC_KEY','STUDY_REACT_RELEASE_BUILD','STUDY_REACT_PRODUCTION_CANDIDATE','VITE_STUDY_STAGING_PUBLIC_KEY']){
 if(process.env[key]&&process.env[key]!=='0')throw Error('Account or release configuration is not permitted in a Pages backup: '+key);
}
const root=fileURLToPath(new URL('../',import.meta.url));
const out=path.join(root,'dist-pages');
const base='/Study_Website/';
const variant='lc';
process.env.SITE_VARIANT=variant;
process.env.STUDY_PARITY_SHELL='1';
process.env.STUDY_DESIGN_PREVIEW='0';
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
for(const file of ['favicon.svg','favicon.png','icon.svg'])await cp(path.join(root,file),path.join(out,file));
// Offline install requires a separately reviewed subpath worker contract.
// Publish online mobile pages, not an unsafe root-scoped manifest or worker.
for(const name of ['manifest.json','react-preview-sw.js','sw.js'])await rm(path.join(out,'mobile',name),{force:true});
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
 const file=path.join(out,rel),content=prefixHtml(await readFile(file,'utf8'));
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
await writeFile(path.join(out,'pages-build.json'),JSON.stringify({variant,base,commit:process.env.GITHUB_SHA??'local',accountMode:'guest-only',presentation:'legacy-parity'},null,2)+'\n');
for(const route of ['index.html','university-tools/index.html','tools/index.html','past-papers/index.html','mobile/index.html']){
 const content=await readFile(path.join(out,route),'utf8');
 if(!content.includes(base+'assets/'))throw Error('Missing compiled route '+route);
}
console.log('Packaged StudyLC GitHub Pages backup at '+base+' with '+html.length+' compiled pages.');
